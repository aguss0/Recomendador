import type { Db } from '../../shared/db.ts';

export class AuthRepository {
  private readonly db: Db;

  constructor(db: Db) {
    this.db = db;
  }

  findById(id: number) {
    return this.db.user.findUnique({ where: { id } });
  }

  findByEmail(email: string) {
    return this.db.user.findUnique({ where: { email } });
  }

  findByUsername(username: string) {
    // equals en modo insensitive se traduce a ILIKE, donde _ es comodín.
    const escaped = username.replace(/_/g, '\\_');
    return this.db.user.findFirst({ where: { username: { equals: escaped, mode: 'insensitive' } } });
  }

  create(data: { email: string; username: string; passwordHash: string }) {
    return this.db.user.create({ data });
  }
}
