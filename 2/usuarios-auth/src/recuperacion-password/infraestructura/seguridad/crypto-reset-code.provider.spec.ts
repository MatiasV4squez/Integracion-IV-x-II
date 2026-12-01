import { CryptoResetCodeProvider } from './crypto-reset-code.provider';

describe('CryptoResetCodeProvider', () => {
  const provider = new CryptoResetCodeProvider('s'.repeat(32));

  it('genera códigos de 6 dígitos (con ceros a la izquierda)', () => {
    for (let i = 0; i < 200; i++) expect(provider.generar()).toMatch(/^\d{6}$/);
  });

  it('la huella depende del usuario y solo coincide con el código correcto', () => {
    const hash = provider.hash(1n, '012345');
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
    expect(provider.hash(2n, '012345')).not.toBe(hash);
    expect(provider.coincide(hash, 1n, '012345')).toBe(true);
    expect(provider.coincide(hash, 1n, '012346')).toBe(false);
    expect(provider.coincide(hash, 2n, '012345')).toBe(false);
    expect(provider.coincide('no-es-hex', 1n, '012345')).toBe(false);
  });
});
