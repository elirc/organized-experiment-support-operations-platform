import type { PrismaClient } from "@prisma/client";

export interface AuthUserRecord {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: "support_agent" | "support_lead" | "support_manager" | "observer" | "customer_portal_user";
  isActive: boolean;
  queueIds: string[];
}

export interface UserRepository {
  findByEmail(email: string): Promise<AuthUserRecord | null>;
  findById(id: string): Promise<AuthUserRecord | null>;
}

function mapAuthUser(user: {
  id: string;
  name: string;
  email: string;
  passwordHash: string;
  role: AuthUserRecord["role"];
  isActive: boolean;
  queueMemberships: Array<{ queueId: string }>;
}): AuthUserRecord {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    passwordHash: user.passwordHash,
    role: user.role,
    isActive: user.isActive,
    queueIds: user.queueMemberships.map((membership) => membership.queueId),
  };
}

export class PrismaUserRepository implements UserRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async findByEmail(email: string) {
    const user = await this.prisma.user.findUnique({
      where: { email },
      include: {
        queueMemberships: {
          select: {
            queueId: true,
          },
        },
      },
    });

    return user ? mapAuthUser(user) : null;
  }

  async findById(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: {
        queueMemberships: {
          select: {
            queueId: true,
          },
        },
      },
    });

    return user ? mapAuthUser(user) : null;
  }
}
