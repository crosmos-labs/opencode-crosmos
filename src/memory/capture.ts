import type { Part } from "@opencode-ai/sdk";
import type { Ctx } from "../lib/context";
import { sanitize } from "../lib/redact";
import { beginCapture, endCapture, getCursor, setCursor } from "../lib/sessions";

const MIN_WORDS = 4;

/** Join a message's real text parts, excluding our own injected (synthetic) parts. */
function textOf(parts: Part[]): string {
    return parts
        .filter((p): p is Extract<Part, { type: "text" }> => p.type === "text")
        .filter((p) => !p.synthetic && !p.ignored)
        .map((p) => p.text)
        .join("\n")
        .trim();
}

/** Count words across captured turns, to gate trivial ingests. */
function wordCount(messages: Array<{ content: string }>): number {
    return messages.reduce((n, m) => n + m.content.split(/\s+/).filter(Boolean).length, 0);
}

/** Ingest conversation turns added since the last capture; best-effort, idempotent per turn. */
export async function captureSession(ctx: Ctx, sessionID: string): Promise<void> {
    if (!beginCapture(sessionID)) return;
    try {
        const spaceId = await ctx.spaceId();
        if (!spaceId) return;

        const res = await ctx.oc.session.messages({ path: { id: sessionID } });
        const items = res.data ?? [];
        if (!items.length) return;

        const cursor = getCursor(sessionID);
        const start = cursor ? items.findIndex((m) => m.info.id === cursor) + 1 : 0;
        const fresh = items.slice(start);
        if (!fresh.length) return;

        const messages = fresh
            .map((m) => ({ role: m.info.role, content: sanitize(textOf(m.parts)) }))
            .filter((m) => m.content.length > 0);
        if (wordCount(messages) < MIN_WORDS) return;

        const git = await ctx.git();
        await ctx.crosmos.conversations.ingest(
            {
                space_id: spaceId,
                session_id: sessionID,
                session_date: new Date().toISOString(),
                messages,
                meta: {
                    source: "opencode",
                    project: git.project,
                    repo: git.repo,
                    branch: git.branch,
                },
            },
            { timeout: 10000, maxRetries: 1 }
        );

        const last = items[items.length - 1];
        if (last) setCursor(sessionID, last.info.id);
    } catch {
        // capture is best-effort; never surface errors to the session
    } finally {
        endCapture(sessionID);
    }
}
