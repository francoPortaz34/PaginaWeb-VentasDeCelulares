-- Solo para el Postgres local de desarrollo. En producción el usuario de la API
-- se crea a mano con una clave secreta (ver migrations/0002_row_level_security.sql).
CREATE ROLE app_api NOLOGIN;
CREATE ROLE api_dev LOGIN PASSWORD 'api_dev' IN ROLE app_api;
