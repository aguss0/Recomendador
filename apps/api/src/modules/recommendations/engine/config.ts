import type { FeatureCategory } from '@recomendador/contracts';

/** Todos los números ajustables del algoritmo están acá. */
export const ENGINE_CONFIG = {
  categoryWeights: {
    MECHANIC: 0.25,
    GENRE: 0.2,
    THEME: 0.2,
    MODE: 0.1,
    VISUAL_STYLE: 0.1,
    PERSPECTIVE: 0.05,
  } satisfies Record<FeatureCategory, number>,
  qualityWeight: 0.1,
  /** Similitud asumida cuando el juego no tiene datos de una categoría. */
  unknownSimilarity: 0.25,
  /** Votos a partir de los cuales el puntaje propio pesa más que el promedio general. */
  qualityMinVotes: 50,

  unratedAffinity: 0.5,
  abandonedPenalty: 0.9,
  pausedFactor: 0.6,
  favoriteBoost: 1.5,
  recencyDecayDays: 90,
  recencyFloor: 0.3,
  undatedRecency: 0.5,
  explicitPreferenceWeight: 0.5,
  notInterestedWeight: -0.2,

  /** 1 = solo relevancia, 0 = solo variedad. */
  diversityLambda: 0.9,
  /** Cuántos de los mejores compiten en el reordenamiento por variedad. */
  diversityPool: 150,
  maxReasons: 4,
  /** Suman al puntaje, pero como motivo convencen poco: solo se usan si no hay otros. */
  weakReasonCategories: ['MODE', 'PERSPECTIVE'] as FeatureCategory[],
  maxAnchors: 2,
  maxTastes: 8,
  /** Un rasgo presente en más de esta proporción del catálogo no explica nada. */
  commonFeatureRatio: 0.5,
};

export type EngineConfig = typeof ENGINE_CONFIG;
