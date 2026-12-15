import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import type { ProviderGame } from '../src/modules/sync/provider.ts';
import { SAMPLE_SOURCE, SyncRepository } from '../src/modules/sync/sync.repository.ts';
import { db } from '../src/shared/db.ts';

const api = request(createApp(db));
const repository = new SyncRepository(db);

const game = (slug: string, overrides: Partial<ProviderGame> = {}): ProviderGame => ({
  externalId: `id-${slug}`,
  slug,
  name: slug.replaceAll('-', ' '),
  summary: null,
  coverUrl: null,
  releaseDate: new Date('2020-05-01'),
  rating: 80,
  ratingCount: 100,
  originalExternalId: null,
  series: [],
  tags: { genre: ['role-playing-rpg'], theme: ['fantasy'] },
  platforms: [{ slug: 'win', name: 'PC' }],
  companies: [{ slug: 'estudio', name: 'Estudio', role: 'DEVELOPER' }],
  ...overrides,
});

beforeAll(async () => {
  await db.user.deleteMany();
  await db.game.deleteMany();
  await repository.syncTaxonomy();
  await repository.saveGames('igdb', [
    game('dragon-uno', { ratingCount: 900 }),
    game('dragon-dos', {
      releaseDate: new Date('2023-01-01'),
      platforms: [{ slug: 'ps5', name: 'PlayStation 5' }],
    }),
    game('carreras', { name: '100% carreras', tags: { genre: ['racing'] }, rating: null, ratingCount: 0 }),
  ]);
});
afterAll(() => db.$disconnect());

const search = async (query: object) => (await api.get('/api/v1/games').query(query).expect(200)).body;
const slugs = (body: { items: { slug: string }[] }) => body.items.map((item) => item.slug);

describe('catálogo', () => {
  it('busca por nombre sin distinguir mayúsculas y ordena por popularidad', async () => {
    const body = await search({ q: 'DRAGON' });
    expect(slugs(body)).toEqual(['dragon-uno', 'dragon-dos']);
    expect(body.total).toBe(2);
  });

  it('trata % como texto y no como comodín', async () => {
    expect(slugs(await search({ q: '%' }))).toEqual(['carreras']);
  });

  it('filtra por feature, plataforma y fecha', async () => {
    expect(slugs(await search({ feature: 'racing' }))).toEqual(['carreras']);
    expect(slugs(await search({ platform: 'ps5' }))).toEqual(['dragon-dos']);
    expect(slugs(await search({ releasedFrom: '2022-01-01' }))).toEqual(['dragon-dos']);
  });

  it('pagina', async () => {
    const body = await search({ page: 2, pageSize: 2 });
    expect(body).toMatchObject({ total: 3, page: 2 });
    expect(body.items).toHaveLength(1);
  });

  it('devuelve la ficha completa y 404 si no existe', async () => {
    const { body } = await api.get('/api/v1/games/dragon-uno').expect(200);
    expect(body).toMatchObject({
      releaseDate: '2020-05-01',
      developers: [{ slug: 'estudio' }],
      platforms: [{ slug: 'win' }],
    });
    await api.get('/api/v1/games/no-existe').expect(404);
  });

  it('rechaza filtros inválidos con detalle', async () => {
    const { body } = await api.get('/api/v1/games').query({ pageSize: 5000 }).expect(400);
    expect(body.error).toMatchObject({ code: 'VALIDATION', details: [{ path: 'pageSize' }] });
  });
});

describe('recomendaciones', () => {
  const preview = (body: object) => api.post('/api/v1/recommendations/preview').send(body);

  it('recomienda con explicación', async () => {
    const { body } = await preview({ games: ['dragon-uno'] }).expect(200);
    expect(body.items).toHaveLength(1);
    expect(body.items[0]).toMatchObject({ game: { slug: 'dragon-dos' }, because: [{ slug: 'dragon-uno' }] });
    expect(body.items[0].sharedFeatures.length).toBeGreaterThan(0);
  });

  it('respeta las plataformas', async () => {
    const { body } = await preview({ games: ['dragon-uno'], platforms: ['win'] }).expect(200);
    expect(body.items).toEqual([]);
  });

  it('avisa si el juego no existe o el pedido está mal', async () => {
    await preview({ games: ['no-existe'] }).expect(404);
    await preview({ games: [] }).expect(400);
    await api.post('/api/v1/recommendations/preview').type('json').send('{mal').expect(400);
  });
});

describe('sincronización', () => {
  it('volver a guardar actualiza sin duplicar y limpia lo que ya no corresponde', async () => {
    await repository.saveGames('igdb', [game('resync')]);
    await repository.saveGames('igdb', [
      game('resync', { name: 'Nuevo', tags: { genre: ['puzzle'] }, companies: [] }),
    ]);
    const { body } = await api.get('/api/v1/games/resync').expect(200);
    expect(body).toMatchObject({ name: 'Nuevo', developers: [], features: [{ slug: 'puzzle' }] });
    await db.game.delete({ where: { slug: 'resync' } });
  });

  it('adopta los juegos de ejemplo sin perder el historial', async () => {
    await repository.saveGames(SAMPLE_SOURCE, [game('ejemplo', { externalId: 'ejemplo' }), game('sobrante')]);
    const { id } = await db.game.findUniqueOrThrow({ where: { slug: 'ejemplo' } });
    await db.user.create({
      data: {
        email: 'a@test.local',
        username: 'a',
        passwordHash: 'x',
        library: { create: { gameId: id, status: 'PLAYING' } },
      },
    });

    await repository.saveGames('igdb', [game('ejemplo', { externalId: '42' })]);
    await repository.deleteUnusedSamples();

    const adopted = await db.game.findUnique({ where: { slug: 'ejemplo' } });
    expect(adopted).toMatchObject({ id, externalSource: 'igdb', externalId: '42' });
    expect(await db.game.findUnique({ where: { slug: 'sobrante' } })).toBeNull();
  });

  it('la base rechaza valoraciones fuera de 1 a 10', async () => {
    const entry = await db.userGame.findFirstOrThrow();
    await expect(db.userGame.update({ where: { id: entry.id }, data: { rating: 11 } })).rejects.toThrow();
  });
});

it('publica un documento OpenAPI 3.0 con todas las rutas', async () => {
  const { body } = await api.get('/openapi.json').expect(200);
  expect(body.openapi).toBe('3.0.3');
  expect(Object.keys(body.paths).sort()).toEqual([
    '/auth/login',
    '/auth/logout',
    '/auth/register',
    '/filters',
    '/games',
    '/games/{slug}',
    '/me',
    '/me/activity',
    '/me/feedback/{slug}',
    '/me/library',
    '/me/library/{slug}',
    '/me/preferences',
    '/me/recommendations',
    '/recommendations/preview',
  ]);
  expect(body.paths['/games'].get.parameters.map((p: { name: string }) => p.name)).toContain('releasedFrom');
});
