import { ENGINE_CONFIG, type EngineConfig } from './config.ts';
import { buildProfile, type Profile } from './profile.ts';
import { createScorer, gameSimilarity, type ScoredGame } from './score.ts';
import type { CatalogStats, EngineFeature, EngineGame, Recommendation, UserSignals } from './types.ts';

export type * from './types.ts';

export interface RecommendInput {
  signals: UserSignals;
  candidates: EngineGame[];
  stats: CatalogStats;
  limit: number;
  now?: Date;
  config?: EngineConfig;
}

export interface RecommendResult {
  items: Recommendation[];
  /** Slugs de los rasgos que más pesan en el perfil. */
  tastes: string[];
}

export function recommend(input: RecommendInput): RecommendResult {
  const { signals, candidates, stats, limit, now = new Date(), config = ENGINE_CONFIG } = input;
  const profile = buildProfile(signals, stats, now, config);
  const score = createScorer(profile, stats, config);

  // Por obra y no por id: si jugó el original, tampoco va la remasterización.
  const excluded = new Set(
    [
      ...signals.history.map((entry) => entry.game),
      ...(signals.notInterested ?? []),
      ...(signals.alreadyPlayed ?? []),
    ].map((game) => game.workId),
  );

  const scored = candidates
    .filter((game) => !excluded.has(game.workId))
    .map(score)
    // Sin ningún rasgo en común a favor no hay nada que explicar, así que no se recomienda.
    .filter(({ contributions }) => [...contributions.values()].some((value) => value > 0))
    .sort((a, b) => b.score - a.score);

  const items = diversify(onePerSeries(scored, config), limit, stats, config).map((item) => ({
    gameId: item.game.id,
    score: Math.min(1, Math.max(0, item.score)),
    sharedFeatures: explain(item.game.features, item.contributions, stats, config).slice(0, config.maxReasons),
    because: anchors(item.game, profile, stats, config),
  }));

  return { items, tastes: tastes(signals, profile, stats, config) };
}

/** Un rasgo que se repite en varios juegos dice más del usuario que uno raro de un solo juego. */
function tastes(signals: UserSignals, profile: Profile, stats: CatalogStats, config: EngineConfig): string[] {
  const support = new Map<string, number>();
  const liked = profile.entries.filter(({ weight }) => weight > 0).map(({ entry }) => entry.game.features);
  for (const { slug } of [...liked, signals.preferredFeatures ?? []].flat()) {
    support.set(slug, (support.get(slug) ?? 0) + 1);
  }
  const values = new Map(
    [...profile.weights].map(([slug, { weight }]) => [slug, weight * (support.get(slug) ?? 0)]),
  );
  return explain([...profile.weights.values()], values, stats, config).slice(0, config.maxTastes);
}

/** Deja el mejor de cada saga y corta en los que tienen chance de quedar. Espera la lista ordenada. */
function onePerSeries(scored: ScoredGame[], config: EngineConfig): ScoredGame[] {
  const seen = new Set<string>();
  const kept: ScoredGame[] = [];
  for (const item of scored) {
    const keys = [`work:${item.game.workId}`, ...item.game.series.map((slug) => `series:${slug}`)];
    if (keys.some((key) => seen.has(key))) continue;
    for (const key of keys) seen.add(key);
    kept.push(item);
    if (kept.length === config.diversityPool) break;
  }
  return kept;
}

/** MMR: en cada paso elige el mejor puntaje descontando lo parecido a lo ya elegido. */
function diversify(scored: ScoredGame[], limit: number, stats: CatalogStats, config: EngineConfig): ScoredGame[] {
  const lambda = config.diversityLambda;
  const pool = scored.map((item) => ({ item, maxSimilarity: 0 }));
  const selected: ScoredGame[] = [];

  while (selected.length < limit && pool.length > 0) {
    const value = (p: (typeof pool)[number]) => lambda * p.item.score - (1 - lambda) * p.maxSimilarity;
    let best = 0;
    for (let i = 1; i < pool.length; i++) if (value(pool[i]!) > value(pool[best]!)) best = i;

    const [chosen] = pool.splice(best, 1);
    selected.push(chosen!.item);
    for (const p of pool) {
      p.maxSimilarity = Math.max(p.maxSimilarity, gameSimilarity(p.item.game, chosen!.item.game, stats));
    }
  }
  return selected;
}

/** Rasgos a favor, de mayor a menor, sin los que no dicen nada (salvo que no haya otros). */
function explain(
  features: EngineFeature[],
  values: ReadonlyMap<string, number>,
  stats: CatalogStats,
  config: EngineConfig,
): string[] {
  const positive = [...values].filter(([, value]) => value > 0).sort((a, b) => b[1] - a[1]);
  const weak = new Set(features.filter((f) => config.weakReasonCategories.includes(f.category)).map((f) => f.slug));
  const strong = positive.filter(
    ([slug]) => !weak.has(slug) && (stats.gamesByFeature.get(slug) ?? 0) / stats.totalGames <= config.commonFeatureRatio,
  );
  return (strong.length > 0 ? strong : positive).map(([slug]) => slug);
}

function anchors(game: EngineGame, profile: Profile, stats: CatalogStats, config: EngineConfig): number[] {
  return profile.entries
    .filter(({ weight }) => weight > 0)
    .map(({ entry, weight }) => ({ id: entry.game.id, value: weight * gameSimilarity(entry.game, game, stats) }))
    .filter(({ value }) => value > 0)
    .sort((a, b) => b.value - a.value)
    .slice(0, config.maxAnchors)
    .map(({ id }) => id);
}
