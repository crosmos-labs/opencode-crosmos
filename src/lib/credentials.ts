import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

/** Shared crosmos credentials, also used by the Claude Code plugin and crosmos tooling. */
export interface Credentials {
    api_key?: string;
    base_url?: string;
}

/** Absolute path to the shared credentials file (~/.crosmos/credentials.json). */
export function credentialsPath(): string {
    return join(homedir(), ".crosmos", "credentials.json");
}

/** Read the shared credentials file, or {} if missing/unreadable. */
export function readCredentials(): Credentials {
    const path = credentialsPath();
    if (!existsSync(path)) return {};

    try {
        const parsed = JSON.parse(readFileSync(path, "utf8")) as Credentials;
        return parsed && typeof parsed === "object" ? parsed : {};
    } catch {
        return {};
    }
}

/** Merge values into the credentials file, creating it with 0600 perms. */
export function writeCredentials(update: Credentials): void {
    const path = credentialsPath();
    mkdirSync(dirname(path), { recursive: true });

    const next = { ...readCredentials(), ...update };
    writeFileSync(path, `${JSON.stringify(next, null, 2)}\n`, { mode: 0o600 });
}
