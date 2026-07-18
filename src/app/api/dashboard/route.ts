import { dashboardService } from "@/server/app-services";
import { requireApiUser } from "@/server/auth/require-api-user";
import { withRouteHandler } from "@/server/api/route-helpers";

export async function GET() {
  return withRouteHandler(async () => {
    const actor = await requireApiUser();
    return dashboardService.getSnapshot(actor);
  });
}
