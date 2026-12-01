import type { PendientesAdmin } from '@/domain/notificaciones/admin-planner';
import type { AvisoServidor, NotificationIntent } from '@/domain/notificaciones/planner';

/** A dónde lleva un aviso tocado: una sesión o una pantalla. */
export type DestinoAviso = { sessionId?: string; ruta?: string };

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
  /** El usuario tocó un aviso: entrega la sesión o la pantalla que abre. Devuelve la función para dejar de escuchar. */
  onOpen(handler: (destino: DestinoAviso) => void): () => void;
}

/** Avisos que el backend guardó para el usuario (reportes-moderacion), los más recientes primero. */
export interface AvisosServidorRepository {
  recientes(signal?: AbortSignal): Promise<AvisoServidor[]>;
}

/** Último aviso del servidor ya mostrado, por usuario (para no repetirlos entre aperturas de la app). */
export interface UltimoAvisoStore {
  leer(userId: string): Promise<string | null>;
  guardar(userId: string, idAviso: string): Promise<void>;
}

/** Pendientes del administrador ya avisados, por usuario. */
export interface PendientesAdminStore {
  leer(userId: string): Promise<PendientesAdmin | null>;
  guardar(userId: string, pendientes: PendientesAdmin): Promise<void>;
}
