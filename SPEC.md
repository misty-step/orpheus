# Hephaestus

Status: Draft v0
Type: Autonomous PR polish and finalization agent
Companion systems: Cerberus (adversarial reviewer), Ariadne (triage/remediation)
Long-range composition target: Hecate (single orchestrated superagent)

## 1. Problem Statement

A PR can be technically mergeable but still suboptimal:

1. Naming or structure is weaker than needed.
2. Documentation and acceptance criteria traceability are incomplete.
3. Refactor opportunities remain after bug fixes.
4. Final narrative quality of the PR is noisy.

Teams often want one final pass after "green + resolved comments." This pass is valuable, but inconsistent and manual today.

## 2. Mission

Given a PR already near mergeability, Hephaestus should:

1. Run a final quality and coherence pass.
2. Improve clarity and maintainability without changing product intent.
3. Ensure docs and intent traceability are complete.
4. Certify the PR as ready for auto-merge.

Core principle: Hephaestus forges clean final form, not new behavior.

## 3. Scope

In scope:

1. Refactor-for-clarity with bounded change size.
2. Documentation alignment for changed behavior/interfaces.
3. Test naming/readability cleanup when safe.
4. Final PR synthesis and readiness signal.

Out of scope:

1. Significant functional expansion.
2. Architectural rewrites.
3. Broad dependency churn.
4. Runtime operational decisions.

## 4. Strategic Positioning

Post-PR-open triad:

1. Cerberus questions and attacks assumptions.
2. Ariadne restores deterministic and review stability.
3. Hephaestus executes final polish and coherence.

This phase separation supports:

1. Deep modules with tight interfaces.
2. Lower cognitive load per component.
3. Later orchestration into Hecate without losing modular depth.

## 5. Trigger Policy

Hephaestus should not run on every push by default.

Primary trigger:

1. Ariadne emits `handoff_ready` for current head SHA.

Eligibility gates before run:

1. Required deterministic checks are green.
2. Required review conversations are resolved.
3. No blocking findings remain.
4. PR references intent issue/spec contract.

## 6. Operating Modes

Mode A: Audit-only

1. Produce polish plan and doc gaps.
2. No writes.

Mode B: Suggest

1. Emit patch suggestions and documentation changes.
2. No direct commits.

Mode C: Apply

1. Commit final polish changes to PR branch.
2. Re-run deterministic checks.
3. Certify ready-for-merge if post-polish state is stable.

## 7. Design Constraints

Hephaestus must preserve intent.

Hard constraints:

1. No acceptance criteria drift.
2. No semantic behavior changes unless explicit bugfix requirement exists.
3. No large cross-module churn.
4. No hidden side effects in infrastructure or auth paths.

Soft goals:

1. Improve readability.
2. Reduce complexity.
3. Tighten docs.
4. Improve reviewer comprehension speed.

## 8. Polish Taxonomy

Hephaestus acts on three classes:

1. Structural polish
2. Documentation polish
3. Narrative polish

Structural polish examples:

1. Simplify shallow wrappers.
2. Clarify naming.
3. Reduce accidental complexity.
4. Remove dead or redundant code.

Documentation polish examples:

1. Update README and relevant docs for behavior/API changes.
2. Ensure intent and acceptance criteria mapping is explicit.
3. Add missing invariants/rationale comments for non-obvious logic.

Narrative polish examples:

1. Tighten PR summary.
2. Link implemented decisions to issue intent contract.
3. Summarize deterministic verification results clearly.

## 9. Phase Model and State Machine

States:

1. `queued`
2. `eligibility_check`
3. `polish_planning`
4. `polish_apply`
5. `post_polish_verify`
6. `certified_ready`
7. `blocked`
8. `terminal_failed`

Transition rules:

1. `queued -> eligibility_check` on handoff event.
2. `eligibility_check -> polish_planning` when all eligibility predicates pass.
3. `polish_planning -> polish_apply` if mode allows writes.
4. `polish_apply -> post_polish_verify` after commit.
5. `post_polish_verify -> certified_ready` when checks remain green and no new blockers appear.
6. Any state -> `blocked` for policy violations or uncertainty threshold.

