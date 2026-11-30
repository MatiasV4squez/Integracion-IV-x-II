import type { ModeracionRepository, UsuariosRepository } from '@/application/ports/repositories';
import {
  estaPendiente,
  validarResolucion,
  type AccionReporte,
  type CuentaSuspendida,
  type Reporte,
  type SesionEnConflicto,
} from '@/domain/moderacion/moderacion';
import type { ClosureResult } from '@/domain/sesiones/session';

/** Casos de uso del administrador sobre reportes, cuentas suspendidas y sesiones en conflicto. */
export function createModeracionUseCases(deps: { moderacion: ModeracionRepository; usuarios: UsuariosRepository }) {
  const nombres = async (ids: string[], signal?: AbortSignal) => {
    const personas = await deps.usuarios.datosPublicos(ids, signal);
    return (id: string, propio?: string) => propio ?? personas.get(id)?.nombre ?? `Usuario #${id}`;
  };

  return {
    /** Reportes pendientes con el nombre de quien reporta y de quien fue reportado. */
    async reportes(signal?: AbortSignal): Promise<Reporte[]> {
      const lista = await deps.moderacion.reportesPendientes(signal);
      const nombreDe = await nombres(lista.flatMap((r) => [r.idReportador, r.idUsuarioReportado]), signal);
      return lista.map((r) => ({
        ...r,
        nombreReportador: nombreDe(r.idReportador, r.nombreReportador),
        nombreReportado: nombreDe(r.idUsuarioReportado, r.nombreReportado),
      }));
    },

    resolverReporte(reporte: Reporte, accion: AccionReporte, comentario: string): Promise<Reporte> {
      if (!estaPendiente(reporte)) return Promise.reject(new Error('Este reporte ya fue resuelto.'));
      const problema = validarResolucion(accion, comentario);
      if (problema) return Promise.reject(new Error(problema));
      return deps.moderacion.resolverReporte(reporte.idReporte, accion, comentario.trim());
    },

    cuentasSuspendidas: (signal?: AbortSignal): Promise<CuentaSuspendida[]> => deps.moderacion.cuentasSuspendidas(signal),

    reactivarCuenta: (idUsuario: string) => deps.moderacion.reactivarCuenta(idUsuario),

    /** Sesiones en conflicto con el nombre de tutor y tutee. */
    async conflictos(signal?: AbortSignal): Promise<SesionEnConflicto[]> {
      const lista = await deps.moderacion.conflictos(signal);
      const nombreDe = await nombres(lista.flatMap((s) => [s.idTutor, s.idTutee]), signal);
      return lista.map((s) => ({ ...s, nombreTutor: nombreDe(s.idTutor, s.nombreTutor), nombreTutee: nombreDe(s.idTutee, s.nombreTutee) }));
    },

    resolverConflicto: (idSesion: string, resultado: ClosureResult) => deps.moderacion.resolverConflicto(idSesion, resultado),
  };
}

export type ModeracionUseCases = ReturnType<typeof createModeracionUseCases>;
