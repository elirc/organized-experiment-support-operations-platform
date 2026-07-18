import { describe, expect, it } from "vitest";

import type { AuthenticatedUser, QueueRecord, TicketDetail } from "@/server/domain/support";
import { AppError } from "@/server/errors/app-error";
import { TicketService } from "@/server/modules/tickets/service";
import type { AddCommentRecord, CreateTicketRecord, QueueRepository, TicketRepository, UpdateTicketRecord } from "@/server/modules/tickets/repository";

const actor: AuthenticatedUser = {
  id: "user_1",
  name: "Avery Agent",
  email: "agent@support.local",
  role: "support_agent",
  queueIds: ["queue_1"],
};

const queue: QueueRecord = {
  id: "queue_1",
  key: "TECH",
  name: "Technical Support",
  description: null,
  visibility: "shared",
  defaultSlaPolicy: {
    id: "policy_1",
    name: "Standard",
    firstResponseTargetMinutesLow: 240,
    firstResponseTargetMinutesMedium: 120,
    firstResponseTargetMinutesHigh: 60,
    firstResponseTargetMinutesUrgent: 15,
    resolutionTargetMinutesLow: 2880,
    resolutionTargetMinutesMedium: 1440,
    resolutionTargetMinutesHigh: 480,
    resolutionTargetMinutesUrgent: 120,
  },
};

function createBaseTicket(): TicketDetail {
  return {
    id: "ticket_1",
    reference: "SUP-1001",
    subject: "Login issue",
    description: "User cannot log in after SSO callback.",
    status: "open",
    priority: "high",
    type: "incident",
    createdAt: "2026-04-07T12:00:00.000Z",
    updatedAt: "2026-04-07T12:00:00.000Z",
    queue: {
      id: "queue_1",
      key: "TECH",
      name: "Technical Support",
    },
    requester: {
      id: "requester_1",
      name: "Jordan Jones",
      email: "jordan@example.com",
      company: "Bluebird Health",
      tier: "startup",
      isVip: false,
    },
    assignee: {
      id: "user_1",
      name: "Avery Agent",
    },
    tags: ["auth"],
    sla: {
      firstResponseDueAt: "2026-04-07T13:00:00.000Z",
      firstResponseHealth: "healthy",
      resolutionDueAt: "2026-04-07T18:00:00.000Z",
      resolutionHealth: "healthy",
      pausedAt: null,
      pauseReason: null,
    },
    firstResponseAt: null,
    resolvedAt: null,
    closedAt: null,
    escalatedAt: null,
    comments: [],
    auditLogs: [],
    escalations: [],
    mergedIntoTicketId: null,
    linkedTickets: [],
  };
}

class FakeQueueRepository implements QueueRepository {
  async getById(queueId: string) {
    return queueId === queue.id ? queue : null;
  }

  async listSummaries() {
    return [];
  }
}

class FakeTicketRepository implements TicketRepository {
  ticket = createBaseTicket();
  lastCommentRecord: AddCommentRecord | null = null;
  lastUpdateRecord: UpdateTicketRecord | null = null;
  lastCreateRecord: CreateTicketRecord | null = null;

  async listTickets() {
    return {
      items: [this.ticket],
      total: 1,
      page: 1,
      pageSize: 20,
    };
  }

  async getTicketById() {
    return this.ticket;
  }

  async createTicket(record: CreateTicketRecord) {
    this.lastCreateRecord = record;
    return this.ticket;
  }

  async updateTicket(record: UpdateTicketRecord) {
    this.lastUpdateRecord = record;
    return this.ticket;
  }

  async addComment(record: AddCommentRecord) {
    this.lastCommentRecord = record;
    return this.ticket;
  }
}

describe("ticket service", () => {
  it("blocks queue reassignment for standard agents", async () => {
    const repository = new FakeTicketRepository();
    const service = new TicketService(repository, new FakeQueueRepository());

    await expect(
      service.updateTicket(actor, "ticket_1", {
        queueId: "queue_1",
      }),
    ).rejects.toThrow(AppError);
  });

  it("records first response when posting the first public reply", async () => {
    const repository = new FakeTicketRepository();
    const service = new TicketService(repository, new FakeQueueRepository());

    await service.addComment(actor, "ticket_1", {
      body: "We have reproduced the issue and are investigating.",
      visibility: "public_reply",
    });

    expect(repository.lastCommentRecord?.setFirstResponseAt).toBeInstanceOf(Date);
    expect(repository.lastCommentRecord?.auditEntries[0]?.action).toBe("comment_added");
  });
});
