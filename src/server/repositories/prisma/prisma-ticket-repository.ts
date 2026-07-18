import { AuditAction, type Prisma, type PrismaClient, type TicketPriority, type TicketStatus } from "@prisma/client";

import type { TicketDetail, TicketListResult } from "@/server/domain/support";
import type {
  AddCommentRecord,
  CreateTicketRecord,
  TicketRepository,
  UpdateTicketRecord,
} from "@/server/modules/tickets/repository";
import type { ListTicketsQuery } from "@/server/modules/tickets/schemas";
import { mapTicketDetail, mapTicketSummary } from "@/server/repositories/prisma/helpers";

function buildTicketInclude() {
  return {
    queue: true,
    requester: true,
    assignee: {
      select: {
        id: true,
        name: true,
      },
    },
    tags: {
      include: {
        tag: true,
      },
    },
    slaSnapshot: true,
  } satisfies Prisma.TicketInclude;
}

function buildTicketDetailInclude() {
  return {
    ...buildTicketInclude(),
    comments: {
      orderBy: {
        createdAt: "asc",
      },
      include: {
        author: {
          select: {
            id: true,
            name: true,
            role: true,
          },
        },
      },
    },
    escalations: {
      orderBy: {
        createdAt: "desc",
      },
      include: {
        triggeredBy: {
          select: {
            name: true,
          },
        },
      },
    },
    auditLogs: {
      orderBy: {
        createdAt: "desc",
      },
      include: {
        actor: {
          select: {
            name: true,
          },
        },
      },
    },
    linkedFrom: {
      include: {
        toTicket: {
          select: {
            id: true,
            reference: true,
            subject: true,
          },
        },
      },
    },
    linkedTo: {
      include: {
        fromTicket: {
          select: {
            id: true,
            reference: true,
            subject: true,
          },
        },
      },
    },
  } satisfies Prisma.TicketInclude;
}

function toOrderBy(input: ListTicketsQuery): Prisma.TicketOrderByWithRelationInput {
  if (input.sortBy === "createdAt") {
    return { createdAt: input.sortDirection };
  }

  if (input.sortBy === "priority") {
    return { priority: input.sortDirection };
  }

  if (input.sortBy === "status") {
    return { status: input.sortDirection };
  }

  return { updatedAt: input.sortDirection };
}

function buildWhere(input: ListTicketsQuery, accessibleQueueIds: string[]): Prisma.TicketWhereInput {
  const queueScope = accessibleQueueIds.length > 0 ? { queueId: { in: accessibleQueueIds } } : {};

  return {
    ...queueScope,
    ...(input.queueId ? { queueId: input.queueId } : {}),
    ...(input.assigneeId ? { assigneeId: input.assigneeId } : {}),
    ...(input.status?.length ? { status: { in: input.status as TicketStatus[] } } : {}),
    ...(input.priority?.length ? { priority: { in: input.priority as TicketPriority[] } } : {}),
    ...(input.search
      ? {
          OR: [
            { subject: { contains: input.search, mode: "insensitive" } },
            { reference: { contains: input.search, mode: "insensitive" } },
            { requester: { name: { contains: input.search, mode: "insensitive" } } },
            { requester: { email: { contains: input.search, mode: "insensitive" } } },
          ],
        }
      : {}),
  };
}

async function getQueuePolicyId(tx: Prisma.TransactionClient, queueId: string) {
  const queue = await tx.queue.findUniqueOrThrow({
    where: { id: queueId },
    select: { defaultSlaPolicyId: true },
  });

  if (!queue.defaultSlaPolicyId) {
    throw new Error("Queue is missing default SLA policy.");
  }

  return queue.defaultSlaPolicyId;
}

export class PrismaTicketRepository implements TicketRepository {
  constructor(private readonly prisma: PrismaClient) {}

