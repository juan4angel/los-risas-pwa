import { beforeEach, describe, expect, it, vi } from 'vitest';
import jwt from 'jsonwebtoken';

const { queryMock } = vi.hoisted(() => ({ queryMock: vi.fn() }));
vi.mock('../backend/config/database.js', () => ({ query: queryMock }));

const { env } = await import('../backend/config/env.js');
const { authenticate, sessionCookieOptions, signAccessToken } = await import('../backend/middleware/authenticate.js');

function responseMock() {
  return {
    cookies: [],
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
    cookie(name, value, options) { this.cookies.push({ name, value, options }); return this; }
  };
}

describe('Sesión persistente', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    env.sessionDays = 365;
    queryMock.mockResolvedValue({
      rows: [{ id: 'user-1', username: 'juan', display_name: 'Juan', role: 'fundador' }]
    });
  });

  it('configura la cookie con la duración SESSION_DAYS', () => {
    expect(sessionCookieOptions.maxAge).toBe(env.sessionDays * 24 * 60 * 60 * 1000);
    expect(sessionCookieOptions.httpOnly).toBe(true);
  });

  it('no renueva un token recién emitido', async () => {
    const token = signAccessToken({ id: 'user-1' });
    const req = { headers: {}, cookies: { lr_access: token } };
    const res = responseMock();
    const next = vi.fn();

    await authenticate(req, res, next);

    expect(next).toHaveBeenCalledOnce();
    expect(res.cookies).toHaveLength(0);
  });

  it("renueva un token firmado con expiresIn '10d'", async () => {
    const token = jwt.sign({ sub: 'user-1' }, env.jwtSecret, {
      expiresIn: '10d',
      issuer: 'los-risas'
    });
    const req = { headers: {}, cookies: { lr_access: token } };
    const res = responseMock();
    const next = vi.fn();

    await authenticate(req, res, next);

    expect(next).toHaveBeenCalledOnce();
    expect(res.cookies).toHaveLength(1);
    expect(res.cookies[0].name).toBe('lr_access');
    expect(res.cookies[0].options.maxAge).toBe(env.sessionDays * 24 * 60 * 60 * 1000);
  });
});
