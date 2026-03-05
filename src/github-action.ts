#!/usr/bin/env bun
import { appendFile, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { runOrpheus } from "./orpheus";

type PullRequestEvent = {
  pull_request?: {
    number: number;
    head: { sha: string };
  };
  issue?: {
    number: number;
    pull_request?: unknown;
  };
  repository?: {
    full_name?: string;
  };
  comment?: {
    body?: string;
  };
};

function envBoolean(name: string, fallback: boolean): boolean {
  const raw = process.env[name];
  if (!raw) {
    return fallback;
  }
  return ["1", "true", "yes", "on"].includes(raw.toLowerCase());
}

function envNumber(name: string, fallback: number): number {
  const raw = process.env[name];
  if (!raw) {
    return fallback;
  }
  const parsed = Number(raw);
  return Number.isFinite(parsed) ? parsed : fallback;
}

function envOptionalNumber(name: string): number | undefined {
  const raw = process.env[name];
  if (!raw) {
    return undefined;
  }
  const parsed = Number(raw);
  if (!Number.isFinite(parsed)) {
    return undefined;
  }
  return parsed;
}

function resolveMode(commentBody: string | undefined): "audit" | "suggest" | "apply" {
  const explicit = process.env.ORPHEUS_MODE;
  if (explicit === "audit" || explicit === "suggest" || explicit === "apply") {
    return explicit;
  }
  if (!commentBody) {
    return "audit";
  }
  if (commentBody.includes("/hephaestus run") || commentBody.includes("/orpheus run")) {
    return "apply";
  }
  if (
    commentBody.includes("/hephaestus dry-run") ||
    commentBody.includes("/orpheus dry-run")
  ) {
    return "suggest";
  }
  return "audit";
}

async function main(): Promise<void> {
  const eventPath = process.env.GITHUB_EVENT_PATH;
  if (!eventPath || !existsSync(eventPath)) {
    throw new Error("GITHUB_EVENT_PATH is required for action mode.");
  }

  const event = JSON.parse(await readFile(eventPath, "utf8")) as PullRequestEvent;
  const prNumber =
    event.pull_request?.number ?? event.issue?.number ?? envOptionalNumber("ORPHEUS_PR_NUMBER");
  const headSha =
    event.pull_request?.head.sha ?? process.env.ORPHEUS_HEAD_SHA ?? process.env.GITHUB_SHA;
  const repo =
    event.repository?.full_name ??
    process.env.ORPHEUS_REPO ??
    process.env.GITHUB_REPOSITORY;

  if (!prNumber || !headSha || !repo) {
    throw new Error("Unable to derive run key from event payload.");
  }

  const mode = resolveMode(event.comment?.body);
  const planPath = process.env.ORPHEUS_PLAN_PATH;
  const semanticPlan =
    planPath && existsSync(planPath)
      ? (JSON.parse(await readFile(resolve(planPath), "utf8")) as unknown)
      : undefined;

  const output = await runOrpheus(
    {
      runKey: { repo, prNumber, headSha },
      mode,
      gates: {
        handoffReady: envBoolean("ORPHEUS_HANDOFF_READY", true),
        deterministicChecksGreen: envBoolean("ORPHEUS_DETERMINISTIC_GREEN", true),
        reviewConversationsResolved: envBoolean("ORPHEUS_REVIEW_RESOLVED", true),
        noBlockingFindings: envBoolean("ORPHEUS_NO_BLOCKING_FINDINGS", true),
        intentContractLinked: envBoolean("ORPHEUS_INTENT_LINKED", true)
      },
      safety: {
        priorPolishCommitsForHead: envNumber("ORPHEUS_PRIOR_COMMITS", 0),
        changedFilesCount: envNumber("ORPHEUS_CHANGED_FILES", 0),
        estimatedChangedLines: envNumber("ORPHEUS_CHANGED_LINES", 0),
        forbiddenPathsTouched: envBoolean("ORPHEUS_FORBIDDEN_PATHS_TOUCHED", false),
        ambiguousIntent: envBoolean("ORPHEUS_AMBIGUOUS_INTENT", false),
        potentiallySemanticRefactor: envBoolean(
          "ORPHEUS_POTENTIALLY_SEMANTIC_REFACTOR",
          false
        )
      },
      semanticPlan: semanticPlan as never
    },
    {
      workspaceRoot: process.env.GITHUB_WORKSPACE ?? process.cwd(),
      storePath: resolve(process.env.GITHUB_WORKSPACE ?? process.cwd(), ".orpheus/runs.json"),
      applyWrites: envBoolean("ORPHEUS_APPLY_WRITES", false)
    }
  );

  process.stdout.write(`${JSON.stringify(output, null, 2)}\n`);

  const githubOutputPath = process.env.GITHUB_OUTPUT;
  if (githubOutputPath) {
    await appendFile(
      githubOutputPath,
      [
        `status=${output.status}`,
        `final_state=${output.finalState}`,
        `ready_for_merge=${String(output.readyForMerge)}`,
        `should_escalate=${String(output.shouldEscalateToHuman)}`,
        `narrative_summary=${JSON.stringify(output.narrativeSummary)}`
      ].join("\n") + "\n"
    );
  }
}

main().catch((error) => {
  process.stderr.write(`orpheus action error: ${(error as Error).message}\n`);
  process.exitCode = 1;
});
