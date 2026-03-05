import { readFile, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import { type AppliedEdit, type EditOperation } from "./contracts";

export interface Workspace {
  read(path: string): Promise<string>;
  write(path: string, content: string): Promise<void>;
}

export class FsWorkspace implements Workspace {
  constructor(private readonly rootDir: string) {}

  async read(path: string): Promise<string> {
    return readFile(resolve(this.rootDir, path), "utf8");
  }

  async write(path: string, content: string): Promise<void> {
    await writeFile(resolve(this.rootDir, path), content, "utf8");
  }
}

export function applyReplaceTextOperation(
  input: string,
  operation: EditOperation
): { output: string; replacements: number } {
  const maxReplacements = operation.maxReplacements ?? 1;
  if (operation.search.length === 0) {
    return { output: input, replacements: 0 };
  }

  let output = input;
  let replacements = 0;
  let index = output.indexOf(operation.search);
  while (index >= 0 && replacements < maxReplacements) {
    output =
      output.slice(0, index) +
      operation.replace +
      output.slice(index + operation.search.length);
    replacements += 1;
    index = output.indexOf(operation.search, index + operation.replace.length);
  }

  return { output, replacements };
}

export async function applyEdits(
  workspace: Workspace,
  edits: EditOperation[]
): Promise<{ applied: AppliedEdit[]; failures: string[] }> {
  const applied: AppliedEdit[] = [];
  const failures: string[] = [];

  for (const edit of edits) {
    let content: string;
    try {
      content = await workspace.read(edit.filePath);
    } catch (error) {
      failures.push(`Failed to read ${edit.filePath}: ${(error as Error).message}`);
      continue;
    }

    const result = applyReplaceTextOperation(content, edit);
    if (edit.required && result.replacements === 0) {
      failures.push(
        `Required edit did not match in ${edit.filePath}: "${edit.search.slice(0, 40)}"`
      );
      continue;
    }

    if (result.replacements > 0) {
      await workspace.write(edit.filePath, result.output);
      applied.push({ filePath: edit.filePath, replacements: result.replacements });
    }
  }

  return { applied, failures };
}
