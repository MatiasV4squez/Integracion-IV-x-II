/**
 * Raíz de composición (arquitectura hexagonal): el único lugar que conoce a la vez los puertos y sus
 * adaptadores. Con EXPO_PUBLIC_API_URL conecta los adaptadores HTTP (API Gateway); sin ella, los demo.
 * La presentación solo importa desde aquí (y desde `domain`/`shared`), nunca desde `infrastructure`.
 */
import { createAuthService } from '@/application/auth/auth-service';
import { createCatalogService } from '@/application/catalogo/catalog-service';
import { createDisponibilidadUseCases } from '@/application/disponibilidad/disponibilidad';
import { createModeracionUseCases } from '@/application/moderacion/moderacion';
import { createRevisionTutoresUseCases } from '@/application/moderacion/revision-tutores';
import { createNotificacionesService } from '@/application/notificaciones/notificaciones';
import { createPerfilUseCases } from '@/application/perfil/perfil';
import type { TokenStorage } from '@/application/ports/storage';
import { createPostulacionesUseCases } from '@/application/postulaciones/postulaciones';
import { createSesionesUseCases } from '@/application/sesiones/sesiones';
import { createMisTutoriasUseCases } from '@/application/tutorias/mis-tutorias';
import { createTutoriasUseCases } from '@/application/tutorias/tutorias';
import { isTutor } from '@/domain/auth/auth';
import type { PendientesAdmin } from '@/domain/notificaciones/admin-planner';
import {
  createDemoCatalogoRepository,
  createDemoMisTutoriasRepository,
  createDemoPerfilRepository,
  createDemoPostulacionesRepository,
  createDemoTutoresRepository,
  createDemoUsuariosRepository,
} from '@/infrastructure/demo/demo-repositories';
import { MOCK_NOW, MOCK_SESSIONS } from '@/infrastructure/demo/data/sessions';
import { createMockAuthGateway } from '@/infrastructure/demo/mock-auth-gateway';
import { createHttpCatalogoRepository } from '@/infrastructure/http/catalogo-api';
import { createHttpDisponibilidadRepository } from '@/infrastructure/http/disponibilidad-api';
import { createHttpAvisosServidorRepository } from '@/infrastructure/http/avisos-api';
import { createHttpAuthGateway } from '@/infrastructure/http/http-auth-gateway';
import { isApiEnabled as backendConfigurado, setAuthToken, setUnauthorizedHandler } from '@/infrastructure/http/http-client';
import { createHttpModeracionRepository } from '@/infrastructure/http/moderacion-api';
import { createHttpPerfilRepository } from '@/infrastructure/http/perfil-api';
import { createHttpReputacionRepository } from '@/infrastructure/http/reputacion-api';
import { createHttpPostulacionesRepository } from '@/infrastructure/http/postulaciones-api';
import { createHttpSesionesRepository } from '@/infrastructure/http/sesiones-api';
import { createHttpTutoresRepository } from '@/infrastructure/http/tutores-api';
import { createHttpUsuariosRepository } from '@/infrastructure/http/usuarios-auth-api';
import { expoNotifier } from '@/infrastructure/notifications/expo-notifier';
import { asyncStorageAdapter } from '@/infrastructure/storage/async-storage';
import { secureStoreAdapter } from '@/infrastructure/storage/secure-store';
import { createStorageService } from '@/infrastructure/storage/storage-service';
import { createTokenStorage } from '@/infrastructure/storage/token-storage';
import { createAuthStore } from '@/presentation/state/auth-store';
import { createPreferencesStore } from '@/presentation/state/preferences-store';
import { createSessionsStore } from '@/presentation/state/sessions-store';
import { STORAGE } from '@/shared/app-config';

const MOCK_LATENCY_MS = 400;
const backend = backendConfigurado();

/** true con backend (EXPO_PUBLIC_API_URL); false en el modo demo con datos de ejemplo. */
export const isApiEnabled = () => backend;

// --- Almacenamiento ---
export const storage = createStorageService(asyncStorageAdapter, { prefix: STORAGE.PREFIX });

/** El token guardado también se entrega al cliente HTTP, que lo envía en `Authorization: Bearer`. */
const secureTokens = createTokenStorage(secureStoreAdapter);
const tokenStorage: TokenStorage = {
  async get() {
    const token = await secureTokens.get();
    setAuthToken(token);
    return token;
  },
  async set(token) {
    setAuthToken(token);
    await secureTokens.set(token);
  },
  async clear() {
    setAuthToken(null);
    await secureTokens.clear();
  },
};

// --- Adaptadores de los puertos (backend o demo) ---
const usuarios = backend ? createHttpUsuariosRepository() : createDemoUsuariosRepository();
const catalogo = backend ? createHttpCatalogoRepository() : createDemoCatalogoRepository();
const tutores = backend ? createHttpTutoresRepository({ catalogo, usuarios }) : createDemoTutoresRepository();
const perfil = backend ? createHttpPerfilRepository({ usuarios }) : createDemoPerfilRepository();
const postulaciones = backend
  ? createHttpPostulacionesRepository()
  : createDemoPostulacionesRepository({ getUserId: () => authStore.getState().user?.id ?? '' });

