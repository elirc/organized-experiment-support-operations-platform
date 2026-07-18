export interface TicketNotificationPayload {
  ticketId: string;
  reference: string;
  subject: string;
  queueName: string;
}

export interface AssignmentNotificationPayload extends TicketNotificationPayload {
  assigneeName: string | null;
}

export interface SlaNotificationPayload extends TicketNotificationPayload {
  deadlineType: "first_response" | "resolution";
  health: "at_risk" | "breached";
}

export interface EscalationNotificationPayload extends TicketNotificationPayload {
  reason: string;
}

export interface SupportSummaryPayload {
  queueName: string;
  backlogCount: number;
  unassignedCount: number;
  breachedCount: number;
}

export interface NotificationService {
  notifyTicketCreated(payload: TicketNotificationPayload): Promise<void>;
  notifyAssignmentChanged(payload: AssignmentNotificationPayload): Promise<void>;
  notifySlaHealth(payload: SlaNotificationPayload): Promise<void>;
  notifyEscalation(payload: EscalationNotificationPayload): Promise<void>;
  sendSupportSummary(payload: SupportSummaryPayload): Promise<void>;
}

export class ConsoleNotificationService implements NotificationService {
  async notifyTicketCreated(payload: TicketNotificationPayload) {
    console.info("ticket.created", payload);
  }

  async notifyAssignmentChanged(payload: AssignmentNotificationPayload) {
    console.info("ticket.assignment_changed", payload);
  }

  async notifySlaHealth(payload: SlaNotificationPayload) {
    console.info("ticket.sla_health", payload);
  }

  async notifyEscalation(payload: EscalationNotificationPayload) {
    console.info("ticket.escalated", payload);
  }

  async sendSupportSummary(payload: SupportSummaryPayload) {
    console.info("support.summary", payload);
  }
}
