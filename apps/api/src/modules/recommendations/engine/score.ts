import { FEATURE_CATEGORIES, type FeatureCategory } from '@recomendador/contracts';
import type { EngineConfig } from './config.ts';
import { idf, type Profile } from './profile.ts';
import type { CatalogStats, EngineGame } from './types.ts';

export interface ScoredGame {
  game: EngineGame;
  score: number;
  /** Aporte de cada feature al puntaje. Sumados dan la parte de similitud. */
  contributions: Map<string, number>;
}

const norm = (values: number[]) => Math.sqrt(values.reduce((sum, value) => sum + value * value, 0));

/** Promedio bayesiano: con pocos votos, el puntaje se acerca al promedio del catálogo. */
function quality(game: EngineGame, stats: CatalogStats, config: EngineConfig): number {
  const votes = game.rating === null ? 0 : game.ratingCount;
  const rating = game.rating ?? stats.averageRating;
  const { qualityMinVotes } = config;
  return (votes * rating + qualityMinVotes * stats.averageRating) / (votes + qualityMinVotes) / 100;
}

/** Prepara una sola vez lo que depende del perfil, porque después se puntúa el catálogo entero. */
export function createScorer(
  profile: Profile,
  stats: CatalogStats,
  config: EngineConfig,
): (game: EngineGame) => ScoredGame {
  const profileFeatures = [...profile.weights.values()];
  const categories = FEATURE_CATEGORIES.map((category) => ({
    category,
    profileNorm: norm(profileFeatures.filter((f) => f.category === category).map((f) => f.weight)),
  })).filter(({ profileNorm }) => profileNorm > 0);

  return (game) => scoreGame(game, profile, categories, stats, config);
}

function scoreGame(
  game: EngineGame,
  profile: Profile,
  categories: { category: FeatureCategory; profileNorm: number }[],
  stats: CatalogStats,
  config: EngineConfig,
): ScoredGame {
  const contributions = new Map<string, number>();
  let score = config.qualityWeight * quality(game, stats, config);

  for (const { category, profileNorm } of categories) {
    const categoryWeight = config.categoryWeights[category];

    const features = game.features.filter((f) => f.category === category);
    if (features.length === 0) {
      score += categoryWeight * config.unknownSimilarity;
      continue;
    }

    const gameNorm = norm(features.map((f) => idf(f.slug, stats)));
    for (const { slug } of features) {
      const product = (profile.weights.get(slug)?.weight ?? 0) * idf(slug, stats);
      const contribution = (categoryWeight * product) / (profileNorm * gameNorm);
      if (contribution === 0) continue;
      contributions.set(slug, contribution);
      score += contribution;
    }
  }

  return { game, score, contributions };
}

/** Parecido entre dos juegos, de 0 a 1 (coseno con IDF sobre todas las features). */
export function gameSimilarity(a: EngineGame, b: EngineGame, stats: CatalogStats): number {
  const inB = new Set(b.features.map((f) => f.slug));
  const shared = a.features
    .filter((f) => inB.has(f.slug))
    .reduce((sum, f) => sum + idf(f.slug, stats) ** 2, 0);
  const norms = [a, b].map((game) => norm(game.features.map((f) => idf(f.slug, stats))));
  const product = norms[0]! * norms[1]!;
  return product === 0 ? 0 : shared / product;
}
