import type { AvisosServidorRepository } from '@/application/ports/notifier';
import type { AvisoServidor } from '@/domain/notificaciones/planner';

import { api, SERVICIOS } from './http-client';

type NotificacionApi = { id: number | string; tipo: string; mensaje: string; creadoEn: string };
type PaginaApi = { datos: NotificacionApi[] };

/** Cuántos avisos recientes se revisan en cada sincronización (el micro admite hasta 100). */
const LIMITE = 20;

/**
 * GET /reportes-moderacion/notificaciones?pagina=1&limite=20 (UsuarioJwtGuard: el usuario sale del JWT).
 * Devuelve los avisos del usuario del más nuevo al más antiguo: hoy, CONFLICTO_DETECTADO y CONFLICTO_RESUELTO.
 */
export function createHttpAvisosServidorRepository(): AvisosServidorRepository {
  return {
    async recientes(signal): Promise<AvisoServidor[]> {
      const res = await api.get<PaginaApi>(`${SERVICIOS.reportes}/notificaciones`, { pagina: 1, limite: LIMITE }, signal);
      return res.datos.map((n) => ({ id: String(n.id), tipo: n.tipo, mensaje: n.mensaje, creadoEn: n.creadoEn }));
    },
  };
}
