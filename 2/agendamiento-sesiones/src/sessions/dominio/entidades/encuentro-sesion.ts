export const MODALIDADES_ENCUENTRO = ['PRESENCIAL', 'EN_LINEA'] as const;

export type DatosEncuentroSesion =
  | { modalidad: 'PRESENCIAL'; lugar: string; enlace: null }
  | { modalidad: 'EN_LINEA'; lugar: null; enlace: string };
