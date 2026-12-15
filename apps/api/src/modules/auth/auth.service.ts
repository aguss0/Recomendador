import type { Account, LoginInput, RegisterInput } from '@recomendador/contracts';
import { AppError, conflict, isUniqueViolation, unauthorized } from '../../shared/errors.ts';
import type { AuthRepository } from './auth.repository.ts';
import { hashPassword, verifyPassword } from './passwords.ts';

type UserRow = NonNullable<Awaited<ReturnType<AuthRepository['findById']>>>;

const toAccount = (user: UserRow): Account => ({
  email: user.email,
  username: user.username,
  avatarUrl: user.avatarUrl,
  onboarded: user.onboardedAt !== null,
  createdAt: user.createdAt.toISOString(),
});

export interface AuthResult {
  userId: number;
  account: Account;
}

export class AuthService {
  private readonly repository: AuthRepository;

  constructor(repository: AuthRepository) {
    this.repository = repository;
  }

  async register({ email, username, password }: RegisterInput): Promise<AuthResult> {
    if (await this.repository.findByEmail(email)) throw conflict('EMAIL_TAKEN', 'Ya hay una cuenta con ese email');
    if (await this.repository.findByUsername(username)) {
      throw conflict('USERNAME_TAKEN', 'Ese nombre de usuario ya está en uso');
    }
    const passwordHash = await hashPassword(password);
    try {
      const user = await this.repository.create({ email, username, passwordHash });
      return { userId: user.id, account: toAccount(user) };
    } catch (error) {
      // Dos registros iguales al mismo tiempo: los chequeos de arriba no alcanzan.
      if (isUniqueViolation(error)) throw conflict('ACCOUNT_TAKEN', 'Ese email o nombre de usuario ya está en uso');
      throw error;
    }
  }

  async login({ email, password }: LoginInput): Promise<AuthResult> {
    const user = await this.repository.findByEmail(email);
    const valid = await verifyPassword(user?.passwordHash, password);
    if (!user || !valid) throw new AppError(401, 'BAD_CREDENTIALS', 'El email o la contraseña no coinciden');
    return { userId: user.id, account: toAccount(user) };
  }

  async account(userId: number): Promise<Account> {
    const user = await this.repository.findById(userId);
    // La sesión puede sobrevivir a la cuenta.
    if (!user) throw unauthorized();
    return toAccount(user);
  }
}
