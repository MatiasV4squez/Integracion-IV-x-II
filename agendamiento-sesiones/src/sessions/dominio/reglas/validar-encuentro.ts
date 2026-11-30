import type { DatosEncuentroSesion } from '../entidades/encuentro-sesion';
import { ErrorSesion } from '../errores/error-sesion';

export function validarEncuentro(entrada: {
  modalidad: string;
  lugar?: string | null;
  enlace?: string | null;
}): DatosEncuentroSesion {
  if (entrada.modalidad === 'PRESENCIAL') {
    const lugar = entrada.lugar?.trim();
    if (!lugar || lugar.length > 255 || entrada.enlace != null) {
      throw new ErrorSesion('ENTRADA_INVALIDA', 'Indica un lugar de hasta 255 caracteres para el encuentro presencial.');
    }
    return { modalidad: 'PRESENCIAL', lugar, enlace: null };
  }

  if (entrada.modalidad === 'EN_LINEA' && entrada.lugar == null) {
    const enlace = entrada.enlace?.trim();
    if (enlace && enlace.length <= 2048 && /^https?:\/\//i.test(enlace)
      && !/\s/.test(enlace) && !enlace.includes('\\')) {
      const url = URL.parse(enlace);
      if (url && !url.username && !url.password) {
        return { modalidad: 'EN_LINEA', lugar: null, enlace };
      }
    }
  }

  throw new ErrorSesion('ENTRADA_INVALIDA', 'Indica un enlace HTTP o HTTPS válido, sin credenciales, para el encuentro en línea.');
}
