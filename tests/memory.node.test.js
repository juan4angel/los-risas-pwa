import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyMemory } from '../backend/services/memory.service.js';

test('clasifica recuerdos por su contenido', () => {
  assert.equal(classifyMemory('La tarta del cumpleaños'), 'cumpleaños');
  assert.equal(classifyMemory('Vacaciones en la playa'), 'vacaciones');
  assert.equal(classifyMemory('Primer día de colegio'), 'colegio');
  assert.equal(classifyMemory('Cena de Nochebuena'), 'navidad');
  assert.equal(classifyMemory('Domingo en familia'), 'familia');
});

test('no clasifica como Navidad solo por estar fechado en diciembre', () => {
  assert.equal(classifyMemory('Comida familiar del 12 de diciembre'), 'familia');
});
