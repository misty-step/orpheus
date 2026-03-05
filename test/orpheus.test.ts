import { mkdtemp, readFile, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { beforeEach, describe, expect, it } from "vitest";
import { runOrpheus } from "../src/orpheus";

const baseInput = {
  runKey: { repo: "acme/repo", prNumber: 100, headSha: "abc1234" },
  mode: "suggest" as const,
  gates: {
    handoffReady: true,
    deterministicChecksGreen: true,
    reviewConversationsResolved: true,
    noBlockingFindings: true,
    intentContractLinked: true
  },
  safety: {
    priorPolishCommitsForHead: 0,
    changedFilesCount: 1,
    estimatedChangedLines: 8,
    forbiddenPathsTouched: false,
    ambiguousIntent: false,
    potentiallySemanticRefactor: false
  },
  semanticPlan: {
    plan: {
      summary: "Simple text cleanup",
      risk: "low" as const,
      confidence: 0.9,
      structuralEdits: [],
      documentationEdits: [
        {
          kind: "replace_text" as const,
          filePath: "README.md",
          search: "TODO",
          replace: "DONE",
          required: true
        }
      ],
      narrativeNotes: [],
      uncertainties: []
    }
  }
};

describe("runOrpheus", () => {
  let root: string;
  let storePath: string;

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), "orpheus-"));
    storePath = join(root, ".orpheus", "runs.json");
    await writeFile(join(root, "README.md"), "status=TODO\n", "utf8");
  });

  it("runs in suggest mode without writing", async () => {
    const output = await runOrpheus(baseInput, {
      workspaceRoot: root,
      storePath,
      applyWrites: false
    });

    expect(output.status).toBe("success");
    expect(output.finalState).toBe("certified_ready");
    expect(output.appliedEdits).toHaveLength(0);
    const readme = await readFile(join(root, "README.md"), "utf8");
    expect(readme).toContain("TODO");
  });

  it("applies edits in apply mode when writes allowed", async () => {
    const output = await runOrpheus(
      {
        ...baseInput,
        mode: "apply",
        runKey: { ...baseInput.runKey, headSha: "abc5678" }
      },
      {
        workspaceRoot: root,
        storePath,
        applyWrites: true
      }
    );

    expect(output.status).toBe("success");
    expect(output.appliedEdits).toHaveLength(1);
    const readme = await readFile(join(root, "README.md"), "utf8");
    expect(readme).toContain("DONE");
  });

  it("blocks when semantic plan is missing", async () => {
    const output = await runOrpheus(
      {
        ...baseInput,
        mode: "audit",
        runKey: { ...baseInput.runKey, headSha: "abc9999" },
        semanticPlan: undefined
      },
      {
        workspaceRoot: root,
        storePath,
        applyWrites: false
      }
    );

    expect(output.status).toBe("blocked");
    expect(output.shouldEscalateToHuman).toBe(true);
  });

  it("enforces idempotency for same run key", async () => {
    const first = await runOrpheus(
      {
        ...baseInput,
        runKey: { ...baseInput.runKey, headSha: "dup1234" }
      },
      {
        workspaceRoot: root,
        storePath,
        applyWrites: false
      }
    );
    const second = await runOrpheus(
      {
        ...baseInput,
        runKey: { ...baseInput.runKey, headSha: "dup1234" }
      },
      {
        workspaceRoot: root,
        storePath,
        applyWrites: false
      }
    );

    expect(first.status).toBe("success");
    expect(second.status).toBe("blocked");
    expect(second.narrativeSummary).toContain("Idempotency block");
  });
});
