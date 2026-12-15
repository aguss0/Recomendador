import type { GameDataProvider } from './provider.ts';
import type { SyncRepository } from './sync.repository.ts';

export class SyncService {
  private readonly provider: GameDataProvider;
  private readonly repository: SyncRepository;

  constructor(provider: GameDataProvider, repository: SyncRepository) {
    this.provider = provider;
    this.repository = repository;
  }

  async importPopular(limit: number, onProgress: (saved: number) => void = () => {}): Promise<number> {
    await this.repository.syncTaxonomy();
    let saved = 0;
    for await (const page of this.provider.popular(limit)) {
      await this.repository.saveGames(this.provider.source, page);
      saved += page.length;
      onProgress(saved);
    }
    if (saved > 0) await this.repository.deleteUnusedSamples();
    return saved;
  }

  async importByName(query: string, limit = 10): Promise<string[]> {
    await this.repository.syncTaxonomy();
    const games = await this.provider.search(query, limit);
    await this.repository.saveGames(this.provider.source, games);
    return games.map((game) => game.name);
  }
}
