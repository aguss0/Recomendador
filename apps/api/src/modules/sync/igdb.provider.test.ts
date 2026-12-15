import { describe, expect, it, vi } from 'vitest';
import { IgdbProvider } from './igdb.provider.ts';
import { FEATURES, mapTagsToFeatures } from './taxonomy.ts';

const RAW = {
  id: 119133,
  name: 'Elden Ring',
  slug: 'elden-ring',
  first_release_date: 1645747200,
  total_rating: 95.1,
  total_rating_count: 2000,
  cover: { id: 1, image_id: 'co4jni' },
  genres: [{ id: 12, slug: 'role-playing-rpg' }],
  themes: [{ id: 17, slug: 'fantasy' }, { id: 38, slug: 'open-world' }],
  keywords: [{ id: 1, slug: 'soulslike' }, { id: 2, slug: 'algo-desconocido' }],
  involved_companies: [
    { id: 1, developer: true, publisher: true, company: { id: 1, slug: 'fromsoftware', name: 'FromSoftware' } },
  ],
};

const reply = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const token = () => reply({ access_token: 'abc', expires_in: 5000 });

function setup(...responses: Response[]) {
  const fetch = vi.fn<typeof globalThis.fetch>();
  for (const response of responses) fetch.mockResolvedValueOnce(response);
  const provider = new IgdbProvider({ clientId: 'id', clientSecret: 'secreto', fetch, sleep: async () => {} });
  return { fetch, provider };
}

describe('IgdbProvider', () => {
  it('traduce la respuesta de IGDB al formato propio', async () => {
    const { provider } = setup(token(), reply([RAW]));
    const [game] = await provider.search('elden', 5);
    expect(game).toMatchObject({
      externalId: '119133',
      releaseDate: new Date('2022-02-25'),
      summary: null,
      coverUrl: expect.stringContaining('co4jni'),
      companies: [
        { slug: 'fromsoftware', role: 'DEVELOPER' },
        { slug: 'fromsoftware', role: 'PUBLISHER' },
      ],
    });
    expect(mapTagsToFeatures(game!.tags).sort()).toEqual(['demanding-combat', 'fantasy', 'open-world', 'rpg']);
  });

  it('une sagas y franquicias, y solo enlaza al original los remasters', async () => {
    const series = { collections: [{ slug: 'souls' }], franchises: [{ slug: 'souls' }, { slug: 'from' }] };
    const games = [9, 8].map((game_type) => ({ ...RAW, ...series, game_type, parent_game: 7 }));
    const { provider } = setup(token(), reply(games));
    const [remaster, remake] = await provider.search('x', 5);
    expect(remaster).toMatchObject({ series: ['souls', 'from'], originalExternalId: '7' });
    expect(remake!.originalExternalId).toBeNull();
  });

  it('no manda el secreto en la URL y reutiliza el token', async () => {
    const { provider, fetch } = setup(token(), reply([]), reply([]));
    await provider.search('a', 5);
    await provider.search('b', 5);
    expect(fetch).toHaveBeenCalledTimes(3);
    for (const [url] of fetch.mock.calls) expect(String(url)).not.toContain('secreto');
  });

  it('reintenta ante un 429 y renueva el token ante un 401', async () => {
    const { provider, fetch } = setup(token(), reply({}, 429), reply({}, 401), token(), reply([RAW]));
    expect(await provider.search('elden', 5)).toHaveLength(1);
    expect(fetch).toHaveBeenCalledTimes(5);
  });

  it('no reintenta un pedido mal armado', async () => {
    const { provider, fetch } = setup(token(), reply({ title: 'Syntax Error' }, 400));
    await expect(provider.search('x', 5)).rejects.toThrow('400');
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('la búsqueda no puede escaparse de las comillas', async () => {
    const { provider, fetch } = setup(token(), reply([]));
    await provider.search('a"; fields *; "', 5);
    expect(String(fetch.mock.calls[1]![1]!.body)).toContain('search "a ; fields *;  ";');
  });

  it('pagina hasta el límite pedido', async () => {
    const page = (size: number) => reply(Array.from({ length: size }, (_, id) => ({ ...RAW, id })));
    const { provider, fetch } = setup(token(), page(500), page(100));
    const sizes: number[] = [];
    for await (const games of provider.popular(600)) sizes.push(games.length);
    expect(sizes).toEqual([500, 100]);
    expect(String(fetch.mock.calls[2]![1]!.body)).toContain('limit 100; offset 500;');
  });
});

it('la taxonomía no tiene slugs repetidos ni features sin tags', () => {
  expect(new Set(FEATURES.map((f) => f.slug)).size).toBe(FEATURES.length);
  expect(FEATURES.filter((f) => f.tags.length === 0)).toEqual([]);
});
