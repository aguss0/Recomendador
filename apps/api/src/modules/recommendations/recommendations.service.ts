import type { FeedbackType, PreviewRequest, RecommendationList } from '@recomendador/contracts';
import { notFound } from '../../shared/errors.ts';
import type { CatalogRepository } from '../catalog/catalog.repository.ts';
import { recommend, type UserSignals } from './engine/index.ts';
import type { CatalogSnapshot, RecommendationsRepository } from './recommendations.repository.ts';

const SNAPSHOT_TTL_MS = 10 * 60_000;

export class RecommendationsService {
  private readonly repository: RecommendationsRepository;
  private readonly catalog: Pick<CatalogRepository, 'summariesById'>;
  private cache?: { snapshot: Promise<CatalogSnapshot>; expiresAt: number };

  constructor(repository: RecommendationsRepository, catalog: Pick<CatalogRepository, 'summariesById'>) {
    this.repository = repository;
    this.catalog = catalog;
  }

  async forUser(userId: number, limit: number): Promise<RecommendationList> {
    const [snapshot, taste] = await Promise.all([this.snapshot(), this.repository.loadTaste(userId)]);
    const { games, features } = snapshot;
    const played = new Set(taste.history.map((entry) => entry.gameId));
    // Si después lo jugó, vale lo que dice el historial.
    const feedback = taste.feedback.filter(({ gameId }) => !played.has(gameId));
    const gamesWith = (type: FeedbackType) =>
      feedback.filter((f) => f.type === type).flatMap((f) => games.get(f.gameId) ?? []);

    const signals: UserSignals = {
      // Un juego importado hace instantes puede no estar todavía en el snapshot.
      history: taste.history.flatMap(({ gameId, ...entry }) => {
        const game = games.get(gameId);
        return game ? [{ ...entry, game }] : [];
      }),
      preferredFeatures: taste.features.flatMap((slug) => features.get(slug) ?? []),
      notInterested: gamesWith('NOT_INTERESTED'),
      alreadyPlayed: gamesWith('ALREADY_PLAYED'),
    };
    return this.run(snapshot, signals, taste.platforms, limit);
  }

  /** Recomienda a partir de unos juegos que gustaron, sin necesidad de tener cuenta. */
  async preview({ games: slugs, platforms, limit }: PreviewRequest): Promise<RecommendationList> {
    const snapshot = await this.snapshot();
    const bySlug = new Map([...snapshot.games.values()].map((game) => [game.slug, game]));
    const history = [...new Set(slugs)].map((slug) => {
      const game = bySlug.get(slug);
      if (!game) throw notFound(`No encontramos el juego "${slug}"`);
      const unknown = { rating: null, isFavorite: false, startedAt: null, lastPlayedAt: null };
      return { game, status: 'FINISHED' as const, ...unknown };
    });
    return this.run(snapshot, { history }, platforms, limit);
  }

  async saveFeedback(userId: number, slug: string, type: FeedbackType): Promise<void> {
    await this.repository.saveFeedback(userId, await this.gameId(slug), type);
  }

  async deleteFeedback(userId: number, slug: string): Promise<void> {
    await this.repository.deleteFeedback(userId, await this.gameId(slug));
  }

  private async gameId(slug: string): Promise<number> {
    const id = await this.repository.findGameId(slug);
    if (id === null) throw notFound('No encontramos ese juego');
    return id;
  }

  private async run(
    { games, features, stats }: CatalogSnapshot,
    signals: UserSignals,
    platforms: string[],
    limit: number,
  ): Promise<RecommendationList> {
    const owned = new Set(platforms);
    const all = [...games.values()];
    const candidates = owned.size === 0 ? all : all.filter((game) => game.platforms.some((slug) => owned.has(slug)));
    const { items, tastes } = recommend({ signals, candidates, stats, limit });

    const toFeatures = (slugs: string[]) => slugs.flatMap((slug) => features.get(slug) ?? []);
    const summaries = await this.catalog.summariesById(items.map((item) => item.gameId));
    return {
      tastes: toFeatures(tastes),
      items: items.flatMap(({ gameId, score, sharedFeatures, because }) => {
        const game = summaries.get(gameId);
        // Pudo borrarse después de armar el snapshot.
        if (!game) return [];
        const anchors = because.map((id) => {
          const { slug, name, coverUrl } = games.get(id)!;
          return { slug, name, coverUrl };
        });
        return [{ game, score, sharedFeatures: toFeatures(sharedFeatures), because: anchors }];
      }),
    };
  }

  private snapshot(): Promise<CatalogSnapshot> {
    if (!this.cache || this.cache.expiresAt < Date.now()) {
      const snapshot = this.repository.loadSnapshot();
      this.cache = { snapshot, expiresAt: Date.now() + SNAPSHOT_TTL_MS };
      // Si la carga falla, no dejar el error cacheado.
      snapshot.catch(() => (this.cache = undefined));
    }
    return this.cache.snapshot;
  }
}
