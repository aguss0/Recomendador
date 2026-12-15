import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';
import { SyncRepository } from '../src/modules/sync/sync.repository.ts';
import { db } from '../src/shared/db.ts';

const ANA = { email: 'ana@test.local', username: 'Ana_1', password: 'clave-de-prueba' };
const BETO = { email: 'beto@test.local', username: 'beto', password: 'clave-de-prueba' };

// Una app por test, para que el límite de intentos no pase de uno a otro.
let app: ReturnType<typeof createApp>;

beforeAll(async () => {
  await db.user.deleteMany();
  await db.game.deleteMany();
  const repository = new SyncRepository(db);
  await repository.syncTaxonomy();
  await repository.saveGames(
    'igdb',
    ['alfa', 'beta', 'gamma'].map((slug) => ({
      externalId: slug,
      slug,
      name: slug,
      summary: null,
      coverUrl: null,
      releaseDate: null,
      rating: null,
      ratingCount: 0,
      originalExternalId: null,
      series: [],
      tags: { genre: ['puzzle'] },
      platforms: [],
      companies: [],
    })),
  );
});
beforeEach(async () => {
  await db.user.deleteMany();
  app = createApp(db);
});
afterAll(() => db.$disconnect());

async function signUp(user = ANA) {
  const agent = request.agent(app);
  await agent.post('/api/v1/auth/register').send(user).expect(201);
  return agent;
}

describe('cuenta', () => {
  it('registra, deja la sesión iniciada y nunca devuelve la contraseña', async () => {
    const agent = request.agent(app);
    const res = await agent.post('/api/v1/auth/register').send({ ...ANA, email: ' ANA@test.local ' }).expect(201);
    expect(res.body).toMatchObject({ email: 'ana@test.local', username: 'Ana_1', onboarded: false });
    expect(JSON.stringify(res.body)).not.toMatch(/password|argon2/i);
    expect(res.get('Set-Cookie')![0]).toMatch(/HttpOnly.*SameSite=Lax/);

    const stored = await db.user.findUniqueOrThrow({ where: { email: 'ana@test.local' } });
    expect(stored.passwordHash).toMatch(/^\$argon2id\$/);
    expect((await agent.get('/api/v1/me').expect(200)).body.username).toBe('Ana_1');
  });

  it('no permite repetir email ni usuario, sin importar mayúsculas', async () => {
    await signUp();
    const register = (user: object) => request(app).post('/api/v1/auth/register').send({ ...BETO, ...user });
    expect((await register({ email: 'Ana@Test.local' }).expect(409)).body.error.code).toBe('EMAIL_TAKEN');
    expect((await register({ username: 'ana_1' }).expect(409)).body.error.code).toBe('USERNAME_TAKEN');
    // El guion bajo es un carácter, no un comodín.
    await register({ username: 'anaX1' }).expect(201);
  });

  it('con dos registros simultáneos iguales, entra uno solo', async () => {
    const register = () => request(app).post('/api/v1/auth/register').send(ANA);
    const statuses = (await Promise.all([register(), register()])).map((r) => r.status);
    expect(statuses.sort()).toEqual([201, 409]);
  });

  it('valida los datos del registro', async () => {
    const bad = { email: 'no-es-email', username: 'a b', password: 'corta' };
    const { body } = await request(app).post('/api/v1/auth/register').send(bad).expect(400);
    expect(body.error.details.map((d: { path: string }) => d.path).sort()).toEqual(['email', 'password', 'username']);
    await request(app).post('/api/v1/auth/register').expect(400);
  });

  it('inicia y cierra sesión', async () => {
    await signUp();
    const agent = request.agent(app);
    await agent.post('/api/v1/auth/login').send({ email: ANA.email, password: ANA.password }).expect(200);
    await agent.get('/api/v1/me').expect(200);
    await agent.post('/api/v1/auth/logout').expect(204);
    await agent.get('/api/v1/me').expect(401);
  });

  it('responde igual si falla el email o la contraseña', async () => {
    await signUp();
    const login = (body: object) => request(app).post('/api/v1/auth/login').send(body).expect(401);
    const wrongPassword = await login({ email: ANA.email, password: 'otra-clave' });
    const wrongEmail = await login({ email: 'nadie@test.local', password: 'otra-clave' });
    expect(wrongPassword.body).toEqual(wrongEmail.body);
  });

  it('frena después de muchos intentos fallidos', async () => {
    const login = () => request(app).post('/api/v1/auth/login').send({ email: ANA.email, password: 'mala' });
    for (let i = 0; i < 10; i++) await login().expect(401);
    expect((await login().expect(429)).body.error.code).toBe('TOO_MANY_ATTEMPTS');
  });

  it('rechaza sesiones falsas y las de cuentas borradas', async () => {
    const me = (cookie: string) => request(app).get('/api/v1/me').set('Cookie', cookie).expect(401);
    const unsigned = [{ alg: 'none' }, { sub: '1' }].map((p) => Buffer.from(JSON.stringify(p)).toString('base64url'));
    await me('session=cualquiera');
    await me(`session=${unsigned.join('.')}.`);

    const agent = await signUp();
    await db.user.deleteMany();
    await agent.get('/api/v1/me').expect(401);
  });
});

