# Matriz de trazabilidad – Studia
## Sprint 3

Esta matriz relaciona los requisitos del Sprint 3 con las funcionalidades implementadas y sus pruebas de validación.

| ID | Requisito | Funcionalidad | Archivo o ubicación | Validación | Estado |
|---|---|---|---|---|---|
| S3-01 | Crear página de ayuda | Centro de Ayuda con instrucciones de uso | src/app/ayuda.tsx | TypeScript y pruebas automatizadas | Implementado |
| S3-02 | Publicar disponibilidad semanal | Selección de días y fecha de término, con publicación múltiple | src/presentation/screens/publicar-disponibilidad-screen.tsx | TypeScript, 130 pruebas aprobadas y prueba funcional de publicación de 5 horarios semanales | Implementado y probado |
| S3-03 | Validar conflictos de horarios | Validación de rango y superposición de bloques | src/domain/disponibilidad/calendar.ts | Pruebas de calendario | Implementado |
| S3-04 | Eliminar varios horarios | Selección múltiple y confirmación de eliminación | src/presentation/screens/publicar-disponibilidad-screen.tsx | TypeScript y pruebas automatizadas | Implementado |
| S3-05 | Proteger horarios reservados | Impedir selección y eliminación de bloques con reservas | src/presentation/screens/publicar-disponibilidad-screen.tsx | Revisión funcional pendiente | Pendiente de validación |
| S3-06 | Crear guía de usuario | Instrucciones de las funciones del Sprint 3 | docs/guia-usuario-sprint-3.md | Verificación de archivo; capturas pendientes | Parcial |
| S3-07 | Revisar accesibilidad y diseño adaptable | Revisión de componentes, etiquetas accesibles y adaptación de pantalla | src/presentation/components/ | TypeScript y 130 pruebas aprobadas; inspección visual pendiente | Parcial |
| S3-08 | Documentar API con OpenAPI | Especificación de endpoints HTTP | docs/openapi.yaml | YAML válido y Redocly lint sin errores | Implementado técnicamente |

## Evidencias de validación

- `npx tsc --noEmit`: ejecutado sin errores.
- `npm test`: 130 pruebas aprobadas, 0 fallidas.
- Centro de Ayuda: visualizado en la aplicación.
- Repetición semanal: prueba funcional exitosa; Studia confirmó la publicación de 5 horarios semanales para Física General.
- Accesibilidad: revisión técnica de componentes y mejora de altura mínima de FilterChip a 44 px.
- Guía de usuario: archivo creado; capturas reales pendientes.
- OpenAPI: versión 3.0.3, YAML válido y validación Redocly sin errores.
- Contratos de respuesta: pendientes de confirmar con los microservicios.

## Pendientes

1. Completar las pruebas visuales de accesibilidad y adaptación a diferentes pantallas.
2. Incorporar capturas reales en la guía de usuario.
3. Confirmar los códigos de respuesta y esquemas OpenAPI con los microservicios.
4. Verificar la protección de horarios reservados mediante pruebas específicas.
5. Relacionar los requisitos originales del proyecto con sus identificadores oficiales, cuando estén disponibles.

---
Documento de seguimiento del Sprint 3 de Studia.

