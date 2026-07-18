import { prisma } from "@/server/database/prisma";
import { ConsoleNotificationService } from "@/server/notifications/notification-service";
import { PrismaDashboardRepository } from "@/server/repositories/prisma/prisma-dashboard-repository";

const dashboardRepository = new PrismaDashboardRepository(prisma);
const notificationService = new ConsoleNotificationService();

export async function runSupportSummaryJob() {
  const snapshot = await dashboardRepository.getSnapshot([]);

  for (const queue of snapshot.queueSnapshots) {
    await notificationService.sendSupportSummary({
      queueName: queue.name,
      backlogCount: queue.backlogCount,
      unassignedCount: queue.unassignedCount,
      breachedCount: queue.breachedCount,
    });
  }

  return {
    queuesProcessed: snapshot.queueSnapshots.length,
  };
}
