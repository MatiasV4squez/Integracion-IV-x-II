-- Se ejecuta solo la primera vez que se crea el volumen de PostgreSQL.
-- Cada microservicio tiene su propia base; las migraciones las aplica cada servicio al arrancar.
CREATE DATABASE usuarios_auth;
CREATE DATABASE materias;
CREATE DATABASE agendamiento_sesiones;
CREATE DATABASE reportes;

\connect agendamiento_sesiones
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
\connect reportes
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
\connect materias
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
