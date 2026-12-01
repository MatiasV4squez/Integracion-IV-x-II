import type { AuthGateway } from '@/application/ports/auth-gateway';
import type { AuthErrorCode } from '@/domain/auth/auth';
import { AppError, esRutaInexistente } from '@/shared/errors';

import * as authApi from './usuarios-auth-api';

const fail = (error: AuthErrorCode, message: string) => ({ ok: false as const, error, message });

/** Traduce un error del API Gateway / usuarios-auth a un resultado con mensaje para la pantalla. */
function toFailure(error: unknown, byStatus: Partial<Record<number, AuthErrorCode>> = {}) {
  if (!(error instanceof AppError)) return fail('SERVER_ERROR', 'Ocurrió un error inesperado. Intenta de nuevo.');
  if (error.status === 0) return fail('NETWORK_ERROR', error.message);
  const code: AuthErrorCode | undefined =
    {
      AUTH_INVALID_CREDENTIALS: 'INVALID_CREDENTIALS' as const,
      AUTH_ACCOUNT_SUSPENDED: 'ACCOUNT_SUSPENDED' as const,
      AUTH_ACCOUNT_INACTIVE: 'ACCOUNT_INACTIVE' as const,
      // Desde que usuarios-auth exige verificar el correo antes de iniciar sesión.
      AUTH_EMAIL_NOT_VERIFIED: 'ACCOUNT_INACTIVE' as const,
    }[error.code ?? ''] ?? byStatus[error.status];
  if (code) return fail(code, error.message);
  if (error.status >= 500) return fail('SERVER_ERROR', 'El servidor no está disponible en este momento. Intenta más tarde.');
  return fail('INVALID_DATA', error.message);
}

const RECUPERACION_NO_DISPONIBLE =
  'La recuperación de contraseña todavía no está habilitada en el servidor de Studia (usuarios-auth). Pide a un administrador que restablezca tu acceso.';

/** Errores comunes de la recuperación de contraseña: ruta inexistente o demasiados intentos. */
/** Códigos de usuarios-auth (`recuperacion-password`) → código de la app. Se traduce por código, no por estado:
 * un 400 puede ser "código incorrecto" o "datos inválidos" (p. ej. contraseña sin número). */
const CODIGOS_RECUPERACION: Record<string, AuthErrorCode> = {
  PASSWORD_RESET_CODE_INVALID: 'TOKEN_INVALID',
  PASSWORD_RESET_CODE_USED: 'TOKEN_USED',
  PASSWORD_RESET_CODE_EXPIRED: 'TOKEN_EXPIRED',
  PASSWORD_RESET_TOO_MANY_ATTEMPTS: 'RATE_LIMITED',
  PASSWORD_RESET_INVALID_REQUEST: 'INVALID_DATA',
  PASSWORD_RESET_DELIVERY_FAILED: 'SERVER_ERROR',
};

function fallaRecuperacion(error: unknown) {
  if (esRutaInexistente(error)) return fail('FEATURE_UNAVAILABLE', RECUPERACION_NO_DISPONIBLE);
  if (error instanceof AppError) {
    const code = error.code ? CODIGOS_RECUPERACION[error.code] : undefined;
    if (code) return fail(code, error.message);
    if (error.status === 429) return fail('RATE_LIMITED', 'Hiciste demasiados intentos seguidos. Espera unos minutos y vuelve a intentarlo.');
  }
  return toFailure(error);
}

/**
 * Autenticación real contra usuarios-auth a través del API Gateway (NFR25). Implementa la misma
 * interfaz que `createMockAuthGateway`, así el servicio, el estado y las pantallas no cambian.
 */
export function createHttpAuthGateway(): AuthGateway {
  return {
    async login(email, password) {
      try {
        const res = await authApi.login(email, password);
        return { ok: true, data: { user: authApi.aUser(res.usuario), token: res.access_token } };
      } catch (error) {
        return toFailure(error, { 401: 'INVALID_CREDENTIALS' });
      }
    },

    async register(input) {
      try {
        const res = await authApi.registrar(input.name.trim(), input.email, input.password);
        const user = authApi.aUser({ id_usuario: res.id, nombre: res.nombre, correo_institucional: res.correo, estado_cuenta: res.estado, roles: ['ESTUDIANTE'] });
        // El micro ya envió el enlace al registrar; solo si no pudo hay que reenviarlo.
        return { ok: true, data: { ...user, verificationLinkSent: res.verificacion !== 'PENDIENTE_ENVIO' } };
      } catch (error) {
        return toFailure(error, { 409: 'EMAIL_TAKEN' });
      }
    },

    /**
     * usuarios-auth verifica el correo con el token que llega en el enlace (no desde la app), así que
     * aquí solo se reenvía ese enlace.
     */
    async verifyEmail() {
      return fail('NOT_FOUND', 'Abre el enlace que te enviamos al correo para verificar tu cuenta.');
    },

    async resendVerification(email) {
      try {
        await authApi.reenviarVerificacion(email);
        return { ok: true, data: null };
      } catch (error) {
        return toFailure(error);
      }
    },

    /** POST /auth/verificar-correo: 400 token inválido, 409 ya usado o correo ya verificado, 410 vencido. */
    async confirmEmail(token) {
      try {
        await authApi.verificarCorreo(token);
        return { ok: true, data: null };
      } catch (error) {
        return toFailure(error, { 400: 'TOKEN_INVALID', 409: 'TOKEN_USED', 410: 'TOKEN_EXPIRED' });
      }
    },

    /** Siempre responde éxito si el servidor acepta la petición: no se revela si el correo existe. */
    async requestPasswordReset(email) {
      try {
        await authApi.solicitarRecuperacion(email);
        return { ok: true, data: null };
      } catch (error) {
        // Un 404 de negocio (cuenta inexistente) se trata como éxito: no se revela qué correos están registrados.
        if (error instanceof AppError && error.status === 404 && !esRutaInexistente(error)) return { ok: true, data: null };
        return fallaRecuperacion(error);
      }
    },

    /** 400 código inválido, 409 ya usado, 410 vencido, 429 bloqueado por intentos (se pide otro código). */
    async resetPassword(email, code, newPassword) {
      try {
        await authApi.restablecerPassword(email, code, newPassword);
        return { ok: true, data: null };
      } catch (error) {
        return fallaRecuperacion(error);
      }
    },

    async logout() {
      // El token ya está en el cliente HTTP; si falla, igual expira por inactividad en el servidor.
      await authApi.logout().catch(() => undefined);
    },

    async validateSession() {
      try {
        // Al abrir la app se espera como máximo 5 s: si no responde, se conserva la sesión ('unknown').
        await authApi.fetchSesionActual(undefined, 5_000);
        return 'valid';
      } catch (error) {
        return error instanceof AppError && (error.status === 401 || error.status === 403) ? 'invalid' : 'unknown';
      }
    },
  };
}
