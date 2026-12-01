import { useRouter } from 'expo-router';
import { useEffect } from 'react';
import { AppState } from 'react-native';
import { useStore } from 'zustand';

import { notificaciones, sessionsStore } from '@/di/container';
import { useAuth } from '@/presentation/hooks/use-auth';
import { usePreferences } from '@/presentation/hooks/use-preferences';
import { ROUTES } from '@/presentation/navigation/access';

/**
 * Mantiene al día los avisos del dispositivo (recordatorios y cambios de estado) y abre la sesión
 * correspondiente cuando el usuario toca uno. Se monta una sola vez, en el layout raíz.
 */
export function useNotificaciones() {
  const router = useRouter();
  const { isAuthenticated, user } = useAuth();
  const userId = user?.id ?? null;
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
      notificaciones.onOpen((id) => {
        sessionsStore.getState().setLastViewed(id);
        router.navigate({ pathname: ROUTES.detalleSesion, params: { id } });
      }),
    [router],
  );
}
