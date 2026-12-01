import { createHmac, randomInt, timingSafeEqual } from 'node:crypto';
import type { ResetCodeProvider } from '../../dominio/ports/password-reset.sender';

/**
 * Código numérico de 6 dígitos (cómodo de escribir en el celular). Se guarda el HMAC-SHA256 de
 * `idUsuario:codigo`, así el mismo código en dos cuentas produce huellas distintas.
 */
export class CryptoResetCodeProvider implements ResetCodeProvider {
  constructor(private readonly secret: string) {}

  generar(): string {
    return randomInt(0, 1_000_000).toString().padStart(6, '0');
  }

  hash(idUsuario: bigint, codigo: string): string {
    return createHmac('sha256', this.secret)
      .update(`password-reset:${idUsuario}:${codigo}`)
      .digest('hex');
  }

  coincide(hashGuardado: string, idUsuario: bigint, codigo: string): boolean {
    const esperado = Buffer.from(hashGuardado, 'hex');
    const recibido = Buffer.from(this.hash(idUsuario, codigo), 'hex');
    return (
      esperado.length === recibido.length && timingSafeEqual(esperado, recibido)
    );
  }
}
