import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { SAMPLE_PLATFORMS } from '../prisma/sample-games.ts';
import { createApp } from '../src/app.ts';
import type { ProviderGame } from '../src/modules/sync/provider.ts';
import { SyncRepository } from '../src/modules/sync/sync.repository.ts';
import { db } from '../src/shared/db.ts';

const RPG = { genre: ['role-playing-rpg'], theme: ['fantasy'] };
const RACING = { genre: ['racing'], theme: ['comedy'] };

const game = (slug: string, tags: ProviderGame['tags'], platform = 'win'): ProviderGame => ({
  externalId: slug,
  slug,
  name: slug,
  summary: null,
  coverUrl: null,
  releaseDate: null,
  rating: 80,
  ratingCount: 100,
  originalExternalId: null,
  series: [],
  tags,
  platforms: [{ slug: platform, name: SAMPLE_PLATFORMS[platform]! }],
  companies: [],
});

const app = createApp(db);
let agent: ReturnType<typeof request.agent>;
let userNumber = 0;

beforeAll(async () => {
  await db.user.deleteMany();
  await db.game.deleteMany();
  const repository = new SyncRepository(db);
  await repository.syncTaxonomy();
  await repository.saveGames('igdb', [
    game('rpg-1', RPG),
    game('rpg-2', RPG),
    game('rpg-ps5', RPG, 'ps5'),
    game('racing-1', RACING),
    game('racing-2', RACING),
  ]);
});
beforeEach(async () => {
  agent = request.agent(app);
  const username = `persona_${++userNumber}`;
  const user = { username, email: `${username}@test.local`, password: 'clave-de-prueba' };
  await agent.post('/api/v1/auth/register').send(user).expect(201);
});
afterAll(() => db.$disconnect());

const recommendations = async () => (await agent.get('/api/v1/me/recommendations').expect(200)).body;
const recommended = async () =>
  (await recommendations()).items.map((item: { game: { slug: string } }) => item.game.slug).sort();
const add = (slug: string, fields: object = {}) =>
  agent.post('/api/v1/me/library').send({ game: slug, status: 'FINISHED', ...fields }).expect(201);
const prefer = (preferences: object) =>
  agent.put('/api/v1/me/preferences').send({ platforms: [], features: [], ...preferences });
const feedback = (slug: string, type: string) => agent.put(`/api/v1/me/feedback/${slug}`).send({ type });

describe('recomendaciones por usuario', () => {
  it('exige sesión', async () => {
    await request(app).get('/api/v1/me/recommendations').expect(401);
    await request(app).get('/api/v1/me/preferences').expect(401);
    await request(app).put('/api/v1/me/feedback/rpg-1').send({ type: 'NOT_INTERESTED' }).expect(401);
  });

  it('sin datos devuelve listas vacías', async () => {
    expect(await recommendations()).toEqual({ items: [], tastes: [] });
  });

  it('usa el historial, lo explica y cambia apenas se edita', async () => {
    await add('rpg-1', { rating: 9 });
    const { items, tastes } = await recommendations();
    expect(items[0]).toMatchObject({ because: [{ slug: 'rpg-1' }] });
    expect(tastes.map((t: { slug: string }) => t.slug)).toContain('fantasy');
    expect(await recommended()).toEqual(['rpg-2', 'rpg-ps5']);

    await agent.patch('/api/v1/me/library/rpg-1').send({ rating: 1 }).expect(200);
    expect(await recommended()).toEqual([]);
  });

  it('respeta las plataformas elegidas', async () => {
    await add('rpg-1');
    await prefer({ platforms: ['ps5'] }).expect(200);
    expect(await recommended()).toEqual(['rpg-ps5']);
  });

  it('alcanza con declarar gustos', async () => {
    await prefer({ features: ['racing'] }).expect(200);
    expect(await recommended()).toEqual(['racing-1', 'racing-2']);
  });

  it('"no me interesa" lo saca y se puede deshacer', async () => {
    await add('rpg-1', { rating: 10 });
    await feedback('rpg-2', 'NOT_INTERESTED').expect(204);
    expect(await recommended()).toEqual(['rpg-ps5']);
    await feedback('rpg-2', 'ALREADY_PLAYED').expect(204);
    expect(await recommended()).toEqual(['rpg-ps5']);
    await agent.delete('/api/v1/me/feedback/rpg-2').expect(204);
    expect(await recommended()).toEqual(['rpg-2', 'rpg-ps5']);
  });

  it('valida el feedback', async () => {
    await feedback('rpg-2', 'OTRA_COSA').expect(400);
    await feedback('no-existe', 'NOT_INTERESTED').expect(404);
  });

  it('guarda, reemplaza y valida las preferencias', async () => {
    const url = '/api/v1/me/preferences';
    await prefer({ platforms: ['win', 'win'], features: ['rpg', 'fantasy'] }).expect(200);
    await prefer({ platforms: ['ps5'], features: ['racing'] }).expect(200);
    const { body } = await agent.get(url).expect(200);
    expect(body).toMatchObject({ platforms: [{ slug: 'ps5' }], features: [{ slug: 'racing' }] });
    expect((await agent.get('/api/v1/me').expect(200)).body.onboarded).toBe(true);

    expect((await prefer({ platforms: ['no-existe'] }).expect(400)).body.error.code).toBe('UNKNOWN_OPTION');
    expect((await agent.get(url).expect(200)).body).toEqual(body);
  });
});
