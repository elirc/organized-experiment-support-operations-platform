import type { CommentVisibility, EscalationReason, TicketStatus } from "@/server/domain/support";
import { AppError } from "@/server/errors/app-error";

const transitionMap: Record<TicketStatus, TicketStatus[]> = {
  new: ["open", "pending", "waiting_on_customer", "resolved", "escalated"],
  open: ["pending", "waiting_on_customer", "resolved", "escalated"],
  pending: ["open", "waiting_on_customer", "resolved", "escalated"],
  waiting_on_customer: ["open", "resolved", "escalated"],
  resolved: ["open", "closed"],
  closed: ["open"],
  escalated: ["open", "pending", "waiting_on_customer", "resolved", "closed"],
};

export function assertValidStatusTransition(currentStatus: TicketStatus, nextStatus: TicketStatus) {
  if (currentStatus === nextStatus) {
    return;
  }

  if (!transitionMap[currentStatus].includes(nextStatus)) {
    throw new AppError(`Invalid ticket transition from ${currentStatus} to ${nextStatus}.`, {
      statusCode: 400,
      code: "INVALID_STATUS_TRANSITION",
    });
  }
}

export function isInternalComment(visibility: CommentVisibility) {
  return visibility === "internal_note";
}

export function shouldCaptureFirstResponse(
  firstResponseAt: Date | null,
  visibility: CommentVisibility,
) {
  return !firstResponseAt && visibility === "public_reply";
}

export function determineEscalationReason(
  nextStatus: TicketStatus | undefined,
  explicitReason?: EscalationReason,
): EscalationReason | null {
  if (explicitReason) {
    return explicitReason;
  }

  if (nextStatus === "escalated") {
    return "manual";
  }

  return null;
}
