import type { Preferences } from '@recomendador/contracts';
import type { Db } from '../../shared/db.ts';

export class PreferencesRepository {
  private readonly db: Db;

  constructor(db: Db) {
    this.db = db;
  }

  async find(userId: number): Promise<Preferences> {
    const [platforms, features] = await Promise.all([
      this.db.platform.findMany({
        where: { users: { some: { userId } } },
        select: { slug: true, name: true },
        orderBy: { name: 'asc' },
      }),
      this.db.feature.findMany({
        where: { preferences: { some: { userId } } },
        select: { slug: true, name: true, category: true },
        orderBy: [{ category: 'asc' }, { name: 'asc' }],
      }),
    ]);
    return { platforms, features };
  }

  findPlatforms(slugs: string[]) {
    return this.db.platform.findMany({ where: { slug: { in: slugs } }, select: { id: true, slug: true } });
  }

  findFeatures(slugs: string[]) {
    return this.db.feature.findMany({ where: { slug: { in: slugs } }, select: { id: true, slug: true } });
  }

  /** Reemplaza todo. La primera vez también da por terminado el onboarding. */
  async replace(userId: number, platformIds: number[], featureIds: number[]): Promise<void> {
    await this.db.$transaction([
      this.db.userPlatform.deleteMany({ where: { userId } }),
      this.db.userFeaturePreference.deleteMany({ where: { userId } }),
      this.db.userPlatform.createMany({ data: platformIds.map((platformId) => ({ userId, platformId })) }),
      this.db.userFeaturePreference.createMany({ data: featureIds.map((featureId) => ({ userId, featureId })) }),
      this.db.user.updateMany({ where: { id: userId, onboardedAt: null }, data: { onboardedAt: new Date() } }),
    ]);
  }
}
