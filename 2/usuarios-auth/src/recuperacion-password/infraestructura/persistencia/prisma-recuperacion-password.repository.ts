import { Injectable } from '@nestjs/common';
import { PrismaService } from '../../../prisma/prisma.service';
import type { RecuperacionPasswordRepository } from '../../dominio/ports/recuperacion-password.repository';

@Injectable()
export class PrismaRecuperacionPasswordRepository implements RecuperacionPasswordRepository {
  constructor(private readonly prisma: PrismaService) {}

  async buscarUsuario(correo: string) {
    const usuario = await this.prisma.usuario.findUnique({
      where: { correo_institucional: correo },
      select: {
        id_usuario: true,
        correo_institucional: true,
        estado_cuenta: true,
      },
    });
    return usuario
      ? {
          idUsuario: usuario.id_usuario,
          correoInstitucional: usuario.correo_institucional,
          estadoCuenta: usuario.estado_cuenta,
        }
      : null;
  }

  async buscarVigente(idUsuario: bigint) {
    const recuperacion = await this.prisma.recuperacionPassword.findFirst({
      where: { id_usuario: idUsuario, fecha_utilizacion: null },
      orderBy: [{ fecha_creacion: 'desc' }, { id_recuperacion: 'desc' }],
    });
    return recuperacion
      ? {
          idRecuperacion: recuperacion.id_recuperacion,
          codigoHash: recuperacion.codigo_hash,
          fechaCreacion: recuperacion.fecha_creacion,
          fechaExpiracion: recuperacion.fecha_expiracion,
          intentosFallidos: recuperacion.intentos_fallidos,
        }
      : null;
  }

  async crear(idUsuario: bigint, codigoHash: string, fechaExpiracion: Date) {
    const recuperacion = await this.prisma.recuperacionPassword.create({
      data: {
        id_usuario: idUsuario,
        codigo_hash: codigoHash,
        fecha_expiracion: fechaExpiracion,
      },
      select: { id_recuperacion: true },
    });
    return recuperacion.id_recuperacion;
  }

  async eliminar(idRecuperacion: bigint): Promise<void> {
    await this.prisma.recuperacionPassword.delete({
      where: { id_recuperacion: idRecuperacion },
    });
  }

  async invalidarAnteriores(
    idUsuario: bigint,
    excepto: bigint,
    ahora: Date,
  ): Promise<void> {
    await this.prisma.recuperacionPassword.updateMany({
      where: {
        id_usuario: idUsuario,
        id_recuperacion: { not: excepto },
        fecha_utilizacion: null,
      },
      data: { fecha_utilizacion: ahora },
    });
  }

  registrarIntentoFallido(
    idRecuperacion: bigint,
    maximo: number,
    ahora: Date,
  ): Promise<number> {
    return this.prisma.$transaction(async (tx) => {
      const { intentos_fallidos } = await tx.recuperacionPassword.update({
        where: { id_recuperacion: idRecuperacion },
        data: { intentos_fallidos: { increment: 1 } },
        select: { intentos_fallidos: true },
      });
      if (intentos_fallidos >= maximo) {
        await tx.recuperacionPassword.updateMany({
          where: { id_recuperacion: idRecuperacion, fecha_utilizacion: null },
          data: { fecha_utilizacion: ahora },
        });
      }
      return intentos_fallidos;
    });
  }

  restablecer(
    idRecuperacion: bigint,
    idUsuario: bigint,
    passwordHash: string,
    ahora: Date,
  ): Promise<boolean> {
    return this.prisma.$transaction(async (tx) => {
      // Solo una petición concurrente puede consumir el código.
      const consumido = await tx.recuperacionPassword.updateMany({
        where: {
          id_recuperacion: idRecuperacion,
          fecha_utilizacion: null,
          fecha_expiracion: { gt: ahora },
        },
        data: { fecha_utilizacion: ahora },
      });
      if (consumido.count !== 1) return false;
      await tx.usuario.update({
        where: { id_usuario: idUsuario },
        data: { password_hash: passwordHash, correo_verificado: true },
      });
      await tx.usuario.updateMany({
        where: { id_usuario: idUsuario, estado_cuenta: 'INACTIVO' },
        data: { estado_cuenta: 'ACTIVO' },
      });
      // Cualquier sesión abierta (por ejemplo, de quien conocía la contraseña anterior) queda revocada.
      await tx.sesion.updateMany({
        where: { id_usuario: idUsuario, fecha_revocacion: null },
        data: { fecha_revocacion: ahora },
      });
      return true;
    });
  }
}
