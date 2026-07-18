import { describe, expect, it } from "vitest";

import type { QueuePolicySnapshot } from "@/server/domain/support";
import { calculateSlaSnapshot } from "@/server/modules/shared/sla-engine";

const policy: QueuePolicySnapshot = {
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
};

describe("sla engine", () => {
  it("marks first response as at risk close to deadline", () => {
    const createdAt = new Date("2026-04-07T12:00:00.000Z");
    const snapshot = calculateSlaSnapshot({
      createdAt,
      firstResponseAt: null,
      resolvedAt: null,
      priority: "urgent",
      status: "open",
      policy,
      now: new Date("2026-04-07T12:10:00.000Z"),
    });

    expect(snapshot.firstResponseHealth).toBe("at_risk");
  });

  it("pauses the resolution health while waiting on customer", () => {
    const snapshot = calculateSlaSnapshot({
      createdAt: new Date("2026-04-07T12:00:00.000Z"),
      firstResponseAt: new Date("2026-04-07T12:05:00.000Z"),
      resolvedAt: null,
      priority: "medium",
      status: "waiting_on_customer",
      policy,
      now: new Date("2026-04-07T13:00:00.000Z"),
    });

    expect(snapshot.resolutionHealth).toBe("paused");
    expect(snapshot.pauseReason).toBe("waiting_on_customer");
  });
});
