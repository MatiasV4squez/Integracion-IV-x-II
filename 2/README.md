# Entrega de STP: web, API Gateway y microservicios

Esta carpeta reúne la versión de entrega de cada componente y un entorno reproducible con Docker Compose:

| Servicio | Carpeta | Base de datos |
| --- | --- | --- |
| Web (React, servida por nginx) | `fronted/` | — |
| API Gateway | `api-gateway/` | — |
| Usuarios y autenticación | `usuarios-auth/` | `usuarios_auth` |
| Materias y tutores | `materias-tutores/` | `materias` |
| Agendamiento de sesiones | `agendamiento-sesiones/` | `agendamiento_sesiones` |
| Reportes y moderación | `reportes-moderacion/` | `reportes` |

Solo el contenedor `web` publica puertos. Sirve la aplicación por **HTTPS** (HTTP/2, TLS 1.2 y 1.3) con
**compresión gzip**, y reenvía `/api/` al Gateway, así que la web y la API comparten origen. HTTP
redirige a HTTPS. Los microservicios, PostgreSQL y el Gateway quedan en una red interna.

## Requisitos

- Docker con Compose v2 (`docker compose version`).
- Puertos libres: 80 y 443. Se cambian con `STP_PUERTO_HTTP` y `STP_PUERTO_HTTPS` en `.env`.
- Node.js 22 o superior, solo para ejecutar la verificación automática.

## Levantar el entorno

```sh
cd 2
./despliegue/preparar.sh          # crea .env con secretos aleatorios y un certificado autofirmado
docker compose up -d --build      # construye las imágenes y arranca todo
docker compose ps                 # todos "healthy"; materias-semilla termina con "Exited (0)"
```

Abre **https://localhost**. El certificado es autofirmado, así que el navegador pedirá aceptarlo
una vez. También puedes confiar en `despliegue/certs/servidor.crt`.

`preparar.sh` no sobrescribe un `.env` ni un certificado que ya existan. Para usar un dominio real:
- Antes de la primera ejecución, exporta `STP_ORIGEN=https://midominio.cl` y `STP_DOMINIO=midominio.cl`.
- Coloca el certificado del dominio en `despliegue/certs/servidor.crt` y `servidor.key`.

La web se compila con `STP_ORIGEN`. Si lo cambias, vuelve a ejecutar `docker compose up -d --build`.

Cada servicio aplica sus migraciones de Prisma al arrancar. `materias-semilla` carga las materias
iniciales; usa `upsert`, así que repetirla no duplica datos.

## Correo de verificación

Auth corre en modo producción y exige SMTP. Por defecto los correos van a **Mailpit**, una bandeja
de pruebas disponible solo en este equipo: **http://127.0.0.1:8025**. Allí aparece el enlace para
confirmar las cuentas registradas. Para enviar correos reales, completa `SMTP_HOST`, `SMTP_PORT`,
`SMTP_SECURE`, `SMTP_USER`, `SMTP_PASSWORD` y `SMTP_FROM` en `.env` y reinicia `usuarios-auth`.

## Verificar el funcionamiento

Con el entorno levantado:

```sh
NODE_EXTRA_CA_CERTS=despliegue/certs/servidor.crt node despliegue/verificar.mjs
```

El script recorre la misma ruta que el navegador (nginx → Gateway → servicios) y comprueba:
- La redirección a HTTPS, HSTS, la compresión y la caché de los recursos estáticos.
- La salud del Gateway y de los cuatro servicios, y que la semilla de materias se haya cargado.
- El registro, la verificación del correo leyendo Mailpit y el inicio de sesión de dos cuentas nuevas.
- El **perfil propio**: exige sesión; consulta y edición de nombre, carrera, semestre, biografía y
  asignaturas de interés; rechazo de datos inválidos y de intentos de cambiar el correo o el ID;
  aislamiento entre cuentas; revocación al cerrar sesión; y **persistencia tras reiniciar** `usuarios-auth`.

Cada ejecución crea dos cuentas nuevas. Con `SIN_REINICIO=1` se omite el reinicio.

## Operación

```sh
docker compose logs -f usuarios-auth   # registros de un servicio
docker compose down                    # detiene todo y conserva los datos
docker compose down -v                 # detiene todo y BORRA bases y certificados de notas
```

Los datos viven en los volúmenes `stp_postgres-datos` y `stp_certificados-notas`. `.env` y
`despliegue/certs/` no se versionan.

## Imágenes publicadas

`.github/workflows/stp-build.yml` publica las seis imágenes en GHCR. Allí la web usa
`fronted/nginx.conf`: HTTP en el puerto 80 con gzip, porque el TLS lo termina el ingress de Kubero.
