import type { PrismaClient } from "@prisma/client";

import type { DashboardSnapshot } from "@/server/domain/support";

export interface DashboardRepository {
  getSnapshot(accessibleQueueIds: string[]): Promise<DashboardSnapshot>;
}

function countBuckets(input: Record<string, number>) {
  return Object.entries(input).map(([key, count]) => ({ key, count }));
}

export class PrismaDashboardRepository implements DashboardRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async getSnapshot(accessibleQueueIds: string[]): Promise<DashboardSnapshot> {
    const queueScope = accessibleQueueIds.length > 0 ? { queueId: { in: accessibleQueueIds } } : {};
    const tickets = await this.prisma.ticket.findMany({
      where: queueScope,
      include: {
        slaSnapshot: true,
        queue: true,
        assignee: {
          select: {
            id: true,
            name: true,
          },
        },
      },
    });

    const queueIds = tickets.map((ticket) => ticket.queueId);
    const queueSnapshots = await this.prisma.queue.findMany({
      where: {
        id: {
          in: [...new Set(queueIds)],
        },
      },
      include: {
        tickets: {
          include: {
            slaSnapshot: true,
          },
        },
      },
    });

    const byStatus: Record<string, number> = {};
    const byPriority: Record<string, number> = {};
    const byQueue: Record<string, number> = {};
    const firstResponseSummary: Record<string, number> = {};
    const resolutionSummary: Record<string, number> = {};
    const agentMap = new Map<
      string,
      {
        userId: string;
        name: string;
        activeTicketCount: number;
        urgentTicketCount: number;
      }
    >();

    for (const ticket of tickets) {
      byStatus[ticket.status] = (byStatus[ticket.status] ?? 0) + 1;
      byPriority[ticket.priority] = (byPriority[ticket.priority] ?? 0) + 1;
      byQueue[ticket.queue.name] = (byQueue[ticket.queue.name] ?? 0) + 1;

      if (ticket.slaSnapshot?.firstResponseHealth) {
        firstResponseSummary[ticket.slaSnapshot.firstResponseHealth] =
          (firstResponseSummary[ticket.slaSnapshot.firstResponseHealth] ?? 0) + 1;
      }

      if (ticket.slaSnapshot?.resolutionHealth) {
        resolutionSummary[ticket.slaSnapshot.resolutionHealth] =
          (resolutionSummary[ticket.slaSnapshot.resolutionHealth] ?? 0) + 1;
      }

      if (ticket.assignee) {
        const existing =
          agentMap.get(ticket.assignee.id) ??
          {
            userId: ticket.assignee.id,
            name: ticket.assignee.name,
            activeTicketCount: 0,
            urgentTicketCount: 0,
          };

        if (!["resolved", "closed"].includes(ticket.status)) {
          existing.activeTicketCount += 1;
        }

        if (ticket.priority === "urgent") {
          existing.urgentTicketCount += 1;
        }

        agentMap.set(ticket.assignee.id, existing);
      }
    }

    return {
      ticketsByStatus: countBuckets(byStatus),
      ticketsByPriority: countBuckets(byPriority),
      ticketsByQueue: countBuckets(byQueue),
      unassignedCount: tickets.filter((ticket) => !ticket.assigneeId).length,
      breachedSlaCount: tickets.filter(
        (ticket) =>
          ticket.slaSnapshot?.firstResponseHealth === "breached" ||
          ticket.slaSnapshot?.resolutionHealth === "breached",
      ).length,
      escalatedCount: tickets.filter((ticket) => ticket.status === "escalated").length,
      firstResponseSummary: countBuckets(firstResponseSummary),
      resolutionSummary: countBuckets(resolutionSummary),
      agentWorkloads: [...agentMap.values()].sort(
        (left, right) => right.activeTicketCount - left.activeTicketCount,
      ),
      queueSnapshots: queueSnapshots.map((queue) => ({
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
      })),
    };
  }
}
