import type { Preferences, PreferencesUpdate } from '@recomendador/contracts';
import { AppError } from '../../shared/errors.ts';
import type { PreferencesRepository } from './preferences.repository.ts';

function idsOrFail(slugs: string[], rows: { id: number; slug: string }[], what: string): number[] {
  const found = new Set(rows.map((row) => row.slug));
  const unknown = slugs.filter((slug) => !found.has(slug));
  if (unknown.length > 0) throw new AppError(400, 'UNKNOWN_OPTION', `No existe ${what}: ${unknown.join(', ')}`);
  return rows.map((row) => row.id);
}

export class PreferencesService {
  private readonly repository: PreferencesRepository;

  constructor(repository: PreferencesRepository) {
    this.repository = repository;
  }

  get(userId: number): Promise<Preferences> {
    return this.repository.find(userId);
  }

  async replace(userId: number, { platforms, features }: PreferencesUpdate): Promise<Preferences> {
    const [platformRows, featureRows] = await Promise.all([
      this.repository.findPlatforms(platforms),
      this.repository.findFeatures(features),
    ]);
    await this.repository.replace(
      userId,
      idsOrFail(platforms, platformRows, 'la plataforma'),
      idsOrFail(features, featureRows, 'la característica'),
    );
    return this.repository.find(userId);
  }
}
