import { fetch } from 'expo/fetch';

import { AppError } from '@/shared/errors';

import { API_BASE } from './api-base';
import { enviarFormulario } from './enviar-formulario';

/**
 * Cliente HTTP hacia el API Gateway de los microservicios (lo usan los adaptadores de `infrastructure/http`).
 * Si EXPO_PUBLIC_API_URL no está definida, la raíz de composición (`src/di`) usa los adaptadores demo.
 *
 * EXPO_PUBLIC_API_URL es la raíz del Gateway (https://api-gateway.inf.uct.cl/api, en .env); cada
 * micro se alcanza con su prefijo (ver SERVICIOS). En la web de desarrollo pasa por el proxy de Metro (api-base.web.ts).
 */
export const API_URL = API_BASE;

export const isApiEnabled = () => API_URL !== null;

/** Prefijos del API Gateway para cada microservicio. */
export const SERVICIOS = {
  usuarios: '/usuarios-auth',
  materias: '/materias-tutores',
  sesiones: '/agendamiento-sesiones',
  reportes: '/reportes-moderacion',
} as const;

/** JWT de usuarios-auth; lo fija el almacenamiento del token (src/di/container.ts) al iniciar sesión o al rehidratar. */
let authToken: string | null = null;
let onUnauthorized: (() => void) | null = null;

export function setAuthToken(token: string | null) {
  authToken = token;
}

/** Token actual; lo necesitan las descargas nativas, que no pasan por `request`. */
export const getAuthToken = () => authToken;

/** URL completa de un endpoint del Gateway (para descargas). */
export const apiUrl = (path: string) => `${API_URL}${path}`;

/** ID del usuario autenticado (claim `sub` del JWT), para saber qué rol cumple en cada sesión. */
export function currentUserId(): string | null {
  if (!authToken) return null;
  try {
    const payload = authToken.split('.')[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = payload + '='.repeat((4 - (payload.length % 4)) % 4);
    return (JSON.parse(atob(padded)) as { sub?: string }).sub ?? null;
  } catch {
    return null;
  }
}

/** Se llama cuando una petición autenticada responde 401 (token vencido o revocado). */
export function setUnauthorizedHandler(handler: (() => void) | null) {
  onUnauthorized = handler;
}

type Query = Record<string, string | number | undefined>;

function buildUrl(path: string, query?: Query) {
  const params = Object.entries(query ?? {})
    .filter(([, v]) => v !== undefined && v !== '')
    .map(([k, v]) => `${encodeURIComponent(k)}=${encodeURIComponent(String(v))}`)
    .join('&');
  return `${API_URL}${path}${params ? `?${params}` : ''}`;
}

type RequestOptions = { query?: Query; body?: unknown; form?: FormData; signal?: AbortSignal; raw?: boolean; timeoutMs?: number };

/** Tiempo máximo de una petición: sin esto, una red colgada deja la pantalla cargando para siempre. */
export const REQUEST_TIMEOUT_MS = 15_000;
/** Las subidas de archivos (certificados) pueden tardar más con datos móviles. */
const UPLOAD_TIMEOUT_MS = 60_000;

/** Señal que se cancela si la cancela quien llama o si se cumple el tiempo máximo. */
function withTimeout(signal: AbortSignal | undefined, ms: number) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  const forward = () => controller.abort();
  if (signal?.aborted) controller.abort();
  else signal?.addEventListener('abort', forward, { once: true });
  return {
    signal: controller.signal,
    timedOut: () => controller.signal.aborted && !signal?.aborted,
    done: () => {
      clearTimeout(timer);
      signal?.removeEventListener('abort', forward);
    },
  };
}

async function send(method: string, path: string, opts: RequestOptions): Promise<Response> {
  if (!API_URL) throw new AppError('API no configurada (EXPO_PUBLIC_API_URL).', 0, 'NO_API');
  let response: Response;
  const limit = withTimeout(opts.signal, opts.timeoutMs ?? (opts.form ? UPLOAD_TIMEOUT_MS : REQUEST_TIMEOUT_MS));
  const headers: Record<string, string> = {
    Accept: opts.raw ? '*/*' : 'application/json',
    // Con FormData el límite multipart lo pone quien envía: no se fija Content-Type.
    ...(opts.body !== undefined ? { 'Content-Type': 'application/json' } : {}),
    ...(authToken ? { Authorization: `Bearer ${authToken}` } : {}),
  };
  try {
    response = opts.form
      ? // Subidas de archivos: XMLHttpRequest en el celular, fetch del navegador en la web (ver enviar-formulario.ts).
        await enviarFormulario(buildUrl(path, opts.query), { method, headers, body: opts.form, signal: limit.signal })
      : ((await fetch(buildUrl(path, opts.query), {
          method,
          headers,
          body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
          signal: limit.signal,
        })) as unknown as Response);
  } catch (error) {
    // Solo en desarrollo: deja en la terminal de Expo la causa real (el usuario solo ve "no pudimos conectar").
    if (__DEV__) console.warn(`[http] ${method} ${buildUrl(path, opts.query)} falló:`, error instanceof Error ? `${error.name}: ${error.message}` : error);
    if (opts.signal?.aborted) throw error;
    if (limit.timedOut()) throw new AppError('El servidor tardó demasiado en responder. Intenta de nuevo.', 0, 'TIMEOUT');
    throw new AppError('No pudimos conectar con el servidor. Revisa tu conexión.', 0, 'NETWORK_ERROR');
  } finally {
    limit.done();
  }
  if (!response.ok) {
    if (response.status === 401 && authToken) onUnauthorized?.();
    // NestJS devuelve `message` como texto o, en errores de validación, como lista.
    const body = (await response.json().catch(() => ({}))) as { message?: string | string[]; code?: string; details?: unknown };
    // Los micros con pipe propio responden un mensaje genérico y el detalle en `details` (lista de textos).
    const details = Array.isArray(body.details) ? body.details.filter((d): d is string => typeof d === 'string') : [];
    const message = details.length > 0 ? details.join(' ') : Array.isArray(body.message) ? body.message.join(' ') : body.message;
    throw new AppError(message ?? `Error del servidor (${response.status}).`, response.status, body.code);
  }
  return response;
}

async function request<T>(method: string, path: string, opts: RequestOptions = {}) {
  const response = await send(method, path, opts);
  if (response.status === 204) return undefined as T;
  const text = await response.text();
  return (text ? JSON.parse(text) : undefined) as T;
}

export const api = {
  get: <T>(path: string, query?: Query, signal?: AbortSignal, timeoutMs?: number) => request<T>('GET', path, { query, signal, timeoutMs }),
  post: <T>(path: string, body: unknown, signal?: AbortSignal) => request<T>('POST', path, { body, signal }),
  patch: <T>(path: string, body?: unknown, signal?: AbortSignal) => request<T>('PATCH', path, { body, signal }),
  delete: <T>(path: string, signal?: AbortSignal) => request<T>('DELETE', path, { signal }),
  /** POST multipart/form-data (p. ej. subir un certificado). */
  postForm: <T>(path: string, form: FormData, signal?: AbortSignal) => request<T>('POST', path, { form, signal }),
  /** GET de un archivo (respuesta binaria). */
  getBlob: async (path: string, signal?: AbortSignal) => (await send('GET', path, { signal, raw: true })).blob(),
};
