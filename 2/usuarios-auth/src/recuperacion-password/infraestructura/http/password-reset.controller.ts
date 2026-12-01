import {
  Body,
  Controller,
  HttpCode,
  HttpException,
  HttpStatus,
  Post,
  UsePipes,
} from '@nestjs/common';
import { createValidationPipe } from '../../../config/validation.pipe';
import { PasswordResetService } from '../../aplicacion/password-reset.service';
import { PasswordResetError } from '../../dominio/password-reset.error';
import {
  RestablecerPasswordDto,
  SolicitarRecuperacionDto,
} from './dto/password-reset.dto';

const ERROR_STATUS = {
  PASSWORD_RESET_DELIVERY_FAILED: HttpStatus.SERVICE_UNAVAILABLE,
  PASSWORD_RESET_CODE_INVALID: HttpStatus.BAD_REQUEST,
  PASSWORD_RESET_CODE_USED: HttpStatus.CONFLICT,
  PASSWORD_RESET_CODE_EXPIRED: HttpStatus.GONE,
  PASSWORD_RESET_TOO_MANY_ATTEMPTS: HttpStatus.TOO_MANY_REQUESTS,
};

/**
 * Recuperación de contraseña (públicas, sin JWT):
 * - POST /auth/recuperar-password  { correo_institucional }                    → 202 (misma respuesta exista o no)
 * - POST /auth/restablecer-password { correo_institucional, codigo, password } → 200
 */
@Controller('auth')
@UsePipes(
  createValidationPipe({
    code: 'PASSWORD_RESET_INVALID_REQUEST',
    message: 'Los datos para restablecer la contraseña no son válidos.',
  }),
)
export class PasswordResetController {
  constructor(private readonly passwordReset: PasswordResetService) {}

  @Post('recuperar-password')
  @HttpCode(HttpStatus.ACCEPTED)
  solicitar(@Body() dto: SolicitarRecuperacionDto) {
    return this.responder(
      this.passwordReset.solicitar(dto.correo_institucional),
    );
  }

  @Post('restablecer-password')
  @HttpCode(HttpStatus.OK)
  restablecer(@Body() dto: RestablecerPasswordDto) {
    return this.responder(
      this.passwordReset.restablecer(
        dto.correo_institucional,
        dto.codigo,
        dto.password,
      ),
    );
  }

  private async responder<T>(operacion: Promise<T>): Promise<T> {
    try {
      return await operacion;
    } catch (error) {
      if (!(error instanceof PasswordResetError)) throw error;
      const statusCode = ERROR_STATUS[error.code];
      throw new HttpException(
        { statusCode, code: error.code, message: error.message },
        statusCode,
      );
    }
  }
}
