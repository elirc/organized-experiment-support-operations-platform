import type { AuthenticatedUser, DashboardSnapshot } from "@/server/domain/support";
import { assertPermission } from "@/server/policies/permissions";
import type { DashboardRepository } from "@/server/repositories/prisma/prisma-dashboard-repository";

export class DashboardService {
  constructor(private readonly dashboardRepository: DashboardRepository) {}

  async getSnapshot(actor: AuthenticatedUser): Promise<DashboardSnapshot> {
    assertPermission(actor, "dashboard:view");

    return this.dashboardRepository.getSnapshot(
      actor.role === "support_manager" ? [] : actor.queueIds,
    );
  }
}
