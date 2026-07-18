import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";

import { serverEnv } from "@/lib/env";
import type { AuthenticatedUser, UserRole } from "@/server/domain/support";

const SESSION_COOKIE_NAME = "support_ops_session";

function getSigningKey() {
  return new TextEncoder().encode(serverEnv.authSecret);
}

export async function createSessionToken(user: AuthenticatedUser) {
  return new SignJWT({
    email: user.email,
    name: user.name,
    role: user.role,
  } satisfies { email: string; name: string; role: UserRole })
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(user.id)
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getSigningKey());
}

export async function setSessionCookie(user: AuthenticatedUser) {
  const store = await cookies();
  const token = await createSessionToken(user);

  store.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export async function clearSessionCookie() {
  const store = await cookies();
  store.delete(SESSION_COOKIE_NAME);
}

export async function readSessionToken() {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE_NAME)?.value;

  if (!token) {
    return null;
  }

  try {
    const result = await jwtVerify(token, getSigningKey());

    return {
      id: result.payload.sub ?? "",
      email: String(result.payload.email ?? ""),
      name: String(result.payload.name ?? ""),
      role: String(result.payload.role ?? "") as UserRole,
    };
  } catch {
    return null;
  }
}
