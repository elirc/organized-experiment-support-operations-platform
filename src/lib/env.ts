const fallbackAuthSecret = "local-dev-auth-secret-change-me";

export const publicEnv = {
  appName: process.env.NEXT_PUBLIC_APP_NAME ?? "Support Operations Platform",
};

export const serverEnv = {
  authSecret: process.env.AUTH_SECRET ?? fallbackAuthSecret,
};
