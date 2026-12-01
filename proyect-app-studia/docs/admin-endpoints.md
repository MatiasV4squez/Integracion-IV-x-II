# Endpoints de administración, recuperación de contraseña y avisos

Contrato verificado el **01-12-2026** contra el código de `origin/main` (`2/reportes-moderacion`, `2/usuarios-auth`,
`2/agendamiento-sesiones`) y contra el Gateway desplegado (`https://api-gateway.inf.uct.cl/api`).
Todas las rutas van con `Authorization: Bearer <JWT>` de usuarios-auth.

## reportes-moderacion — administrador (guard `AdminJwtGuard`: rol `ADMINISTRADOR`, si no 403 `REPORT_ADMIN_REQUIRED`)

| Método y ruta | Uso en la app | Cuerpo / query | Respuesta |
|---|---|---|---|
| `GET /reportes-moderacion/reportes/admin` | Listado de reportes, métricas del panel, cuentas suspendidas y conflictos | `estado?` (`PENDIENTE`/`ADVERTIDO`/`SUSPENDIDO`/`DESESTIMADO`), `pagina?`, `limite?` (1–100), `fecha_desde?`, `fecha_hasta?` (YYYY-MM-DD) | `{ datos: Reporte[], paginacion: { pagina, limite, total, total_paginas }, conflictos_sesion: [{ id_aviso, fecha_aviso, id_sesion, contenido: { id_tutor, id_tutee, id_materia, fecha_conflicto, declaraciones[] } }] }` |
| `PATCH /reportes-moderacion/reportes/:id/resolucion` | Desestimar / advertir / suspender | `{ estado: "DESESTIMADO" \| "ADVERTIDO" \| "SUSPENDIDO", motivo?: string (≤500) }` | Reporte. 409 `REPORT_ALREADY_RESOLVED` si ya no está `PENDIENTE`. `SUSPENDIDO` suspende la cuenta en usuarios-auth (503 si no responde) |
| `PATCH /reportes-moderacion/reportes/:id/reactivacion` | Reactivar cuenta suspendida | — (`:id` es el **reporte**, no el usuario) | Reporte con `reactivadoEn`. 409 `REPORT_REACTIVATION_INVALID` si no está suspendido o ya se reactivó |

`Reporte` llega con los nombres de Prisma (camelCase) y los BigInt como texto:
`{ id, titulo, descripcion, estado, idSesion, usuarioReportadorId, usuarioReportadoId, motivo, resueltoPorId, resueltoEn, reactivadoPorId, reactivadoEn, creadoEn }`.

No existe un listado de cuentas suspendidas: la app las obtiene de los reportes `SUSPENDIDO` sin `reactivadoEn`
(una fila por usuario, con su reporte más reciente).

## agendamiento-sesiones

| Método y ruta | Cuerpo | Notas |
|---|---|---|
| `PATCH /agendamiento-sesiones/sessions/:id/resolve-conflict` | `{ nuevo_estado: "COMPLETADA" \| "NO_REALIZADA" \| "INASISTENCIA", motivo_resolucion: string (1–500), observaciones?: string }` | 403 si el JWT no trae `ADMINISTRADOR`/`ADMIN`. Al resolver, agendamiento avisa a reportes-moderacion y el conflicto deja de aparecer en `conflictos_sesion`. |

## reportes-moderacion — cualquier usuario (`UsuarioJwtGuard`)

| Método y ruta | Uso en la app |
|---|---|
| `GET /reportes-moderacion/notificaciones?pagina=1&limite=20` | `{ datos: [{ id, tipo, mensaje, creadoEn }], paginacion }`. La app muestra los nuevos como notificación local (`CONFLICTO_DETECTADO`, `CONFLICTO_RESUELTO`). |

## usuarios-auth — recuperación de contraseña (públicas, sin JWT)

Implementadas en `2/usuarios-auth/src/recuperacion-password` (rama `feature/recuperar-password`). Hasta que esa
versión se despliegue en Kubero, el Gateway responde `404 Cannot POST` y la app muestra "Función no disponible".

| Método y ruta | Cuerpo | Respuesta |
|---|---|---|
| `POST /usuarios-auth/auth/recuperar-password` | `{ correo_institucional }` | `202 { mensaje }` exista o no la cuenta. Envía un código de 6 dígitos (15 min). No reenvía antes de 60 s. 503 `PASSWORD_RESET_DELIVERY_FAILED` si el SMTP falla |
| `POST /usuarios-auth/auth/restablecer-password` | `{ correo_institucional, codigo: "123456", password }` | `200 { mensaje }`. 400 `PASSWORD_RESET_CODE_INVALID`, 409 `PASSWORD_RESET_CODE_USED`, 410 `PASSWORD_RESET_CODE_EXPIRED`, 429 `PASSWORD_RESET_TOO_MANY_ATTEMPTS` (5 intentos fallidos bloquean el código), 400 `PASSWORD_RESET_INVALID_REQUEST` (código no numérico o contraseña sin letra/número/8 caracteres) |

Al restablecer, el micro guarda la contraseña con argon2, marca el correo como verificado (activa una cuenta `INACTIVO`)
y revoca todas las sesiones abiertas. Las cuentas `SUSPENDIDO` no reciben código. Solo se guarda el HMAC del código
(firmado con `EMAIL_VERIFICATION_SECRET`); la única variable nueva, `PASSWORD_RESET_TTL_MINUTES`, es opcional.

## Rutas que la app usaba antes y NO existen

`GET /reportes-moderacion/reportes?estado=PENDIENTE_REVISION` (404), `PATCH /reportes/:id/resolver`,
`GET /usuarios-auth/usuarios/suspendidos` (cae en `GET /usuarios/:id`), `PATCH /usuarios-auth/usuarios/:id/reactivar`,
`GET /agendamiento-sesiones/sessions/conflicts` (cae en `GET /sessions/:id`).
