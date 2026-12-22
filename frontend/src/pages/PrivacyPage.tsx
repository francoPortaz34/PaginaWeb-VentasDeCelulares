import { ArrowLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import { DocumentTitle } from '../components/DocumentTitle'
import { IphoneMark } from '../components/IphoneMark'

const CONTACT_EMAIL = 'francoportaz05@gmail.com'
const UPDATED_ON = '7 de diciembre de 2026'

/** Política de privacidad: pública, sin sesión. Google la enlaza desde el acceso a Drive. */
export function PrivacyPage() {
  return (
    <main className="mx-auto max-w-2xl px-4 py-10 md:py-16">
      <DocumentTitle title="Política de privacidad" />
      <Link
        to="/ingresar"
        className="text-accent hover:text-accent-hover inline-flex min-h-11 items-center gap-1.5 text-sm font-medium"
      >
        <ArrowLeft className="size-4" aria-hidden />
        Volver
      </Link>

      <header className="mt-6 flex items-center gap-4">
        <IphoneMark className="text-fg/85 h-12 shrink-0" />
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Política de privacidad</h1>
          <p className="text-fg-muted mt-1 text-sm">Última actualización: {UPDATED_ON}</p>
        </div>
      </header>

      <div className="mt-8 flex flex-col gap-8 text-[15px] leading-relaxed">
        <p className="text-fg-muted">
          Gestión de Celulares es un sistema para comercios que venden iPhone: stock, ventas,
          gastos, ganancias y clientes. Acá explicamos qué datos guardamos, para qué y cómo pedir
          que se borren.
        </p>

        <Section title="Quién presta el servicio">
          <p>
            Franco Portaz. Para cualquier consulta sobre tus datos escribí a <Email />.
          </p>
        </Section>

        <Section title="Qué datos guardamos">
          <ul className="list-disc space-y-2 pl-5">
            <li>
              <strong className="text-fg">De los dueños de cada comercio:</strong> nombre, correo,
              nombre del negocio y los pagos de la suscripción.
            </li>
            <li>
              <strong className="text-fg">De lo que carga cada comercio:</strong> sus equipos
              (modelo, IMEI, costos y precios), ventas, gastos y los datos de sus clientes: nombre
              y, si lo cargan, teléfono.
            </li>
          </ul>
          <p>
            Cada comercio es responsable de los datos de sus clientes: decide qué carga y para qué.
            Nosotros los guardamos y procesamos por su cuenta, solo para prestarle el servicio.
          </p>
        </Section>

        <Section title="Para qué los usamos">
          <p>
            Solo para que el sistema funcione: llevar el stock, registrar ventas y gastos, emitir
            comprobantes, calcular ganancias y cobrar la suscripción. No vendemos ni compartimos
            datos con nadie, y no los usamos para publicidad.
          </p>
        </Section>

        <Section title="Dónde se guardan">
          <ul className="list-disc space-y-2 pl-5">
            <li>En una base de datos de Supabase y en el servidor que aloja el sistema.</li>
            <li>En copias de seguridad diarias, cifradas, guardadas en Google Drive.</li>
          </ul>
          <p>
            La cotización del dólar se consulta al Banco Central (BCRA) y a ArgentinaDatos (dólar
            blue); esas consultas no incluyen datos personales.
          </p>
        </Section>

        <Section title="Cómo los protegemos">
          <ul className="list-disc space-y-2 pl-5">
            <li>
              Cada comercio ve solo sus propios datos. La separación la aplica la base de datos, no
              solo la aplicación.
            </li>
            <li>Toda la comunicación viaja cifrada (HTTPS).</li>
            <li>La sesión se cierra sola después de 30 minutos sin uso.</li>
            <li>
              Las copias de seguridad están cifradas y solo se pueden abrir con una clave que no
              está en el servidor.
            </li>
          </ul>
        </Section>

        <Section title="Si dejás de usar el servicio">
          <p>
            Tus datos se conservan 90 días por si querés volver. Pasado ese plazo se eliminan
            definitivamente. Si querés que se borren antes, escribinos a <Email /> y lo hacemos
            dentro de los 5 días hábiles.
          </p>
          <p>
            Las copias de seguridad se renuevan solas: los datos eliminados desaparecen de ellas en
            un máximo de 8 semanas. Los registros de pago de la suscripción se conservan por motivos
            contables.
          </p>
        </Section>

        <Section title="Tus derechos">
          <p>
            Según la Ley 25.326 de Protección de Datos Personales, podés pedir acceso a tus datos,
            corregirlos o eliminarlos escribiendo a <Email />. Si sos cliente de un comercio que usa
            el sistema, también podés pedírselo directamente a ese comercio.
          </p>
          <p className="text-fg-muted text-sm">
            La Agencia de Acceso a la Información Pública, órgano de control de la Ley 25.326, tiene
            la atribución de atender las denuncias y reclamos que se interpongan con relación al
            incumplimiento de las normas sobre protección de datos personales.
          </p>
        </Section>
      </div>
    </main>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="border-line border-t pt-6">
      <h2 className="text-accent text-sm font-semibold tracking-wide uppercase">{title}</h2>
      <div className="text-fg/90 mt-3 flex flex-col gap-3">{children}</div>
    </section>
  )
}

function Email() {
  return (
    <a
      href={`mailto:${CONTACT_EMAIL}`}
      className="text-accent hover:text-accent-hover font-medium whitespace-nowrap underline-offset-2 hover:underline"
    >
      {CONTACT_EMAIL}
    </a>
  )
}
