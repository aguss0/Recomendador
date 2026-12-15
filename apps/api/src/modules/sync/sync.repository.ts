import type { Db } from '../../shared/db.ts';
import type { GameDataProvider, NamedRef, ProviderGame } from './provider.ts';
import { FEATURES, mapTagsToFeatures, type ExternalTags } from './taxonomy.ts';

/** Origen del catálogo de ejemplo (ver prisma/seed.ts). */
export const SAMPLE_SOURCE = 'sample';

const uniqueBySlug = (refs: NamedRef[]) => [...new Map(refs.map(({ slug, name }) => [slug, { slug, name }])).values()];

export class SyncRepository {
  private readonly db: Db;

  constructor(db: Db) {
    this.db = db;
  }

  /** Deja la tabla Feature igual a la taxonomía del código. */
  async syncTaxonomy(): Promise<void> {
    await this.db.$transaction([
      ...FEATURES.map(({ slug, name, category }) =>
        this.db.feature.upsert({ where: { slug }, create: { slug, name, category }, update: { name, category } }),
      ),
      this.db.feature.deleteMany({ where: { slug: { notIn: FEATURES.map((f) => f.slug) } } }),
    ]);
  }

  async saveGames(source: GameDataProvider['source'], games: ProviderGame[]): Promise<void> {
    if (source !== SAMPLE_SOURCE) await this.adoptSamples(source, games);
    const platforms = uniqueBySlug(games.flatMap((g) => g.platforms));
    const companies = uniqueBySlug(games.flatMap((g) => g.companies));
    await this.db.platform.createMany({ data: platforms, skipDuplicates: true });
    await this.db.company.createMany({ data: companies, skipDuplicates: true });

    const [platformIds, companyIds, featureIds] = await Promise.all([
      this.db.platform.findMany({ where: { slug: { in: platforms.map((p) => p.slug) } } }).then(idsBySlug),
      this.db.company.findMany({ where: { slug: { in: companies.map((c) => c.slug) } } }).then(idsBySlug),
      this.featureIds(),
    ]);

    for (const game of games) {
      const { externalId, tags, platforms: gamePlatforms, companies: gameCompanies, ...fields } = game;
      const data = { ...fields, externalTags: tags, syncedAt: new Date() };
      const links = {
        features: mapTagsToFeatures(tags).map((slug) => ({ featureId: featureIds.get(slug)! })),
        platforms: uniqueBySlug(gamePlatforms).map(({ slug }) => ({ platformId: platformIds.get(slug)! })),
        companies: gameCompanies.map(({ slug, role }) => ({ companyId: companyIds.get(slug)!, role })),
      };
      await this.db.game.upsert({
        where: { externalSource_externalId: { externalSource: source, externalId } },
        create: {
          ...data,
          externalSource: source,
          externalId,
          features: { createMany: { data: links.features } },
          platforms: { createMany: { data: links.platforms } },
          companies: { createMany: { data: links.companies, skipDuplicates: true } },
        },
        update: {
          ...data,
          features: { deleteMany: {}, createMany: { data: links.features } },
          platforms: { deleteMany: {}, createMany: { data: links.platforms } },
          companies: { deleteMany: {}, createMany: { data: links.companies, skipDuplicates: true } },
        },
      });
    }
  }

  /** Los juegos de ejemplo pasan a ser los reales, sin perder los historiales que los usan. */
  private async adoptSamples(source: string, games: ProviderGame[]): Promise<void> {
    const samples = await this.db.game.findMany({
      where: { externalSource: SAMPLE_SOURCE, slug: { in: games.map((g) => g.slug) } },
      select: { id: true, slug: true },
    });
    for (const { id, slug } of samples) {
      const { externalId } = games.find((g) => g.slug === slug)!;
      await this.db.game.update({ where: { id }, data: { externalSource: source, externalId } });
    }
  }

  async deleteUnusedSamples(): Promise<void> {
    await this.db.game.deleteMany({ where: { externalSource: SAMPLE_SOURCE, entries: { none: {} } } });
  }

  /** Recalcula las features de todo el catálogo desde los tags guardados. */
  async remapFeatures(): Promise<number> {
    const featureIds = await this.featureIds();
    const games = await this.db.game.findMany({ select: { id: true, externalTags: true } });
    const data = games.flatMap(({ id, externalTags }) =>
      mapTagsToFeatures(externalTags as ExternalTags).map((slug) => ({ gameId: id, featureId: featureIds.get(slug)! })),
    );
    await this.db.$transaction([this.db.gameFeature.deleteMany(), this.db.gameFeature.createMany({ data })]);
    return games.length;
  }

  private async featureIds() {
    return idsBySlug(await this.db.feature.findMany());
  }
}

const idsBySlug = (rows: { id: number; slug: string }[]) => new Map(rows.map(({ id, slug }) => [slug, id]));
