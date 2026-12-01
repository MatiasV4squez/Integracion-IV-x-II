export const PASSWORD_RESET_SENDER = Symbol('PASSWORD_RESET_SENDER');

export interface PasswordResetSender {
  enviar(
    destinatario: string,
    codigo: string,
    vigenciaMinutos: number,
  ): Promise<void>;
}

/** Genera el código de 6 dígitos y calcula su huella (HMAC) para guardarla. */
export interface ResetCodeProvider {
  generar(): string;
  hash(idUsuario: bigint, codigo: string): string;
  /** Comparación en tiempo constante. */
  coincide(hashGuardado: string, idUsuario: bigint, codigo: string): boolean;
}
