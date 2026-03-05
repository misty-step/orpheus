# Orpheus Backlog

## Critical

### Security: Restrict slash-command triggers to trusted commenters
Any GitHub user can invoke a write-scoped workflow via `/orpheus` or `/hephaestus` comments.
Consumer workflow templates must include an `author_association` guard.

```yaml
contains(fromJson('["OWNER","MEMBER","COLLABORATOR"]'), github.event.comment.author_association)
```

### Decouple: Remove upstream/downstream product references from SPEC and README
SPEC.md and README.md name specific upstream/downstream products.
Orpheus should define generic contracts (structured findings input, handoff-ready signal)
without knowing what produces them. Replace product names with role labels
(e.g., "upstream reviewer", "downstream orchestrator").

Violations:
- `SPEC.md` section 13 and throughout — names specific products
- `README.md:3` — "complement to [specific products]"

## Major

### Derive readiness flags from computed PR state
Consumer workflow templates hardcode `HANDOFF_READY` and `NO_BLOCKING_FINDINGS` to `"true"`.
These should derive from `review_resolved` and `deterministic_green` step outputs
so the action doesn't bypass safety checks.

### Paginate `reviewThreads` query in consumer workflow template
GraphQL query fetches `reviewThreads(first: 100)` without pagination.
PRs with >100 threads will report `review_resolved=true` incorrectly.
Add `pageInfo { hasNextPage }` guard or cursor loop.

## Minor

### Extract baseline plan to template file
Hardcoded JSON plan in consumer workflow template mixes concerns.
Move to a template file (e.g. `templates/baseline-plan.json`) and read it in the step.

### Replace no-op placeholder plan with planner output
The baseline plan is a static no-op with fabricated confidence.
Either wire real planner output or guard `apply` mode from running against the stub.
