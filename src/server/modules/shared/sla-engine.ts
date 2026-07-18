import type { QueuePolicySnapshot, SlaHealth, TicketPriority, TicketStatus } from "@/server/domain/support";

interface CalculateSlaInput {
  createdAt: Date;
  firstResponseAt: Date | null;
  resolvedAt: Date | null;
  priority: TicketPriority;
  status: TicketStatus;
  policy: QueuePolicySnapshot;
  now?: Date;
}

export interface CalculatedSlaSnapshot {
  firstResponseDueAt: Date;
  firstResponseHealth: SlaHealth;
  resolutionDueAt: Date;
  resolutionHealth: SlaHealth;
  pausedAt: Date | null;
  pauseReason: string | null;
  lastEvaluatedAt: Date;
}

function minutesForPriority(
  kind: "firstResponse" | "resolution",
  policy: QueuePolicySnapshot,
  priority: TicketPriority,
) {
  if (kind === "firstResponse") {
    switch (priority) {
      case "low":
        return policy.firstResponseTargetMinutesLow;
      case "medium":
        return policy.firstResponseTargetMinutesMedium;
      case "high":
        return policy.firstResponseTargetMinutesHigh;
      case "urgent":
        return policy.firstResponseTargetMinutesUrgent;
    }
  }

  switch (priority) {
    case "low":
      return policy.resolutionTargetMinutesLow;
    case "medium":
      return policy.resolutionTargetMinutesMedium;
    case "high":
      return policy.resolutionTargetMinutesHigh;
    case "urgent":
      return policy.resolutionTargetMinutesUrgent;
  }
}

function addMinutes(base: Date, minutes: number) {
  return new Date(base.getTime() + minutes * 60 * 1000);
}

function healthFromDeadline(
  dueAt: Date,
  completedAt: Date | null,
  now: Date,
  paused: boolean,
): SlaHealth {
  if (paused) {
    return "paused";
  }

  if (completedAt) {
    return completedAt <= dueAt ? "healthy" : "breached";
  }

  const remainingMs = dueAt.getTime() - now.getTime();

  if (remainingMs <= 0) {
    return "breached";
  }

  if (remainingMs <= 30 * 60 * 1000) {
    return "at_risk";
  }

  return "healthy";
}

export function calculateSlaSnapshot(input: CalculateSlaInput): CalculatedSlaSnapshot {
  const now = input.now ?? new Date();
  const firstResponseDueAt = addMinutes(
    input.createdAt,
    minutesForPriority("firstResponse", input.policy, input.priority),
  );
  const resolutionDueAt = addMinutes(
    input.createdAt,
    minutesForPriority("resolution", input.policy, input.priority),
  );
  const isPaused = input.status === "waiting_on_customer";

  return {
    firstResponseDueAt,
    firstResponseHealth: healthFromDeadline(firstResponseDueAt, input.firstResponseAt, now, false),
    resolutionDueAt,
    resolutionHealth: healthFromDeadline(resolutionDueAt, input.resolvedAt, now, isPaused),
    pausedAt: isPaused ? now : null,
    pauseReason: isPaused ? "waiting_on_customer" : null,
    lastEvaluatedAt: now,
  };
}
