import { DashboardOverview } from "@/features/dashboard/dashboard-overview";
import { dashboardService } from "@/server/app-services";
import { requireCurrentUser } from "@/server/auth/current-user";

export default async function DashboardPage() {
  const user = await requireCurrentUser();
  const snapshot = await dashboardService.getSnapshot(user);

  return <DashboardOverview snapshot={snapshot} />;
}