describe('historial', () => {
  const URL = '/api/v1/me/library';

  it('exige sesión en todas las rutas', async () => {
    await request(app).get(URL).expect(401);
    await request(app).post(URL).send({ game: 'alfa', status: 'PLAYING' }).expect(401);
    await request(app).patch(`${URL}/alfa`).send({ rating: 5 }).expect(401);
    await request(app).delete(`${URL}/alfa`).expect(401);
    await request(app).get('/api/v1/me/activity').expect(401);
  });

  it('agrega, edita y quita un juego', async () => {
    const agent = await signUp();
    const entry = { status: 'PLAYING', startedAt: '2026-01-10', rating: 8, comment: 'Buenísimo' };
    const created = await agent.post(URL).send({ game: 'alfa', ...entry }).expect(201);
    expect(created.body).toMatchObject({ ...entry, lastPlayedAt: null, isFavorite: false, game: { slug: 'alfa' } });

    const changes = { status: 'FINISHED', lastPlayedAt: '2026-02-01', rating: null };
    const updated = await agent.patch(`${URL}/alfa`).send(changes).expect(200);
    expect(updated.body).toMatchObject({ ...entry, ...changes });

    await agent.delete(`${URL}/alfa`).expect(204);
    await agent.delete(`${URL}/alfa`).expect(404);
    expect((await agent.get(URL).expect(200)).body).toMatchObject({ items: [], total: 0 });
  });

  it('rechaza duplicados, juegos inexistentes y datos inválidos', async () => {
    const agent = await signUp();
    const add = (body: object) => agent.post(URL).send({ game: 'alfa', status: 'PLAYING', ...body });
    await add({}).expect(201);
    expect((await add({}).expect(409)).body.error.code).toBe('ALREADY_IN_LIBRARY');
    await add({ game: 'no-existe' }).expect(404);
    await add({ game: 'beta', status: undefined }).expect(400);
    for (const bad of [{ rating: 0 }, { rating: 11 }, { rating: 7.5 }, { startedAt: '2999-01-01' }, { status: 'X' }]) {
      await add({ game: 'beta', ...bad }).expect(400);
    }
    await agent.patch(`${URL}/alfa`).send({}).expect(400);
    await agent.patch(`${URL}/beta`).send({ rating: 5 }).expect(404);
  });

  it('controla el orden de las fechas aunque se cambie una sola', async () => {
    const agent = await signUp();
    const dates = { startedAt: '2026-03-01', lastPlayedAt: '2026-02-01' };
    const { body } = await agent.post(URL).send({ game: 'alfa', status: 'PLAYING', ...dates }).expect(400);
    expect(body.error.code).toBe('INVALID_DATES');

    await agent.post(URL).send({ game: 'alfa', status: 'PLAYING', startedAt: '2026-03-01' }).expect(201);
    await agent.patch(`${URL}/alfa`).send({ lastPlayedAt: '2026-02-01' }).expect(400);
    await agent.patch(`${URL}/alfa`).send({ startedAt: null, lastPlayedAt: '2026-02-01' }).expect(200);
  });

  it('filtra y ordena', async () => {
    const agent = await signUp();
    const add = (game: string, fields: object) => agent.post(URL).send({ game, ...fields }).expect(201);
    await add('gamma', { status: 'PLAYING', lastPlayedAt: '2026-01-01', rating: 6 });
    await add('alfa', { status: 'FINISHED', lastPlayedAt: '2026-05-01', isFavorite: true });
    await add('beta', { status: 'PLAYING', rating: 9 });

    const list = async (query: object) =>
      (await agent.get(URL).query(query).expect(200)).body.items.map((e: { game: { slug: string } }) => e.game.slug);
    expect(await list({})).toEqual(['alfa', 'gamma', 'beta']);
    expect(await list({ sort: 'rating' })).toEqual(['beta', 'gamma', 'alfa']);
    expect(await list({ sort: 'name', status: 'PLAYING' })).toEqual(['beta', 'gamma']);
    expect(await list({ favorite: 'true' })).toEqual(['alfa']);
    expect(await list({ favorite: 'false', sort: 'name' })).toEqual(['beta', 'gamma']);
  });

  it('nadie ve ni toca el historial de otro', async () => {
    const ana = await signUp();
    const beto = await signUp(BETO);
    await ana.post(URL).send({ game: 'alfa', status: 'PLAYING', rating: 9 }).expect(201);

    expect((await beto.get(URL).expect(200)).body.total).toBe(0);
    await beto.patch(`${URL}/alfa`).send({ rating: 1 }).expect(404);
    await beto.delete(`${URL}/alfa`).expect(404);
    expect((await beto.get('/api/v1/me/activity').expect(200)).body.items).toEqual([]);
    expect((await ana.get(URL).expect(200)).body.items[0].rating).toBe(9);
  });

  it('registra la actividad solo cuando algo cambia', async () => {
    const agent = await signUp();
    await agent.post(URL).send({ game: 'alfa', status: 'PLAYING' }).expect(201);
    await agent.patch(`${URL}/alfa`).send({ status: 'FINISHED', rating: 9, isFavorite: true }).expect(200);
    await agent.patch(`${URL}/alfa`).send({ status: 'FINISHED', rating: 9, comment: 'hola' }).expect(200);
    await agent.delete(`${URL}/alfa`).expect(204);

    const { items } = (await agent.get('/api/v1/me/activity').expect(200)).body;
    expect(items.map((e: { type: string }) => e.type)).toEqual([
      'GAME_REMOVED',
      'FAVORITED',
      'RATED',
      'STATUS_CHANGED',
      'GAME_ADDED',
    ]);
    expect(items[2]).toMatchObject({ rating: 9, game: { slug: 'alfa' } });
    expect(items[3]).toMatchObject({ status: 'FINISHED' });
  });
});
