import { Transform } from 'class-transformer';
import { IsString, Matches, MaxLength, MinLength } from 'class-validator';
import { CorreoInstitucionalDto } from '../../../../auth/infraestructura/http/dto/correo-institucional.dto';

export class SolicitarRecuperacionDto extends CorreoInstitucionalDto {}

export class RestablecerPasswordDto extends CorreoInstitucionalDto {
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.replace(/\s+/g, '') : value,
  )
  @IsString()
  @Matches(/^\d{6}$/, { message: 'El código tiene 6 dígitos.' })
  codigo: string;

  // Misma política que la app: 8 a 128 caracteres, con al menos una letra y un número.
  @IsString()
  @MinLength(8, { message: 'La contraseña debe tener al menos 8 caracteres.' })
  @MaxLength(128, {
    message: 'La contraseña puede tener como máximo 128 caracteres.',
  })
  @Matches(/[A-Za-z]/, { message: 'La contraseña debe incluir una letra.' })
  @Matches(/\d/, { message: 'La contraseña debe incluir un número.' })
  password: string;
}
