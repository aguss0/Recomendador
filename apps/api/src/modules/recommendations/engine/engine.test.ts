import { describe, expect, it } from 'vitest';
import { SAMPLE_GAMES } from '../../../../prisma/sample-games.ts';
import { FEATURES } from '../../sync/taxonomy.ts';
import { ENGINE_CONFIG } from './config.ts';
import { entryWeight } from './profile.ts';
import { recommend, type CatalogStats, type EngineGame, type HistoryEntry, type UserSignals } from './index.ts';

const NOW = new Date('2026-12-12');
const featureBySlug = new Map(FEATURES.map((f) => [f.slug, f]));

const catalog: EngineGame[] = SAMPLE_GAMES.map((game, id) => ({
  id,
  rating: 80,
  ratingCount: 1000,
  series: [],
  workId: game.slug,
  features: game.features.map((slug) => ({ slug, category: featureBySlug.get(slug)!.category })),
}));

const gamesByFeature = new Map<string, number>();
for (const { slug } of catalog.flatMap((g) => g.features)) gamesByFeature.set(slug, (gamesByFeature.get(slug) ?? 0) + 1);
const stats: CatalogStats = { totalGames: catalog.length, gamesByFeature, averageRating: 80 };

const bySlug = (slug: string) => catalog[SAMPLE_GAMES.findIndex((g) => g.slug === slug)]!;
const slugOf = (id: number) => SAMPLE_GAMES[id]!.slug;

const played = (slug: string, overrides: Partial<HistoryEntry> = {}): HistoryEntry => ({
  game: bySlug(slug),
  status: 'FINISHED',
  rating: 9,
  isFavorite: false,
  startedAt: null,
  lastPlayedAt: NOW,
  ...overrides,
});

const run = (signals: UserSignals, limit = 5, candidates = catalog) =>
  recommend({ signals, candidates, stats, limit, now: NOW }).items;

const openWorldFan = ['the-witcher-3-wild-hunt', 'the-elder-scrolls-v-skyrim', 'elden-ring'].map((s) => played(s));

describe('entryWeight', () => {
  const weight = (overrides: Partial<HistoryEntry>) =>
    entryWeight(played('elden-ring', overrides), NOW, ENGINE_CONFIG);

  it('crece con la valoración y es negativo si no gustó', () => {
    expect(weight({ rating: 10 })).toBeCloseTo(1);
    expect(weight({ rating: 7 })).toBeGreaterThan(0);
    expect(weight({ rating: 2 })).toBeLessThan(0);
  });

  it('un juego abandonado y mal puntuado resta (no se invierte el signo)', () => {
    expect(weight({ status: 'ABANDONED', rating: 2 })).toBe(-1);
    expect(weight({ status: 'ABANDONED', rating: null })).toBeLessThan(0);
  });

  it('marcar favorito un juego mal puntuado no lo empeora', () => {
    expect(weight({ rating: 2, isFavorite: true })).toBe(weight({ rating: 2 }));
    expect(weight({ rating: 8, isFavorite: true })).toBeGreaterThan(weight({ rating: 8 }));
  });

  it('lo reciente pesa más, pero lo viejo no desaparece', () => {
    const old = weight({ lastPlayedAt: new Date('2015-01-01') });
    expect(old).toBeLessThan(weight({}));
    expect(old).toBeGreaterThan(0);
  });
});

