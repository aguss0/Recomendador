import type { ExternalTags } from './taxonomy.ts';

export interface NamedRef {
  slug: string;
  name: string;
}

/** Un juego tal como lo entrega cualquier proveedor, ya sin detalles propios de su API. */
export interface ProviderGame {
  externalId: string;
  slug: string;
  name: string;
  summary: string | null;
  coverUrl: string | null;
  releaseDate: Date | null;
  rating: number | null;
  ratingCount: number;
  /** Si es un remaster o una edición expandida, el id del original. */
  originalExternalId: string | null;
  series: string[];
  tags: ExternalTags;
  platforms: NamedRef[];
  companies: (NamedRef & { role: 'DEVELOPER' | 'PUBLISHER' })[];
}

export interface GameDataProvider {
  readonly source: string;
  /** Juegos más populares, de a páginas. */
  popular(limit: number): AsyncIterable<ProviderGame[]>;
  search(query: string, limit: number): Promise<ProviderGame[]>;
}
