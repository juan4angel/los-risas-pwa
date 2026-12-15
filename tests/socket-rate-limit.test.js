import { describe, expect, it } from 'vitest';
import { createRateLimiter } from '../backend/socket/rate-limit.js';

describe('Limitador de eventos Socket.IO', () => {
  it('bloquea el exceso dentro de la ventana', () => {
    const limiter = createRateLimiter({ max: 2, windowMs: 10000, now: () => 1000 });
    expect(limiter.allow('user-a')).toBe(true);
    expect(limiter.allow('user-a')).toBe(true);
    expect(limiter.allow('user-a')).toBe(false);
  });

  it('mantiene límites independientes por usuario', () => {
    const limiter = createRateLimiter({ max: 1, windowMs: 10000, now: () => 1000 });
    expect(limiter.allow('user-a')).toBe(true);
    expect(limiter.allow('user-b')).toBe(true);
    expect(limiter.allow('user-a')).toBe(false);
  });

  it('vuelve a permitir eventos al terminar la ventana', () => {
    let time = 1000;
    const limiter = createRateLimiter({ max: 1, windowMs: 10000, now: () => time });
    expect(limiter.allow('user-a')).toBe(true);
    expect(limiter.allow('user-a')).toBe(false);
    time = 11001;
    expect(limiter.allow('user-a')).toBe(true);
  });
});
