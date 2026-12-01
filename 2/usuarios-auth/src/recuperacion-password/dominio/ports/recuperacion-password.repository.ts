export const RECUPERACION_PASSWORD_REPOSITORY = Symbol(
  'RECUPERACION_PASSWORD_REPOSITORY',
);

export interface UsuarioParaRecuperacion {
  idUsuario: bigint;
  correoInstitucional: string;
  estadoCuenta: string;
}

/** Último código emitido para el usuario que aún no se usó, reemplazó ni bloqueó. */
export interface RecuperacionVigente {
  idRecuperacion: bigint;
  codigoHash: string;
  fechaCreacion: Date;
  fechaExpiracion: Date;
  intentosFallidos: number;
}

export interface RecuperacionPasswordRepository {
  buscarUsuario(correo: string): Promise<UsuarioParaRecuperacion | null>;
  buscarVigente(idUsuario: bigint): Promise<RecuperacionVigente | null>;
  crear(
    idUsuario: bigint,
    codigoHash: string,
    fechaExpiracion: Date,
  ): Promise<bigint>;
  eliminar(idRecuperacion: bigint): Promise<void>;
  /** Marca como utilizados los demás códigos abiertos: solo vale el último enviado. */
  invalidarAnteriores(
    idUsuario: bigint,
    excepto: bigint,
    ahora: Date,
  ): Promise<void>;
  /** Suma un intento fallido; al llegar a `maximo` cierra el código. Devuelve los intentos acumulados. */
  registrarIntentoFallido(
    idRecuperacion: bigint,
    maximo: number,
    ahora: Date,
  ): Promise<number>;
  /**
   * En una transacción: consume el código (si sigue abierto y vigente), cambia la contraseña, confirma el correo
   * (recibir el código prueba que la persona controla la casilla) y revoca todas las sesiones abiertas.
   * Devuelve false si el código ya no estaba disponible.
   */
  restablecer(
    idRecuperacion: bigint,
    idUsuario: bigint,
    passwordHash: string,
    ahora: Date,
  ): Promise<boolean>;
}
