/**
 * Reglas puras de la moderación (rol Administrador): reportes de conducta (RF22, RF23, BR10),
 * suspensión y reactivación de cuentas (RF24, BR09) y sesiones en conflicto (BR18).
 */
import type { ClosureResult } from '@/domain/sesiones/session';

export type EstadoReporte = 'PENDIENTE_REVISION' | 'DESESTIMADO' | 'USUARIO_MARCADO' | 'CUENTA_SUSPENDIDA';

/** Qué decide el administrador sobre un reporte (RF23). */
export type AccionReporte = 'DESESTIMAR' | 'MARCAR' | 'SUSPENDER';

/** Reporte de conducta abusiva asociado a una sesión (BR10). Los IDs BIGINT viajan como texto. */
export type Reporte = {
  idReporte: string;
  idSesion: string;
  idReportador: string;
  idUsuarioReportado: string;
  titulo: string;
  descripcion: string;
  estado: EstadoReporte;
  fechaCreacion: string;
  fechaResolucion: string | null;
  idAdministrador: string | null;
  comentarioResolucion: string | null;
  /** Nombres, si el adaptador ya los conoce (la demo). Con backend los completa el caso de uso desde usuarios-auth. */
  nombreReportador?: string;
  nombreReportado?: string;
};

export const ESTADOS_REPORTE: Record<EstadoReporte, { etiqueta: string; tono: 'warning' | 'neutral' | 'info' | 'danger' }> = {
  PENDIENTE_REVISION: { etiqueta: 'Pendiente de revisión', tono: 'warning' },
  DESESTIMADO: { etiqueta: 'Desestimado', tono: 'neutral' },
  USUARIO_MARCADO: { etiqueta: 'Usuario marcado', tono: 'info' },
  CUENTA_SUSPENDIDA: { etiqueta: 'Cuenta suspendida', tono: 'danger' },
};

export const ACCIONES_REPORTE: Record<AccionReporte, { etiqueta: string; resultado: EstadoReporte; exigeMotivo: boolean }> = {
  DESESTIMAR: { etiqueta: 'Desestimar', resultado: 'DESESTIMADO', exigeMotivo: false },
  MARCAR: { etiqueta: 'Marcar al usuario', resultado: 'USUARIO_MARCADO', exigeMotivo: true },
  SUSPENDER: { etiqueta: 'Suspender cuenta', resultado: 'CUENTA_SUSPENDIDA', exigeMotivo: true },
};

export const COMENTARIO = { MIN: 3, MAX: 500 } as const;

/** Un reporte solo se resuelve una vez (BR10): después de resuelto ya no admite acciones. */
export const estaPendiente = (r: Pick<Reporte, 'estado'>) => r.estado === 'PENDIENTE_REVISION';

/** Valida la resolución. Marcar y suspender exigen un motivo de 3 a 500 caracteres; desestimar lo admite opcional. */
export function validarResolucion(accion: AccionReporte, comentario: string): string | null {
  const texto = comentario.trim();
  if (texto.length > COMENTARIO.MAX) return `El comentario puede tener como máximo ${COMENTARIO.MAX} caracteres.`;
  if (ACCIONES_REPORTE[accion].exigeMotivo && texto.length < COMENTARIO.MIN) {
    return `Indica el motivo (entre ${COMENTARIO.MIN} y ${COMENTARIO.MAX} caracteres).`;
  }
  if (!ACCIONES_REPORTE[accion].exigeMotivo && texto.length > 0 && texto.length < COMENTARIO.MIN) {
    return `El comentario debe tener al menos ${COMENTARIO.MIN} caracteres, o dejarse vacío.`;
  }
  return null;
}

/** Cuenta bloqueada por un administrador (BR09): no puede iniciar sesión ni operar hasta reactivarla (RF24). */
export type CuentaSuspendida = {
  idUsuario: string;
  nombre: string;
  correo: string;
  fechaSuspension: string | null;
  motivo: string | null;
};

/** Sesión cuyas declaraciones de cierre no coinciden: queda bloqueada hasta que un administrador decide (BR18). */
export type SesionEnConflicto = {
  idSesion: string;
  materia: string;
  idTutor: string;
  idTutee: string;
  nombreTutor?: string;
  nombreTutee?: string;
  inicio: string;
  declaracionTutor: ClosureResult | null;
  declaracionTutee: ClosureResult | null;
};

export const RESULTADOS_CONFLICTO: { valor: ClosureResult; etiqueta: string }[] = [
  { valor: 'completada', etiqueta: 'Completada' },
  { valor: 'no_realizada', etiqueta: 'No realizada' },
  { valor: 'inasistencia', etiqueta: 'Inasistencia' },
];

export const ETIQUETA_RESULTADO: Record<ClosureResult, string> = {
  completada: 'Completada',
  no_realizada: 'No realizada',
  inasistencia: 'Inasistencia',
};
