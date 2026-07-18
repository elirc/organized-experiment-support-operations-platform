import { getCurrentUser } from "@/server/auth/current-user";
import { withRouteHandler } from "@/server/api/route-helpers";

export async function GET() {
  return withRouteHandler(async () => {
    return {
      user: await getCurrentUser(),
    };
  });
}
