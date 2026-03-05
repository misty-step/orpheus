import { describe, expect, it } from "vitest";
import { buildBlockedPath, buildSuccessPath } from "../src/state-machine";

describe("state machine", () => {
  it("builds audit success path without apply phase", () => {
    const transitions = buildSuccessPath("audit");
    expect(transitions.map((entry) => `${entry.from}->${entry.to}`)).toEqual([
      "queued->eligibility_check",
      "eligibility_check->polish_planning",
      "polish_planning->post_polish_verify",
      "post_polish_verify->certified_ready"
    ]);
  });

  it("builds apply success path with apply phase", () => {
    const transitions = buildSuccessPath("apply");
    expect(transitions.map((entry) => `${entry.from}->${entry.to}`)).toEqual([
      "queued->eligibility_check",
      "eligibility_check->polish_planning",
      "polish_planning->polish_apply",
      "polish_apply->post_polish_verify",
      "post_polish_verify->certified_ready"
    ]);
  });

  it("builds blocked path from eligibility check", () => {
    const transitions = buildBlockedPath("missing intent contract");
    expect(transitions[transitions.length - 1]).toMatchObject({
      from: "eligibility_check",
      to: "blocked"
    });
  });
});
