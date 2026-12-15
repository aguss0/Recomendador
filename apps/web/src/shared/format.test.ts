import { expect, it } from 'vitest';
import { query } from './api.ts';
import { formatDate, reasonFor } from './format.ts';

const game = (name: string) => ({ name, slug: name, coverUrl: null });

it('explica la recomendación con los juegos del usuario', () => {
  expect(reasonFor({ because: [game('Hades')] })).toBe('Porque jugaste Hades');
  // Delante de "i", la "y" pasa a "e".
  expect(reasonFor({ because: [game('Hades'), game('Inside')] })).toBe('Porque jugaste Hades e Inside');
  expect(reasonFor({ because: [] })).toBe('Por los gustos que elegiste');
});

it('no corre la fecha por la zona horaria', () => {
  expect(formatDate('2026-11-01')).toMatch(/^1 /);
});

it('arma la consulta sin parámetros vacíos', () => {
  expect(query({ q: 'a&b', feature: undefined, page: 2 })).toBe('?q=a%26b&page=2');
});