  async listTickets(input: ListTicketsQuery, accessibleQueueIds: string[]): Promise<TicketListResult> {
    const where = buildWhere(input, accessibleQueueIds);
    const skip = (input.page - 1) * input.pageSize;

    const [items, total] = await this.prisma.$transaction([
      this.prisma.ticket.findMany({
        where,
        skip,
        take: input.pageSize,
        orderBy: toOrderBy(input),
        include: buildTicketInclude(),
      }),
      this.prisma.ticket.count({ where }),
    ]);

    return {
      items: items.map(mapTicketSummary),
      total,
      page: input.page,
      pageSize: input.pageSize,
    };
  }

  async getTicketById(ticketId: string): Promise<TicketDetail | null> {
    const ticket = await this.prisma.ticket.findUnique({
      where: { id: ticketId },
      include: buildTicketDetailInclude(),
    });

    return ticket ? mapTicketDetail(ticket) : null;
  }

  async createTicket(record: CreateTicketRecord, actorId: string) {
    const ticketId = await this.prisma.$transaction(async (tx) => {
      const created = await tx.ticket.create({
        data: {
          reference: record.reference,
          subject: record.subject,
          description: record.description,
          status: record.status,
          priority: record.priority,
          type: record.type,
          queueId: record.queueId,
          assigneeId: record.assigneeId,
          requesterId: record.requesterId,
          firstResponseAt: record.firstResponseAt,
          resolvedAt: record.resolvedAt,
          closedAt: record.closedAt,
          escalatedAt: record.escalatedAt,
          tags: {
            create: record.tags.map((tagName) => ({
              tag: {
                connectOrCreate: {
                  where: { name: tagName },
                  create: {
                    name: tagName,
                    color: "#0f766e",
                  },
                },
              },
            })),
          },
        },
      });

      const policyId = await getQueuePolicyId(tx, record.queueId);

      await tx.slaSnapshot.create({
        data: {
          ticketId: created.id,
          policyId,
          firstResponseDueAt: record.slaSnapshot.firstResponseDueAt,
          firstResponseHealth: record.slaSnapshot.firstResponseHealth,
          resolutionDueAt: record.slaSnapshot.resolutionDueAt,
          resolutionHealth: record.slaSnapshot.resolutionHealth,
          pausedAt: record.slaSnapshot.pausedAt,
          pauseReason: record.slaSnapshot.pauseReason,
          lastEvaluatedAt: record.slaSnapshot.lastEvaluatedAt,
        },
      });

      await tx.auditLog.create({
        data: {
          ticketId: created.id,
          actorId,
          action: "ticket_created",
          metadata: {
            reference: record.reference,
          },
        },
      });

      return created.id;
    });

    const hydrated = await this.getTicketById(ticketId);

    if (!hydrated) {
      throw new Error("Failed to load created ticket.");
    }

    return hydrated;
  }

