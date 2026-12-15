import { describe, it, expect } from 'vitest';
import { classifyMemory } from '../backend/services/memory.service.js';

describe('Clasificación de recuerdos', () => {
  it('detecta cumpleaños', () => expect(classifyMemory('La tarta del cumpleaños')).toBe('cumpleaños'));
  it('detecta vacaciones', () => expect(classifyMemory('Vacaciones en la playa')).toBe('vacaciones'));
  it('detecta colegio', () => expect(classifyMemory('Primer día de colegio')).toBe('colegio'));
  it('no clasifica cualquier recuerdo de diciembre como Navidad', () =>
    expect(classifyMemory('Paseo por la playa', new Date('2026-12-10T12:00:00Z'))).toBe('vacaciones'));
});
