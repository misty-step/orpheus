import { type EngineConfig, type SafetyInput } from "./contracts";

export function evaluatePolicy(safety: SafetyInput, config: EngineConfig): string[] {
  const violations: string[] = [];

  if (safety.priorPolishCommitsForHead >= config.maxPolishCommits) {
    violations.push(
      `Max polish commits reached for head SHA (limit=${config.maxPolishCommits}).`
    );
  }

  if (safety.changedFilesCount > config.fileCountCap) {
    violations.push(
      `Changed file count exceeds cap (${safety.changedFilesCount} > ${config.fileCountCap}).`
    );
  }

  if (safety.estimatedChangedLines > config.diffSizeCapLines) {
    violations.push(
      `Estimated line delta exceeds cap (${safety.estimatedChangedLines} > ${config.diffSizeCapLines}).`
    );
  }

  if (safety.forbiddenPathsTouched) {
    violations.push("Forbidden paths touched; elevated profile required.");
  }

  if (safety.ambiguousIntent) {
    violations.push("Intent is ambiguous; requires human escalation.");
  }

  if (safety.potentiallySemanticRefactor) {
    violations.push("Potential semantic refactor detected; requires human escalation.");
  }

  return violations;
}

export function touchesForbiddenPath(
  changedPaths: string[],
  forbiddenPrefixes: string[]
): boolean {
  return changedPaths.some((path) =>
    forbiddenPrefixes.some((prefix) => path.startsWith(prefix))
  );
}
