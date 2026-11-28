import type { NotificationIntent } from '@/domain/notificaciones/planner';

/** Puerto de notificaciones locales del dispositivo (el adaptador usa expo-notifications). */
export interface Notifier {
  /** ¿Hay permiso concedido? No muestra ningún diálogo. */
  hasPermission(): Promise<boolean>;
  /** Pide el permiso si todavía no se ha decidido. Devuelve si quedó concedido. */
  ensurePermission(): Promise<boolean>;
  /** Programa el aviso (si ya existe uno con la misma `key`, lo reemplaza) o lo muestra ya si no trae `at`. */
  schedule(intent: NotificationIntent): Promise<void>;
  /** Claves de los avisos programados que empiezan con `prefix`. */
  listScheduled(prefix: string): Promise<string[]>;
  cancel(key: string): Promise<void>;
  /** El usuario tocó un aviso: entrega el id de la sesión. Devuelve la función para dejar de escuchar. */
  onOpen(handler: (sessionId: string) => void): () => void;
}
