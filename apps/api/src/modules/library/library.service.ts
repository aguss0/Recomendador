import type {
  ActivityEvent,
  LibraryCreate,
  LibraryEntry,
  LibraryPage,
  LibrarySearch,
  LibraryUpdate,
} from '@recomendador/contracts';
import { AppError, conflict, isMissingRecord, isUniqueViolation, notFound } from '../../shared/errors.ts';
import type { LibraryRepository, NewEvent } from './library.repository.ts';

const toDate = (value: string | null | undefined) => (typeof value === 'string' ? new Date(value) : value);
const notInLibrary = () => notFound('Ese juego no está en tu historial');

/** Las fechas se comparan como texto: en formato ISO el orden es el mismo. */
function assertDates(startedAt: string | null | undefined, lastPlayedAt: string | null | undefined): void {
  if (startedAt && lastPlayedAt && startedAt > lastPlayedAt) {
    throw new AppError(400, 'INVALID_DATES', 'La última fecha de juego no puede ser anterior a la de inicio');
  }
}

/** Qué pasó entre un estado y el otro, para el registro de actividad. */
export function changeEvents(before: LibraryEntry, changes: LibraryUpdate): NewEvent[] {
  const events: NewEvent[] = [];
  if (changes.status && changes.status !== before.status) {
    events.push({ type: 'STATUS_CHANGED', payload: { status: changes.status } });
  }
  if (changes.rating && changes.rating !== before.rating) {
    events.push({ type: 'RATED', payload: { rating: changes.rating } });
  }
  if (changes.isFavorite && !before.isFavorite) events.push({ type: 'FAVORITED' });
  return events;
}

export class LibraryService {
  private readonly repository: LibraryRepository;

  constructor(repository: LibraryRepository) {
    this.repository = repository;
  }

  search(userId: number, query: LibrarySearch): Promise<LibraryPage> {
    return this.repository.search(userId, query);
  }

  activity(userId: number, limit: number): Promise<ActivityEvent[]> {
    return this.repository.activity(userId, limit);
  }

  async add(userId: number, { game: slug, ...fields }: LibraryCreate): Promise<LibraryEntry> {
    assertDates(fields.startedAt, fields.lastPlayedAt);
    const gameId = await this.repository.findGameId(slug);
    if (gameId === null) throw notFound('No encontramos ese juego');

    const events: NewEvent[] = [{ type: 'GAME_ADDED', payload: { status: fields.status } }];
    if (fields.rating) events.push({ type: 'RATED', payload: { rating: fields.rating } });
    if (fields.isFavorite) events.push({ type: 'FAVORITED' });

    const data = { ...fields, startedAt: toDate(fields.startedAt), lastPlayedAt: toDate(fields.lastPlayedAt) };
    try {
      return await this.repository.create(userId, gameId, data, events);
    } catch (error) {
      if (isUniqueViolation(error)) throw conflict('ALREADY_IN_LIBRARY', 'Ese juego ya está en tu historial');
      throw error;
    }
  }

  async update(userId: number, slug: string, changes: LibraryUpdate): Promise<LibraryEntry> {
    const current = await this.repository.find(userId, slug);
    if (!current) throw notInLibrary();

    // Puede venir una sola de las dos fechas: se compara contra la que ya estaba.
    const { startedAt = current.entry.startedAt, lastPlayedAt = current.entry.lastPlayedAt } = changes;
    assertDates(startedAt, lastPlayedAt);

    const data = { ...changes, startedAt: toDate(changes.startedAt), lastPlayedAt: toDate(changes.lastPlayedAt) };
    try {
      return await this.repository.update(userId, current.gameId, data, changeEvents(current.entry, changes));
    } catch (error) {
      if (isMissingRecord(error)) throw notInLibrary();
      throw error;
    }
  }

  async remove(userId: number, slug: string): Promise<void> {
    const current = await this.repository.find(userId, slug);
    if (!current) throw notInLibrary();
    try {
      await this.repository.delete(userId, current.gameId);
    } catch (error) {
      if (isMissingRecord(error)) throw notInLibrary();
      throw error;
    }
  }
}
