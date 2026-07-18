import { clearSessionCookie } from "@/server/auth/session";
import { withRouteHandler } from "@/server/api/route-helpers";

export async function POST() {
  return withRouteHandler(async () => {
    await clearSessionCookie();

    return {
      success: true,
    };
  });
}
