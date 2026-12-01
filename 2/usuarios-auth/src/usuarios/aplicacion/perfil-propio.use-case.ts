import { usuarioIdValido } from '../../auth/dominio/usuario-id';
import type {
  CambiosPerfil,
  PerfilRepository,
  PerfilUsuario,
} from '../dominio/ports/perfil.repository';

export type ResultadoPerfil = PerfilUsuario | 'NO_ENCONTRADO';
export type ResultadoActualizacion = ResultadoPerfil | 'ASIGNATURA_INVALIDA';

// El identificador sale siempre del JWT verificado: nadie consulta ni edita perfiles ajenos.
export class ConsultarPerfilPropioUseCase {
  constructor(private readonly perfiles: PerfilRepository) {}

  async ejecutar(idUsuario: string): Promise<ResultadoPerfil> {
    if (!usuarioIdValido(idUsuario)) return 'NO_ENCONTRADO';
    return (await this.perfiles.obtener(BigInt(idUsuario))) ?? 'NO_ENCONTRADO';
  }
}

export class ActualizarPerfilPropioUseCase {
  constructor(private readonly perfiles: PerfilRepository) {}

  async ejecutar(
    idUsuario: string,
    cambios: CambiosPerfil,
  ): Promise<ResultadoActualizacion> {
    if (!usuarioIdValido(idUsuario)) return 'NO_ENCONTRADO';
    // El DTO valida el formato; aquí se descarta lo que excede BIGINT.
    if (cambios.asignaturas_interes?.some((id) => !usuarioIdValido(id))) {
      return 'ASIGNATURA_INVALIDA';
    }
    return (
      (await this.perfiles.actualizar(BigInt(idUsuario), cambios)) ??
      'NO_ENCONTRADO'
    );
  }
}
