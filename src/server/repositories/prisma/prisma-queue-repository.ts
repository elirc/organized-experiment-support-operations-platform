import type { PrismaClient } from "@prisma/client";

import type { QueueRepository } from "@/server/modules/tickets/repository";

export class PrismaQueueRepository implements QueueRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async getById(queueId: string) {
    const queue = await this.prisma.queue.findUnique({
      where: { id: queueId },
      include: {
        defaultSlaPolicy: true,
      },
    });

    if (!queue) {
      return null;
    }

    return {
      id: queue.id,
      key: queue.key,
      name: queue.name,
      description: queue.description,
      visibility: queue.visibility,
      defaultSlaPolicy: queue.defaultSlaPolicy
        ? {
            id: queue.defaultSlaPolicy.id,
            name: queue.defaultSlaPolicy.name,
            firstResponseTargetMinutesLow: queue.defaultSlaPolicy.firstResponseTargetMinutesLow,
            firstResponseTargetMinutesMedium:
              queue.defaultSlaPolicy.firstResponseTargetMinutesMedium,
            firstResponseTargetMinutesHigh: queue.defaultSlaPolicy.firstResponseTargetMinutesHigh,
            firstResponseTargetMinutesUrgent:
              queue.defaultSlaPolicy.firstResponseTargetMinutesUrgent,
            resolutionTargetMinutesLow: queue.defaultSlaPolicy.resolutionTargetMinutesLow,
            resolutionTargetMinutesMedium: queue.defaultSlaPolicy.resolutionTargetMinutesMedium,
            resolutionTargetMinutesHigh: queue.defaultSlaPolicy.resolutionTargetMinutesHigh,
            resolutionTargetMinutesUrgent: queue.defaultSlaPolicy.resolutionTargetMinutesUrgent,
          }
        : null,
    };
  }

  async listSummaries(accessibleQueueIds: string[]) {
    const where = accessibleQueueIds.length > 0 ? { id: { in: accessibleQueueIds } } : {};

    const queues = await this.prisma.queue.findMany({
      where,
      include: {
        tickets: {
          include: {
            slaSnapshot: true,
          },
        },
      },
      orderBy: {
        name: "asc",
      },
    });

    return queues.map((queue) => ({
      id: queue.id,
      key: queue.key,
      name: queue.name,
      visibility: queue.visibility,
      backlogCount: queue.tickets.filter((ticket) => !["resolved", "closed"].includes(ticket.status)).length,
      unassignedCount: queue.tickets.filter((ticket) => !ticket.assigneeId).length,
      urgentCount: queue.tickets.filter((ticket) => ticket.priority === "urgent").length,
      breachedCount: queue.tickets.filter(
        (ticket) =>
          ticket.slaSnapshot?.firstResponseHealth === "breached" ||
          ticket.slaSnapshot?.resolutionHealth === "breached",
      ).length,
    }));
  }
}