  async updateTicket(record: UpdateTicketRecord) {
    await this.prisma.$transaction(async (tx) => {
      await tx.ticket.update({
        where: { id: record.ticketId },
        data: {
          ...record.changes,
          ...(record.tags
            ? {
                tags: {
                  deleteMany: {},
                  create: record.tags.map((tagName) => ({
                    tag: {
                      connectOrCreate: {
                        where: { name: tagName },
                        create: {
                          name: tagName,
                          color: "#0f766e",
                        },
                      },
                    },
                  })),
                },
              }
            : {}),
        },
      });

      if (record.slaSnapshot) {
        const ticket = await tx.ticket.findUniqueOrThrow({
          where: { id: record.ticketId },
          select: { queueId: true },
        });
        const policyId = await getQueuePolicyId(tx, ticket.queueId);

        await tx.slaSnapshot.upsert({
          where: { ticketId: record.ticketId },
          update: {
            policyId,
            firstResponseDueAt: record.slaSnapshot.firstResponseDueAt,
            firstResponseHealth: record.slaSnapshot.firstResponseHealth,
            resolutionDueAt: record.slaSnapshot.resolutionDueAt,
            resolutionHealth: record.slaSnapshot.resolutionHealth,
            pausedAt: record.slaSnapshot.pausedAt,
            pauseReason: record.slaSnapshot.pauseReason,
            lastEvaluatedAt: record.slaSnapshot.lastEvaluatedAt,
          },
          create: {
            ticketId: record.ticketId,
            policyId,
            firstResponseDueAt: record.slaSnapshot.firstResponseDueAt,
            firstResponseHealth: record.slaSnapshot.firstResponseHealth,
            resolutionDueAt: record.slaSnapshot.resolutionDueAt,
            resolutionHealth: record.slaSnapshot.resolutionHealth,
            pausedAt: record.slaSnapshot.pausedAt,
            pauseReason: record.slaSnapshot.pauseReason,
            lastEvaluatedAt: record.slaSnapshot.lastEvaluatedAt,
          },
        });
      }

      if (record.escalation) {
        await tx.escalation.create({
          data: {
            ticketId: record.ticketId,
            reason: record.escalation.reason,
            summary: record.escalation.summary,
            triggeredById: record.escalation.triggeredById,
          },
        });
      }

      if (record.auditEntries.length > 0) {
        await tx.auditLog.createMany({
          data: record.auditEntries.map((entry) => ({
            ticketId: record.ticketId,
            actorId: entry.actorId,
            action: entry.action as AuditAction,
            fieldName: entry.fieldName ?? null,
            previousValue: entry.previousValue ?? null,
            nextValue: entry.nextValue ?? null,
          })),
        });
      }
    });

    const hydrated = await this.getTicketById(record.ticketId);

    if (!hydrated) {
      throw new Error("Failed to load updated ticket.");
    }

    return hydrated;
  }

  async addComment(record: AddCommentRecord) {
    await this.prisma.$transaction(async (tx) => {
      await tx.ticketComment.create({
        data: {
          ticketId: record.ticketId,
          authorId: record.authorId,
          body: record.body,
          visibility: record.visibility,
        },
      });

      if (record.setFirstResponseAt) {
        await tx.ticket.update({
          where: { id: record.ticketId },
          data: {
            firstResponseAt: record.setFirstResponseAt,
          },
        });
      }

      if (record.slaSnapshot) {
        const ticket = await tx.ticket.findUniqueOrThrow({
          where: { id: record.ticketId },
          select: { queueId: true },
        });
        const policyId = await getQueuePolicyId(tx, ticket.queueId);

        await tx.slaSnapshot.upsert({
          where: { ticketId: record.ticketId },
          update: {
            policyId,
            firstResponseDueAt: record.slaSnapshot.firstResponseDueAt,
            firstResponseHealth: record.slaSnapshot.firstResponseHealth,
            resolutionDueAt: record.slaSnapshot.resolutionDueAt,
            resolutionHealth: record.slaSnapshot.resolutionHealth,
            pausedAt: record.slaSnapshot.pausedAt,
            pauseReason: record.slaSnapshot.pauseReason,
            lastEvaluatedAt: record.slaSnapshot.lastEvaluatedAt,
          },
          create: {
            ticketId: record.ticketId,
            policyId,
            firstResponseDueAt: record.slaSnapshot.firstResponseDueAt,
            firstResponseHealth: record.slaSnapshot.firstResponseHealth,
            resolutionDueAt: record.slaSnapshot.resolutionDueAt,
            resolutionHealth: record.slaSnapshot.resolutionHealth,
            pausedAt: record.slaSnapshot.pausedAt,
            pauseReason: record.slaSnapshot.pauseReason,
            lastEvaluatedAt: record.slaSnapshot.lastEvaluatedAt,
          },
        });
      }

      if (record.auditEntries.length > 0) {
        await tx.auditLog.createMany({
          data: record.auditEntries.map((entry) => ({
            ticketId: record.ticketId,
            actorId: entry.actorId,
            action: entry.action as AuditAction,
            fieldName: entry.fieldName ?? null,
            previousValue: entry.previousValue ?? null,
            nextValue: entry.nextValue ?? null,
          })),
        });
      }
    });

    const hydrated = await this.getTicketById(record.ticketId);

    if (!hydrated) {
      throw new Error("Failed to load ticket comments.");
    }

    return hydrated;
  }
}
