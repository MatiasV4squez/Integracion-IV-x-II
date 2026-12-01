/**
 * Textos que leen los lectores de pantalla (TalkBack / VoiceOver / lector web) en los componentes
 * compartidos. Funciones puras: se prueban sin React y garantizan que se anuncie lo mismo que se ve,
 * sin códigos internos (p. ej. "pendiente_cierre") ni emojis decorativos.
 */
import type { Material, Session } from '@/domain/sesiones/session';
import type { Tutoria } from '@/application/ports/repositories';
import { STATUS_META } from '@/presentation/constants/session-status';
import { statusLabel as tutoriaStatusLabel } from '@/presentation/constants/tutorias';
import { RATING } from '@/shared/app-config';
import { formatDate, formatTimeRange, plural } from '@/shared/format';
import type { Tone } from '@/presentation/constants/tones';

/** Une partes con coma, saltando las vacías. */
const join = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(', ');

export const statusA11yLabel = (label: string) => `Estado: ${label}`;

/** Tarjeta de sesión: materia, contraparte, fecha, horario, estado y calificación propia. */
export function sessionCardA11yLabel(session: Session): string {
  const iAmTutee = session.myRole === 'tutee';
  const counterpart = iAmTutee ? session.tutor.name : session.tutee.name;
  return join(
    `Sesión de ${session.subject.name}`,
    `${iAmTutee ? 'tutor' : 'tutee'} ${counterpart}`,
    formatDate(session.startsAt),
    formatTimeRange(session.startsAt, session.endsAt),
    statusA11yLabel(STATUS_META[session.status].label),
    session.status === 'completada' && (session.myRating ? `tu calificación ${ratingA11yLabel(session.myRating)}` : 'sin calificar'),
    session.materials.length > 0 && plural(session.materials.length, 'material', 'materiales'),
  );
}

export function tutoriaCardA11yLabel(t: Tutoria): string {
  return join(`Tutoría con ${t.studentName}`, t.subject, t.date, t.time, t.modality, statusA11yLabel(tutoriaStatusLabel(t.status)));
}

const MATERIAL_KIND: Record<Material['kind'], string> = { guia: 'Guía', ejercicios: 'Ejercicios', apuntes: 'Apuntes' };

export function materialA11yLabel(m: Material): string {
  return join(`${MATERIAL_KIND[m.kind]}: ${m.title}`, m.meta, `subido por ${m.uploadedBy}`);
}

/** "4 de 5 estrellas" (o "Sin calificación" si el valor no es válido). */
export function ratingA11yLabel(value: number): string {
  if (!Number.isInteger(value) || value < RATING.MIN || value > RATING.MAX) return 'Sin calificación';
  return `${value} de ${RATING.MAX} estrellas`;
}

/** Cada estrella seleccionable: "Calificar con 3 estrellas". */
export const starA11yLabel = (n: number) => `Calificar con ${n} ${n === 1 ? 'estrella' : 'estrellas'}`;

export function capacityA11yLabel(enrolled: number, capacity: number): string {
  return enrolled >= capacity ? `Cupos completos, ${enrolled} de ${capacity}` : `${enrolled} de ${capacity} cupos ocupados`;
}

/** Nombre del campo: la etiqueta visible o, si no hay, el placeholder. */
export const fieldA11yLabel = (label?: string, placeholder?: string) => label ?? placeholder;

/** Botón del ojo en los campos de contraseña: dice lo que hará al tocarlo. */
export const passwordToggleA11yLabel = (visible: boolean) => (visible ? 'Ocultar contraseña' : 'Mostrar contraseña');

/** Indicación del campo: el error de validación, para que se lea al enfocarlo. */
export const fieldA11yHint = (error?: string) => (error ? `Error: ${error}` : undefined);

const TONE_PREFIX: Record<Tone, string> = {
  info: 'Información',
  warning: 'Advertencia',
  danger: 'Error',
  success: 'Listo',
  alert: 'Aviso',
  neutral: '',
};

/** Aviso: el tipo (que en pantalla solo se ve por el color y el emoji), el título y el mensaje. */
export function noticeA11yLabel(tone: Tone, message: string, title?: string): string {
  return join(TONE_PREFIX[tone], title, message);
}
