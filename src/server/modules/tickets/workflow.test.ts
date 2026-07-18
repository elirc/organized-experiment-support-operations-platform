import { describe, expect, it } from "vitest";

import { AppError } from "@/server/errors/app-error";
import { assertValidStatusTransition, determineEscalationReason, shouldCaptureFirstResponse } from "@/server/modules/tickets/workflow";

describe("ticket workflow rules", () => {
  it("rejects illegal status transitions", () => {
    expect(() => assertValidStatusTransition("closed", "resolved")).toThrow(AppError);
  });

  it("allows valid reopen transitions", () => {
    expect(() => assertValidStatusTransition("closed", "open")).not.toThrow();
  });

  it("captures first response only for the first public reply", () => {
    expect(shouldCaptureFirstResponse(null, "public_reply")).toBe(true);
    expect(shouldCaptureFirstResponse(new Date(), "public_reply")).toBe(false);
    expect(shouldCaptureFirstResponse(null, "internal_note")).toBe(false);
  });

  it("chooses a manual escalation reason by default", () => {
    expect(determineEscalationReason("escalated")).toBe("manual");
    expect(determineEscalationReason("escalated", "customer_risk")).toBe("customer_risk");
  });
});
