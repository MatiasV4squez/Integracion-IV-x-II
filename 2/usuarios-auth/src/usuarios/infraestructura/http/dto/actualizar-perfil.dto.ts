import { Transform } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayUnique,
  IsArray,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  ValidateIf,
} from 'class-validator';
import { LIMITES_PERFIL } from '../../../dominio/ports/perfil.repository';

const recortar = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() : value;

// Un texto opcional vacío equivale a borrarlo.
const recortarOpcional = ({ value }: { value: unknown }) =>
  typeof value === 'string' ? value.trim() || null : value;

export class ActualizarPerfilDto {
  // A diferencia de @IsOptional, rechaza null: el nombre no se puede borrar.
  @ValidateIf((_, valor) => valor !== undefined)
  @Transform(recortar)
  @IsString({ message: 'El nombre debe ser texto.' })
  @IsNotEmpty({ message: 'El nombre es obligatorio.' })
  @MaxLength(LIMITES_PERFIL.nombre, {
    message: `El nombre admite hasta ${LIMITES_PERFIL.nombre} caracteres.`,
  })
  nombre?: string;

  @ValidateIf((_, valor) => valor !== undefined && valor !== null)
  @Transform(recortarOpcional)
  @IsString({ message: 'La carrera debe ser texto.' })
  @MaxLength(LIMITES_PERFIL.carrera, {
    message: `La carrera admite hasta ${LIMITES_PERFIL.carrera} caracteres.`,
  })
  carrera?: string | null;

  @ValidateIf((_, valor) => valor !== undefined && valor !== null)
  @IsInt({ message: 'El semestre debe ser un número entero.' })
  @Min(LIMITES_PERFIL.semestreMinimo, {
    message: `El semestre debe estar entre ${LIMITES_PERFIL.semestreMinimo} y ${LIMITES_PERFIL.semestreMaximo}.`,
  })
  @Max(LIMITES_PERFIL.semestreMaximo, {
    message: `El semestre debe estar entre ${LIMITES_PERFIL.semestreMinimo} y ${LIMITES_PERFIL.semestreMaximo}.`,
  })
  semestre_actual?: number | null;

  @ValidateIf((_, valor) => valor !== undefined && valor !== null)
  @Transform(recortarOpcional)
  @IsString({ message: 'La biografía debe ser texto.' })
  @MaxLength(LIMITES_PERFIL.biografia, {
    message: `La biografía admite hasta ${LIMITES_PERFIL.biografia} caracteres.`,
  })
  biografia?: string | null;

  @IsOptional()
  @IsArray({ message: 'Las asignaturas de interés deben ser una lista.' })
  @ArrayMaxSize(LIMITES_PERFIL.asignaturasInteres, {
    message: `Elige como máximo ${LIMITES_PERFIL.asignaturasInteres} asignaturas.`,
  })
  @ArrayUnique({ message: 'Las asignaturas de interés no pueden repetirse.' })
  @IsString({ each: true, message: 'Cada asignatura debe ser un ID de texto.' })
  @Matches(/^[1-9]\d{0,18}$/, {
    each: true,
    message: 'Cada asignatura debe ser un ID positivo.',
  })
  asignaturas_interes?: string[];
}
