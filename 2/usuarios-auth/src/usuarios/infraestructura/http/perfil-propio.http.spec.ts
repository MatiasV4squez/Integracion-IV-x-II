import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { AuthService } from '../../../auth/aplicacion/auth.service';
import { JwtAuthGuard } from '../../../auth/infraestructura/http/jwt-auth.guard';
import { ConsultarDatosPublicosUseCase } from '../../aplicacion/consultar-datos-publicos.use-case';
import {
  ActualizarPerfilPropioUseCase,
  ConsultarPerfilPropioUseCase,
} from '../../aplicacion/perfil-propio.use-case';
import { RegistrarUsuarioUseCase } from '../../aplicacion/registrar-usuario.use-case';
import type {
  CambiosPerfil,
  PerfilRepository,
  PerfilUsuario,
} from '../../dominio/ports/perfil.repository';
import { UsuariosController } from './usuarios.controller';

// Repositorio en memoria: permite comprobar la persistencia entre peticiones.
class PerfilesEnMemoria implements PerfilRepository {
  readonly filas = new Map<bigint, PerfilUsuario>();

  obtener(id: bigint) {
    const fila = this.filas.get(id);
    return Promise.resolve(fila ? structuredClone(fila) : null);
  }

  actualizar(id: bigint, cambios: CambiosPerfil) {
    const fila = this.filas.get(id);
    if (!fila) return Promise.resolve(null);
    Object.assign(fila, cambios);
    return Promise.resolve(structuredClone(fila));
  }
}

const perfilBase = (id: string, nombre: string): PerfilUsuario => ({
  id,
  nombre,
  correo_institucional: `${nombre.toLowerCase()}@alu.uct.cl`,
  carrera: null,
  semestre_actual: null,
  biografia: null,
  asignaturas_interes: [],
});