describe('recommend', () => {
  it('para Witcher 3, Skyrim y Elden Ring prioriza RPG de fantasía y mundo abierto', () => {
    const slugs = run({ history: openWorldFan }).map((r) => slugOf(r.gameId));
    expect(slugs).toContain('dragons-dogma-ii');
    expect(slugs).not.toContain('ea-sports-fc-24');
    expect(slugs).not.toContain('counter-strike-2');
  });

  it('la variedad no mete juegos poco relevantes habiendo mejores', () => {
    const slugs = run({ history: openWorldFan }, 6).map((r) => slugOf(r.gameId));
    expect(slugs).not.toContain('forza-horizon-5');
  });

  it('encuentra parecidos fuera del género principal', () => {
    const ranking = run({ history: [played('dark-souls-iii'), played('bloodborne')] }, catalog.length);
    const position = (slug: string) => ranking.findIndex((r) => slugOf(r.gameId) === slug);
    // Hollow Knight no es RPG, pero se parece más que un RPG sin combate exigente.
    expect(position('hollow-knight')).toBeGreaterThanOrEqual(0);
    expect(position('hollow-knight')).toBeLessThan(position('stardew-valley'));
  });

  it('nunca recomienda algo del historial ni descartado', () => {
    const ids = run({ history: openWorldFan, notInterested: [bySlug('dragons-dogma-ii')] }, 50).map((r) => r.gameId);
    for (const slug of ['elden-ring', 'dragons-dogma-ii']) expect(ids).not.toContain(bySlug(slug).id);
  });

  it('explica con rasgos que el juego tiene y juegos que el usuario jugó', () => {
    for (const item of run({ history: openWorldFan })) {
      const own = catalog[item.gameId]!.features.map((f) => f.slug);
      expect(item.sharedFeatures.length).toBeGreaterThan(0);
      for (const slug of item.sharedFeatures) expect(own).toContain(slug);
      for (const weak of ['single-player', 'co-op', 'third-person']) expect(item.sharedFeatures).not.toContain(weak);
      expect(item.because.length).toBeGreaterThan(0);
      for (const id of item.because) expect(openWorldFan.map((e) => e.game.id)).toContain(id);
    }
  });

  it('no usa como motivo un juego que no gustó', () => {
    const disliked = played('dark-souls-iii', { rating: 1 });
    const result = run({ history: [...openWorldFan, disliked] }, 50);
    expect(result.flatMap((r) => r.because)).not.toContain(disliked.game.id);
  });

  it('un juego mal puntuado baja a los parecidos', () => {
    const score = (history: HistoryEntry[]) =>
      run({ history }, 50).find((r) => slugOf(r.gameId) === 'dark-souls-iii')!.score;
    expect(score([...openWorldFan, played('bloodborne', { rating: 1 })])).toBeLessThan(score(openWorldFan));
  });

  it('funciona solo con preferencias explícitas', () => {
    const racing = { slug: 'racing', category: 'GENRE' as const };
    const [first] = run({ history: [], preferredFeatures: [racing] });
    expect(slugOf(first!.gameId)).toBe('forza-horizon-5');
    expect(first!.because).toEqual([]);
  });

  it('sin ninguna señal no inventa recomendaciones', () => {
    expect(run({ history: [] })).toEqual([]);
  });

  it('muestra uno solo por saga, el mejor', () => {
    const saga = ['dark-souls-iii', 'bloodborne', 'sekiro-shadows-die-twice'];
    const candidates = catalog.map((g) => (saga.includes(slugOf(g.id)) ? { ...g, series: ['souls'] } : g));
    const shown = run({ history: openWorldFan }, 50, candidates).map((r) => slugOf(r.gameId));
    expect(shown.filter((slug) => saga.includes(slug))).toEqual(['dark-souls-iii']);
    expect(shown).toContain('dragons-dogma-ii');
  });

  it('no recomienda la remasterización de algo jugado, pero sí la secuela', () => {
    const series = ['elden'];
    const played = { ...bySlug('elden-ring'), series };
    const remaster = { ...played, id: 100 };
    const sequel = { ...played, id: 101, workId: 'elden-ring-2' };
    const history = [{ ...openWorldFan[2]!, game: played }];
    expect(run({ history }, 5, [remaster, sequel]).map((r) => r.gameId)).toEqual([101]);
  });

  it('"ya lo jugué" excluye sin cambiar el resto', () => {
    const ds3 = bySlug('dark-souls-iii');
    const before = run({ history: openWorldFan }, 50);
    const after = run({ history: openWorldFan, alreadyPlayed: [ds3] }, 50);
    const scores = (list: typeof before) => Object.fromEntries(list.map((r) => [r.gameId, r.score]));
    const { [ds3.id]: _, ...rest } = scores(before);
    expect(scores(after)).toEqual(rest);
  });

  it('"no me interesa" baja a los parecidos', () => {
    const score = (signals: Partial<UserSignals>) =>
      run({ history: openWorldFan, ...signals }, 50).find((r) => slugOf(r.gameId) === 'bloodborne')!.score;
    expect(score({ notInterested: [bySlug('dark-souls-iii')] })).toBeLessThan(score({}));
  });

  it('resume los gustos sin rasgos genéricos', () => {
    const { tastes } = recommend({ signals: { history: openWorldFan }, candidates: catalog, stats, limit: 1, now: NOW });
    expect(tastes).toContain('rpg');
    expect(tastes).toContain('open-world');
    expect(tastes).not.toContain('single-player');
  });

  it('un rasgo raro de un solo juego no encabeza los gustos', () => {
    const withCards = { ...bySlug('the-witcher-3-wild-hunt') };
    withCards.features = [...withCards.features, { slug: 'deck-building', category: 'MECHANIC' }];
    const history = [{ ...openWorldFan[0]!, game: withCards }, openWorldFan[1]!, openWorldFan[2]!];
    const { tastes } = recommend({ signals: { history }, candidates: catalog, stats, limit: 1, now: NOW });
    expect(tastes.indexOf('rpg')).toBeGreaterThanOrEqual(0);
    expect(tastes.slice(0, 4)).not.toContain('deck-building');
  });

  it('a igual similitud gana el de mejor puntaje, salvo que tenga pocos votos', () => {
    const base = bySlug('dragons-dogma-ii');
    const solid = { ...base, id: 100, workId: 'solid', rating: 90, ratingCount: 5000 };
    const average = { ...base, id: 101, workId: 'average', rating: 80, ratingCount: 5000 };
    const unproven = { ...base, id: 102, workId: 'unproven', rating: 100, ratingCount: 3 };
    const ids = run({ history: openWorldFan }, 3, [unproven, average, solid]).map((r) => r.gameId);
    expect(ids).toEqual([100, 102, 101]);
  });
});
