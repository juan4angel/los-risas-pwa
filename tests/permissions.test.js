import { describe, it, expect, vi } from 'vitest';
import { allowRoles, minimumRole } from '../backend/middleware/authorize.js';

function responseMock() {
  return {
    statusCode: 200,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; }
  };
}

describe('Middleware real de permisos', () => {
  it('permite al Fundador en una ruta exclusiva de administración', () => {
    const req = { user: { role: 'fundador' } };
    const res = responseMock();
    const next = vi.fn();
    allowRoles('fundador', 'administrador')(req, res, next);
    expect(next).toHaveBeenCalledOnce();
    expect(res.statusCode).toBe(200);
  });

  it('rechaza a un Familiar en una ruta exclusiva de administración', () => {
    const req = { user: { role: 'familiar' } };
    const res = responseMock();
    const next = vi.fn();
    allowRoles('fundador', 'administrador')(req, res, next);
    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(403);
  });

  it('rechaza al rol Infantil en el nivel Familiar', () => {
    const req = { user: { role: 'infantil' } };
    const res = responseMock();
    const next = vi.fn();
    minimumRole('familiar')(req, res, next);
    expect(next).not.toHaveBeenCalled();
    expect(res.statusCode).toBe(403);
  });
});
