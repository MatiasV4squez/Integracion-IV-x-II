import type { CatalogoRepository, ModeracionRepository } from '@/application/ports/repositories';
import type { AccionReporte, CuentaSuspendida, EstadoReporte, Reporte, SesionEnConflicto } from '@/domain/moderacion/moderacion';
import type { ClosureResult } from '@/domain/sesiones/session';

import { api, SERVICIOS } from './http-client';

/**
 * ⚠️ ENDPOINTS SUPUESTOS. En la rama `App` no hay contrato publicado para la moderación del administrador
 * (solo se conoce `POST /reportes-moderacion/reportes`). Todo lo de este archivo sigue el estilo de los
 * otros micros y está documentado en `docs/admin-endpoints.md` para que cada equipo lo confirme.
 * Si una ruta o un campo cambia, solo se edita aquí: el resto de la app no se entera.
 */
const RUTAS = {
  reportesPendientes: `${SERVICIOS.reportes}/reportes`, // GET ?estado=PENDIENTE_REVISION
  resolverReporte: (id: string) => `${SERVICIOS.reportes}/reportes/${encodeURIComponent(id)}/resolver`, // PATCH { accion, comentario }
  cuentasSuspendidas: `${SERVICIOS.usuarios}/usuarios/suspendidos`, // GET
  reactivarCuenta: (id: string) => `${SERVICIOS.usuarios}/usuarios/${encodeURIComponent(id)}/reactivar`, // PATCH
  conflictos: `${SERVICIOS.sesiones}/sessions/conflicts`, // GET
  resolverConflicto: (id: string) => `${SERVICIOS.sesiones}/sessions/${encodeURIComponent(id)}/resolve-conflict`, // PATCH { resultado_final }
} as const;

type ReporteApi = {
  id_reporte: string;
  id_sesion: string;
  id_reportador: string;
  id_usuario_reportado: string;
  titulo: string;
  descripcion: string;
  estado: EstadoReporte;
  fecha_creacion: string;
  fecha_resolucion?: string | null;
  id_administrador?: string | null;
  comentario_resolucion?: string | null;
};

type CuentaSuspendidaApi = { id_usuario: string; nombre: string; correo_institucional: string; fecha_suspension?: string | null; motivo?: string | null };

type ConflictoApi = {
  id_sesion: string;
  id_materia: string;
  id_tutor: string;
  id_tutee: string;
  inicio: string;
  declaraciones?: { id_usuario: string; resultado_declarado: string }[];
};

const aReporte = (r: ReporteApi): Reporte => ({
  idReporte: r.id_reporte,
  idSesion: r.id_sesion,
  idReportador: r.id_reportador,
  idUsuarioReportado: r.id_usuario_reportado,
  titulo: r.titulo,
  descripcion: r.descripcion,
  estado: r.estado,
  fechaCreacion: r.fecha_creacion,
  fechaResolucion: r.fecha_resolucion ?? null,
  idAdministrador: r.id_administrador ?? null,
  comentarioResolucion: r.comentario_resolucion ?? null,
});

const aCuenta = (c: CuentaSuspendidaApi): CuentaSuspendida => ({
  idUsuario: c.id_usuario,
  nombre: c.nombre,
  correo: c.correo_institucional,
  fechaSuspension: c.fecha_suspension ?? null,
  motivo: c.motivo ?? null,
});

/** Adaptador del puerto ModeracionRepository hacia reportes-moderacion, usuarios-auth y agendamiento-sesiones. */
export function createHttpModeracionRepository(deps: { catalogo: CatalogoRepository }): ModeracionRepository {
  return {
    async reportesPendientes(signal) {
      const lista = await api.get<ReporteApi[]>(RUTAS.reportesPendientes, { estado: 'PENDIENTE_REVISION' }, signal);
      return lista.map(aReporte).sort((a, b) => a.fechaCreacion.localeCompare(b.fechaCreacion));
    },

    async resolverReporte(idReporte, accion: AccionReporte, comentario) {
      return aReporte(await api.patch<ReporteApi>(RUTAS.resolverReporte(idReporte), { accion, comentario: comentario || undefined }));
    },

    async cuentasSuspendidas(signal) {
      return (await api.get<CuentaSuspendidaApi[]>(RUTAS.cuentasSuspendidas, undefined, signal)).map(aCuenta);
    },

    async reactivarCuenta(idUsuario) {
      await api.patch(RUTAS.reactivarCuenta(idUsuario));
    },

    async conflictos(signal): Promise<SesionEnConflicto[]> {
      const [lista, materias] = await Promise.all([api.get<ConflictoApi[]>(RUTAS.conflictos, undefined, signal), deps.catalogo.listar(signal)]);
      const declaracion = (c: ConflictoApi, idUsuario: string) => {
        const r = c.declaraciones?.find((d) => d.id_usuario === idUsuario)?.resultado_declarado;
        return r ? (r.toLowerCase() as ClosureResult) : null;
      };
      return lista.map((c) => ({
        idSesion: c.id_sesion,
        materia: materias.find((m) => m.id === c.id_materia)?.name ?? `Materia #${c.id_materia}`,
        idTutor: c.id_tutor,
        idTutee: c.id_tutee,
        inicio: c.inicio,
        declaracionTutor: declaracion(c, c.id_tutor),
        declaracionTutee: declaracion(c, c.id_tutee),
      }));
    },

    async resolverConflicto(idSesion, resultado) {
      await api.patch(RUTAS.resolverConflicto(idSesion), { resultado_final: resultado.toUpperCase() });
    },
  };
}
