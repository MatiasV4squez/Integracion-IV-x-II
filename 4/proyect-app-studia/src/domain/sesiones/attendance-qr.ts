/**
 * QR de asistencia: contenido que se codifica, lectura del que escanea la otra persona y registro de la
 * asistencia. Lógica pura (sin React ni cámara) para poder probarla con `npm test`.
 *
 * Formato: `STUDIA-ASISTENCIA|1|<idSesion>|<rol de quien muestra el QR>|<verificador>`.
 * El verificador solo detecta QR dañados o ajenos a la app; no es una firma. Cuando agendamiento-sesiones
 * valide la asistencia, el backend debe emitir un token firmado y este módulo pasará a transportarlo.
 */
import type { UserRole } from './session';
import { checkIn, counterpartCheckIn, type FlowResult, type FlowState } from './session-machine';

const PREFIX = 'STUDIA-ASISTENCIA';
const VERSION = '1';

function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function checksum(sessionId: string, role: UserRole): string {
  return hash(`${PREFIX}|${VERSION}|${sessionId}|${role}`).toString(36).toUpperCase();
}

/** Código de sesión visible bajo el QR, estable para una misma sesión. */
export function sessionCode(sessionId: string, year = 2026): string {
  return `STD-${year}-${sessionId.toUpperCase()}-${hash(sessionId).toString(16).toUpperCase().slice(0, 5)}`;
}

/** Texto que se codifica en el QR que muestra `role` (el usuario actual) para la sesión `sessionId`. */
export function buildAttendancePayload(sessionId: string, role: UserRole): string {
  return [PREFIX, VERSION, encodeURIComponent(sessionId), role, checksum(sessionId, role)].join('|');
}

export type AttendanceQr = { sessionId: string; role: UserRole };

/** Interpreta el texto leído por la cámara. Devuelve null si no es un QR de asistencia válido. */
export function parseAttendancePayload(raw: string): AttendanceQr | null {
  const parts = raw.trim().split('|');
  if (parts.length !== 5) return null;
  const [prefix, version, encodedId, role, check] = parts;
  if (prefix !== PREFIX || version !== VERSION) return null;
  if (role !== 'tutor' && role !== 'tutee') return null;
  let sessionId: string;
  try {
    sessionId = decodeURIComponent(encodedId);
  } catch {
    return null;
  }
  if (!sessionId || check !== checksum(sessionId, role)) return null;
  return { sessionId, role };
}

const fail = (error: string): FlowResult => ({ ok: false, error });

/**
 * El usuario escaneó el QR de la contraparte: eso prueba que ambos están juntos, así que se registra la
 * asistencia de los dos (la propia y la de la contraparte). Aplica las mismas reglas que `checkIn`
 * (sesión confirmada y ventana de check-in abierta).
 */
export function scanCounterpartQr(state: FlowState, id: string, raw: string): FlowResult {
  const scanned = parseAttendancePayload(raw);
  if (!scanned) return fail('Ese código no es un QR de asistencia de Studia.');

  const session = state.sessions.find((s) => s.id === id);
  if (!session) return fail('Sesión no encontrada.');
  if (scanned.sessionId !== id) return fail('Ese QR es de otra sesión.');
  if (scanned.role === session.myRole) return fail('Ese es tu propio QR: escanea el de la otra persona.');
  if (session.status !== 'confirmada') return fail('Solo se registra asistencia en sesiones confirmadas.');
  if (session.attendance?.mine && session.attendance?.theirs) return fail('La asistencia de ambos ya estaba registrada.');

  let current = state;
  let last: FlowResult | null = null;
  if (!session.attendance?.mine) {
    last = checkIn(current, id);
    if (!last.ok) return last;
    current = last.state;
  }
  if (!session.attendance?.theirs) {
    last = counterpartCheckIn(current, id);
    if (!last.ok) return last;
  }
  return last ?? fail('No había nada que registrar.');
}
