import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsIn, IsOptional, IsString, MaxLength } from 'class-validator';
import { MODALIDADES_ENCUENTRO } from '../../dominio/entidades/encuentro-sesion';

export class EditarEncuentroDto {
  @ApiProperty({ enum: MODALIDADES_ENCUENTRO })
  @IsIn(MODALIDADES_ENCUENTRO)
  modalidad: (typeof MODALIDADES_ENCUENTRO)[number];

  @ApiPropertyOptional({ nullable: true, maxLength: 255 })
  @IsOptional()
  @IsString()
  @MaxLength(255)
  lugar?: string | null;

  @ApiPropertyOptional({ nullable: true, maxLength: 2048 })
  @IsOptional()
  @IsString()
  @MaxLength(2048)
  enlace?: string | null;
}
