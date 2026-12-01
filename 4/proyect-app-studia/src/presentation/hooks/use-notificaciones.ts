import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useStore } from 'zustand';

import { notificaciones, pendientesAdmin, sessionsStore } from '@/di/container';
import { useAuth } from '@/presentation/hooks/use-auth';
import { usePreferences } from '@/presentation/hooks/use-preferences';
import { isAdmin, ROUTES } from '@/presentation/navigation/access';

/** Cada cuánto revisa el administrador si hay pendientes nuevos mientras la app está abierta. */
const REVISION_ADMIN_MS = 2 * 60 * 1000;
/** Pantallas que puede abrir un aviso (solo se navega a rutas conocidas). */
const ADMIN_RUTAS = [ROUTES.adminPostulaciones, ROUTES.adminReportes, ROUTES.adminConflictos] as const;

/**
 * Mantiene al día los avisos del dispositivo (recordatorios y cambios de estado) y abre la sesión
 * correspondiente cuando el usuario toca uno. Se monta una sola vez, en el layout raíz.
 */
export function useNotificaciones() {
  const router = useRouter();
  const { isAuthenticated, user } = useAuth();
  const userId = user?.id ?? null;
  const admin = user ? isAdmin(user.roles) : false;
  const enabled = usePreferences((state) => state.notificationsEnabled);
  const sessions = useStore(sessionsStore, (state) => state.sessions);
  const loaded = useStore(sessionsStore, (state) => state.loaded);

  useEffect(() => {
    void notificaciones.sync({ sessions, enabled, ready: isAuthenticated && loaded });
  }, [sessions, enabled, isAuthenticated, loaded]);

  // Avisos guardados por el backend (conflictos): al iniciar sesión y cada vez que se vuelve a la app.
  useEffect(() => {
    void notificaciones.syncServidor({ userId: isAuthenticated ? userId : null, enabled });
  }, [isAuthenticated, userId, enabled]);

  // Administrador: avisa postulaciones, reportes y conflictos nuevos al entrar, al volver a la app y cada 2 minutos.
  useEffect(() => {
    if (!isAuthenticated || !admin || !userId) return;
    const revisar = () => void notificaciones.syncAdmin({ userId, enabled, consultar: pendientesAdmin });
    revisar();
    let timer: ReturnType<typeof setInterval> | null = setInterval(revisar, REVISION_ADMIN_MS);
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        revisar();
        timer ??= setInterval(revisar, REVISION_ADMIN_MS);
      } else if (timer) {
        clearInterval(timer);
        timer = null;
      }
    });
    return () => {
      subscription.remove();
      if (timer) clearInterval(timer);
    };
  }, [isAuthenticated, admin, userId, enabled]);

  // Al volver a la app se recargan las sesiones (con backend): ahí aparecen los cambios de la otra persona.
  useEffect(() => {
    if (!isAuthenticated) return;
    const subscription = AppState.addEventListener('change', (state) => {
      if (state !== 'active') return;
      void sessionsStore.getState().reload();
      void notificaciones.syncServidor({ userId, enabled });
    });
    return () => subscription.remove();
  }, [isAuthenticated, userId, enabled]);

  useEffect(
    () =>
      notificaciones.onOpen(({ sessionId, ruta }) => {
        if (sessionId) {
          sessionsStore.getState().setLastViewed(sessionId);
          router.navigate({ pathname: ROUTES.detalleSesion, params: { id: sessionId } });
          return;
        }
        const pantalla = ADMIN_RUTAS.find((r) => r === ruta);
        if (pantalla) router.navigate(pantalla);
      }),
    [router],
  );
}
