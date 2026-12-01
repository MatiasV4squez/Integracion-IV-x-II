/**
 * Puertos de datos de la aplicación. Cada uno tiene un adaptador HTTP (API Gateway) y, cuando la demo
 * lo necesita, uno con datos de ejemplo. La raíz de composición (`src/di`) elige cuál usar.
 */
import type { Perfil } from '@/domain/auth/perfil';
import type { User } from '@/domain/auth/auth';
import type { Materia } from '@/domain/catalogo/materia';
import type { AccionReporte, EstadoReporte, Reporte, SesionEnConflicto } from '@/domain/moderacion/moderacion';
import type { ReputacionTutor } from '@/domain/moderacion/revision-tutores';
import type { Certificado, Postulacion } from '@/domain/postulaciones/postulacion';
import type { ClosureResult, MyAvailabilityBlock, Session, SolicitudInput, Tutor } from '@/domain/sesiones/session';
import type { SessionAction } from '@/domain/sesiones/session-machine';
import type { Page } from '@/shared/pagination';

export interface CatalogoRepository {
  listar(signal?: AbortSignal): Promise<Materia[]>;
}

export interface TutoresRepository {
  /** Tutores (con horarios disponibles) que enseñan una materia, paginados. */
  buscarPorMateria(params: { subjectCode: string; page: number; pageSize: number }, signal?: AbortSignal): Promise<Page<Tutor>>;
  /** Perfil público de un tutor. */
  obtener(id: string, signal?: AbortSignal): Promise<Tutor>;
}

export interface SesionesRepository {
  /** Todas las sesiones del usuario (como estudiante y como tutor). */
  listar(signal?: AbortSignal): Promise<Session[]>;
  /**
   * Detalle de una sesión (datos del encuentro, declaraciones y calificaciones) con las acciones que
   * el backend permite al usuario actual. "reportar" lo decide la app (es de reportes-moderacion).
   */
  detalle(id: string, signal?: AbortSignal): Promise<SesionDetalle>;
  solicitar(input: SolicitudInput): Promise<Session>;
  responder(id: string, accept: boolean): Promise<void>;
  cancelar(id: string): Promise<void>;
  declarar(session: Session, result: ClosureResult): Promise<void>;
  calificar(id: string, puntuacion: number): Promise<void>;
  reportar(session: Session, reason: string, description: string): Promise<void>;
}

/** Sesión con las acciones que el servidor habilita (sin 'reportar'). */
export type SesionDetalle = { session: Session; actions: SessionAction[] };

/** Bloque con día y horas locales de Chile ("YYYY-MM-DD", "HH:MM"). */
export type BloqueHorario = { dia: string; horaInicio: string; horaFin: string };

export interface DisponibilidadRepository {
  misBloques(signal?: AbortSignal): Promise<MyAvailabilityBlock[]>;
  publicar(bloque: BloqueHorario): Promise<void>;
  actualizar(id: string, bloque: BloqueHorario): Promise<void>;
  desactivar(id: string): Promise<void>;
}

export interface PerfilRepository {
  obtener(user: User, signal?: AbortSignal): Promise<Perfil>;
}

export interface PostulacionesRepository {
  mias(signal?: AbortSignal): Promise<Postulacion[]>;
  postular(idMateria: string, certificado: Certificado): Promise<Postulacion>;
  pendientes(signal?: AbortSignal): Promise<Postulacion[]>;
  aprobar(id: string, notaAcreditada: number): Promise<Postulacion>;
  rechazar(id: string, motivoRechazo: string): Promise<Postulacion>;
  reintentarRol(id: string): Promise<Postulacion>;
  /** Descarga el certificado y lo entrega al usuario (ver o guardar). */
  descargarCertificado(postulacion: Postulacion): Promise<void>;
}

/** Datos públicos de otros usuarios (nombre, carrera, semestre, biografía). */
export type DatosPublicos = { id: string; nombre: string; carrera: string | null; semestre_actual: number | null; biografia: string | null };

export interface UsuariosRepository {
  /** Nunca falla: si el servicio no responde, devuelve un mapa vacío y se muestran IDs. */
  datosPublicos(ids: string[], signal?: AbortSignal): Promise<Map<string, DatosPublicos>>;
}

export type TutoriaStatus = 'confirmada' | 'pendiente' | 'completada' | 'cancelada';

/** Tarjeta de "Mis tutorías" (pantalla de demostración de la vista de Tutor, sin backend todavía). */
export type Tutoria = {
  id: string;
  studentName: string;
  subject: string;
  date: string;
  time: string;
  modality: 'Presencial' | 'Virtual';
  location: string;
  status: TutoriaStatus;
  notes: string;
};

export interface MisTutoriasRepository {
  listar(signal?: AbortSignal): Promise<Tutoria[]>;
}

/**
 * Moderación del rol Administrador. Contrato real del API Gateway:
 * - reportes-moderacion: `GET /reportes/admin` (reportes paginados + `conflictos_sesion`),
 *   `PATCH /reportes/:id/resolucion` y `PATCH /reportes/:id/reactivacion`.
 * - agendamiento-sesiones: `PATCH /sessions/:id/resolve-conflict`.
 * Solo responden a cuentas con rol ADMINISTRADOR (403 en otro caso).
 */
export type PaginaReportes = { reportes: Reporte[]; pagina: number; totalPaginas: number; total: number };

export interface ModeracionRepository {
  /** Reportes (del más nuevo al más antiguo), opcionalmente filtrados por estado. Máximo 100 por página. */
  reportes(filtro: { estado?: EstadoReporte; pagina?: number; limite?: number }, signal?: AbortSignal): Promise<PaginaReportes>;
  /** Desestima, advierte al usuario reportado o suspende su cuenta (RF23). Un reporte se resuelve una sola vez (BR10). */
  resolverReporte(idReporte: string, accion: AccionReporte, comentario: string): Promise<Reporte>;
  /** Revierte la suspensión originada por ese reporte y reactiva la cuenta (RF24). */
  reactivarSuspension(idReporte: string): Promise<Reporte>;
  /** Sesiones con conflicto detectado y aún sin resolver (BR18). */
  conflictos(signal?: AbortSignal): Promise<SesionEnConflicto[]>;
  /** Fija el resultado final de una sesión en conflicto (BR18). */
  resolverConflicto(idSesion: string, resultado: ClosureResult, motivo: string): Promise<void>;
}

/** Reputación de tutores en materias-tutores (para detectar a los que quedaron EN_REVISION). */
export interface ReputacionRepository {
  /** IDs de los tutores habilitados (vigentes) en una materia, recorriendo todas las páginas. */
  tutoresDeMateria(idMateria: string, signal?: AbortSignal): Promise<string[]>;
  reputacion(idTutor: string, signal?: AbortSignal): Promise<ReputacionTutor>;
}
