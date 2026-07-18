import { z } from "zod";

export const userRoles = [
  "support_agent",
  "support_lead",
  "support_manager",
  "observer",
  "customer_portal_user",
] as const;

export const queueVisibilities = ["internal", "restricted", "shared"] as const;
export const ticketStatuses = [
  "new",
  "open",
  "pending",
  "waiting_on_customer",
  "resolved",
  "closed",
  "escalated",
] as const;
export const ticketPriorities = ["low", "medium", "high", "urgent"] as const;
export const ticketTypes = ["question", "incident", "billing", "access", "bug"] as const;
export const commentVisibilities = ["public_reply", "internal_note"] as const;
export const slaHealthStates = ["healthy", "at_risk", "breached", "paused"] as const;
export const escalationReasons = [
  "manual",
  "sla_breach",
  "priority_upgrade",
  "customer_risk",
] as const;

export type UserRole = (typeof userRoles)[number];
export type QueueVisibility = (typeof queueVisibilities)[number];
export type TicketStatus = (typeof ticketStatuses)[number];
export type TicketPriority = (typeof ticketPriorities)[number];
export type TicketType = (typeof ticketTypes)[number];
export type CommentVisibility = (typeof commentVisibilities)[number];
export type SlaHealth = (typeof slaHealthStates)[number];
export type EscalationReason = (typeof escalationReasons)[number];

export const userRoleSchema = z.enum(userRoles);
export const ticketStatusSchema = z.enum(ticketStatuses);
export const ticketPrioritySchema = z.enum(ticketPriorities);
export const ticketTypeSchema = z.enum(ticketTypes);
export const commentVisibilitySchema = z.enum(commentVisibilities);
export const slaHealthSchema = z.enum(slaHealthStates);
export const escalationReasonSchema = z.enum(escalationReasons);

export interface AuthenticatedUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  queueIds: string[];
}

export interface QueuePolicySnapshot {
  id: string;
  name: string;
  firstResponseTargetMinutesLow: number;
  firstResponseTargetMinutesMedium: number;
  firstResponseTargetMinutesHigh: number;
  firstResponseTargetMinutesUrgent: number;
  resolutionTargetMinutesLow: number;
  resolutionTargetMinutesMedium: number;
  resolutionTargetMinutesHigh: number;
  resolutionTargetMinutesUrgent: number;
}

export interface QueueRecord {
  id: string;
  key: string;
  name: string;
  description: string | null;
  visibility: QueueVisibility;
  defaultSlaPolicy: QueuePolicySnapshot | null;
}

export interface RequesterSummary {
  id: string;
  name: string;
  email: string;
  company: string | null;
  tier: string | null;
  isVip: boolean;
}

export interface TicketSlaSummary {
  firstResponseDueAt: string | null;
  firstResponseHealth: SlaHealth | null;
  resolutionDueAt: string | null;
  resolutionHealth: SlaHealth | null;
  pausedAt: string | null;
  pauseReason: string | null;
}

export interface TicketCommentView {
  id: string;
  body: string;
  visibility: CommentVisibility;
  createdAt: string;
  editedAt: string | null;
  author: {
    id: string;
    name: string;
    role: UserRole;
  };
}

export interface AuditLogView {
  id: string;
  action: string;
  fieldName: string | null;
  previousValue: string | null;
  nextValue: string | null;
  actorName: string | null;
  createdAt: string;
}

export interface EscalationView {
  id: string;
  reason: EscalationReason;
  status: string;
  summary: string;
  triggeredByName: string | null;
  createdAt: string;
}

export interface TicketSummary {
  id: string;
  reference: string;
  subject: string;
  status: TicketStatus;
  priority: TicketPriority;
  type: TicketType;
  createdAt: string;
  updatedAt: string;
  queue: {
    id: string;
    key: string;
    name: string;
  };
  requester: RequesterSummary;
  assignee: {
    id: string;
    name: string;
  } | null;
  tags: string[];
  sla: TicketSlaSummary;
}

export interface TicketDetail extends TicketSummary {
  description: string;
  firstResponseAt: string | null;
  resolvedAt: string | null;
  closedAt: string | null;
  escalatedAt: string | null;
  comments: TicketCommentView[];
  auditLogs: AuditLogView[];
  escalations: EscalationView[];
  mergedIntoTicketId: string | null;
  linkedTickets: Array<{
    id: string;
    reference: string;
    subject: string;
    relationship: string;
  }>;
}

export interface TicketListResult {
  items: TicketSummary[];
  total: number;
  page: number;
  pageSize: number;
}

export interface QueueSummary {
  id: string;
  key: string;
  name: string;
  visibility: QueueVisibility;
  backlogCount: number;
  unassignedCount: number;
  urgentCount: number;
  breachedCount: number;
}

export interface CountBucket {
  key: string;
  count: number;
}

export interface AgentWorkloadSnapshot {
  userId: string;
  name: string;
  activeTicketCount: number;
  urgentTicketCount: number;
}

export interface DashboardSnapshot {
  ticketsByStatus: CountBucket[];
  ticketsByPriority: CountBucket[];
  ticketsByQueue: CountBucket[];
  unassignedCount: number;
  breachedSlaCount: number;
  escalatedCount: number;
  firstResponseSummary: CountBucket[];
  resolutionSummary: CountBucket[];
  agentWorkloads: AgentWorkloadSnapshot[];
  queueSnapshots: QueueSummary[];
}
