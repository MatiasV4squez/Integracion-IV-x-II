import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import nodemailer from 'nodemailer';
import type { Transporter } from 'nodemailer';
import type { PasswordResetSender } from '../../dominio/ports/password-reset.sender';

/** Envía el código por SMTP (misma configuración que la verificación de correo). */
@Injectable()
export class SmtpPasswordResetSender implements PasswordResetSender {
  private readonly transporter: Transporter;
  private readonly remitente: string;

  constructor(config: ConfigService) {
    this.remitente = config.getOrThrow<string>('SMTP_FROM');
    const user = config.get<string>('SMTP_USER');
    const pass = config.get<string>('SMTP_PASSWORD');
    this.transporter = nodemailer.createTransport({
      host: config.getOrThrow<string>('SMTP_HOST'),
      port: config.getOrThrow<number>('SMTP_PORT'),
      secure: config.getOrThrow<boolean>('SMTP_SECURE'),
      auth: user && pass ? { user, pass } : undefined,
      connectionTimeout: 5_000,
      greetingTimeout: 5_000,
      socketTimeout: 10_000,
    });
  }

  async enviar(
    destinatario: string,
    codigo: string,
    vigenciaMinutos: number,
  ): Promise<void> {
    await this.transporter.sendMail({
      from: this.remitente,
      to: destinatario,
      subject: `Tu código para restablecer la contraseña de STP: ${codigo}`,
      text: [
        'Recibimos una solicitud para restablecer la contraseña de tu cuenta en STP.',
        `Tu código es: ${codigo}`,
        `Ingrésalo en la app dentro de los próximos ${vigenciaMinutos} minutos.`,
        'Si no lo pediste, ignora este mensaje: tu contraseña no cambiará.',
      ].join('\n\n'),
      html: [
        '<p>Recibimos una solicitud para restablecer la contraseña de tu cuenta en STP.</p>',
        `<p style="font-size:24px;font-weight:bold;letter-spacing:4px">${codigo}</p>`,
        `<p>Ingrésalo en la app dentro de los próximos ${vigenciaMinutos} minutos.</p>`,
        '<p>Si no lo pediste, ignora este mensaje: tu contraseña no cambiará.</p>',
      ].join(''),
    });
  }
}

/** Desarrollo (SMTP_DISABLED=true): deja el código en el log en vez de enviarlo. */
export class LogPasswordResetSender implements PasswordResetSender {
  private readonly logger = new Logger(LogPasswordResetSender.name);

  async enviar(destinatario: string, codigo: string): Promise<void> {
    this.logger.log(`Código de recuperación para ${destinatario}: ${codigo}`);
  }
}