describe('Perfil propio (GET/PATCH /usuarios/perfil)', () => {
  let app: INestApplication;
  let perfiles: PerfilesEnMemoria;
  const datosPublicos = { ejecutar: jest.fn() };

  beforeEach(async () => {
    perfiles = new PerfilesEnMemoria();
    perfiles.filas.set(7n, perfilBase('7', 'Ana'));
    perfiles.filas.set(8n, perfilBase('8', 'Bruno'));

    const modulo = await Test.createTestingModule({
      controllers: [UsuariosController],
      providers: [
        { provide: RegistrarUsuarioUseCase, useValue: { ejecutar: jest.fn() } },
        { provide: AuthService, useValue: { login: jest.fn() } },
        { provide: ConsultarDatosPublicosUseCase, useValue: datosPublicos },
        {
          provide: ConsultarPerfilPropioUseCase,
          useValue: new ConsultarPerfilPropioUseCase(perfiles),
        },
        {
          provide: ActualizarPerfilPropioUseCase,
          useValue: new ActualizarPerfilPropioUseCase(perfiles),
        },
      ],
    })
      // El guard real verifica el JWT; aquí la cabecera X-Usuario simula el `sub` verificado.
      .overrideGuard(JwtAuthGuard)
      .useValue({
        canActivate: (contexto: {
          switchToHttp(): {
            getRequest(): { headers: Record<string, string>; user?: unknown };
          };
        }) => {
          const peticion = contexto.switchToHttp().getRequest();
          const sub = peticion.headers['x-usuario'];
          if (!sub) return false;
          peticion.user = {
            sub,
            jti: 'j',
            correo_institucional: '',
            roles: [],
          };
          return true;
        },
      })
      .compile();

    app = modulo.createNestApplication();
    await app.init();
  });

  afterEach(async () => {
    await app.close();
    jest.clearAllMocks();
  });

  it('exige sesión para consultar y editar', async () => {
    await request(app.getHttpServer()).get('/usuarios/perfil').expect(403);
    await request(app.getHttpServer())
      .patch('/usuarios/perfil')
      .send({ nombre: 'X' })
      .expect(403);
    expect(perfiles.filas.get(7n)?.nombre).toBe('Ana');
  });

  it('devuelve solo el perfil del usuario de la sesión y no lo confunde con :id', async () => {
    const { body } = await request(app.getHttpServer())
      .get('/usuarios/perfil')
      .set('X-Usuario', '7')
      .expect(200);
    expect(body).toEqual(perfilBase('7', 'Ana'));
    expect(datosPublicos.ejecutar).not.toHaveBeenCalled();
  });

  it('guarda los cambios, los conserva en consultas posteriores y no toca otras cuentas', async () => {
    const cambios = {
      nombre: '  Ana Pérez ',
      carrera: 'Ingeniería Civil Informática',
      semestre_actual: 5,
      biografia: 'Me gusta enseñar cálculo.',
      asignaturas_interes: ['3', '12'],
    };
    const { body } = await request(app.getHttpServer())
      .patch('/usuarios/perfil')
      .set('X-Usuario', '7')
      .send(cambios)
      .expect(200);
    const esperado = {
      ...perfilBase('7', 'Ana'),
      nombre: 'Ana Pérez',
      carrera: 'Ingeniería Civil Informática',
      semestre_actual: 5,
      biografia: 'Me gusta enseñar cálculo.',
      asignaturas_interes: ['3', '12'],
    };
    expect(body).toEqual(esperado);

    const consulta = await request(app.getHttpServer())
      .get('/usuarios/perfil')
      .set('X-Usuario', '7')
      .expect(200);
    expect(consulta.body).toEqual(esperado);
    expect(perfiles.filas.get(8n)).toEqual(perfilBase('8', 'Bruno'));
  });

  it('ignora un id del cuerpo: no permite editar el perfil de otra cuenta', async () => {
    await request(app.getHttpServer())
      .patch('/usuarios/perfil')
      .set('X-Usuario', '7')
      .send({ id: '8', nombre: 'Intruso' })
      .expect(400);
    expect(perfiles.filas.get(8n)?.nombre).toBe('Bruno');
    expect(perfiles.filas.get(7n)?.nombre).toBe('Ana');
  });

  it('borra datos opcionales con null o texto vacío', async () => {
    perfiles.filas.get(7n)!.carrera = 'Derecho';
    perfiles.filas.get(7n)!.semestre_actual = 3;
    const { body } = await request(app.getHttpServer())
      .patch('/usuarios/perfil')
      .set('X-Usuario', '7')
      .send({ carrera: '   ', semestre_actual: null, biografia: null })
      .expect(200);
    expect(body).toMatchObject({
      carrera: null,
      semestre_actual: null,
      biografia: null,
    });
  });

  it.each([
    [{}],
    [{ nombre: null }],
    [{ nombre: '   ' }],
    [{ nombre: 'a'.repeat(151) }],
    [{ carrera: 'a'.repeat(151) }],
    [{ biografia: 'a'.repeat(1001) }],
    [{ semestre_actual: 0 }],
    [{ semestre_actual: 15 }],
    [{ semestre_actual: 2.5 }],
    [{ semestre_actual: '3' }],
    [{ asignaturas_interes: 'uno' }],
    [{ asignaturas_interes: [1] }],
    [{ asignaturas_interes: ['0'] }],
    [{ asignaturas_interes: ['3', '3'] }],
    [{ asignaturas_interes: ['9999999999999999999'] }],
    [{ asignaturas_interes: Array.from({ length: 11 }, (_, i) => `${i + 1}`) }],
    [{ correo_institucional: 'otro@alu.uct.cl' }],
  ])('rechaza datos inválidos sin modificar el perfil: %j', async (cuerpo) => {
    const { body } = await request(app.getHttpServer())
      .patch('/usuarios/perfil')
      .set('X-Usuario', '7')
      .send(cuerpo)
      .expect(400);
    expect(body.code).toBe('PERFIL_INVALIDO');
    expect(perfiles.filas.get(7n)).toEqual(perfilBase('7', 'Ana'));
  });

  it('responde 404 si la cuenta de la sesión ya no existe', async () => {
    await request(app.getHttpServer())
      .get('/usuarios/perfil')
      .set('X-Usuario', '99')
      .expect(404);
    await request(app.getHttpServer())
      .patch('/usuarios/perfil')
      .set('X-Usuario', '99')
      .send({ nombre: 'Nadie' })
      .expect(404);
  });
});
