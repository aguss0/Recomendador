import type { Feature, FeedbackType, PlayStatus } from '@recomendador/contracts';
import type { Db } from '../../shared/db.ts';
import type { CatalogStats, EngineGame } from './engine/index.ts';

export interface SnapshotGame extends EngineGame {
  slug: string;
  name: string;
  coverUrl: string | null;
  platforms: string[];
}

/** Lo que el motor necesita del catálogo, en memoria. */
export interface CatalogSnapshot {
  games: Map<number, SnapshotGame>;
  features: Map<string, Feature>;
  stats: CatalogStats;
}

/** Lo que sabemos de un usuario, con los juegos por id. */
export interface UserTaste {
  history: {
    gameId: number;
    status: PlayStatus;
    rating: number | null;
    isFavorite: boolean;
    startedAt: Date | null;
    lastPlayedAt: Date | null;
  }[];
  feedback: { gameId: number; type: FeedbackType }[];
  features: string[];
  platforms: string[];
}

export class RecommendationsRepository {
  private readonly db: Db;

  constructor(db: Db) {
    this.db = db;
  }

  async loadSnapshot(): Promise<CatalogSnapshot> {
    const [features, rows] = await Promise.all([
      this.db.feature.findMany({ select: { slug: true, name: true, category: true } }),
      this.db.game.findMany({
        select: {
          id: true,
          slug: true,
          name: true,
          coverUrl: true,
          rating: true,
          ratingCount: true,
          series: true,
          externalId: true,
          originalExternalId: true,
          features: { select: { feature: { select: { slug: true, category: true } } } },
          platforms: { select: { platform: { select: { slug: true } } } },
        },
      }),
    ]);

    const games = rows.map(({ externalId, originalExternalId, ...row }) => ({
      ...row,
      workId: originalExternalId ?? externalId,
      features: row.features.map((f) => f.feature),
      platforms: row.platforms.map((p) => p.platform.slug),
    }));

    const gamesByFeature = new Map<string, number>();
    for (const { slug } of games.flatMap((g) => g.features)) {
      gamesByFeature.set(slug, (gamesByFeature.get(slug) ?? 0) + 1);
    }
    const ratings = games.flatMap((g) => g.rating ?? []);
    const averageRating = ratings.length > 0 ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 70;

    return {
      games: new Map(games.map((game) => [game.id, game])),
      features: new Map(features.map((f) => [f.slug, f])),
      stats: { totalGames: games.length, gamesByFeature, averageRating },
    };
  }

  async loadTaste(userId: number): Promise<UserTaste> {
    const [history, feedback, features, platforms] = await Promise.all([
      this.db.userGame.findMany({
        where: { userId },
        select: {
          gameId: true,
          status: true,
          rating: true,
          isFavorite: true,
          startedAt: true,
          lastPlayedAt: true,
        },
      }),
      this.db.recommendationFeedback.findMany({ where: { userId }, select: { gameId: true, type: true } }),
      this.db.feature.findMany({ where: { preferences: { some: { userId } } }, select: { slug: true } }),
      this.db.platform.findMany({ where: { users: { some: { userId } } }, select: { slug: true } }),
    ]);
    return { history, feedback, features: features.map((f) => f.slug), platforms: platforms.map((p) => p.slug) };
  }

  async findGameId(slug: string): Promise<number | null> {
    const game = await this.db.game.findUnique({ where: { slug }, select: { id: true } });
    return game?.id ?? null;
  }

  async saveFeedback(userId: number, gameId: number, type: FeedbackType): Promise<void> {
    await this.db.recommendationFeedback.upsert({
      where: { userId_gameId: { userId, gameId } },
      create: { userId, gameId, type },
      update: { type },
    });
  }

  async deleteFeedback(userId: number, gameId: number): Promise<void> {
    await this.db.recommendationFeedback.deleteMany({ where: { userId, gameId } });
  }
}
