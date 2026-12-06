# Backups automáticos

Todas las noches, a las 3 (hora de Argentina), el servidor copia la base de Supabase:

1. `pg_dump` con el rol `backup`, que lee todo y no puede modificar nada (migración 0013).
2. Lo comprime con gzip y lo cifra con [age](https://age-encryption.org). El servidor tiene solo la **clave pública**: puede cifrar, pero no leer los backups.
3. Guarda en `/var/backups/gestion` las últimas 14 copias diarias y 8 semanales (las del domingo).
4. Las sube a Google Drive con rclone, que solo ve los archivos que crea él.
5. Avisa a Healthchecks.io. Si un día el aviso no llega (falló, o el servidor está caído), Healthchecks manda un mail.

No se copia `auth.users` de Supabase (usuarios y contraseñas). Si hubiera que rehacer todo en otro proyecto, los dueños vuelven a entrar con "Olvidé mi contraseña" y hay que actualizar `members.user_id` con los ids nuevos.

## Instalación (una sola vez)

### 1. En tu PC: el par de claves de age

```bash
winget install FiloSottile.age
age-keygen -o gestion-backup-clave.txt
```

Muestra `Public key: age1…`: esa va al servidor. El archivo `gestion-backup-clave.txt` es la clave privada: **sin ella no se pueden abrir los backups**. Guardala en un gestor de contraseñas y en un pendrive, nunca en el servidor ni en esta carpeta del proyecto.

### 2. En Supabase: el usuario de backup

En el SQL Editor, después de aplicar la migración 0013, con una clave larga sin símbolos (por ejemplo, la que da `openssl rand -hex 24`):

```sql
CREATE ROLE backup LOGIN PASSWORD 'la-clave' IN ROLE app_backup;
```

### 3. En Healthchecks.io: el aviso por mail

Crear una cuenta en https://healthchecks.io con tu Gmail y un check nuevo:

- Schedule: Cron `0 3 * * *`, zona `America/Argentina/Buenos_Aires`, Grace time 2 horas.
- Copiar la Ping URL (`https://hc-ping.com/…`).

### 4. En el servidor

```bash
# Programas: pg_dump 17 (el repositorio oficial de PostgreSQL), age y rclone.
apt install -y postgresql-common unzip
/usr/share/postgresql-common/pgdg/apt.postgresql.org.sh -y
apt install -y postgresql-client-17
curl https://rclone.org/install.sh | bash

# age oficial: el de Ubuntu 22.04 (1.0.0) no entiende las claves age1pq… que genera el age actual.
curl -fsSL -o /tmp/age.tar.gz "https://dl.filippo.io/age/latest?for=linux/amd64"
tar xzf /tmp/age.tar.gz -C /tmp
install -m 755 /tmp/age/age /tmp/age/age-keygen /usr/local/bin/

# Usuario propio, sin login, y la carpeta de backups.
useradd --system --home-dir /var/lib/gestion-backup --create-home --shell /usr/sbin/nologin gestion-backup
install -d -o gestion-backup -g gestion-backup -m 700 /var/backups/gestion

# Configuración: solo la leen root y el usuario de backup.
install -d -m 755 /etc/gestion
install -m 640 -o root -g gestion-backup /dev/null /etc/gestion/backup.env
nano /etc/gestion/backup.env
```

Contenido de `/etc/gestion/backup.env`:

```bash
# Mismo host que la URL de migraciones (Session pooler, puerto 5432); usuario backup.<ref del proyecto>
BACKUP_DATABASE_URL=postgresql://backup.REF:LA-CLAVE@HOST.pooler.supabase.com:5432/postgres
AGE_RECIPIENT=age1...
RCLONE_REMOTE=gdrive:gestion-backups
HEALTHCHECK_URL=https://hc-ping.com/...
```

### 5. Google Drive

El acceso compartido de rclone a Drive deja de funcionar en 2026: hace falta uno propio, en https://console.cloud.google.com (proyecto `gestion-backup`):

- Habilitar **Google Drive API**.
- **Google Auth Platform**: público **Externo**; en la marca, página principal `https://gestioncelulares.com`, política de privacidad `https://gestioncelulares.com/privacidad` y dominio autorizado `gestioncelulares.com`, sin logo.
- **Público → Publicar app** (en modo "Prueba" Google corta el acceso cada 7 días). No pide verificación.
- **Clientes → Crear cliente**: tipo **App de escritorio**. Guardar el ID y el secreto.

En el servidor, como el usuario de backup:

```bash
sudo -u gestion-backup -H rclone config
```

- `n` (nuevo remote), nombre `gdrive`, tipo `drive`.
- `client_id` y `client_secret`: los del cliente propio.
- scope: `drive.file` (rclone solo ve lo que sube él).
- `Use web browser to automatically authenticate?` → `n`. Te da un comando `rclone authorize "drive" "…"`: **se corre en tu PC**, no en el servidor.
- En tu PC: `winget install Rclone.Rclone`, abrir otra ventana de PowerShell, correr ese comando y aceptar en el navegador ("app no verificada" → Configuración avanzada → Ir a gestion-backup).
- Pegar en el servidor, en `config_token>`, el texto que queda entre `--->` y `<---End paste`.

### 6. Activar y probar

```bash
cp /opt/gestion/deploy/backup/gestion-backup.{service,timer} /etc/systemd/system/
systemctl daemon-reload
systemctl enable --now gestion-backup.timer

systemctl start gestion-backup.service      # un backup ahora, para probar
journalctl -u gestion-backup -n 30 --no-pager
sudo -u gestion-backup -H rclone ls gdrive:gestion-backups
systemctl list-timers gestion-backup.timer  # próxima ejecución
```

En Healthchecks el check tiene que quedar en verde.

## Restaurar (probarlo una vez por mes)

En tu PC, desde Git Bash en la carpeta del proyecto y con Docker andando. Bajar de Drive el backup más reciente y:

```bash
age --decrypt -i /ruta/a/gestion-backup-clave.txt gestion-AAAA-MM-DD.sql.gz.age > backup.sql.gz
docker compose exec -T db createdb -U postgres prueba_restore
gzip -dc backup.sql.gz | docker compose exec -T db psql -U postgres -d prueba_restore -q -v ON_ERROR_STOP=1
docker compose exec -T db psql -U postgres -d prueba_restore -c "SELECT name FROM businesses"
docker compose exec -T db dropdb -U postgres prueba_restore
rm backup.sql.gz
```

Si muestra los comercios, el backup sirve. Los roles `app_api` y `app_backup` tienen que existir en el destino: en el Docker local ya están. En otro Postgres, crearlos antes con `CREATE ROLE app_api NOLOGIN; CREATE ROLE app_backup NOLOGIN;`.

El backup incluye `DROP SCHEMA public`: restaurarlo sobre una base **reemplaza** lo que tenga. En producción, solo en un proyecto nuevo o ante una pérdida real.
