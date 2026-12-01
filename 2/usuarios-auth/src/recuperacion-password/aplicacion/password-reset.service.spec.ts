import { PasswordResetService } from './password-reset.service';
import { PasswordResetError } from '../dominio/password-reset.error';

describe('PasswordResetService', () => {
  const ahora = new Date('2026-12-01T12:00:00Z');
  const usuario = {
    idUsuario: 1n,
    correoInstitucional: 'ana@alu.uct.cl',
    estadoCuenta: 'ACTIVO',
  };
  const repository = {
    buscarUsuario: jest.fn(),
    buscarVigente: jest.fn(),
    crear: jest.fn(),
    eliminar: jest.fn(),
    invalidarAnteriores: jest.fn(),
    registrarIntentoFallido: jest.fn(),
    restablecer: jest.fn(),
  };
  const sender = { enviar: jest.fn() };
  const codigos = {
    generar: () => '123456',
    hash: (id: bigint, c: string) => `h:${id}:${c}`,
    coincide: (h: string, id: bigint, c: string) => h === `h:${id}:${c}`,
  };
  const hasher = {
    generarHash: jest.fn((p: string) => Promise.resolve(`x:${p}`)),
  };
  const vigente = (over = {}) => ({
    idRecuperacion: 9n,
    codigoHash: 'h:1:123456',
    fechaCreacion: new Date(ahora.getTime() - 120_000),
    fechaExpiracion: new Date(ahora.getTime() + 60_000),
    intentosFallidos: 0,
    ...over,
  });
  let service: PasswordResetService;

  const falla = async (p: Promise<unknown>, code: string) => {
    await expect(p).rejects.toBeInstanceOf(PasswordResetError);
    await expect(p).rejects.toMatchObject({ code });
  };

  beforeEach(() => {
    jest.clearAllMocks();
    repository.buscarUsuario.mockResolvedValue(usuario);
    repository.buscarVigente.mockResolvedValue(null);
    repository.crear.mockResolvedValue(9n);
    repository.restablecer.mockResolvedValue(true);
    sender.enviar.mockResolvedValue(undefined);
    service = new PasswordResetService(
      repository,
      sender,
      codigos,
      hasher,
      { ttlMinutos: 15, maxIntentos: 5, esperaReenvioSegundos: 60 },
      () => ahora,
    );
  });

  it('guarda solo la huella del código, lo envía y cierra los anteriores', async () => {
    await service.solicitar(usuario.correoInstitucional);
    expect(repository.crear).toHaveBeenCalledWith(
      1n,
      'h:1:123456',
      new Date(ahora.getTime() + 15 * 60_000),
    );
    expect(sender.enviar).toHaveBeenCalledWith('ana@alu.uct.cl', '123456', 15);
    expect(repository.invalidarAnteriores).toHaveBeenCalledWith(1n, 9n, ahora);
  });

  it('no envía nada a cuentas suspendidas ni inexistentes', async () => {
    repository.buscarUsuario.mockResolvedValueOnce({
      ...usuario,
      estadoCuenta: 'SUSPENDIDO',
    });
    await service.solicitar(usuario.correoInstitucional);
    repository.buscarUsuario.mockResolvedValueOnce(null);
    await service.solicitar('nadie@alu.uct.cl');
    expect(sender.enviar).not.toHaveBeenCalled();
  });

  it('si el correo falla, borra el código nuevo y responde 503', async () => {
    sender.enviar.mockRejectedValueOnce(new Error('SMTP caído'));
    await falla(
      service.solicitar(usuario.correoInstitucional),
      'PASSWORD_RESET_DELIVERY_FAILED',
    );
    expect(repository.eliminar).toHaveBeenCalledWith(9n);
    expect(repository.invalidarAnteriores).not.toHaveBeenCalled();
  });

  it('restablece con el código correcto y guarda el hash de la contraseña', async () => {
    repository.buscarVigente.mockResolvedValue(vigente());
    await service.restablecer(
      usuario.correoInstitucional,
      '123456',
      'nueva1234',
    );
    expect(repository.restablecer).toHaveBeenCalledWith(
      9n,
      1n,
      'x:nueva1234',
      ahora,
    );
  });

  it('distingue código vencido, inválido, bloqueado y ya utilizado', async () => {
    repository.buscarVigente.mockResolvedValue(
      vigente({ fechaExpiracion: ahora }),
    );
    await falla(
      service.restablecer(usuario.correoInstitucional, '123456', 'nueva1234'),
      'PASSWORD_RESET_CODE_EXPIRED',
    );

    repository.buscarVigente.mockResolvedValue(vigente());
    repository.registrarIntentoFallido.mockResolvedValueOnce(1);
    await falla(
      service.restablecer(usuario.correoInstitucional, '000000', 'nueva1234'),
      'PASSWORD_RESET_CODE_INVALID',
    );

    repository.registrarIntentoFallido.mockResolvedValueOnce(5);
    await falla(
      service.restablecer(usuario.correoInstitucional, '000000', 'nueva1234'),
      'PASSWORD_RESET_TOO_MANY_ATTEMPTS',
    );

    repository.restablecer.mockResolvedValueOnce(false);
    await falla(
      service.restablecer(usuario.correoInstitucional, '123456', 'nueva1234'),
      'PASSWORD_RESET_CODE_USED',
    );
  });

  it('sin código vigente o con cuenta suspendida responde código inválido', async () => {
    await falla(
      service.restablecer(usuario.correoInstitucional, '123456', 'nueva1234'),
      'PASSWORD_RESET_CODE_INVALID',
    );
    repository.buscarUsuario.mockResolvedValueOnce({
      ...usuario,
      estadoCuenta: 'SUSPENDIDO',
    });
    repository.buscarVigente.mockResolvedValue(vigente());
    await falla(
      service.restablecer(usuario.correoInstitucional, '123456', 'nueva1234'),
      'PASSWORD_RESET_CODE_INVALID',
    );
    expect(repository.restablecer).not.toHaveBeenCalled();
  });
});
