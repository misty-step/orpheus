import { describe, expect, it } from "vitest";
import { evaluateEligibility } from "../src/eligibility";

describe("eligibility", () => {
  it("returns no failures when all gates pass", () => {
    const failures = evaluateEligibility({
      handoffReady: true,
      deterministicChecksGreen: true,
      reviewConversationsResolved: true,
      noBlockingFindings: true,
      intentContractLinked: true
    });

    expect(failures).toEqual([]);
  });

  it("returns all failed predicates", () => {
    const failures = evaluateEligibility({
      handoffReady: false,
      deterministicChecksGreen: false,
      reviewConversationsResolved: false,
      noBlockingFindings: false,
      intentContractLinked: false
    });

    expect(failures).toHaveLength(5);
  });
});
