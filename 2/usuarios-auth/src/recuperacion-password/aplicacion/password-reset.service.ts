import type { PasswordHasher } from '../../usuarios/dominio/ports/password.hasher';
import { PasswordResetError } from '../dominio/password-reset.error';
import type {
  PasswordResetSender,
  ResetCodeProvider,
} from '../dominio/ports/password-reset.sender';
import type { RecuperacionPasswordRepository } from '../dominio/ports/recuperacion-password.repository';

/** Misma respuesta exista o no la cuenta: no se revela qué correos están registrados. */
const RESPUESTA_SOLICITUD = {
  mensaje:
    'Si la cuenta existe, enviamos un código a tu correo institucional para restablecer la contraseña.',
};

export interface PasswordResetConfig {
  ttlMinutos: number;
  /** Intentos fallidos permitidos por código antes de bloquearlo. */
  maxIntentos: number;
  /** Espera mínima entre dos envíos a la misma cuenta. */
  esperaReenvioSegundos: number;
}

export class PasswordResetService {
  constructor(
    private readonly recuperaciones: RecuperacionPasswordRepository,
    private readonly sender: PasswordResetSender,
    private readonly codigos: ResetCodeProvider,
    private readonly contrasenas: PasswordHasher,
    private readonly config: PasswordResetConfig,
    private readonly ahora: () => Date = () => new Date(),
  ) {}

  async solicitar(correoInstitucional: string) {
    const usuario =
      await this.recuperaciones.buscarUsuario(correoInstitucional);
    // Una cuenta suspendida no puede volver a entrar cambiando la contraseña (BR09).
    if (!usuario || usuario.estadoCuenta === 'SUSPENDIDO') {
      return RESPUESTA_SOLICITUD;
    }

    const ahora = this.ahora();
    const vigente = await this.recuperaciones.buscarVigente(usuario.idUsuario);
    if (
      vigente &&
      ahora.getTime() - vigente.fechaCreacion.getTime() <
        this.config.esperaReenvioSegundos * 1000
    ) {
      // Evita usar el endpoint para bombardear una casilla: el código anterior sigue sirviendo.
      return RESPUESTA_SOLICITUD;
    }

    const codigo = this.codigos.generar();
    const idRecuperacion = await this.recuperaciones.crear(
      usuario.idUsuario,
      this.codigos.hash(usuario.idUsuario, codigo),
      new Date(ahora.getTime() + this.config.ttlMinutos * 60_000),
    );
    try {
      await this.sender.enviar(
        usuario.correoInstitucional,
        codigo,
        this.config.ttlMinutos,
      );
    } catch {
      await this.recuperaciones.eliminar(idRecuperacion);
      throw new PasswordResetError(
        'PASSWORD_RESET_DELIVERY_FAILED',
        'No fue posible enviar el correo de recuperación. Intenta más tarde.',
      );
    }
    await this.recuperaciones.invalidarAnteriores(
      usuario.idUsuario,
      idRecuperacion,
      ahora,
    );
    return RESPUESTA_SOLICITUD;
  }

  async restablecer(
    correoInstitucional: string,
    codigo: string,
    password: string,
  ) {
    const usuario =
      await this.recuperaciones.buscarUsuario(correoInstitucional);
    const vigente =
      usuario && usuario.estadoCuenta !== 'SUSPENDIDO'
        ? await this.recuperaciones.buscarVigente(usuario.idUsuario)
        : null;
    if (!usuario || !vigente) throw codigoInvalido();

    const ahora = this.ahora();
    if (vigente.fechaExpiracion.getTime() <= ahora.getTime()) {
      throw new PasswordResetError(
        'PASSWORD_RESET_CODE_EXPIRED',
        'El código expiró. Pide uno nuevo.',
      );
    }
    if (vigente.intentosFallidos >= this.config.maxIntentos) {
      throw demasiadosIntentos();
    }

    if (!this.codigos.coincide(vigente.codigoHash, usuario.idUsuario, codigo)) {
      const intentos = await this.recuperaciones.registrarIntentoFallido(
        vigente.idRecuperacion,
        this.config.maxIntentos,
        ahora,
      );
      if (intentos >= this.config.maxIntentos) throw demasiadosIntentos();
      throw codigoInvalido();
    }

    const restablecida = await this.recuperaciones.restablecer(
      vigente.idRecuperacion,
      usuario.idUsuario,
      await this.contrasenas.generarHash(password),
      ahora,
    );
    if (!restablecida) {
      throw new PasswordResetError(
        'PASSWORD_RESET_CODE_USED',
        'Este código ya fue utilizado. Pide uno nuevo.',
      );
    }
    return { mensaje: 'Contraseña actualizada. Ya puedes iniciar sesión.' };
  }
}

const codigoInvalido = () =>
  new PasswordResetError(
    'PASSWORD_RESET_CODE_INVALID',
    'El código no es válido. Revisa el correo o pide uno nuevo.',
  );

const demasiadosIntentos = () =>
  new PasswordResetError(
    'PASSWORD_RESET_TOO_MANY_ATTEMPTS',
    'Demasiados intentos con este código. Pide uno nuevo.',
  );
