import assert from 'node:assert/strict';
import { describe, it } from 'node:test';

import { AppError, esRutaInexistente } from './errors.ts';

describe('esRutaInexistente', () => {
  it('reconoce el 404 de NestJS cuando la ruta no existe en el microservicio', () => {
    assert.equal(esRutaInexistente(new AppError('Cannot POST /auth/recuperar-password', 404)), true);
    assert.equal(esRutaInexistente(new AppError('Method Not Allowed', 405)), true);
  });

  it('no confunde un 404 de negocio ni otros errores', () => {
    assert.equal(esRutaInexistente(new AppError('El reporte no existe.', 404, 'REPORT_NOT_FOUND')), false);
    assert.equal(esRutaInexistente(new AppError('Usuario no encontrado', 404)), false);
    assert.equal(esRutaInexistente(new Error('Cannot POST /x')), false);
  });
});
