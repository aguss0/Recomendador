import {
  playStatusSchema,
  type ActivityEvent,
  type LibraryEntry,
  type LibraryPage,
  type LibrarySearch,
} from '@recomendador/contracts';
import { z } from 'zod';
import type { ActivityType, Prisma } from '../../generated/prisma/client.ts';
import type { Db } from '../../shared/db.ts';
import { summarySelect, toDateString, toSummary } from '../catalog/catalog.repository.ts';

const entryInclude = { game: { select: summarySelect } } satisfies Prisma.UserGameInclude;

const toEntry = (row: Prisma.UserGameGetPayload<{ include: typeof entryInclude }>): LibraryEntry => ({
  game: toSummary(row.game),
  status: row.status,
  startedAt: toDateString(row.startedAt),
  lastPlayedAt: toDateString(row.lastPlayedAt),
  rating: row.rating,
  comment: row.comment,
  isFavorite: row.isFavorite,
  updatedAt: row.updatedAt.toISOString(),
});

const ORDER: Record<LibrarySearch['sort'], Prisma.UserGameOrderByWithRelationInput[]> = {
  recent: [{ lastPlayedAt: { sort: 'desc', nulls: 'last' } }, { updatedAt: 'desc' }, { id: 'desc' }],
  rating: [{ rating: { sort: 'desc', nulls: 'last' } }, { id: 'desc' }],
  name: [{ game: { name: 'asc' } }, { id: 'asc' }],
};

/** Lo que distingue a un evento de otro del mismo tipo. */
const payloadSchema = z.object({
  status: playStatusSchema.optional(),
  rating: z.number().optional(),
});

export interface NewEvent {
  type: ActivityType;
  payload?: z.infer<typeof payloadSchema>;
}

export type EntryData = Omit<Prisma.UserGameUncheckedCreateInput, 'id' | 'userId' | 'gameId' | 'createdAt' | 'updatedAt'>;

export class LibraryRepository {
  private readonly db: Db;

  constructor(db: Db) {
    this.db = db;
  }

  async search(userId: number, { status, favorite, sort, page, pageSize }: LibrarySearch): Promise<LibraryPage> {
    const where: Prisma.UserGameWhereInput = {
      userId,
      ...(status && { status }),
      ...(favorite !== undefined && { isFavorite: favorite }),
    };
    const [rows, total] = await this.db.$transaction([
      this.db.userGame.findMany({
        where,
        include: entryInclude,
        orderBy: ORDER[sort],
        skip: (page - 1) * pageSize,
        take: pageSize,
      }),
      this.db.userGame.count({ where }),
    ]);
    return { items: rows.map(toEntry), total, page, pageSize };
  }

  async findGameId(slug: string): Promise<number | null> {
    const game = await this.db.game.findUnique({ where: { slug }, select: { id: true } });
    return game?.id ?? null;
  }

  async find(userId: number, slug: string): Promise<{ gameId: number; entry: LibraryEntry } | null> {
    const row = await this.db.userGame.findFirst({ where: { userId, game: { slug } }, include: entryInclude });
    return row && { gameId: row.gameId, entry: toEntry(row) };
  }

  /** Cada cambio se guarda junto con su actividad: o quedan los dos o ninguno. */
  async create(userId: number, gameId: number, data: EntryData, events: NewEvent[]): Promise<LibraryEntry> {
    const [row] = await this.db.$transaction([
      this.db.userGame.create({ data: { ...data, userId, gameId }, include: entryInclude }),
      this.log(userId, gameId, events),
    ]);
    return toEntry(row);
  }

  async update(userId: number, gameId: number, data: Partial<EntryData>, events: NewEvent[]): Promise<LibraryEntry> {
    const [row] = await this.db.$transaction([
      this.db.userGame.update({ where: { userId_gameId: { userId, gameId } }, data, include: entryInclude }),
      this.log(userId, gameId, events),
    ]);
    return toEntry(row);
  }

  async delete(userId: number, gameId: number): Promise<void> {
    await this.db.$transaction([
      this.db.userGame.delete({ where: { userId_gameId: { userId, gameId } } }),
      this.log(userId, gameId, [{ type: 'GAME_REMOVED' }]),
    ]);
  }

  async activity(userId: number, limit: number): Promise<ActivityEvent[]> {
    const rows = await this.db.activityEvent.findMany({
      where: { userId },
      include: { game: { select: { slug: true, name: true } } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: limit,
    });
    return rows.map(({ type, game, payload, createdAt }) => ({
      type,
      game,
      ...payloadSchema.parse(payload),
      createdAt: createdAt.toISOString(),
    }));
  }

  private log(userId: number, gameId: number, events: NewEvent[]) {
    return this.db.activityEvent.createMany({
      data: events.map(({ type, payload = {} }) => ({ userId, gameId, type, payload })),
    });
  }
}
