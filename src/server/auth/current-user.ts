import { redirect } from "next/navigation";

import { readSessionToken } from "@/server/auth/session";
import { prisma } from "@/server/database/prisma";
import type { AuthenticatedUser } from "@/server/domain/support";
import { PrismaUserRepository } from "@/server/repositories/prisma/prisma-user-repository";

const userRepository = new PrismaUserRepository(prisma);

export async function getCurrentUser(): Promise<AuthenticatedUser | null> {
  const token = await readSessionToken();

  if (!token?.id) {
    return null;
  }

  const user = await userRepository.findById(token.id);

  if (!user || !user.isActive) {
    return null;
  }

  return {
    id: user.id,
    name: user.name,
    email: user.email,
    role: user.role,
    queueIds: user.queueIds,
  };
}

export async function requireCurrentUser() {
  const user = await getCurrentUser();

  if (!user) {
    redirect("/login");
  }

  return user;
}
