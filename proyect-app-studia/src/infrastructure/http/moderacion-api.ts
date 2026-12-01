import type { CatalogoRepository, ModeracionRepository } from '@/application/ports/repositories';
import { ESTADOS_REPORTE_LISTA, type AccionReporte, ACCIONES_REPORTE, type EstadoReporte, type Reporte, type SesionEnConflicto } from '@/domain/moderacion/moderacion';
import type { ClosureResult } from '@/domain/sesiones/session';

import { api, SERVICIOS } from './http-client';

/**
 * Moderación del administrador contra los endpoints REALES del API Gateway (ver docs/admin-endpoints.md):
 *
 * reportes-moderacion (guard AdminJwtGuard: rol ADMINISTRADOR, 403 `REPORT_ADMIN_REQUIRED`)
 *   GET   /reportes/admin?estado=&pagina=&limite=   → { datos, paginacion, conflictos_sesion }
 *   PATCH /reportes/:id/resolucion  { estado: DESESTIMADO|ADVERTIDO|SUSPENDIDO, motivo? }
 *   PATCH /reportes/:id/reactivacion                (solo reportes SUSPENDIDO sin reactivar; 409 si no)
 * agendamiento-sesiones
 *   PATCH /sessions/:id/resolve-conflict  { nuevo_estado, motivo_resolucion, observaciones? }
 *
 * reportes-moderacion serializa con los nombres de Prisma (camelCase) y los BigInt como texto.
 */
const RUTAS = {
  reportesAdmin: `${SERVICIOS.reportes}/reportes/admin`,
  resolverReporte: (id: string) => `${SERVICIOS.reportes}/reportes/${encodeURIComponent(id)}/resolucion`,
  reactivar: (id: string) => `${SERVICIOS.reportes}/reportes/${encodeURIComponent(id)}/reactivacion`,
  resolverConflicto: (id: string) => `${SERVICIOS.sesiones}/sessions/${encodeURIComponent(id)}/resolve-conflict`,
} as const;

/** El micro acepta `limite` entre 1 y 100. */
export const LIMITE_MAXIMO = 100;

type Id = string | number;

type ReporteApi = {
  id: Id;
  titulo: string;
  descripcion: string;
  estado: string;
  idSesion: Id;
  usuarioReportadorId: Id;
  usuarioReportadoId: Id;
  motivo?: string | null;
  resueltoPorId?: Id | null;
  resueltoEn?: string | null;
  reactivadoPorId?: Id | null;
  reactivadoEn?: string | null;
  creadoEn: string;
};

type DeclaracionApi = { id_usuario: Id; resultado_declarado: string };

type ConflictoApi = {
  id_aviso: string;
  fecha_aviso: string;
  id_sesion: Id;
  contenido: {
    id_sesion?: Id;
    id_tutor: Id;
    id_tutee: Id;
    id_materia: Id;
    fecha_conflicto?: string;
    declaraciones?: DeclaracionApi[];
  };
};

type ConsultaAdminApi = {
  datos: ReporteApi[];
  paginacion: { pagina: number; limite: number; total: number; total_paginas: number };
  conflictos_sesion?: ConflictoApi[];
};

const texto = (v: Id | null | undefined) => (v === null || v === undefined ? null : String(v));

const aEstado = (estado: string): EstadoReporte => {
  const e = estado.trim().toUpperCase();
  return (ESTADOS_REPORTE_LISTA as readonly string[]).includes(e) ? (e as EstadoReporte) : 'PENDIENTE';
};

export const aReporte = (r: ReporteApi): Reporte => ({
  idReporte: String(r.id),
  idSesion: String(r.idSesion),
  idReportador: String(r.usuarioReportadorId),
  idUsuarioReportado: String(r.usuarioReportadoId),
  titulo: r.titulo,
  descripcion: r.descripcion,
  estado: aEstado(r.estado),
  fechaCreacion: r.creadoEn,
  fechaResolucion: r.resueltoEn ?? null,
  idAdministrador: texto(r.resueltoPorId),
  comentarioResolucion: r.motivo ?? null,
  fechaReactivacion: r.reactivadoEn ?? null,
});

const aResultado = (r: string | undefined): ClosureResult | null => {
  const v = r?.trim().toLowerCase();
  return v === 'completada' || v === 'no_realizada' || v === 'inasistencia' ? v : null;
};

/** Adaptador del puerto ModeracionRepository hacia reportes-moderacion y agendamiento-sesiones. */
export function createHttpModeracionRepository(deps: { catalogo: CatalogoRepository }): ModeracionRepository {
  const consultar = (query: { estado?: string; pagina?: number; limite?: number }, signal?: AbortSignal) =>
    api.get<ConsultaAdminApi>(RUTAS.reportesAdmin, query, signal);

  return {
    async reportes({ estado, pagina = 1, limite = 20 }, signal) {
      const res = await consultar({ estado, pagina, limite: Math.min(Math.max(1, limite), LIMITE_MAXIMO) }, signal);
      return {
        reportes: res.datos.map(aReporte),
        pagina: res.paginacion.pagina,
        totalPaginas: res.paginacion.total_paginas,
        total: res.paginacion.total,
      };
    },

    async resolverReporte(idReporte, accion: AccionReporte, comentario) {
      const motivo = comentario.trim();
      return aReporte(
        await api.patch<ReporteApi>(RUTAS.resolverReporte(idReporte), {
          estado: ACCIONES_REPORTE[accion].resultado,
          ...(motivo ? { motivo } : {}),
        }),
      );
    },

    async reactivarSuspension(idReporte) {
      return aReporte(await api.patch<ReporteApi>(RUTAS.reactivar(idReporte)));
    },

    async conflictos(signal): Promise<SesionEnConflicto[]> {
      // Los conflictos pendientes llegan junto a la consulta de reportes; basta con la página más pequeña.
      const [res, materias] = await Promise.all([consultar({ pagina: 1, limite: 1 }, signal), deps.catalogo.listar(signal).catch(() => [])]);
      return (res.conflictos_sesion ?? []).map((c) => {
        const idTutor = String(c.contenido.id_tutor);
        const idTutee = String(c.contenido.id_tutee);
        const idMateria = String(c.contenido.id_materia);
        const declaracion = (idUsuario: string) =>
          aResultado(c.contenido.declaraciones?.find((d) => String(d.id_usuario) === idUsuario)?.resultado_declarado);
        return {
          idSesion: String(c.id_sesion),
          idMateria,
          materia: materias.find((m) => m.id === idMateria)?.name ?? `Materia #${idMateria}`,
          idTutor,
          idTutee,
          fechaConflicto: c.contenido.fecha_conflicto ?? c.fecha_aviso,
          declaracionTutor: declaracion(idTutor),
          declaracionTutee: declaracion(idTutee),
        };
      });
    },

    async resolverConflicto(idSesion, resultado, motivo) {
      await api.patch(RUTAS.resolverConflicto(idSesion), {
        nuevo_estado: resultado.toUpperCase(),
        motivo_resolucion: motivo.trim(),
      });
    },
  };
}
