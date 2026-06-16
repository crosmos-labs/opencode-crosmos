import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";

const STATE_PATH = join(homedir(), ".crosmos", "opencode-state.json");

const injectedSessions = new Set<string>();
const capturing = new Set<string>();
let captureCursor: Map<string, string> | undefined;

/** Lazily load the persisted capture cursors so they survive opencode restarts. */
function cursors(): Map<string, string> {
    if (captureCursor) return captureCursor;
    captureCursor = new Map();
    try {
        if (existsSync(STATE_PATH)) {
            const data = JSON.parse(readFileSync(STATE_PATH, "utf8")) as {
                cursor?: Record<string, string>;
            };
            for (const [id, messageID] of Object.entries(data.cursor ?? {})) {
                captureCursor.set(id, messageID);
            }
        }
    } catch {
        // corrupt/unreadable state is non-fatal; start fresh
    }
    return captureCursor;
}

/** Write the capture cursors back to disk (best-effort). */
function persist(): void {
    try {
        mkdirSync(dirname(STATE_PATH), { recursive: true });
        const cursor = Object.fromEntries(cursors());
        writeFileSync(STATE_PATH, `${JSON.stringify({ cursor }, null, 2)}\n`);
    } catch {
        // losing the cursor only risks re-ingesting a tail; never fatal
    }
}

/** Claim one-time recall injection; true the first time a session is seen. */
export function claimInjection(sessionID: string): boolean {
    if (injectedSessions.has(sessionID)) return false;
    injectedSessions.add(sessionID);
    return true;
}

/** Last captured message id for a session, if any. */
export function getCursor(sessionID: string): string | undefined {
    return cursors().get(sessionID);
}

/** Advance the capture cursor to the latest ingested message id and persist it. */
export function setCursor(sessionID: string, messageID: string): void {
    cursors().set(sessionID, messageID);
    persist();
}

/** Acquire the per-session capture lock; false if one is already running. */
export function beginCapture(sessionID: string): boolean {
    if (capturing.has(sessionID)) return false;
    capturing.add(sessionID);
    return true;
}

/** Release the per-session capture lock. */
export function endCapture(sessionID: string): void {
    capturing.delete(sessionID);
}
