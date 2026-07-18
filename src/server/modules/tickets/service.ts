import type { AuthenticatedUser, TicketDetail, TicketListResult } from "@/server/domain/support";
import { AppError } from "@/server/errors/app-error";
import { assertPermission, assertQueueAccess, hasPermission } from "@/server/policies/permissions";
import { calculateSlaSnapshot } from "@/server/modules/shared/sla-engine";
import type {
  AddTicketCommentInput,
  CreateTicketInput,
  ListTicketsQuery,
  UpdateTicketInput,
} from "@/server/modules/tickets/schemas";
import {
  assertValidStatusTransition,
  determineEscalationReason,
  isInternalComment,
  shouldCaptureFirstResponse,
} from "@/server/modules/tickets/workflow";
import type { QueueRepository, TicketRepository } from "@/server/modules/tickets/repository";

function generateTicketReference() {
  return `SUP-${Date.now().toString().slice(-6)}`;
}

export class TicketService {
  constructor(
    private readonly ticketRepository: TicketRepository,
    private readonly queueRepository: QueueRepository,
  ) {}

  async listTickets(actor: AuthenticatedUser, input: ListTicketsQuery): Promise<TicketListResult> {
    assertPermission(actor, "tickets:view");

    const accessibleQueueIds = actor.role === "support_manager" ? [] : actor.queueIds;
    return this.ticketRepository.listTickets(input, accessibleQueueIds);
  }

  async getTicket(actor: AuthenticatedUser, ticketId: string) {
    assertPermission(actor, "tickets:view");

    const ticket = await this.ticketRepository.getTicketById(ticketId);

    if (!ticket) {
      throw new AppError("Ticket not found.", { statusCode: 404, code: "NOT_FOUND" });
    }

    assertQueueAccess(actor, ticket.queue.id, "This ticket is outside the user's queue visibility.");
    return ticket;
  }

  async createTicket(actor: AuthenticatedUser, input: CreateTicketInput): Promise<TicketDetail> {
    assertPermission(actor, "tickets:create");
    assertQueueAccess(actor, input.queueId);

    const queue = await this.queueRepository.getById(input.queueId);

    if (!queue?.defaultSlaPolicy) {
      throw new AppError("Queue is missing a default SLA policy.", {
        statusCode: 400,
        code: "QUEUE_SLA_POLICY_REQUIRED",
      });
    }

    const now = new Date();
    const slaSnapshot = calculateSlaSnapshot({
      createdAt: now,
      firstResponseAt: null,
      resolvedAt: null,
      priority: input.priority,
      status: "new",
      policy: queue.defaultSlaPolicy,
      now,
    });

    return this.ticketRepository.createTicket(
      {
        ...input,
        reference: generateTicketReference(),
        status: "new",
        firstResponseAt: null,
        resolvedAt: null,
        closedAt: null,
        escalatedAt: null,
        slaSnapshot,
      },
      actor.id,
    );
  }

