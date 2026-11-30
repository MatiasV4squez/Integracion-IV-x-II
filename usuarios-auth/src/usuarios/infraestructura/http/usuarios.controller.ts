import {
  Controller,
  Post,
  Body,
  HttpCode,
  HttpStatus,
  UsePipes,
  BadRequestException,
  ConflictException,
  Get,
  NotFoundException,
  Param,
  Patch,
  Query,
  Req,
  UseGuards,
} from '@nestjs/common';
import { RegistrarUsuarioUseCase } from '../../aplicacion/registrar-usuario.use-case';
import { CorreoDuplicadoError } from '../../dominio/correo-duplicado.error';
import { AuthService } from '../../../auth/aplicacion/auth.service';
import { CreateUsuarioDto } from './dto/create-usuario.dto';
import { LoginDto } from '../../../auth/infraestructura/http/dto/login.dto';
import { createValidationPipe } from '../../../config/validation.pipe';
import {
  JwtAuthGuard,
  type AuthenticatedRequest,
} from '../../../auth/infraestructura/http/jwt-auth.guard';
import {
  ActualizarPerfilPropioUseCase,
  ConsultarPerfilPropioUseCase,
} from '../../aplicacion/perfil-propio.use-case';
import { ActualizarPerfilDto } from './dto/actualizar-perfil.dto';

const PERFIL_INVALIDO = {
  code: 'PERFIL_INVALIDO',
  message: 'Los datos del perfil no son válidos.',
};

function perfilNoEncontrado(): NotFoundException {
  return new NotFoundException({
    statusCode: 404,
    code: 'PERFIL_NO_ENCONTRADO',
    message: 'La cuenta no existe.',
  });
}
import { ConsultarDatosPublicosUseCase } from '../../aplicacion/consultar-datos-publicos.use-case';

@Controller('usuarios')
export class UsuariosController {
  constructor(
    private readonly registrarUsuario: RegistrarUsuarioUseCase,
    private readonly auth: AuthService,
    private readonly datosPublicos: ConsultarDatosPublicosUseCase,
    private readonly consultarPerfil: ConsultarPerfilPropioUseCase,
    private readonly actualizarPerfil: ActualizarPerfilPropioUseCase,
  ) {}

  @Post('registro')
  async crear(@Body() createUsuarioDto: CreateUsuarioDto) {
    try {
      const { usuario, verificacion } = await this.registrarUsuario.ejecutar({
        nombre: createUsuarioDto.nombre,
        correoInstitucional: createUsuarioDto.correo_institucional,
        password: createUsuarioDto.password_hash,
      });
      return {
        id: usuario.id_usuario?.toString(),
        nombre: usuario.nombre,
        correo: usuario.correo_institucional,
        estado: usuario.estado_cuenta,
        verificacion,
        mensaje:
          verificacion === 'ENLACE_GENERADO'
            ? 'Cuenta creada. Confirma tu correo institucional mediante el enlace de verificación para activarla.'
            : 'Cuenta creada, pero no pudimos entregar el enlace de verificación. Solicita uno nuevo para activar tu cuenta.',
      };
    } catch (error) {
      if (error instanceof CorreoDuplicadoError)
        throw new ConflictException(error.message);
      throw error;
    }
  }

  @Post('login')
  @HttpCode(HttpStatus.OK)
  @UsePipes(createValidationPipe())
  login(@Body() dto: LoginDto) {
    return this.auth.login(dto.correo_institucional, dto.password);
  }

  // Debe declararse antes de ':id' para que 'perfil' no se lea como un ID.
  @Get('perfil')
  @UseGuards(JwtAuthGuard)
  async perfilPropio(@Req() peticion: AuthenticatedRequest) {
    const perfil = await this.consultarPerfil.ejecutar(peticion.user.sub);
    if (perfil === 'NO_ENCONTRADO') throw perfilNoEncontrado();
    return perfil;
  }

  @Patch('perfil')
  @UseGuards(JwtAuthGuard)
  @UsePipes(createValidationPipe(PERFIL_INVALIDO))
  async editarPerfilPropio(
    @Req() peticion: AuthenticatedRequest,
    @Body() dto: ActualizarPerfilDto,
  ) {
    const cambios = Object.fromEntries(
      Object.entries(dto).filter(([, valor]) => valor !== undefined),
    );
    if (Object.keys(cambios).length === 0) {
      throw new BadRequestException({
        statusCode: 400,
        ...PERFIL_INVALIDO,
        details: ['Indique al menos un campo para actualizar.'],
      });
    }
    const perfil = await this.actualizarPerfil.ejecutar(
      peticion.user.sub,
      cambios,
    );
    if (perfil === 'NO_ENCONTRADO') throw perfilNoEncontrado();
    if (perfil === 'ASIGNATURA_INVALIDA') {
      throw new BadRequestException({
        statusCode: 400,
        ...PERFIL_INVALIDO,
        details: ['Cada asignatura debe ser un ID dentro del rango BIGINT.'],
      });
    }
    return perfil;
  }

  @Get()
  @UseGuards(JwtAuthGuard)
  consultarLote(@Query('ids') ids: unknown) {
    return this.consultarDatos(typeof ids === 'string' ? ids.split(',') : []);
  }

  @Get(':id')
  @UseGuards(JwtAuthGuard)
  async consultarUno(@Param('id') id: string) {
    const [usuario] = await this.consultarDatos([id]);
    if (!usuario) throw new NotFoundException('El usuario no existe.');
    return usuario;
  }

  private async consultarDatos(ids: string[]) {
    const resultado = await this.datosPublicos.ejecutar(ids);
    if (resultado === 'IDS_INVALIDOS') {
      throw new BadRequestException(
        'Indique entre 1 y 100 IDs de texto positivos dentro del rango BIGINT.',
      );
    }
    return resultado;
  }
}
