import type { Filters, GameDetail, GamePage, GameSearch } from '@recomendador/contracts';
import { notFound } from '../../shared/errors.ts';
import type { CatalogRepository } from './catalog.repository.ts';

export class CatalogService {
  private readonly repository: CatalogRepository;

  constructor(repository: CatalogRepository) {
    this.repository = repository;
  }

  search(query: GameSearch): Promise<GamePage> {
    return this.repository.search(query);
  }

  filters(): Promise<Filters> {
    return this.repository.filters();
  }

  async detail(slug: string): Promise<GameDetail> {
    const game = await this.repository.findBySlug(slug);
    if (!game) throw notFound('No encontramos ese juego');
    return game;
  }
}
