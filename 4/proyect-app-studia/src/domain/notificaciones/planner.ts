/**
 * Qué avisos corresponden según las sesiones del usuario: recordatorios y cambios de estado. Lógica pura (sin Expo ni React): la app solo
 * entrega los avisos que este módulo decide, y aquí se prueba con `npm test`.
 */
import type { Session, SessionStatus } from '@/domain/sesiones/session';
import { requestExpiresAt } from '@/domain/sesiones/session-machine';
import { formatDateTime, formatTime } from '@/shared/format';

/** Cuánto antes del inicio se recuerda una tutoría confirmada (un aviso, no una cuenta regresiva). */
export const REMINDER_LEAD_MINUTES = 60;

/** Cuánto antes de que expire una solicitud pendiente (BR03) se le avisa al tutor que aún no responde (RF18). */
export const EXPIRY_WARNING_LEAD_HOURS = 3;

export const REMINDER_PREFIX = 'recordatorio:';
export const reminderKey = (sessionId: string) => `${REMINDER_PREFIX}${sessionId}`;
export const expiryWarningKey = (sessionId: string) => `${REMINDER_PREFIX}vence:${sessionId}`;

/** Un aviso: sin `at` se muestra de inmediato; con `at` (ISO) queda programado. `soft` = sin sonido ni urgencia. */
export type NotificationIntent = {
  key: string;
  sessionId: string;
  /** Pantalla que se abre al tocar el aviso cuando no es de una sesión (por ejemplo, las del administrador). */
  ruta?: string;
  title: string;
  body: string;
  at?: string;
  soft?: boolean;
};

/** Último estado conocido de cada sesión, para detectar cambios entre una carga y la siguiente. */
export type StatusSnapshot = Record<string, SessionStatus>;

export function snapshotStatuses(sessions: Session[]): StatusSnapshot {
  return Object.fromEntries(sessions.map((s) => [s.id, s.status]));
}

const otherPerson = (s: Session) => (s.myRole === 'tutee' ? s.tutor.name : s.tutee.name);

const CLOSED_LABEL: Partial<Record<SessionStatus, string>> = {
  completada: 'se realizó',
  no_realizada: 'no se realizó',
  inasistencia: 'terminó con inasistencia',
};

/** Aviso al tutor, poco antes de que venza (BR03), de cada solicitud pendiente que aún no responde. */
function planExpiryWarnings(sessions: Session[], nowMs: number): NotificationIntent[] {
  return sessions.flatMap((s) => {
    if (s.status !== 'pendiente' || s.myRole !== 'tutor') return [];
    const expiresMs = Date.parse(requestExpiresAt(s.createdAt));
    const at = expiresMs - EXPIRY_WARNING_LEAD_HOURS * 3_600_000;
    if (!(at > nowMs)) return [];
    return [
      {
        key: expiryWarningKey(s.id),
        sessionId: s.id,
        at: new Date(at).toISOString(),
        title: 'Solicitud por vencer',
        body: `${s.tutee.name} espera tu respuesta sobre ${s.subject.name}. La solicitud vence pronto.`,
      },
    ];
  });
}

/** Recordatorios programados: de cada tutoría confirmada que todavía no empieza y de cada solicitud por vencer. */
export function planReminders(sessions: Session[], nowMs: number): NotificationIntent[] {
  return [...planSessionReminders(sessions, nowMs), ...planExpiryWarnings(sessions, nowMs)];
}

/** Recordatorio discreto de cada tutoría confirmada que todavía no empieza. */
function planSessionReminders(sessions: Session[], nowMs: number): NotificationIntent[] {
  return sessions.flatMap((s) => {
    if (s.status !== 'confirmada') return [];
    const at = Date.parse(s.startsAt) - REMINDER_LEAD_MINUTES * 60_000;
    if (!(at > nowMs)) return [];
    return [
      {
        key: reminderKey(s.id),
        sessionId: s.id,
        at: new Date(at).toISOString(),
        soft: true,
        title: 'Recordatorio de tutoría',
        body: `${s.subject.name} con ${otherPerson(s)} a las ${formatTime(s.startsAt)}${s.place ? ` · ${s.place}` : ''}`,
      },
    ];
  });
}

