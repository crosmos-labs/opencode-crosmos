import type { Part, UserMessage } from "@opencode-ai/sdk";
import type { Ctx } from "../lib/context";
import { claimInjection } from "../lib/sessions";

const LIMIT = 6;
const RECENCY_BIAS = 0.6;
const MAX_MEMORY_CHARS = 600;

/** Compose a recall query from project, branch, and recent commit subjects. */
function buildQuery(project: string, branch: string, commits: string[]): string {
    return ["recent work, decisions, and context", project, branch, ...commits]
        .filter(Boolean)
        .join(" ")
        .slice(0, 1000);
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

    try {
        const git = await ctx.git();
        const res = await ctx.crosmos.search.hybrid({
            space_id: spaceId,
            query: buildQuery(git.project, git.branch, git.commits),
            limit: LIMIT,
            recency_bias: RECENCY_BIAS,
            diversify: true,
            include_source: false,
        });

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
