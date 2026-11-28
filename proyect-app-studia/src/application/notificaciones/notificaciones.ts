/**
 * Caso de uso de notificaciones: a partir de las sesiones del usuario decide qué recordatorio dejar
 * programado y qué cambios de estado avisar. No conoce Expo: usa el puerto `Notifier`.
 */
import type { Notifier } from '@/application/ports/notifier';
import {
  planReminders,
  planStatusChanges,
  REMINDER_PREFIX,
  snapshotStatuses,
  type StatusSnapshot,
} from '@/domain/notificaciones/planner';
import type { Session } from '@/domain/sesiones/session';

export type SyncInput = {
  sessions: Session[];
  /** Preferencia "Notificaciones" del usuario. */
  enabled: boolean;
  /** Hay un usuario con sesión y sus sesiones ya se cargaron (si no, no se avisa nada). */
  ready: boolean;
};

export type NotificacionesDeps = { notifier: Notifier; now?: () => number };

export function createNotificacionesService({ notifier, now = Date.now }: NotificacionesDeps) {
  /** Estados vistos en la sincronización anterior. null = aún no hay punto de partida (no se avisa nada). */
  let previous: StatusSnapshot | null = null;
  /** Recordatorios ya programados en esta ejecución (clave -> hora), para no reprogramar lo mismo. */
  const scheduled = new Map<string, string>();
  let queue: Promise<void> = Promise.resolve();

  async function cancelReminders() {
    const keys = await notifier.listScheduled(REMINDER_PREFIX);
    await Promise.all(keys.map((key) => notifier.cancel(key)));
    scheduled.clear();
  }

  async function apply({ sessions, enabled, ready }: SyncInput) {
    const before = previous;
    if (!ready) {
      // Sin usuario con sesión (logout) no debe quedar nada programado de la cuenta anterior.
      previous = null;
      await cancelReminders();
      return;
    }
    previous = snapshotStatuses(sessions);
    if (!enabled) {
      await cancelReminders();
      return;
    }
    if (!(await notifier.ensurePermission())) return;

    const wanted = planReminders(sessions, now());
    const wantedKeys = new Set(wanted.map((r) => r.key));
    for (const key of await notifier.listScheduled(REMINDER_PREFIX)) {
      if (!wantedKeys.has(key)) {
        await notifier.cancel(key);
        scheduled.delete(key);
      }
    }
    for (const reminder of wanted) {
      if (scheduled.get(reminder.key) === reminder.at) continue;
      await notifier.schedule(reminder);
      scheduled.set(reminder.key, reminder.at ?? '');
    }

    if (before) {
      for (const intent of planStatusChanges(before, sessions)) await notifier.schedule(intent);
    }
  }

  return {
    /** Sincroniza los avisos con las sesiones actuales. Las llamadas se encadenan y nunca lanzan. */
    sync(input: SyncInput): Promise<void> {
      queue = queue.then(() => apply(input)).catch(() => undefined);
      return queue;
    },
    /** Pide el permiso del sistema (al activar la preferencia). Devuelve si quedó concedido. */
    enable: () => notifier.ensurePermission(),
    onOpen: (handler: (sessionId: string) => void) => notifier.onOpen(handler),
  };
}

export type NotificacionesService = ReturnType<typeof createNotificacionesService>;
