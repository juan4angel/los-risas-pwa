export function createRateLimiter({ max, windowMs, now = Date.now }) {
  if (!Number.isInteger(max) || max < 1) throw new TypeError('max debe ser un entero positivo.');
  if (!Number.isFinite(windowMs) || windowMs < 1) throw new TypeError('windowMs debe ser positivo.');
  const hits = new Map();

  return {
    allow(key) {
      const current = now();
      const cutoff = current - windowMs;
      const previous = hits.get(key) || [];
      const active = previous.filter(timestamp => timestamp > cutoff);
      if (active.length >= max) {
        hits.set(key, active);
        return false;
      }
      active.push(current);
      hits.set(key, active);
      return true;
    }
  };
}
