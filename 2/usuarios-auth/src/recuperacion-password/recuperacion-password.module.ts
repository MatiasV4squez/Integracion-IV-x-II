import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AuthModule } from '../auth/auth.module';
import { PasswordService } from '../auth/infraestructura/seguridad/password.service';
import { PrismaModule } from '../prisma/prisma.module';
import { PasswordResetService } from './aplicacion/password-reset.service';
import {
  PASSWORD_RESET_SENDER,
  type PasswordResetSender,
} from './dominio/ports/password-reset.sender';
import {
  RECUPERACION_PASSWORD_REPOSITORY,
  type RecuperacionPasswordRepository,
} from './dominio/ports/recuperacion-password.repository';
import {
  LogPasswordResetSender,
  SmtpPasswordResetSender,
} from './infraestructura/correo/password-reset.senders';
import { PasswordResetController } from './infraestructura/http/password-reset.controller';
import { PrismaRecuperacionPasswordRepository } from './infraestructura/persistencia/prisma-recuperacion-password.repository';
import { CryptoResetCodeProvider } from './infraestructura/seguridad/crypto-reset-code.provider';

@Module({
  imports: [PrismaModule, AuthModule],
  controllers: [PasswordResetController],
  providers: [
    {
      provide: RECUPERACION_PASSWORD_REPOSITORY,
      useClass: PrismaRecuperacionPasswordRepository,
    },
    {
      provide: PASSWORD_RESET_SENDER,
      inject: [ConfigService],
      useFactory: (config: ConfigService) =>
        config.getOrThrow<boolean>('SMTP_DISABLED')
          ? new LogPasswordResetSender()
          : new SmtpPasswordResetSender(config),
    },
    {
      provide: PasswordResetService,
      inject: [
        RECUPERACION_PASSWORD_REPOSITORY,
        PASSWORD_RESET_SENDER,
        PasswordService,
        ConfigService,
      ],
      useFactory: (
        repository: RecuperacionPasswordRepository,
        sender: PasswordResetSender,
        contrasenas: PasswordService,
        config: ConfigService,
      ) =>
        new PasswordResetService(
          repository,
          sender,
          // Reutiliza el secreto de verificación: no exige configurar variables nuevas al desplegar.
          new CryptoResetCodeProvider(
            config.getOrThrow<string>('EMAIL_VERIFICATION_SECRET'),
          ),
          contrasenas,
          {
            ttlMinutos: config.getOrThrow<number>('PASSWORD_RESET_TTL_MINUTES'),
            maxIntentos: 5,
            esperaReenvioSegundos: 60,
          },
        ),
    },
  ],
})
export class RecuperacionPasswordModule {}
