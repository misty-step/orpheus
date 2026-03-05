# Orpheus

Final polish pass for merge-ready PRs.

Orpheus runs after CI is green and review threads are resolved.  
It does one thing: improve clarity without changing intent.

## Core Contract

- Enforce eligibility gates and safety caps.
- Require semantic plan input for semantic decisions.
- Run one of three modes: `audit`, `suggest`, `apply`.
- Emit a deterministic readiness artifact.

## Why It Exists

Cerberus attacks assumptions.  
Charon stabilizes and unblocks.  
Orpheus forges final form: refactor, docs, narrative.

## Quick Start

```bash
bun install
bun test
bunx tsc --noEmit
```

Audit run:
```bash
bun run src/cli.ts run \
  --input examples/input.audit.json \
  --output .orpheus/audit-output.json
```

Apply demo:
```bash
bun run src/cli.ts run \
  --input examples/input.apply.json \
  --workspace examples/target \
  --store .orpheus/demo-store.json \
  --apply-writes \
  --output .orpheus/apply-output.json
```

## GitHub Action

Use `action.yml` as a composite action in downstream repos.

Required env gates:
- `ORPHEUS_HANDOFF_READY`
- `ORPHEUS_DETERMINISTIC_GREEN`
- `ORPHEUS_REVIEW_RESOLVED`
- `ORPHEUS_NO_BLOCKING_FINDINGS`
- `ORPHEUS_INTENT_LINKED`

## Scope Today

- Deterministic safety and execution.
- Semantic planning boundary contract.
- Deterministic `replace_text` edit operation.

Planner generation, commit/push policy, and check-run publication stay outside core engine for now.