  async updateTicket(actor: AuthenticatedUser, ticketId: string, input: UpdateTicketInput) {
    assertPermission(actor, "tickets:update");

    const existing = await this.getTicket(actor, ticketId);
    const auditEntries: {
      action: string;
      fieldName?: string | null;
      previousValue?: string | null;
      nextValue?: string | null;
      actorId: string;
    }[] = [];

    if ((input.queueId || typeof input.assigneeId !== "undefined") && !hasPermission(actor, "tickets:assign")) {
      throw new AppError("Only leads and managers can reassign tickets or change queues.", {
        statusCode: 403,
        code: "ASSIGNMENT_FORBIDDEN",
      });
    }

    if (input.queueId) {
      assertQueueAccess(actor, input.queueId);
    }

    if (input.status === "escalated" && !hasPermission(actor, "tickets:escalate")) {
      throw new AppError("Only leads and managers can escalate tickets.", {
        statusCode: 403,
        code: "ESCALATION_FORBIDDEN",
      });
    }

    if (input.status) {
      assertValidStatusTransition(existing.status, input.status);
    }

    const now = new Date();
    const nextStatus = input.status ?? existing.status;
    const nextPriority = input.priority ?? existing.priority;
    const nextQueueId = input.queueId ?? existing.queue.id;
    const nextQueue = await this.queueRepository.getById(nextQueueId);

    if (!nextQueue?.defaultSlaPolicy) {
      throw new AppError("Queue is missing a default SLA policy.", {
        statusCode: 400,
        code: "QUEUE_SLA_POLICY_REQUIRED",
      });
    }

    const changes: {
      subject?: string;
      description?: string;
      queueId?: string;
      assigneeId?: string | null;
      priority?: UpdateTicketInput["priority"];
      status?: UpdateTicketInput["status"];
      resolvedAt?: Date | null;
      closedAt?: Date | null;
      escalatedAt?: Date | null;
    } = {};

    if (typeof input.subject !== "undefined" && input.subject !== existing.subject) {
      changes.subject = input.subject;
      auditEntries.push({
        action: "ticket_updated",
        fieldName: "subject",
        previousValue: existing.subject,
        nextValue: input.subject,
        actorId: actor.id,
      });
    }

    if (typeof input.description !== "undefined" && input.description !== existing.description) {
      changes.description = input.description;
      auditEntries.push({
        action: "ticket_updated",
        fieldName: "description",
        previousValue: "updated",
        nextValue: "updated",
        actorId: actor.id,
      });
    }

    if (typeof input.priority !== "undefined" && input.priority !== existing.priority) {
      changes.priority = input.priority;
      auditEntries.push({
        action: "priority_changed",
        fieldName: "priority",
        previousValue: existing.priority,
        nextValue: input.priority,
        actorId: actor.id,
      });
    }

    if (typeof input.queueId !== "undefined" && input.queueId !== existing.queue.id) {
      changes.queueId = input.queueId;
      auditEntries.push({
        action: "queue_changed",
        fieldName: "queueId",
        previousValue: existing.queue.id,
        nextValue: input.queueId,
        actorId: actor.id,
      });
    }

    if (typeof input.assigneeId !== "undefined" && input.assigneeId !== existing.assignee?.id) {
      changes.assigneeId = input.assigneeId;
      auditEntries.push({
        action: "assignee_changed",
        fieldName: "assigneeId",
        previousValue: existing.assignee?.id ?? null,
        nextValue: input.assigneeId ?? null,
        actorId: actor.id,
      });
    }

    if (typeof input.status !== "undefined" && input.status !== existing.status) {
      changes.status = input.status;
      auditEntries.push({
        action: input.status === "open" && existing.status === "closed" ? "ticket_reopened" : "status_changed",
        fieldName: "status",
        previousValue: existing.status,
        nextValue: input.status,
        actorId: actor.id,
      });
    }

    changes.resolvedAt = nextStatus === "resolved" ? now : existing.resolvedAt ? new Date(existing.resolvedAt) : null;
    changes.closedAt = nextStatus === "closed" ? now : nextStatus === "open" ? null : existing.closedAt ? new Date(existing.closedAt) : null;
    changes.escalatedAt = nextStatus === "escalated" ? now : existing.escalatedAt ? new Date(existing.escalatedAt) : null;

    if (nextStatus === "open" && (existing.status === "resolved" || existing.status === "closed")) {
      changes.resolvedAt = null;
      changes.closedAt = null;
    }

    const slaSnapshot = calculateSlaSnapshot({
      createdAt: new Date(existing.createdAt),
      firstResponseAt: existing.firstResponseAt ? new Date(existing.firstResponseAt) : null,
      resolvedAt: changes.resolvedAt,
      priority: nextPriority,
      status: nextStatus,
      policy: nextQueue.defaultSlaPolicy,
      now,
    });

    const escalationReason = determineEscalationReason(input.status, input.escalationReason);

    return this.ticketRepository.updateTicket({
      ticketId,
      changes,
      tags: input.tags,
      slaSnapshot,
      escalation:
        nextStatus === "escalated" && escalationReason
          ? {
              reason: escalationReason,
              summary: input.escalationSummary ?? "Ticket escalated for additional attention.",
              triggeredById: actor.id,
            }
          : null,
      auditEntries,
    });
  }

  async addComment(actor: AuthenticatedUser, ticketId: string, input: AddTicketCommentInput) {
    const existing = await this.getTicket(actor, ticketId);

    if (isInternalComment(input.visibility)) {
      assertPermission(actor, "tickets:add-internal-note");
    } else {
      assertPermission(actor, "tickets:add-public-reply");
    }

    const queue = await this.queueRepository.getById(existing.queue.id);

    if (!queue?.defaultSlaPolicy) {
      throw new AppError("Queue is missing a default SLA policy.", {
        statusCode: 400,
        code: "QUEUE_SLA_POLICY_REQUIRED",
      });
    }

    const now = new Date();
    const setFirstResponseAt = shouldCaptureFirstResponse(
      existing.firstResponseAt ? new Date(existing.firstResponseAt) : null,
      input.visibility,
    )
      ? now
      : undefined;

    const slaSnapshot = calculateSlaSnapshot({
      createdAt: new Date(existing.createdAt),
      firstResponseAt: setFirstResponseAt ?? (existing.firstResponseAt ? new Date(existing.firstResponseAt) : null),
      resolvedAt: existing.resolvedAt ? new Date(existing.resolvedAt) : null,
      priority: existing.priority,
      status: existing.status,
      policy: queue.defaultSlaPolicy,
      now,
    });

    return this.ticketRepository.addComment({
      ...input,
      ticketId,
      authorId: actor.id,
      setFirstResponseAt,
      slaSnapshot,
      auditEntries: [
        {
          action: input.visibility === "internal_note" ? "internal_note_added" : "comment_added",
          actorId: actor.id,
        },
      ],
    });
  }
}
