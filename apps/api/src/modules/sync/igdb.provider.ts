import { z } from 'zod';
import type { GameDataProvider, NamedRef, ProviderGame } from './provider.ts';

const TOKEN_URL = 'https://id.twitch.tv/oauth2/token';
const API_URL = 'https://api.igdb.com/v4';
const PAGE_SIZE = 500;
const MAX_ATTEMPTS = 4;
/** IGDB permite 4 pedidos por segundo; dejamos margen. */
const MIN_INTERVAL_MS = 300;

const FIELDS = [
  'name', 'slug', 'summary', 'first_release_date', 'total_rating', 'total_rating_count', 'cover.image_id',
  'genres.slug', 'themes.slug', 'game_modes.slug', 'player_perspectives.slug', 'keywords.slug',
  'platforms.name', 'platforms.slug', 'collections.slug', 'franchises.slug', 'game_type', 'parent_game',
  'involved_companies.developer', 'involved_companies.publisher',
  'involved_companies.company.name', 'involved_companies.company.slug',
].join(',');

const GameType = { MAIN: 0, REMAKE: 8, REMASTER: 9, EXPANDED: 10 } as const;

/** Sin versiones "Deluxe" ni DLC. */
const BASE_FILTER = `version_parent = null & game_type = (${Object.values(GameType).join(',')})`;

/** Un remake es otro juego; estos dos son el mismo con retoques. */
const SAME_WORK: number[] = [GameType.REMASTER, GameType.EXPANDED];

const slugs = z.array(z.object({ slug: z.string() })).default([]);
const named = z.object({ slug: z.string(), name: z.string() });

const igdbGameSchema = z.object({
  id: z.number(),
  name: z.string(),
  slug: z.string(),
  summary: z.string().optional(),
  first_release_date: z.number().optional(),
  total_rating: z.number().optional(),
  total_rating_count: z.number().default(0),
  cover: z.object({ image_id: z.string() }).optional(),
  genres: slugs,
  themes: slugs,
  game_modes: slugs,
  player_perspectives: slugs,
  keywords: slugs,
  collections: slugs,
  franchises: slugs,
  game_type: z.number().optional(),
  parent_game: z.number().optional(),
  platforms: z.array(named).default([]),
  involved_companies: z
    .array(z.object({ developer: z.boolean().default(false), publisher: z.boolean().default(false), company: named.optional() }))
    .default([]),
});

export function toProviderGame(raw: z.infer<typeof igdbGameSchema>): ProviderGame {
  const list = (items: { slug: string }[]) => items.map((item) => item.slug);
  const companies = raw.involved_companies.flatMap(({ company, developer, publisher }) => {
    if (!company) return [];
    const ref: NamedRef = { slug: company.slug, name: company.name };
    return [
      ...(developer ? [{ ...ref, role: 'DEVELOPER' as const }] : []),
      ...(publisher ? [{ ...ref, role: 'PUBLISHER' as const }] : []),
    ];
  });
  return {
    externalId: String(raw.id),
    slug: raw.slug,
    name: raw.name,
    summary: raw.summary ?? null,
    coverUrl: raw.cover ? `https://images.igdb.com/igdb/image/upload/t_cover_big_2x/${raw.cover.image_id}.jpg` : null,
    releaseDate: raw.first_release_date === undefined ? null : new Date(raw.first_release_date * 1000),
    rating: raw.total_rating ?? null,
    ratingCount: raw.total_rating_count,
    originalExternalId:
      raw.parent_game !== undefined && SAME_WORK.includes(raw.game_type ?? GameType.MAIN) ? String(raw.parent_game) : null,
    series: [...new Set(list([...raw.collections, ...raw.franchises]))],
    tags: {
      genre: list(raw.genres),
      theme: list(raw.themes),
      mode: list(raw.game_modes),
      perspective: list(raw.player_perspectives),
      keyword: list(raw.keywords),
    },
    platforms: raw.platforms.map(({ slug, name }) => ({ slug, name })),
    companies,
  };
}

export interface IgdbOptions {
  clientId: string;
  clientSecret: string;
  fetch?: typeof fetch;
  sleep?: (ms: number) => Promise<void>;
}

export class IgdbProvider implements GameDataProvider {
  readonly source = 'igdb';
  private readonly options: IgdbOptions;
  private readonly fetch: typeof fetch;
  private readonly sleep: (ms: number) => Promise<void>;
  private token?: { value: string; expiresAt: number };
  private queue: Promise<void> = Promise.resolve();

  constructor(options: IgdbOptions) {
    this.options = options;
    this.fetch = options.fetch ?? fetch;
    this.sleep = options.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  }

  async *popular(limit: number): AsyncIterable<ProviderGame[]> {
    for (let offset = 0; offset < limit; offset += PAGE_SIZE) {
      const size = Math.min(PAGE_SIZE, limit - offset);
      const page = await this.games(
        `where ${BASE_FILTER} & total_rating_count > 0; sort total_rating_count desc; limit ${size}; offset ${offset};`,
      );
      if (page.length > 0) yield page;
      if (page.length < size) return;
    }
  }

  search(query: string, limit: number): Promise<ProviderGame[]> {
    const text = query.replace(/[\\"]/g, ' ');
    return this.games(`search "${text}"; where ${BASE_FILTER}; limit ${Math.min(limit, PAGE_SIZE)};`);
  }

  private async games(clauses: string): Promise<ProviderGame[]> {
    const body = await this.request('games', `fields ${FIELDS}; ${clauses}`);
    return z.array(igdbGameSchema).parse(body).map(toProviderGame);
  }

  private async request(endpoint: string, query: string): Promise<unknown> {
    for (let attempt = 1; ; attempt++) {
      const token = await this.accessToken();
      await this.throttle();
      const response = await this.fetch(`${API_URL}/${endpoint}`, {
        method: 'POST',
        headers: { 'Client-ID': this.options.clientId, Authorization: `Bearer ${token}`, Accept: 'application/json' },
        body: query,
        signal: AbortSignal.timeout(30_000),
      });
      if (response.ok) return response.json();

      if (response.status === 401) this.token = undefined;
      const retryable = response.status === 401 || response.status === 429 || response.status >= 500;
      if (!retryable || attempt === MAX_ATTEMPTS) {
        throw new Error(`IGDB respondió ${response.status}: ${(await response.text()).slice(0, 300)}`);
      }
      await this.sleep(500 * 2 ** attempt);
    }
  }

  private async accessToken(): Promise<string> {
    if (this.token && this.token.expiresAt > Date.now()) return this.token.value;
    const response = await this.fetch(TOKEN_URL, {
      method: 'POST',
      // En el cuerpo y no en la URL, para que el secreto no termine en ningún log.
      body: new URLSearchParams({
        client_id: this.options.clientId,
        client_secret: this.options.clientSecret,
        grant_type: 'client_credentials',
      }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!response.ok) {
      throw new Error(`Twitch rechazó las credenciales (${response.status}). Revisá IGDB_CLIENT_ID e IGDB_CLIENT_SECRET.`);
    }
    const data = z.object({ access_token: z.string(), expires_in: z.number() }).parse(await response.json());
    this.token = { value: data.access_token, expiresAt: Date.now() + (data.expires_in - 60) * 1000 };
    return data.access_token;
  }

  /** Encola los pedidos para que salgan separados por MIN_INTERVAL_MS. */
  private throttle(): Promise<void> {
    const turn = this.queue;
    this.queue = turn.then(() => this.sleep(MIN_INTERVAL_MS));
    return turn;
  }
}
