import type {
  AuditLogView,
  EscalationView,
  RequesterSummary,
  TicketCommentView,
  TicketDetail,
  TicketSummary,
} from "@/server/domain/support";

function toIsoString(value: Date | null | undefined) {
  return value ? value.toISOString() : null;
}

export function mapRequester(requester: {
  id: string;
  name: string;
  email: string;
  company: string | null;
  tier: string | null;
  isVip: boolean;
}): RequesterSummary {
  return {
    id: requester.id,
    name: requester.name,
    email: requester.email,
    company: requester.company,
    tier: requester.tier,
    isVip: requester.isVip,
  };
}

export function mapTicketSummary(ticket: {
  id: string;
  reference: string;
  subject: string;
  status: TicketSummary["status"];
  priority: TicketSummary["priority"];
  type: TicketSummary["type"];
  createdAt: Date;
  updatedAt: Date;
  queue: { id: string; key: string; name: string };
  requester: {
    id: string;
    name: string;
    email: string;
    company: string | null;
    tier: string | null;
    isVip: boolean;
  };
  assignee: { id: string; name: string } | null;
  tags: Array<{ tag: { name: string } }>;
  slaSnapshot:
    | {
        firstResponseDueAt: Date;
        firstResponseHealth: TicketSummary["sla"]["firstResponseHealth"];
        resolutionDueAt: Date;
        resolutionHealth: TicketSummary["sla"]["resolutionHealth"];
        pausedAt: Date | null;
        pauseReason: string | null;
      }
    | null;
}): TicketSummary {
  return {
    id: ticket.id,
    reference: ticket.reference,
    subject: ticket.subject,
    status: ticket.status,
    priority: ticket.priority,
    type: ticket.type,
    createdAt: ticket.createdAt.toISOString(),
    updatedAt: ticket.updatedAt.toISOString(),
    queue: ticket.queue,
    requester: mapRequester(ticket.requester),
    assignee: ticket.assignee,
    tags: ticket.tags.map((tag) => tag.tag.name),
    sla: {
      firstResponseDueAt: toIsoString(ticket.slaSnapshot?.firstResponseDueAt),
      firstResponseHealth: ticket.slaSnapshot?.firstResponseHealth ?? null,
      resolutionDueAt: toIsoString(ticket.slaSnapshot?.resolutionDueAt),
      resolutionHealth: ticket.slaSnapshot?.resolutionHealth ?? null,
      pausedAt: toIsoString(ticket.slaSnapshot?.pausedAt),
      pauseReason: ticket.slaSnapshot?.pauseReason ?? null,
    },
  };
}

export function mapComment(comment: {
  id: string;
  body: string;
  visibility: TicketCommentView["visibility"];
  createdAt: Date;
  editedAt: Date | null;
  author: { id: string; name: string; role: TicketCommentView["author"]["role"] };
}): TicketCommentView {
  return {
    id: comment.id,
    body: comment.body,
    visibility: comment.visibility,
    createdAt: comment.createdAt.toISOString(),
    editedAt: toIsoString(comment.editedAt),
    author: comment.author,
  };
}

export function mapAuditLog(log: {
  id: string;
  action: string;
  fieldName: string | null;
  previousValue: string | null;
  nextValue: string | null;
  createdAt: Date;
  actor: { name: string } | null;
}): AuditLogView {
  return {
    id: log.id,
    action: log.action,
    fieldName: log.fieldName,
    previousValue: log.previousValue,
    nextValue: log.nextValue,
    actorName: log.actor?.name ?? null,
    createdAt: log.createdAt.toISOString(),
  };
}

export function mapEscalation(escalation: {
  id: string;
  reason: EscalationView["reason"];
  status: string;
  summary: string;
  createdAt: Date;
  triggeredBy: { name: string } | null;
}): EscalationView {
  return {
    id: escalation.id,
    reason: escalation.reason,
    status: escalation.status,
    summary: escalation.summary,
    triggeredByName: escalation.triggeredBy?.name ?? null,
    createdAt: escalation.createdAt.toISOString(),
  };
}

export function mapTicketDetail(ticket: {
  id: string;
  reference: string;
  subject: string;
  description: string;
  status: TicketDetail["status"];
  priority: TicketDetail["priority"];
  type: TicketDetail["type"];
  createdAt: Date;
  updatedAt: Date;
  firstResponseAt: Date | null;
  resolvedAt: Date | null;
  closedAt: Date | null;
  escalatedAt: Date | null;
  mergedIntoTicketId: string | null;
  queue: { id: string; key: string; name: string };
  requester: {
    id: string;
    name: string;
    email: string;
    company: string | null;
    tier: string | null;
    isVip: boolean;
  };
  assignee: { id: string; name: string } | null;
  tags: Array<{ tag: { name: string } }>;
  slaSnapshot:
    | {
        firstResponseDueAt: Date;
        firstResponseHealth: TicketDetail["sla"]["firstResponseHealth"];
        resolutionDueAt: Date;
        resolutionHealth: TicketDetail["sla"]["resolutionHealth"];
        pausedAt: Date | null;
        pauseReason: string | null;
      }
    | null;
  comments: Array<{
    id: string;
    body: string;
    visibility: TicketCommentView["visibility"];
    createdAt: Date;
    editedAt: Date | null;
    author: { id: string; name: string; role: TicketCommentView["author"]["role"] };
  }>;
  auditLogs: Array<{
    id: string;
    action: string;
    fieldName: string | null;
    previousValue: string | null;
    nextValue: string | null;
    createdAt: Date;
    actor: { name: string } | null;
  }>;
  escalations: Array<{
    id: string;
    reason: EscalationView["reason"];
    status: string;
    summary: string;
    createdAt: Date;
    triggeredBy: { name: string } | null;
  }>;
  linkedFrom: Array<{
    toTicket: { id: string; reference: string; subject: string };
    relationship: string;
  }>;
  linkedTo: Array<{
    fromTicket: { id: string; reference: string; subject: string };
    relationship: string;
  }>;
}): TicketDetail {
  const summary = mapTicketSummary(ticket);

  return {
    ...summary,
    description: ticket.description,
    firstResponseAt: toIsoString(ticket.firstResponseAt),
    resolvedAt: toIsoString(ticket.resolvedAt),
    closedAt: toIsoString(ticket.closedAt),
    escalatedAt: toIsoString(ticket.escalatedAt),
    comments: ticket.comments.map(mapComment),
    auditLogs: ticket.auditLogs.map(mapAuditLog),
    escalations: ticket.escalations.map(mapEscalation),
    mergedIntoTicketId: ticket.mergedIntoTicketId,
    linkedTickets: [
      ...ticket.linkedFrom.map((link) => ({
        id: link.toTicket.id,
        reference: link.toTicket.reference,
        subject: link.toTicket.subject,
        relationship: link.relationship,
      })),
      ...ticket.linkedTo.map((link) => ({
        id: link.fromTicket.id,
        reference: link.fromTicket.reference,
        subject: link.fromTicket.subject,
        relationship: link.relationship,
      })),
    ],
  };
}
