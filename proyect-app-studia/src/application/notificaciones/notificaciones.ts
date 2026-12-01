/**
 * Caso de uso de notificaciones: a partir de las sesiones del usuario decide qué recordatorio dejar
 * programado y qué cambios de estado avisar. No conoce Expo: usa el puerto `Notifier`.
 */
import type { AvisosServidorRepository, DestinoAviso, Notifier, PendientesAdminStore, UltimoAvisoStore } from '@/application/ports/notifier';
import { planAvisosAdmin, vistosAdmin, type PendientesAdmin } from '@/domain/notificaciones/admin-planner';
import {
  planAvisosServidor,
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

export type NotificacionesDeps = {
  notifier: Notifier;
  now?: () => number;
  /** Avisos guardados por el backend (conflictos detectados/resueltos). Opcional: sin él solo hay avisos locales. */
  avisosServidor?: AvisosServidorRepository;
  ultimoAviso?: UltimoAvisoStore;
  /** Pendientes del administrador ya avisados (sin él no hay avisos de administración). */
  pendientesAdmin?: PendientesAdminStore;
};

/** Segundos de espera del aviso de prueba: da tiempo a salir de la app y verlo llegar como notificación. */
export const PRUEBA_SEGUNDOS = 5;

export function createNotificacionesService({ notifier, now = Date.now, avisosServidor, ultimoAviso, pendientesAdmin }: NotificacionesDeps) {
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
    /**
     * Trae los avisos nuevos del servidor y los muestra como notificación local. La primera vez por usuario solo
     * marca el punto de partida. Nunca lanza: si el micro no responde, se reintenta en la próxima apertura.
     */
    syncServidor(input: { userId: string | null; enabled: boolean }): Promise<void> {
      queue = queue
        .then(async () => {
          if (!avisosServidor || !ultimoAviso || !input.userId || !input.enabled) return;
          const userId = input.userId;
          const [avisos, ultimo] = await Promise.all([avisosServidor.recientes(), ultimoAviso.leer(userId)]);
          const plan = planAvisosServidor(avisos, ultimo);
          if (plan.avisos.length > 0 && (await notifier.ensurePermission())) {
            for (const aviso of plan.avisos) await notifier.schedule(aviso);
          }
          if (plan.ultimo !== null && plan.ultimo !== ultimo) await ultimoAviso.guardar(userId, plan.ultimo);
        })
        .catch(() => undefined);
      return queue;
    },
    /**
     * Administrador: consulta lo pendiente (postulaciones, reportes, conflictos) y avisa lo nuevo desde la última
     * revisión. La primera vez por usuario solo marca el punto de partida. Nunca lanza.
     */
    syncAdmin(input: { userId: string | null; enabled: boolean; consultar: () => Promise<PendientesAdmin> }): Promise<void> {
      queue = queue
        .then(async () => {
          if (!pendientesAdmin || !input.userId || !input.enabled) return;
          const userId = input.userId;
          const [actual, vistos] = await Promise.all([input.consultar(), pendientesAdmin.leer(userId)]);
          const avisos = planAvisosAdmin(actual, vistos);
          if (avisos.length > 0 && (await notifier.ensurePermission())) {
            for (const aviso of avisos) await notifier.schedule(aviso);
          }
          await pendientesAdmin.guardar(userId, vistosAdmin(actual));
        })
        .catch(() => undefined);
      return queue;
    },
    /** Programa un aviso de prueba en unos segundos. Devuelve false si no hay permiso. */
    async probar(): Promise<boolean> {
      if (!(await notifier.ensurePermission())) return false;
      await notifier.schedule({
        key: 'prueba',
        sessionId: '',
        title: 'Notificaciones activas',
        body: 'Así te avisaremos de solicitudes, confirmaciones y recordatorios de tus tutorías.',
        at: new Date(now() + PRUEBA_SEGUNDOS * 1000).toISOString(),
      });
      return true;
    },
    /** Pide el permiso del sistema (al activar la preferencia). Devuelve si quedó concedido. */
    enable: () => notifier.ensurePermission(),
    onOpen: (handler: (destino: DestinoAviso) => void) => notifier.onOpen(handler),
  };
}

export type NotificacionesService = ReturnType<typeof createNotificacionesService>;
