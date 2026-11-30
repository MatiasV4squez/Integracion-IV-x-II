import type { CuentaSuspendida, Reporte, SesionEnConflicto } from '@/domain/moderacion/moderacion';

/** Datos de ejemplo del panel de administración (modo demo, sin backend). */
export const DEMO_REPORTES: Reporte[] = [
  {
    idReporte: 'r-1',
    idSesion: 's-101',
    idReportador: 'u-ana',
    idUsuarioReportado: 'u-luis',
    nombreReportador: 'Ana Rojas',
    nombreReportado: 'Luis Pérez',
    titulo: 'Trato irrespetuoso',
    descripcion: 'Durante la tutoría respondió con malas palabras y se retiró antes de terminar.',
    estado: 'PENDIENTE_REVISION',
    fechaCreacion: '2026-11-26T15:30:00.000Z',
    fechaResolucion: null,
    idAdministrador: null,
    comentarioResolucion: null,
  },
  {
    idReporte: 'r-2',
    idSesion: 's-102',
    idReportador: 'u-diego',
    idUsuarioReportado: 'u-marta',
    nombreReportador: 'Diego Soto',
    nombreReportado: 'Marta Vera',
    titulo: 'No se presentó',
    descripcion: 'Esperé 30 minutos y nunca llegó ni avisó.',
    estado: 'PENDIENTE_REVISION',
    fechaCreacion: '2026-11-27T19:10:00.000Z',
    fechaResolucion: null,
    idAdministrador: null,
    comentarioResolucion: null,
  },
];

export const DEMO_CUENTAS_SUSPENDIDAS: CuentaSuspendida[] = [
  { idUsuario: 'u-pedro', nombre: 'Pedro Núñez', correo: 'pedro.nunez@alu.uct.cl', fechaSuspension: '2026-11-20T12:00:00.000Z', motivo: 'Reportes reiterados por inasistencia.' },
];

export const DEMO_CONFLICTOS: SesionEnConflicto[] = [
  {
    idSesion: 's-103',
    materia: 'Cálculo I',
    idTutor: 'u-marta',
    idTutee: 'u-diego',
    nombreTutor: 'Marta Vera',
    nombreTutee: 'Diego Soto',
    inicio: '2026-11-25T14:00:00.000Z',
    declaracionTutor: 'completada',
    declaracionTutee: 'inasistencia',
  },
];
