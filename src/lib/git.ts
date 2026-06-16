import type { PluginInput } from "@opencode-ai/plugin";

type Shell = PluginInput["$"];

/** Best-effort git/project context for recall queries and ingest metadata. */
export interface GitContext {
    project: string;
    branch: string;
    commits: string[];
    repo: string;
}

/** Run a shell command, returning trimmed stdout or "" on any failure. */
async function safe(run: () => Promise<string>): Promise<string> {
    try {
        return (await run()).trim();
    } catch {
        return "";
    }
}

/** Collect project name, branch, recent commits, and repo url (each degrades to empty). */
export async function gitContext($: Shell, dir: string): Promise<GitContext> {
    const project = dir.split("/").filter(Boolean).pop() ?? "";

    const branch = await safe(() => $`git rev-parse --abbrev-ref HEAD`.cwd(dir).text());
    const log = await safe(() => $`git log -3 --pretty=%s`.cwd(dir).text());
    const repo = await safe(() => $`git config --get remote.origin.url`.cwd(dir).text());

    return {
        project,
        branch: branch === "HEAD" ? "" : branch,
        commits: log ? log.split("\n").filter(Boolean) : [],
        repo,
    };
}
