import type { ACCOUNT_ROLES } from '@/shared/app-config';

export type AccountRole = (typeof ACCOUNT_ROLES)[number];

/** activa: puede iniciar sesión. inactiva: aún no verifica su correo (RF01). suspendida: bloqueada por un Administrador (BR09). */
export type AccountStatus = 'activa' | 'inactiva' | 'suspendida';

export type User = {
  id: string;
  name: string;
  email: string;
  roles: AccountRole[];
  status: AccountStatus;
  career?: string;
};

export type AuthSession = {
  user: User;
  token: string;
  /** Marca de tiempo (ms) de la última actividad; sirve para cerrar la sesión por inactividad (NFR04). */
  lastActivityAt: number;
};

export type AuthErrorCode =
  | 'INVALID_EMAIL_DOMAIN'
  | 'INVALID_CREDENTIALS'
  | 'ACCOUNT_SUSPENDED'
  | 'ACCOUNT_INACTIVE'
  | 'EMAIL_TAKEN'
  | 'NOT_FOUND'
  | 'NO_SESSION'
  | 'SESSION_EXPIRED'
  | 'INVALID_DATA'
  | 'NETWORK_ERROR'
  | 'SERVER_ERROR'
  | 'TOKEN_INVALID'
  | 'TOKEN_USED'
  | 'TOKEN_EXPIRED'
  /** El microservicio no expone el endpoint (404 "Cannot POST ..." del Gateway): la función no está habilitada en el servidor. */
  | 'FEATURE_UNAVAILABLE'
  /** Demasiados intentos seguidos (429). */
  | 'RATE_LIMITED';

/** Resultado de un servicio: nunca lanza por errores esperados, así la UI siempre puede mostrar un mensaje. */
export type ServiceResult<T> = { ok: true; data: T } | { ok: false; error: AuthErrorCode; message: string };

/**
 * Cuenta recién creada. Con backend, usuarios-auth genera el enlace de verificación al registrar:
 * `verificationLinkSent` es false si no pudo entregarlo (hay que pedir uno nuevo con el reenvío).
 */
export type RegisteredUser = User & { verificationLinkSent?: boolean };

export type LoginInput = { email: string; password: string };
export type RegisterInput = { name: string; email: string; password: string };

/** ¿La cuenta tiene el rol Tutor? */
export const isTutor = (user: Pick<User, 'roles'> | null) => !!user?.roles.includes('tutor');