/** Avisos inmediatos por los cambios de estado entre `before` y el estado actual de `sessions`. */
export function planStatusChanges(before: StatusSnapshot, sessions: Session[]): NotificationIntent[] {
  const out: NotificationIntent[] = [];
  const push = (s: Session, title: string, body: string) =>
    out.push({ key: `evento:${s.id}:${s.status}`, sessionId: s.id, title, body });

  for (const s of sessions) {
    const prev = before[s.id];
    const subject = s.subject.name;

    if (prev === undefined) {
      if (s.status === 'pendiente' && s.myRole === 'tutor') {
        push(s, 'Nueva solicitud de tutoría', `${s.tutee.name} pidió una tutoría de ${subject}. Respóndela antes de que expire.`);
      }
      continue;
    }
    if (prev === s.status) continue;

    switch (s.status) {
      case 'confirmada':
        if (s.myRole === 'tutee') push(s, 'Tutoría confirmada', `${s.tutor.name} confirmó tu tutoría de ${subject} para el ${formatDateTime(s.startsAt)}.`);
        break;
      case 'rechazada':
        if (s.myRole === 'tutee') push(s, 'Solicitud rechazada', `${s.tutor.name} no pudo tomar tu tutoría de ${subject}.`);
        break;
      case 'expirada':
        push(s, 'Solicitud expirada', `La solicitud de ${subject} venció sin respuesta.`);
        break;
      case 'cancelada':
        // Quien retira su propia solicitud pendiente ya lo sabe: solo se avisa a la otra parte.
        if (prev === 'pendiente' && s.myRole === 'tutee') break;
        push(s, 'Sesión cancelada', `La tutoría de ${subject} con ${otherPerson(s)} fue cancelada.`);
        break;
      case 'pendiente_cierre':
        push(s, 'Declara el resultado', `La tutoría de ${subject} terminó. Cuéntanos cómo resultó para cerrarla.`);
        break;
      case 'en_conflicto':
        push(s, 'Sesión en revisión', `Las declaraciones de ${subject} no coinciden: un administrador la revisará.`);
        break;
      case 'completada':
      case 'no_realizada':
      case 'inasistencia':
        push(
          s,
          'Sesión cerrada',
          `La tutoría de ${subject} ${CLOSED_LABEL[s.status]}.` + (s.status === 'completada' && s.myRating === undefined ? ' Ya puedes calificarla.' : ''),
        );
        break;
      default:
        break;
    }
  }
  return out;
}

/** Aviso guardado por reportes-moderacion para el usuario (`GET /reportes-moderacion/notificaciones`). */
export type AvisoServidor = { id: string; tipo: string; mensaje: string; creadoEn: string };

export const SERVER_PREFIX = 'servidor:';

const TITULO_AVISO: Record<string, string> = {
  CONFLICTO_DETECTADO: 'Sesión en revisión',
  CONFLICTO_RESUELTO: 'Conflicto resuelto',
};

/** Notificacion.id es un entero autoincremental (Int en Prisma). */
const idNumerico = (id: string) => (/^\d+$/.test(id) ? Number(id) : -1);

/**
 * Avisos del servidor que aún no se mostraron. La primera vez (`ultimoVisto` null) solo se fija el punto de
 * partida: no se inunda al usuario con el historial. Devuelve los avisos (del más antiguo al más nuevo) y el
 * nuevo último ID visto.
 */
export function planAvisosServidor(avisos: AvisoServidor[], ultimoVisto: string | null): { avisos: NotificationIntent[]; ultimo: string | null } {
  const ordenados = [...avisos].sort((a, b) => (idNumerico(a.id) < idNumerico(b.id) ? -1 : 1));
  const maximo = ordenados.at(-1)?.id ?? ultimoVisto;
  if (ultimoVisto === null) return { avisos: [], ultimo: maximo };
  const desde = idNumerico(ultimoVisto);
  return {
    avisos: ordenados
      .filter((a) => idNumerico(a.id) > desde)
      .map((a) => ({ key: `${SERVER_PREFIX}${a.id}`, sessionId: '', title: TITULO_AVISO[a.tipo] ?? 'Aviso de Studia', body: a.mensaje })),
    ultimo: maximo !== null && idNumerico(maximo) > desde ? maximo : ultimoVisto,
  };
}
