import type { FeatureCategory, PlayStatus } from '@recomendador/contracts';

export interface EngineFeature {
  slug: string;
  category: FeatureCategory;
}

export interface EngineGame {
  id: number;
  features: EngineFeature[];
  /** Promedio externo de 0 a 100. */
  rating: number | null;
  ratingCount: number;
  /** Sagas a las que pertenece. */
  series: string[];
  /** Igual para un juego y sus remasterizaciones o ediciones expandidas. */
  workId: string;
}

export interface HistoryEntry {
  game: EngineGame;
  status: PlayStatus;
  /** De 1 a 10. */
  rating: number | null;
  isFavorite: boolean;
  startedAt: Date | null;
  lastPlayedAt: Date | null;
}

export interface UserSignals {
  history: HistoryEntry[];
  preferredFeatures?: EngineFeature[];
  notInterested?: EngineGame[];
  /** Los jugó pero no los cargó: se excluyen sin sacar conclusiones. */
  alreadyPlayed?: EngineGame[];
}

/** Con cuántos juegos del catálogo cuenta cada feature. */
export interface CatalogStats {
  totalGames: number;
  gamesByFeature: ReadonlyMap<string, number>;
  averageRating: number;
}

export interface Recommendation {
  gameId: number;
  score: number;
  /** Slugs de las features que más aportaron, de mayor a menor. */
  sharedFeatures: string[];
  /** Ids de los juegos del historial que más se parecen. */
  because: number[];
}
