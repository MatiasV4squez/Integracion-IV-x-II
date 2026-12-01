/**
 * Reglas puras de la moderación (rol Administrador): reportes de conducta (RF22, RF23, BR10),
 * suspensión y reactivación de cuentas (RF24, BR09) y sesiones en conflicto (BR18).
 *
 * Los estados y acciones son los que acepta reportes-moderacion (`PATCH /reportes/:id/resolucion`
 * con `estado` = DESESTIMADO | ADVERTIDO | SUSPENDIDO) y agendamiento-sesiones
 * (`PATCH /sessions/:id/resolve-conflict` con `nuevo_estado` y `motivo_resolucion`).
 */
import type { ClosureResult } from '@/domain/sesiones/session';

/** Estados de un reporte en reportes-moderacion. Un reporte nace PENDIENTE y se resuelve una sola vez (BR10). */
export const ESTADOS_REPORTE_LISTA = ['PENDIENTE', 'ADVERTIDO', 'SUSPENDIDO', 'DESESTIMADO'] as const;
export type EstadoReporte = (typeof ESTADOS_REPORTE_LISTA)[number];

/** Qué decide el administrador sobre un reporte (RF23). */
export type AccionReporte = 'DESESTIMAR' | 'ADVERTIR' | 'SUSPENDER';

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
  /** Motivo que escribió el administrador al resolver. */
  comentarioResolucion: string | null;
  /** Si la suspensión ya se revirtió (RF24), cuándo. */
  fechaReactivacion: string | null;
  /** Nombres de ambas partes; los completa el caso de uso desde usuarios-auth. */
  nombreReportador?: string;
  nombreReportado?: string;
};

export const ESTADOS_REPORTE: Record<EstadoReporte, { etiqueta: string; tono: 'warning' | 'neutral' | 'info' | 'danger' }> = {
  PENDIENTE: { etiqueta: 'Pendiente', tono: 'warning' },
  ADVERTIDO: { etiqueta: 'Advertido', tono: 'info' },
  SUSPENDIDO: { etiqueta: 'Suspendido', tono: 'danger' },
  DESESTIMADO: { etiqueta: 'Desestimado', tono: 'neutral' },
};

export const ACCIONES_REPORTE: Record<AccionReporte, { etiqueta: string; resultado: Exclude<EstadoReporte, 'PENDIENTE'>; exigeMotivo: boolean }> = {
  DESESTIMAR: { etiqueta: 'Desestimar', resultado: 'DESESTIMADO', exigeMotivo: false },
  ADVERTIR: { etiqueta: 'Advertir al usuario', resultado: 'ADVERTIDO', exigeMotivo: true },
  SUSPENDER: { etiqueta: 'Suspender cuenta', resultado: 'SUSPENDIDO', exigeMotivo: true },
};

/** reportes-moderacion y agendamiento-sesiones aceptan motivos de hasta 500 caracteres. */
export const COMENTARIO = { MIN: 3, MAX: 500 } as const;

/** Un reporte solo se resuelve una vez (BR10): después de resuelto ya no admite acciones. */
export const estaPendiente = (r: Pick<Reporte, 'estado'>) => r.estado === 'PENDIENTE';

/** Una suspensión sigue vigente mientras no se haya reactivado (el micro solo reactiva una vez). */
export const suspensionVigente = (r: Pick<Reporte, 'estado' | 'fechaReactivacion'>) => r.estado === 'SUSPENDIDO' && !r.fechaReactivacion;

/** Valida la resolución. Advertir y suspender exigen un motivo de 3 a 500 caracteres; desestimar lo admite opcional. */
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

/**
 * Cuenta bloqueada por un administrador (BR09). reportes-moderacion no lista cuentas: se obtienen de los reportes
 * resueltos como SUSPENDIDO sin reactivar, y la reactivación (RF24) se hace sobre ese reporte.
 */
export type CuentaSuspendida = {
  idUsuario: string;
  /** Reporte que originó la suspensión; `PATCH /reportes/:id/reactivacion` usa este ID. */
  idReporte: string;
  nombre: string;
  fechaSuspension: string | null;
  motivo: string | null;
  tituloReporte: string;
};

/** Agrupa los reportes SUSPENDIDO vigentes por usuario: una fila por cuenta, con el reporte más reciente. */
export function cuentasDesdeReportes(reportes: Reporte[]): CuentaSuspendida[] {
  const porUsuario = new Map<string, Reporte>();
  for (const r of reportes) {
    if (!suspensionVigente(r)) continue;
    const actual = porUsuario.get(r.idUsuarioReportado);
    const fecha = (x: Reporte) => x.fechaResolucion ?? x.fechaCreacion;
    if (!actual || fecha(r) > fecha(actual)) porUsuario.set(r.idUsuarioReportado, r);
  }
  return [...porUsuario.values()]
    .map((r) => ({
      idUsuario: r.idUsuarioReportado,
      idReporte: r.idReporte,
      nombre: r.nombreReportado ?? `Usuario #${r.idUsuarioReportado}`,
      fechaSuspension: r.fechaResolucion,
      motivo: r.comentarioResolucion,
      tituloReporte: r.titulo,
    }))
    .sort((a, b) => (b.fechaSuspension ?? '').localeCompare(a.fechaSuspension ?? ''));
}

/** Sesión cuyas declaraciones de cierre no coinciden: queda bloqueada hasta que un administrador decide (BR18). */
export type SesionEnConflicto = {
  idSesion: string;
  idMateria: string;
  materia: string;
  idTutor: string;
  idTutee: string;
  nombreTutor?: string;
  nombreTutee?: string;
  /** Cuándo agendamiento-sesiones detectó el conflicto. */
  fechaConflicto: string;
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

/** agendamiento-sesiones exige `motivo_resolucion` con texto (máx. 500). */
export function validarMotivoConflicto(motivo: string): string | null {
  const texto = motivo.trim();
  if (texto.length < COMENTARIO.MIN) return `Indica el motivo de la decisión (entre ${COMENTARIO.MIN} y ${COMENTARIO.MAX} caracteres).`;
  if (texto.length > COMENTARIO.MAX) return `El motivo puede tener como máximo ${COMENTARIO.MAX} caracteres.`;
  return null;
}

/** Métricas del panel: cuántos reportes hay en cada estado y cuántos conflictos esperan decisión. */
export type ResumenModeracion = {
  reportesPorEstado: Record<EstadoReporte, number>;
  totalReportes: number;
  conflictos: number;
};