// Moderación (administrador): siempre contra reportes-moderacion y agendamiento-sesiones reales.
const moderacion = createHttpModeracionRepository({ catalogo });

// --- Casos de uso ---
export const authService = createAuthService({
  gateway: backend ? createHttpAuthGateway() : createMockAuthGateway({ latencyMs: MOCK_LATENCY_MS }),
  tokenStorage,
  storage,
});

export const catalogService = createCatalogService({
  storage,
  cacheKey: backend ? 'subjects:api' : 'subjects',
  fetchSubjects: () => catalogo.listar(),
});

export const useCases = {
  tutorias: createTutoriasUseCases({ catalogo, tutores }),
  // En la demo, las sesiones y la disponibilidad viven en el estado local (session-machine).
  sesiones: createSesionesUseCases({ sesiones: createHttpSesionesRepository({ catalogo, usuarios }) }),
  disponibilidad: createDisponibilidadUseCases({ disponibilidad: createHttpDisponibilidadRepository() }),
  postulaciones: createPostulacionesUseCases({ postulaciones, usuarios }),
  moderacion: createModeracionUseCases({ moderacion, usuarios }),
  // Tutores en revisión (administrador): reputación real de materias-tutores.
  revisionTutores: createRevisionTutoresUseCases({ catalogo, reputacion: createHttpReputacionRepository(), usuarios }),
  perfil: createPerfilUseCases({ perfil }),
  // Pantalla de demostración de "Mis tutorías" (sin backend todavía).
  misTutorias: createMisTutoriasUseCases({ misTutorias: createDemoMisTutoriasRepository() }),
};

// Avisos locales del dispositivo: recordatorios, cambios de estado de las sesiones y avisos guardados por el backend.
export const notificaciones = createNotificacionesService({
  notifier: expoNotifier,
  avisosServidor: backend ? createHttpAvisosServidorRepository() : undefined,
  ultimoAviso: {
    leer: (userId) => storage.getJSON<string>(`${STORAGE.KEYS.ULTIMO_AVISO}:${userId}`),
    guardar: async (userId, idAviso) => {
      await storage.setJSON(`${STORAGE.KEYS.ULTIMO_AVISO}:${userId}`, idAviso);
    },
  },
  pendientesAdmin: backend
    ? {
        leer: (userId) => storage.getJSON<PendientesAdmin>(`${STORAGE.KEYS.ADMIN_AVISADOS}:${userId}`),
        guardar: async (userId, pendientes) => {
          await storage.setJSON(`${STORAGE.KEYS.ADMIN_AVISADOS}:${userId}`, pendientes);
        },
      }
    : undefined,
});

/** Pendientes del administrador para sus avisos: postulaciones, reportes PENDIENTE (hasta 100) y conflictos abiertos. */
export async function pendientesAdmin(): Promise<PendientesAdmin> {
  const [postulacionesPendientes, reportes, conflictos] = await Promise.all([
    postulaciones.pendientes(),
    moderacion.reportes({ estado: 'PENDIENTE', pagina: 1, limite: 100 }),
    moderacion.conflictos(),
  ]);
  return {
    postulaciones: postulacionesPendientes.map((p) => p.idPostulacion),
    reportes: reportes.reportes.map((r) => r.idReporte),
    conflictos: conflictos.map((c) => c.idSesion),
  };
}

// --- Estado global (presentación) ---
export const authStore = createAuthStore(authService);
export const preferencesStore = createPreferencesStore(storage);
export const sessionsStore = createSessionsStore({
  api: backend,
  seed: backend ? { sessions: [], clock: new Date().toISOString(), reserved: {} } : { sessions: MOCK_SESSIONS, clock: MOCK_NOW, reserved: {} },
  sesiones: useCases.sesiones,
  disponibilidad: useCases.disponibilidad,
  isTutor: () => isTutor(authStore.getState().user),
  reportesEnviados: {
    leer: async () => {
      const id = authStore.getState().user?.id;
      return id ? storage.getJSON(`${STORAGE.KEYS.REPORTES_ENVIADOS}:${id}`, {}) : {};
    },
    guardar: async (reportes) => {
      const id = authStore.getState().user?.id;
      if (id) await storage.setJSON(`${STORAGE.KEYS.REPORTES_ENVIADOS}:${id}`, reportes);
    },
  },
});

// Con backend, el login/logout recarga o limpia las sesiones (en la demo no reacciona: son fijas).
let sessionsWasAuthenticated = authStore.getState().status === 'authenticated';
authStore.subscribe((state) => {
  const isAuthenticated = state.status === 'authenticated';
  if (isAuthenticated === sessionsWasAuthenticated) return;
  sessionsWasAuthenticated = isAuthenticated;
  sessionsStore.getState().handleAuthChange(isAuthenticated);
});

// Un 401 en cualquier microservicio significa que el token venció o fue revocado: se vuelve al login.
setUnauthorizedHandler(() => {
  void authStore.getState().expire('Tu sesión expiró o fue cerrada. Inicia sesión nuevamente.');
  preferencesStore.getState().setTutorMode(false);
});
