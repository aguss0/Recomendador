import { db } from '../src/shared/db.ts';
import type { ProviderGame } from '../src/modules/sync/provider.ts';
import { SAMPLE_SOURCE, SyncRepository } from '../src/modules/sync/sync.repository.ts';
import { FEATURES, type ExternalTags, type TagKind } from '../src/modules/sync/taxonomy.ts';
import { SAMPLE_GAMES, SAMPLE_PLATFORMS, type SampleGame } from './sample-games.ts';

/** Arma los tags que hubiera mandado IGDB, para que el seed pase por el mismo camino que un sync real. */
function tagsFor(game: SampleGame): ExternalTags {
  const tags: Record<TagKind, string[]> = { genre: [], theme: [], mode: [], perspective: [], keyword: [] };
  for (const slug of game.features) {
    const options = FEATURES.find((f) => f.slug === slug)!.tags;
    const tag = options.find((t) => t.startsWith('keyword:')) ?? options[0]!;
    const [kind, value] = tag.split(/:(.*)/s) as [TagKind, string];
    tags[kind].push(value);
  }
  return tags;
}

const games = SAMPLE_GAMES.map(
  (game): ProviderGame => ({
    externalId: game.slug,
    slug: game.slug,
    name: game.name,
    summary: null,
    coverUrl: null,
    releaseDate: new Date(Date.UTC(game.year, 0, 1)),
    rating: null,
    ratingCount: 0,
    originalExternalId: null,
    series: [],
    tags: tagsFor(game),
    platforms: game.platforms.map((slug) => ({ slug, name: SAMPLE_PLATFORMS[slug]! })),
    companies: [],
  }),
);

try {
  if ((await db.game.count({ where: { externalSource: { not: SAMPLE_SOURCE } } })) > 0) {
    console.log('Ya hay un catálogo real: no se carga el de ejemplo.');
  } else {
    const repository = new SyncRepository(db);
    await repository.syncTaxonomy();
    await repository.saveGames(SAMPLE_SOURCE, games);
    console.log(`${games.length} juegos de ejemplo cargados.`);
  }
} finally {
  await db.$disconnect();
}
