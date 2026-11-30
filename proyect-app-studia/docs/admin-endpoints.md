# Endpoints de moderación del administrador (SUPUESTOS)

En la rama `App` no existía un contrato publicado para estos endpoints (solo `POST /reportes-moderacion/reportes`,
que ya usa la app). Las pantallas de administración se construyeron contra los endpoints de abajo, **inventados siguiendo
el estilo de los otros micros**. Cada equipo debe confirmarlos o decir qué cambia. Todo está aislado en
`src/infrastructure/http/moderacion-api.ts` (objeto `RUTAS` y funciones `aReporte`, `aCuenta`): si algo difiere, solo se
edita ese archivo. Los endpoints de recuperación de contraseña viven en `src/infrastructure/http/usuarios-auth-api.ts`.

Todas las rutas pasan por el API Gateway, con `Authorization: Bearer <JWT>` y solo deben responder a cuentas con rol
administrador (403 en otro caso).

## reportes-moderacion

| Método y ruta | Qué hace | Cuerpo / query | Respuesta (snake_case) |
|---|---|---|---|
| `GET /reportes-moderacion/reportes?estado=PENDIENTE_REVISION` | Reportes pendientes de revisión (RF23) | query `estado` | `[{ id_reporte, id_sesion, id_reportador, id_usuario_reportado, titulo, descripcion, estado, fecha_creacion, fecha_resolucion?, id_administrador?, comentario_resolucion? }]` |
| `PATCH /reportes-moderacion/reportes/:id/resolver` | Desestima, marca al usuario o suspende su cuenta | `{ accion: "DESESTIMAR" \| "MARCAR" \| "SUSPENDER", comentario?: string }` | el reporte actualizado, con `estado` = `DESESTIMADO` \| `USUARIO_MARCADO` \| `CUENTA_SUSPENDIDA` |

Reglas que la app da por hechas: un reporte solo se resuelve una vez (BR10; el micro debería responder 409 si ya estaba
resuelto) y `SUSPENDER` también suspende la cuenta del reportado y revoca su token (BR09).
`estado` toma los valores `PENDIENTE_REVISION`, `DESESTIMADO`, `USUARIO_MARCADO` y `CUENTA_SUSPENDIDA`.

## usuarios-auth

| Método y ruta | Qué hace | Respuesta |
|---|---|---|
| `GET /usuarios-auth/usuarios/suspendidos` | Cuentas suspendidas (RF24) | `[{ id_usuario, nombre, correo_institucional, fecha_suspension?, motivo? }]` |
| `PATCH /usuarios-auth/usuarios/:id/reactivar` | Reactiva una cuenta suspendida | 204 o la cuenta |
| `POST /usuarios-auth/auth/recuperar-password` | Envía el código de recuperación al correo | `{ correo_institucional }` → `{ mensaje }`. Debe responder igual exista o no la cuenta |
| `POST /usuarios-auth/auth/restablecer-password` | Cambia la contraseña con el token del correo | `{ token, password }`. 400 token inválido, 409 ya usado, 410 vencido |

## agendamiento-sesiones

| Método y ruta | Qué hace | Cuerpo | Respuesta |
|---|---|---|---|
| `GET /agendamiento-sesiones/sessions/conflicts` | Sesiones en estado `EN_CONFLICTO` (BR18) | — | `[{ id_sesion, id_materia, id_tutor, id_tutee, inicio, declaraciones: [{ id_usuario, resultado_declarado }] }]` |
| `PATCH /agendamiento-sesiones/sessions/:id/resolve-conflict` | Fija el resultado final de la sesión | `{ resultado_final: "COMPLETADA" \| "NO_REALIZADA" \| "INASISTENCIA" }` | 204 o la sesión |

El detalle de una sesión ya expone `acciones_disponibles.resolver_conflicto` (lo usa `sesiones-api.ts`), lo que sugiere que
el micro ya contempla esta acción: el nombre real de la ruta es lo que hay que confirmar.
