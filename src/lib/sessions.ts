const injectedSessions = new Set<string>();
const captureCursor = new Map<string, string>();
const capturing = new Set<string>();

/** Claim one-time recall injection; true the first time a session is seen. */
export function claimInjection(sessionID: string): boolean {
    if (injectedSessions.has(sessionID)) return false;
    injectedSessions.add(sessionID);
    return true;
}

/** Last captured message id for a session, if any. */
export function getCursor(sessionID: string): string | undefined {
    return captureCursor.get(sessionID);
}

/** Advance the capture cursor to the latest ingested message id. */
export function setCursor(sessionID: string, messageID: string): void {
    captureCursor.set(sessionID, messageID);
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
