import { mkdir, readFile, writeFile } from "node:fs/promises";
import { dirname } from "node:path";
import { type RunKey } from "./contracts";

type PersistedRun = {
  runFingerprint: string;
  appliedAt: string;
  status: "success" | "blocked" | "failed";
};

type PersistedStore = {
  runs: PersistedRun[];
};

function fingerprint(runKey: RunKey): string {
  return `${runKey.repo}#${runKey.prNumber}#${runKey.headSha}`;
}

export class JsonRunStore {
  constructor(private readonly filePath: string) {}

  private async readStore(): Promise<PersistedStore> {
    try {
      const raw = await readFile(this.filePath, "utf8");
      const parsed = JSON.parse(raw) as PersistedStore;
      return {
        runs: Array.isArray(parsed.runs) ? parsed.runs : []
      };
    } catch {
      return { runs: [] };
    }
  }

  private async writeStore(store: PersistedStore): Promise<void> {
    await mkdir(dirname(this.filePath), { recursive: true });
    await writeFile(this.filePath, JSON.stringify(store, null, 2), "utf8");
  }

  async countSuccessesForHead(runKey: RunKey): Promise<number> {
    const store = await this.readStore();
    const key = fingerprint(runKey);
    return store.runs.filter((entry) => entry.runFingerprint === key && entry.status === "success")
      .length;
  }

  async wasProcessed(runKey: RunKey): Promise<boolean> {
    const store = await this.readStore();
    const key = fingerprint(runKey);
    return store.runs.some((entry) => entry.runFingerprint === key);
  }

  async record(runKey: RunKey, status: PersistedRun["status"]): Promise<void> {
    const store = await this.readStore();
    store.runs.push({
      runFingerprint: fingerprint(runKey),
      appliedAt: new Date().toISOString(),
      status
    });
    await this.writeStore(store);
  }
}
