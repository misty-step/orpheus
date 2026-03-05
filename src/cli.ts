#!/usr/bin/env bun
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { runOrpheus } from "./orpheus";
import { modeSchema } from "./contracts";

type ParsedArgs = {
  command: "run";
  inputPath: string;
  outputPath?: string;
  storePath: string;
  workspaceRoot: string;
  applyWrites: boolean;
  modeOverride?: "audit" | "suggest" | "apply";
};

function parseArgs(argv: string[]): ParsedArgs {
  if (argv.length === 0 || argv[0] !== "run") {
    throw new Error(
      "Usage: bun run src/cli.ts run --input <path> [--output <path>] [--store <path>] [--workspace <dir>] [--apply-writes] [--mode audit|suggest|apply]"
    );
  }

  let inputPath = "";
  let outputPath: string | undefined;
  let storePath = ".orpheus/runs.json";
  let workspaceRoot = process.cwd();
  let applyWrites = false;
  let modeOverride: ParsedArgs["modeOverride"];

  for (let i = 1; i < argv.length; i += 1) {
    const arg = argv[i];
    const next = argv[i + 1];
    if (arg === "--input" && next) {
      inputPath = next;
      i += 1;
      continue;
    }
    if (arg === "--output" && next) {
      outputPath = next;
      i += 1;
      continue;
    }
    if (arg === "--store" && next) {
      storePath = next;
      i += 1;
      continue;
    }
    if (arg === "--workspace" && next) {
      workspaceRoot = next;
      i += 1;
      continue;
    }
    if (arg === "--mode" && next) {
      modeOverride = modeSchema.parse(next);
      i += 1;
      continue;
    }
    if (arg === "--apply-writes") {
      applyWrites = true;
      continue;
    }
    throw new Error(`Unknown argument: ${arg}`);
  }

  if (inputPath.length === 0) {
    throw new Error("--input is required");
  }

  return {
    command: "run",
    inputPath,
    outputPath,
    storePath,
    workspaceRoot,
    applyWrites,
    modeOverride
  };
}

async function main(): Promise<void> {
  const args = parseArgs(process.argv.slice(2));
  const rawInput = JSON.parse(await readFile(resolve(args.inputPath), "utf8")) as Record<
    string,
    unknown
  >;
  if (args.modeOverride) {
    rawInput.mode = args.modeOverride;
  }

  const output = await runOrpheus(rawInput, {
    applyWrites: args.applyWrites,
    workspaceRoot: resolve(args.workspaceRoot),
    storePath: resolve(args.storePath)
  });

  const outputText = JSON.stringify(output, null, 2);
  if (args.outputPath) {
    const resolved = resolve(args.outputPath);
    await mkdir(dirname(resolved), { recursive: true });
    await writeFile(resolved, outputText, "utf8");
  }
  process.stdout.write(`${outputText}\n`);
}

main().catch((error) => {
  process.stderr.write(`orpheus error: ${(error as Error).message}\n`);
  process.exitCode = 1;
});
