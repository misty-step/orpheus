import {
  engineConfigSchema,
  runInputSchema,
  runOutputSchema,
  type OrpheusRunInput,
  type OrpheusRunOutput
} from "./contracts";
import { evaluateEligibility } from "./eligibility";
import { evaluatePolicy } from "./policy";
import {
  buildBlockedPath,
  buildFailurePath,
  buildPlanningBlockedPath,
  buildSuccessPath
} from "./state-machine";
import { InlineSemanticJudge, type SemanticJudge } from "./semantic-judge";
import { applyEdits, FsWorkspace, type Workspace } from "./workspace";
import { JsonRunStore } from "./run-store";

export type RunEngineOptions = {
  workspaceRoot: string;
  storePath: string;
  applyWrites: boolean;
  semanticJudge?: SemanticJudge;
  workspace?: Workspace;
};

function blockedOutput(
  input: OrpheusRunInput,
  reasons: string[],
  planningBlocked = false
): OrpheusRunOutput {
  const transitions = planningBlocked
    ? buildPlanningBlockedPath(reasons.join(" "))
    : buildBlockedPath(reasons.join(" "));
  return runOutputSchema.parse({
    runKey: input.runKey,
    mode: input.mode,
    status: "blocked",
    finalState: "blocked",
    transitions,
    eligibilityFailures: planningBlocked ? [] : reasons,
    policyViolations: planningBlocked ? reasons : [],
    appliedEdits: [],
    narrativeSummary: reasons.join(" "),
    readyForMerge: false,
    shouldEscalateToHuman: true
  });
}

function failedOutput(
  input: OrpheusRunInput,
  state: "polish_planning" | "polish_apply" | "post_polish_verify",
  message: string
): OrpheusRunOutput {
  return runOutputSchema.parse({
    runKey: input.runKey,
    mode: input.mode,
    status: "failed",
    finalState: "terminal_failed",
    transitions: buildFailurePath(state, message),
    eligibilityFailures: [],
    policyViolations: [],
    appliedEdits: [],
    narrativeSummary: message,
    readyForMerge: false,
    shouldEscalateToHuman: true
  });
}

export async function runOrpheus(
  rawInput: unknown,
  options: RunEngineOptions
): Promise<OrpheusRunOutput> {
  const input = runInputSchema.parse(rawInput);
  const config = engineConfigSchema.parse(input.config);
  const store = new JsonRunStore(options.storePath);
  const workspace = options.workspace ?? new FsWorkspace(options.workspaceRoot);
  const semanticJudge = options.semanticJudge ?? new InlineSemanticJudge();

  if (await store.wasProcessed(input.runKey)) {
    return blockedOutput(input, ["Idempotency block: run already processed for this head SHA."]);
  }

  const priorSuccesses = await store.countSuccessesForHead(input.runKey);
  const eligibilityFailures = evaluateEligibility(input.gates);
  if (eligibilityFailures.length > 0) {
    const output = blockedOutput(input, eligibilityFailures);
    await store.record(input.runKey, "blocked");
    return output;
  }

  const policyViolations = evaluatePolicy(
    {
      ...input.safety,
      priorPolishCommitsForHead: Math.max(
        input.safety.priorPolishCommitsForHead,
        priorSuccesses
      )
    },
    config
  );
  if (policyViolations.length > 0) {
    const output = blockedOutput(input, policyViolations, true);
    await store.record(input.runKey, "blocked");
    return output;
  }

  const planning = await semanticJudge.plan(input);
  if (planning.status === "uncertain") {
    const output = blockedOutput(input, planning.reasons, true);
    await store.record(input.runKey, "blocked");
    return output;
  }

  if (planning.plan.risk === "high") {
    const output = blockedOutput(
      input,
      ["Semantic plan risk is high; requires explicit human confirmation."],
      true
    );
    await store.record(input.runKey, "blocked");
    return output;
  }

  const transitions = buildSuccessPath(input.mode);
  const allEdits = [...planning.plan.structuralEdits, ...planning.plan.documentationEdits];

  if (input.mode === "audit") {
    const output = runOutputSchema.parse({
      runKey: input.runKey,
      mode: input.mode,
      status: "success",
      finalState: "certified_ready",
      transitions,
      eligibilityFailures: [],
      policyViolations: [],
      planSummary: planning.plan.summary,
      appliedEdits: [],
      narrativeSummary: [
        "Audit complete.",
        planning.plan.summary,
        `Suggested edits: ${allEdits.length}.`
      ].join(" "),
      readyForMerge: true,
      shouldEscalateToHuman: planning.plan.uncertainties.length > 0
    });
    await store.record(input.runKey, "success");
    return output;
  }

  if (!options.applyWrites && input.mode === "apply") {
    const blocked = blockedOutput(
      input,
      ["Apply mode requested without --apply-writes permission."],
      true
    );
    await store.record(input.runKey, "blocked");
    return blocked;
  }

  if (!options.applyWrites && input.mode === "suggest") {
    const output = runOutputSchema.parse({
      runKey: input.runKey,
      mode: input.mode,
      status: "success",
      finalState: "certified_ready",
      transitions,
      eligibilityFailures: [],
      policyViolations: [],
      planSummary: planning.plan.summary,
      appliedEdits: [],
      narrativeSummary: [
        "Suggest mode completed.",
        planning.plan.summary,
        `Prepared ${allEdits.length} edit operations (not applied).`
      ].join(" "),
      readyForMerge: true,
      shouldEscalateToHuman: planning.plan.uncertainties.length > 0
    });
    await store.record(input.runKey, "success");
    return output;
  }

  const applyResult = await applyEdits(workspace, allEdits);
  if (applyResult.failures.length > 0) {
    const output = failedOutput(
      input,
      "polish_apply",
      `Edit apply failures: ${applyResult.failures.join(" | ")}`
    );
    await store.record(input.runKey, "failed");
    return output;
  }

  const output = runOutputSchema.parse({
    runKey: input.runKey,
    mode: input.mode,
    status: "success",
    finalState: "certified_ready",
    transitions,
    eligibilityFailures: [],
    policyViolations: [],
    planSummary: planning.plan.summary,
    appliedEdits: applyResult.applied,
    narrativeSummary: [
      "Apply mode completed.",
      planning.plan.summary,
      `Applied edits: ${applyResult.applied.length}.`
    ].join(" "),
    readyForMerge: true,
    shouldEscalateToHuman: planning.plan.uncertainties.length > 0
  });
  await store.record(input.runKey, "success");
  return output;
}
