import type { Notifier } from '@/application/ports/notifier';

/** Web: expo-notifications no programa avisos en el navegador, así que no hace nada. */
export const expoNotifier: Notifier = {
  hasPermission: async () => false,
  ensurePermission: async () => false,
  schedule: async () => undefined,
  listScheduled: async () => [],
  cancel: async () => undefined,
  onOpen: () => () => undefined,
};
