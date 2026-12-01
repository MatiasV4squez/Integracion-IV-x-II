import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { PasswordResetService } from '../../aplicacion/password-reset.service';
import type {
  RecuperacionPasswordRepository,
  RecuperacionVigente,
  UsuarioParaRecuperacion,
} from '../../dominio/ports/recuperacion-password.repository';
import { CryptoResetCodeProvider } from '../seguridad/crypto-reset-code.provider';
import { PasswordResetController } from './password-reset.controller';

type Fila = RecuperacionVigente & {
  idUsuario: bigint;
  fechaUtilizacion: Date | null;
};

/** Repositorio en memoria con las mismas reglas que el de Prisma. */
class RecuperacionesEnMemoria implements RecuperacionPasswordRepository {
  usuarios = new Map<string, UsuarioParaRecuperacion>();
  filas: Fila[] = [];
  passwords = new Map<bigint, string>();
  sesionesRevocadas: bigint[] = [];

  buscarUsuario(correo: string) {
    return Promise.resolve(this.usuarios.get(correo) ?? null);
  }
  buscarVigente(idUsuario: bigint) {
    const abiertas = this.filas.filter(
      (f) => f.idUsuario === idUsuario && !f.fechaUtilizacion,
    );
    return Promise.resolve(abiertas.at(-1) ?? null);
  }
  crear(idUsuario: bigint, codigoHash: string, fechaExpiracion: Date) {
    const idRecuperacion = BigInt(this.filas.length + 1);
    this.filas.push({
      idRecuperacion,
      idUsuario,
      codigoHash,
      fechaCreacion: new Date(),
      fechaExpiracion,
      intentosFallidos: 0,
      fechaUtilizacion: null,
    });
    return Promise.resolve(idRecuperacion);
  }
  eliminar(id: bigint) {
    this.filas = this.filas.filter((f) => f.idRecuperacion !== id);
    return Promise.resolve();
  }
  invalidarAnteriores(idUsuario: bigint, excepto: bigint, ahora: Date) {
    for (const f of this.filas) {
      if (f.idUsuario === idUsuario && f.idRecuperacion !== excepto) {
        f.fechaUtilizacion ??= ahora;
      }
    }
    return Promise.resolve();
  }
  registrarIntentoFallido(id: bigint, maximo: number, ahora: Date) {
    const f = this.filas.find((x) => x.idRecuperacion === id)!;
    f.intentosFallidos += 1;
    if (f.intentosFallidos >= maximo) f.fechaUtilizacion ??= ahora;
    return Promise.resolve(f.intentosFallidos);
  }
  restablecer(id: bigint, idUsuario: bigint, hash: string, ahora: Date) {
    const f = this.filas.find((x) => x.idRecuperacion === id);
    if (!f || f.fechaUtilizacion || f.fechaExpiracion <= ahora) {
      return Promise.resolve(false);
    }
    f.fechaUtilizacion = ahora;
    this.passwords.set(idUsuario, hash);
    this.sesionesRevocadas.push(idUsuario);
    return Promise.resolve(true);
  }
}

describe('Recuperación de contraseña (POST /auth/recuperar-password y /auth/restablecer-password)', () => {
  const correo = 'ana@alu.uct.cl';
  let app: INestApplication;
  let repo: RecuperacionesEnMemoria;
  let enviados: { destinatario: string; codigo: string }[];

  beforeEach(async () => {
    repo = new RecuperacionesEnMemoria();
    repo.usuarios.set(correo, {
      idUsuario: 7n,
      correoInstitucional: correo,
      estadoCuenta: 'ACTIVO',
    });
    enviados = [];
    const service = new PasswordResetService(
      repo,
      {
        enviar: (destinatario, codigo) => {
          enviados.push({ destinatario, codigo });
          return Promise.resolve();
        },
      },
      new CryptoResetCodeProvider('s'.repeat(32)),
      { generarHash: (p) => Promise.resolve(`argon2:${p}`) },
      { ttlMinutos: 15, maxIntentos: 5, esperaReenvioSegundos: 60 },
    );
    const modulo = await Test.createTestingModule({
      controllers: [PasswordResetController],
      providers: [{ provide: PasswordResetService, useValue: service }],
    }).compile();
    app = modulo.createNestApplication();
    await app.init();
  });

  afterEach(() => app.close());

  const solicitar = (correo_institucional: string) =>
    request(app.getHttpServer())
      .post('/auth/recuperar-password')
      .send({ correo_institucional });

  const restablecer = (body: Record<string, unknown>) =>
    request(app.getHttpServer()).post('/auth/restablecer-password').send(body);

  it('responde igual exista o no la cuenta y solo envía a la existente', async () => {
    const existe = await solicitar('  ANA@alu.uct.cl ');
    const noExiste = await solicitar('nadie@alu.uct.cl');
    expect(existe.status).toBe(202);
    expect(noExiste.status).toBe(202);
    expect(existe.body).toEqual(noExiste.body);
    expect(enviados).toHaveLength(1);
    expect(enviados[0].destinatario).toBe(correo);
    expect(enviados[0].codigo).toMatch(/^\d{6}$/);
  });

  it('cambia la contraseña con el código correcto, revoca sesiones y no se reutiliza', async () => {
    await solicitar(correo);
    const { codigo } = enviados[0];
    const ok = await restablecer({
      correo_institucional: correo,
      codigo,
      password: 'nueva1234',
    });
    expect(ok.status).toBe(200);
    expect(repo.passwords.get(7n)).toBe('argon2:nueva1234');
    expect(repo.sesionesRevocadas).toEqual([7n]);

    const otra = await restablecer({
      correo_institucional: correo,
      codigo,
      password: 'otra12345',
    });
    expect(otra.status).toBe(400);
    expect(otra.body.code).toBe('PASSWORD_RESET_CODE_INVALID');
  });

  it('bloquea el código tras 5 intentos fallidos (429)', async () => {
    await solicitar(correo);
    const incorrecto = enviados[0].codigo === '000000' ? '111111' : '000000';
    const estados: number[] = [];
    for (let i = 0; i < 5; i++) {
      const res = await restablecer({
        correo_institucional: correo,
        codigo: incorrecto,
        password: 'nueva1234',
      });
      estados.push(res.status);
    }
    expect(estados).toEqual([400, 400, 400, 400, 429]);
    const conElBueno = await restablecer({
      correo_institucional: correo,
      codigo: enviados[0].codigo,
      password: 'nueva1234',
    });
    expect(conElBueno.status).toBe(400);
  });

  it('valida el cuerpo: código de 6 dígitos y contraseña con letra y número', async () => {
    const res = await restablecer({
      correo_institucional: correo,
      codigo: '12ab',
      password: 'sololetras',
    });
    expect(res.status).toBe(400);
    expect(res.body.code).toBe('PASSWORD_RESET_INVALID_REQUEST');
  });

  it('no envía otro código antes de un minuto (evita bombardear la casilla)', async () => {
    await solicitar(correo);
    await solicitar(correo);
    expect(enviados).toHaveLength(1);
  });
});
