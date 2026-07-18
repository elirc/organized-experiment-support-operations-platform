import type { AuthenticatedUser } from "@/server/domain/support";
import { verifyPassword } from "@/server/auth/password";
import { AppError } from "@/server/errors/app-error";
import type { UserRepository } from "@/server/repositories/prisma/prisma-user-repository";

export class AuthService {
  constructor(private readonly userRepository: UserRepository) {}

  async login(email: string, password: string): Promise<AuthenticatedUser> {
    const user = await this.userRepository.findByEmail(email);

    if (!user || !(await verifyPassword(password, user.passwordHash))) {
      throw new AppError("Invalid email or password.", {
        statusCode: 401,
        code: "INVALID_CREDENTIALS",
      });
    }

    if (!user.isActive) {
      throw new AppError("This account is inactive.", {
        statusCode: 403,
        code: "USER_INACTIVE",
      });
    }

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      queueIds: user.queueIds,
    };
  }
}
