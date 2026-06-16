import type { Part, UserMessage } from "@opencode-ai/sdk";
import type { Ctx } from "../lib/context";
import { claimInjection } from "../lib/sessions";

const LIMIT = 6;
const RECENCY_BIAS = 0.6;
const MAX_MEMORY_CHARS = 600;

/** Join the user's own text parts of a message (ignores injected/synthetic parts). */
function userText(parts: Part[]): string {
    return parts
        .filter((p): p is Extract<Part, { type: "text" }> => p.type === "text")
        .filter((p) => !p.synthetic && !p.ignored)
        .map((p) => p.text)
        .join(" ")
        .trim();
}

/** Compose a recall query from the user's ask plus project, branch, and recent commits. */
function buildQuery(ask: string, project: string, branch: string, commits: string[]): string {
    const lead = ask || "recent work, decisions, and context";
    return [lead, project, branch, ...commits].filter(Boolean).join(" ").slice(0, 1000);
}

/** Truncate text to a max length with an ellipsis. */
function truncate(text: string, max: number): string {
    return text.length > max ? `${text.slice(0, max).trimEnd()}…` : text;
}

/** Render recalled memories as a neutral markdown block, or "" if none. */
function formatBlock(candidates: Array<{ content: string }>): string {
    const lines = candidates
        .map((c) => truncate(c.content.trim(), MAX_MEMORY_CHARS))
        .filter(Boolean)
        .map((t) => `- ${t}`);
    if (!lines.length) return "";

    return [
        "## crosmos memory",
        "Context recalled from past sessions. Use only when relevant; otherwise ignore.",
        "",
        ...lines,
    ].join("\n");
}

/** On a session's first message, append a synthetic part with recalled memories. */
export async function injectRecall(
    ctx: Ctx,
    input: { sessionID: string; messageID?: string },
    output: { message: UserMessage; parts: Part[] }
): Promise<void> {
    if (!claimInjection(input.sessionID)) return;
    const spaceId = await ctx.spaceId();
    if (!spaceId) return;

    const ask = userText(output.parts);

    try {
        const git = await ctx.git();
        const res = await ctx.crosmos.search.hybrid(
            {
                space_id: spaceId,
                query: buildQuery(ask, git.project, git.branch, git.commits),
                limit: LIMIT,
                recency_bias: RECENCY_BIAS,
                diversify: true,
                include_source: false,
            },
            { timeout: 5000, maxRetries: 0 }
        );

        const block = formatBlock(res.candidates);
        if (!block) return;

        output.parts.push({
            id: `crosmos_${output.message.id}`,
            sessionID: input.sessionID,
            messageID: input.messageID ?? output.message.id,
            type: "text",
            text: block,
            synthetic: true,
        });
    } catch {
        // recall is best-effort; never block the turn
    }
}
