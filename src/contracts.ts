import { z } from "zod";

export const modeSchema = z.enum(["audit", "suggest", "apply"]);
export type Mode = z.infer<typeof modeSchema>;

export const polishDepthSchema = z.enum(["conservative", "standard", "assertive"]);
export type PolishDepth = z.infer<typeof polishDepthSchema>;

export const docPolicySchema = z.enum(["strict", "relaxed"]);
export type DocPolicy = z.infer<typeof docPolicySchema>;

export const stateSchema = z.enum([
  "queued",
  "eligibility_check",
  "polish_planning",
  "polish_apply",
  "post_polish_verify",
  "certified_ready",
  "blocked",
  "terminal_failed"
]);
export type OrpheusState = z.infer<typeof stateSchema>;

export const riskSchema = z.enum(["low", "medium", "high"]);
export type RiskLevel = z.infer<typeof riskSchema>;

export const gateInputSchema = z.object({
  handoffReady: z.boolean(),
  deterministicChecksGreen: z.boolean(),
  reviewConversationsResolved: z.boolean(),
  noBlockingFindings: z.boolean(),
  intentContractLinked: z.boolean()
});
export type GateInput = z.infer<typeof gateInputSchema>;

export const runKeySchema = z.object({
  repo: z.string().min(1),
  prNumber: z.number().int().positive(),
  headSha: z.string().min(7)
});
export type RunKey = z.infer<typeof runKeySchema>;

export const safetyInputSchema = z.object({
  priorPolishCommitsForHead: z.number().int().nonnegative().default(0),
  changedFilesCount: z.number().int().nonnegative(),
  estimatedChangedLines: z.number().int().nonnegative(),
  forbiddenPathsTouched: z.boolean().default(false),
  ambiguousIntent: z.boolean().default(false),
  potentiallySemanticRefactor: z.boolean().default(false)
});
export type SafetyInput = z.infer<typeof safetyInputSchema>;

export const editOperationSchema = z.object({
  kind: z.literal("replace_text"),
  filePath: z.string().min(1),
  search: z.string(),
  replace: z.string(),
  maxReplacements: z.number().int().positive().optional(),
  required: z.boolean().default(true)
});
export type EditOperation = z.infer<typeof editOperationSchema>;

export const polishPlanSchema = z.object({
  summary: z.string().min(1),
  risk: riskSchema,
  confidence: z.number().min(0).max(1),
  structuralEdits: z.array(editOperationSchema).default([]),
  documentationEdits: z.array(editOperationSchema).default([]),
  narrativeNotes: z.array(z.string().min(1)).default([]),
  uncertainties: z.array(z.string().min(1)).default([])
});
export type PolishPlan = z.infer<typeof polishPlanSchema>;

export const engineConfigSchema = z.object({
  polishDepth: polishDepthSchema.default("standard"),
  docPolicy: docPolicySchema.default("strict"),
  maxPolishCommits: z.number().int().positive().default(1),
  diffSizeCapLines: z.number().int().positive().default(400),
  fileCountCap: z.number().int().positive().default(25),
  forbiddenPathPrefixes: z.array(z.string()).default([
    ".github/workflows/",
    "infra/",
    "auth/"
  ])
});
export type EngineConfig = z.infer<typeof engineConfigSchema>;

export const semanticPlanEnvelopeSchema = z.object({
  plan: polishPlanSchema
});
export type SemanticPlanEnvelope = z.infer<typeof semanticPlanEnvelopeSchema>;

export const runInputSchema = z.object({
  runKey: runKeySchema,
  mode: modeSchema,
  gates: gateInputSchema,
  safety: safetyInputSchema,
  config: engineConfigSchema.default({}),
  semanticPlan: semanticPlanEnvelopeSchema.optional(),
  metadata: z
    .object({
      issueContractUrl: z.string().url().optional(),
      deterministicVerificationCommands: z.array(z.string()).default([]),
      actor: z.string().optional()
    })
    .default({})
});
export type OrpheusRunInput = z.infer<typeof runInputSchema>;

export const transitionRecordSchema = z.object({
  from: stateSchema,
  to: stateSchema,
  reason: z.string()
});
export type TransitionRecord = z.infer<typeof transitionRecordSchema>;

export const appliedEditSchema = z.object({
  filePath: z.string(),
  replacements: z.number().int().nonnegative()
});
export type AppliedEdit = z.infer<typeof appliedEditSchema>;

export const runOutputSchema = z.object({
  runKey: runKeySchema,
  mode: modeSchema,
  status: z.enum(["success", "blocked", "failed"]),
  finalState: stateSchema,
  transitions: z.array(transitionRecordSchema),
  eligibilityFailures: z.array(z.string()),
  policyViolations: z.array(z.string()),
  planSummary: z.string().optional(),
  appliedEdits: z.array(appliedEditSchema),
  narrativeSummary: z.string(),
  readyForMerge: z.boolean(),
  shouldEscalateToHuman: z.boolean()
});
export type OrpheusRunOutput = z.infer<typeof runOutputSchema>;
