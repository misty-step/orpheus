import { type Mode, type OrpheusState, type TransitionRecord } from "./contracts";

function transition(from: OrpheusState, to: OrpheusState, reason: string): TransitionRecord {
  return { from, to, reason };
}

export function buildSuccessPath(mode: Mode): TransitionRecord[] {
  const path: TransitionRecord[] = [];
  path.push(transition("queued", "eligibility_check", "handoff event accepted"));
  path.push(
    transition(
      "eligibility_check",
      "polish_planning",
      "all eligibility predicates passed"
    )
  );

  if (mode === "audit") {
    path.push(
      transition(
        "polish_planning",
        "post_polish_verify",
        "audit mode skips writes by design"
      )
    );
  } else {
    path.push(
      transition("polish_planning", "polish_apply", "mode allows polish write synthesis")
    );
    path.push(
      transition(
        "polish_apply",
        "post_polish_verify",
        "polish apply phase completed"
      )
    );
  }

  path.push(
    transition(
      "post_polish_verify",
      "certified_ready",
      "post-polish verification passed"
    )
  );
  return path;
}

export function buildBlockedPath(reason: string): TransitionRecord[] {
  return [
    transition("queued", "eligibility_check", "handoff event accepted"),
    transition("eligibility_check", "blocked", reason)
  ];
}

export function buildPlanningBlockedPath(reason: string): TransitionRecord[] {
  return [
    transition("queued", "eligibility_check", "handoff event accepted"),
    transition(
      "eligibility_check",
      "polish_planning",
      "all eligibility predicates passed"
    ),
    transition("polish_planning", "blocked", reason)
  ];
}

export function buildFailurePath(from: OrpheusState, reason: string): TransitionRecord[] {
  return [transition(from, "terminal_failed", reason)];
}
