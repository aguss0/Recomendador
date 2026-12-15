import type { Filters, GameDetail, GamePage, GameSearch, GameSummary } from '@recomendador/contracts';
import type { Prisma } from '../../generated/prisma/client.ts';
import type { Db } from '../../shared/db.ts';

export const summarySelect = {
  id: true,
  slug: true,
  name: true,
  coverUrl: true,
  releaseDate: true,
  rating: true,
  features: { where: { feature: { category: 'GENRE' } }, select: { feature: { select: { name: true } } } },
} satisfies Prisma.GameSelect;

export const toDateString = (date: Date | null) => date?.toISOString().slice(0, 10) ?? null;

export const toSummary = (row: Prisma.GameGetPayload<{ select: typeof summarySelect }>): GameSummary => ({
  slug: row.slug,
  name: row.name,
  coverUrl: row.coverUrl,
  releaseDate: toDateString(row.releaseDate),
  rating: row.rating,
  genres: row.features.map(({ feature }) => feature.name),
});

const ORDER: Record<GameSearch['sort'], Prisma.GameOrderByWithRelationInput[]> = {
  popular: [{ ratingCount: 'desc' }, { id: 'asc' }],
  newest: [{ releaseDate: { sort: 'desc', nulls: 'last' } }, { id: 'asc' }],
  name: [{ name: 'asc' }, { id: 'asc' }],
};

const named = { select: { slug: true, name: true } } as const;

export class CatalogRepository {
  private readonly db: Db;

  constructor(db: Db) {
    this.db = db;
  }

  async search({ q, feature, platform, releasedFrom, releasedTo, sort, page, pageSize }: GameSearch): Promise<GamePage> {
    const where: Prisma.GameWhereInput = {
      ...(q && { name: { contains: q.replace(/[\\%_]/g, '\\$&'), mode: 'insensitive' } }),
      ...(feature && { features: { some: { feature: { slug: feature } } } }),
      ...(platform && { platforms: { some: { platform: { slug: platform } } } }),
      ...((releasedFrom || releasedTo) && {
        releaseDate: {
          ...(releasedFrom && { gte: new Date(releasedFrom) }),
          ...(releasedTo && { lte: new Date(releasedTo) }),
        },
      }),
    };
    const [rows, total] = await this.db.$transaction([
      this.db.game.findMany({
        where,
        select: summarySelect,
        orderBy: ORDER[sort],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.db.game.count({ where }),
    ]);
    return { items: rows.map(toSummary), total, page, pageSize };
  }

  async findBySlug(slug: string): Promise<GameDetail | null> {
    const row = await this.db.game.findUnique({
      where: { slug },
      include: {
        features: { select: { feature: { select: { slug: true, name: true, category: true } } } },
        platforms: { select: { platform: named } },
        companies: { select: { role: true, company: named } },
      },
    });
    if (!row) return null;
    const companies = (role: 'DEVELOPER' | 'PUBLISHER') =>
      row.companies.filter((c) => c.role === role).map((c) => c.company);
    return {
      slug: row.slug,
      name: row.name,
      summary: row.summary,
      coverUrl: row.coverUrl,
      releaseDate: toDateString(row.releaseDate),
      rating: row.rating,
      ratingCount: row.ratingCount,
      developers: companies('DEVELOPER'),
      publishers: companies('PUBLISHER'),
      platforms: row.platforms.map((p) => p.platform),
      features: row.features.map((f) => f.feature),
    };
  }

  async summariesById(ids: number[]): Promise<Map<number, GameSummary>> {
    const rows = await this.db.game.findMany({ where: { id: { in: ids } }, select: summarySelect });
    return new Map(rows.map((row) => [row.id, toSummary(row)]));
  }

  /** Solo lo que tiene al menos un juego: un filtro que no devuelve nada no sirve. */
  async filters(): Promise<Filters> {
    const [features, platforms] = await Promise.all([
      this.db.feature.findMany({
        where: { games: { some: {} } },
        select: { slug: true, name: true, category: true },
        orderBy: [{ category: 'asc' }, { name: 'asc' }],
      }),
      this.db.platform.findMany({ where: { games: { some: {} } }, ...named, orderBy: { name: 'asc' } }),
    ]);
    return { features, platforms };
  }
}
