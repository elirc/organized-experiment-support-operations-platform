import type {
  EscalationReason,
  QueueRecord,
  QueueSummary,
  TicketDetail,
  TicketListResult,
} from "@/server/domain/support";
import type {
  AddTicketCommentInput,
  CreateTicketInput,
  ListTicketsQuery,
  UpdateTicketInput,
} from "@/server/modules/tickets/schemas";
import type { CalculatedSlaSnapshot } from "@/server/modules/shared/sla-engine";

export interface TicketMutationAuditEntry {
  action: string;
  fieldName?: string | null;
  previousValue?: string | null;
  nextValue?: string | null;
  actorId: string;
}

export interface CreateTicketRecord extends CreateTicketInput {
  reference: string;
  status: "new";
  firstResponseAt: Date | null;
  resolvedAt: Date | null;
  closedAt: Date | null;
  escalatedAt: Date | null;
  slaSnapshot: CalculatedSlaSnapshot;
}

export interface UpdateTicketRecord {
  ticketId: string;
  changes: {
    subject?: string;
    description?: string;
    queueId?: string;
    assigneeId?: string | null;
    priority?: UpdateTicketInput["priority"];
    status?: UpdateTicketInput["status"];
    firstResponseAt?: Date | null;
    resolvedAt?: Date | null;
    closedAt?: Date | null;
    escalatedAt?: Date | null;
  };
  tags?: string[];
  slaSnapshot?: CalculatedSlaSnapshot;
  escalation?: {
    reason: EscalationReason;
    summary: string;
    triggeredById: string;
  } | null;
  auditEntries: TicketMutationAuditEntry[];
}

export interface AddCommentRecord extends AddTicketCommentInput {
  ticketId: string;
  authorId: string;
  setFirstResponseAt?: Date;
  slaSnapshot?: CalculatedSlaSnapshot;
  auditEntries: TicketMutationAuditEntry[];
}

export interface TicketRepository {
  listTickets(input: ListTicketsQuery, accessibleQueueIds: string[]): Promise<TicketListResult>;
  getTicketById(ticketId: string): Promise<TicketDetail | null>;
  createTicket(record: CreateTicketRecord, actorId: string): Promise<TicketDetail>;
  updateTicket(record: UpdateTicketRecord): Promise<TicketDetail>;
  addComment(record: AddCommentRecord): Promise<TicketDetail>;
}

export interface QueueRepository {
  getById(queueId: string): Promise<QueueRecord | null>;
  listSummaries(accessibleQueueIds: string[]): Promise<QueueSummary[]>;
}
