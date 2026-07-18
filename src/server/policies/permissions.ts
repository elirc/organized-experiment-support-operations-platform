import { AppError } from "@/server/errors/app-error";
import type { AuthenticatedUser } from "@/server/domain/support";

export type PermissionAction =
  | "dashboard:view"
  | "tickets:view"
  | "tickets:create"
  | "tickets:update"
  | "tickets:assign"
  | "tickets:escalate"
  | "tickets:add-public-reply"
  | "tickets:add-internal-note"
  | "queues:view"
  | "queues:manage";

const permissionMap: Record<AuthenticatedUser["role"], PermissionAction[]> = {
  support_agent: [
    "dashboard:view",
    "tickets:view",
    "tickets:create",
    "tickets:update",
    "tickets:add-public-reply",
    "tickets:add-internal-note",
    "queues:view",
  ],
  support_lead: [
    "dashboard:view",
    "tickets:view",
    "tickets:create",
    "tickets:update",
    "tickets:assign",
    "tickets:escalate",
    "tickets:add-public-reply",
    "tickets:add-internal-note",
    "queues:view",
  ],
  support_manager: [
    "dashboard:view",
    "tickets:view",
    "tickets:create",
    "tickets:update",
    "tickets:assign",
    "tickets:escalate",
    "tickets:add-public-reply",
    "tickets:add-internal-note",
    "queues:view",
    "queues:manage",
  ],
  observer: ["dashboard:view", "tickets:view", "queues:view"],
  customer_portal_user: ["tickets:view", "tickets:add-public-reply"],
};

export function hasPermission(actor: AuthenticatedUser, action: PermissionAction) {
  return permissionMap[actor.role].includes(action);
}

export function assertPermission(actor: AuthenticatedUser, action: PermissionAction, message?: string) {
  if (!hasPermission(actor, action)) {
    throw new AppError(message ?? "You do not have permission to perform this action.", {
      statusCode: 403,
      code: "FORBIDDEN",
    });
  }
}

export function canAccessQueue(actor: AuthenticatedUser, queueId: string) {
  if (actor.role === "support_manager") {
    return true;
  }

  return actor.queueIds.includes(queueId);
}

export function assertQueueAccess(actor: AuthenticatedUser, queueId: string, message?: string) {
  if (!canAccessQueue(actor, queueId)) {
    throw new AppError(message ?? "This queue is outside the user's visibility scope.", {
      statusCode: 403,
      code: "QUEUE_FORBIDDEN",
    });
  }
}