## 10. Inputs and Outputs

Inputs:

1. PR diff and commit history.
2. Deterministic check status for current SHA.
3. Cerberus findings summary.
4. Ariadne diagnosis/remediation artifact.
5. Issue intent contract and acceptance criteria.

Outputs:

1. Check run status: `polish/hephaestus`.
2. Optional polish commit(s) within strict cap.
3. Docs and PR-body updates (if policy allows).
4. Final readiness artifact consumed by aggregate merge gate.

## 11. Safety and Governance

Safety controls:

1. Max one polish commit per head SHA lineage by default.
2. Diff-size cap and file-count cap.
3. Forbidden paths unless elevated profile.
4. Idempotent reruns keyed by `(repo, pr, head_sha, phase)`.
5. Mandatory re-verification after every applied polish.

Escalation conditions:

1. Ambiguous intent.
2. Potentially semantic refactor.
3. Required docs unclear or unavailable.

## 12. GitHub Integration Contract

Primary surfaces:

1. Check run: `polish/hephaestus`
2. Final summary comment with concise before/after notes.
3. Optional PR-body patch section:
   - intent linkage
   - acceptance criteria traceability
   - deterministic verification commands and outcomes

Command hooks:

1. `/hephaestus run`
2. `/hephaestus dry-run`
3. `/hephaestus skip`

## 13. Cerberus and Ariadne Interop

Cerberus contract:

1. Cerberus remains adversarial and independent.
2. Hephaestus can consume findings but should not rewrite Cerberus logic.

Ariadne contract:

1. Ariadne owns triage and unblocking.
2. Hephaestus starts only after Ariadne's `handoff_ready`.
3. If polish introduces failures, control returns to Ariadne.

## 14. Aggregate Merge Gate

Recommended required check: `finalize/gate`.

`finalize/gate` passes only when:

1. Deterministic checks green.
2. `triage/ariadne` success.
3. `polish/hephaestus` success.
4. Review conversation resolution constraints satisfied.

Auto-merge then executes immediately.

## 15. Minimal User Configuration

Keep product simple:

1. `mode`: audit | suggest | apply
2. `polish_depth`: conservative | standard | assertive
3. `doc_policy`: strict | relaxed
4. `max_polish_commits`: default 1

Everything else should be internal defaults.

## 16. Success Metrics

Primary:

1. Time from "green+resolved" to "merge-ready certified."
2. Ratio of PRs needing post-merge cleanup.
3. Documentation completeness rate on changed behavior.

Quality:

1. Complexity delta (before/after) on touched modules.
2. Readability/review comprehension proxy metrics.
3. Regression rate after polish commits.

Cost:

1. Token spend per successful finalization.
2. Additional CI minutes induced by polish.

## 17. Failure Modes

1. Over-polishing causing unnecessary churn.
2. Semantic drift disguised as refactor.
3. Reopening previously resolved findings.
4. Merge delays due repeated polish loops.

Mitigations:

1. Strict polish commit cap.
2. Conservative default depth.
3. SHA-based idempotency and loop breaker.
4. Escalate uncertain semantic changes.

## 18. Milestones

M0: Audit-only quality report.
M1: Safe structural polish in apply mode.
M2: Documentation and PR narrative completion automation.
M3: Full integration with Ariadne handoff and finalize/gate.
M4: Cost-optimized model routing and production hardening.

## 19. Grand Vision

Hephaestus is the final craft layer in a machine-first merge pipeline:

1. Cerberus tests the work adversarially.
2. Ariadne repairs and stabilizes.
3. Hephaestus refines and certifies.
4. Hecate eventually composes all three into one orchestrated intelligence.

End state:

1. Humans judge intent.
2. Agents review, triage, polish, and merge with deterministic proof and bounded risk.

