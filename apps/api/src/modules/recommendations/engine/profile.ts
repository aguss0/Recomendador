import type { EngineConfig } from './config.ts';
import type { CatalogStats, EngineFeature, HistoryEntry, UserSignals } from './types.ts';

const DAY_MS = 86_400_000;

/** Cuánto informa una feature: las que tienen casi todos los juegos valen cerca de cero. */
export function idf(slug: string, stats: CatalogStats): number {
  const count = stats.gamesByFeature.get(slug) ?? 0;
  return 0.1 + Math.log((stats.totalGames + 1) / (count + 1));
}

/** Peso de un juego del historial: positivo acerca a juegos parecidos, negativo aleja. */
export function entryWeight(entry: HistoryEntry, now: Date, config: EngineConfig): number {
  let affinity = entry.rating === null ? config.unratedAffinity : (entry.rating - 5.5) / 4.5;
  if (entry.status === 'ABANDONED') affinity = Math.max(-1, affinity - config.abandonedPenalty);

  const status = entry.status === 'PAUSED' ? config.pausedFactor : 1;
  const favorite = entry.isFavorite && affinity > 0 ? config.favoriteBoost : 1;
  return affinity * status * favorite * recency(entry, now, config);
}

function recency(entry: HistoryEntry, now: Date, config: EngineConfig): number {
  const date = entry.lastPlayedAt ?? entry.startedAt;
  if (!date) return config.undatedRecency;
  const days = Math.max(0, (now.getTime() - date.getTime()) / DAY_MS);
  return Math.max(config.recencyFloor, Math.exp(-days / config.recencyDecayDays));
}

export interface WeightedEntry {
  entry: HistoryEntry;
  weight: number;
}

export interface Profile {
  weights: ReadonlyMap<string, EngineFeature & { weight: number }>;
  entries: WeightedEntry[];
}

export function buildProfile(
  signals: UserSignals,
  stats: CatalogStats,
  now: Date,
  config: EngineConfig,
): Profile {
  const weights = new Map<string, EngineFeature & { weight: number }>();
  const add = (features: EngineFeature[], weight: number) => {
    for (const feature of features) {
      const previous = weights.get(feature.slug)?.weight ?? 0;
      weights.set(feature.slug, { ...feature, weight: previous + weight * idf(feature.slug, stats) });
    }
  };

  const entries = signals.history.map((entry) => ({ entry, weight: entryWeight(entry, now, config) }));
  for (const { entry, weight } of entries) add(entry.game.features, weight);
  add(signals.preferredFeatures ?? [], config.explicitPreferenceWeight);
  for (const game of signals.notInterested ?? []) add(game.features, config.notInterestedWeight);

  return { weights, entries };
}
