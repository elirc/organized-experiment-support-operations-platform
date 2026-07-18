import { getCurrentUser } from "@/server/auth/current-user";
import { AppError } from "@/server/errors/app-error";

export async function requireApiUser() {
  const user = await getCurrentUser();

  if (!user) {
    throw new AppError("Authentication required.", {
      statusCode: 401,
      code: "UNAUTHORIZED",
    });
  }

  return user;
}
