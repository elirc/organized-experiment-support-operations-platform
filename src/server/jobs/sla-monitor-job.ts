import { prisma } from "@/server/database/prisma";
import { ConsoleNotificationService } from "@/server/notifications/notification-service";

const notificationService = new ConsoleNotificationService();

export async function runSlaMonitorJob() {
  const riskyTickets = await prisma.ticket.findMany({
    where: {
      OR: [
        { slaSnapshot: { firstResponseHealth: { in: ["at_risk", "breached"] } } },
        { slaSnapshot: { resolutionHealth: { in: ["at_risk", "breached"] } } },
      ],
    },
    include: {
      queue: true,
      slaSnapshot: true,
    },
  });

  for (const ticket of riskyTickets) {
    if (ticket.slaSnapshot?.firstResponseHealth === "at_risk" || ticket.slaSnapshot?.firstResponseHealth === "breached") {
      await notificationService.notifySlaHealth({
        ticketId: ticket.id,
        reference: ticket.reference,
        subject: ticket.subject,
        queueName: ticket.queue.name,
        deadlineType: "first_response",
        health: ticket.slaSnapshot.firstResponseHealth,
      });
    }

    if (ticket.slaSnapshot?.resolutionHealth === "at_risk" || ticket.slaSnapshot?.resolutionHealth === "breached") {
      await notificationService.notifySlaHealth({
        ticketId: ticket.id,
        reference: ticket.reference,
        subject: ticket.subject,
        queueName: ticket.queue.name,
        deadlineType: "resolution",
        health: ticket.slaSnapshot.resolutionHealth,
      });
    }
  }

  return {
    processed: riskyTickets.length,
  };
}
