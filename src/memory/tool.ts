import { type ToolDefinition, tool } from "@opencode-ai/plugin";
import type { Ctx } from "../lib/context";
import { sanitize } from "../lib/redact";

const RECALL_DESCRIPTION = `Search crosmos memory for relevant past context. Use proactively before answering anything that may depend on the user's history, preferences, prior decisions, conventions, or earlier sessions — references to past work ("like before", "the usual"), underspecified asks, or preference/convention-dependent tasks. Skip when the answer is already in context or it's a self-contained, generic question.`;

const SAVE_DESCRIPTION = `Save a durable, distilled fact to crosmos so it persists across sessions. Routine conversation is already captured automatically — use this for high-signal, user-specific, non-obvious facts: a preference, a decision and its rationale, a project convention, an identity/context fact, a correction, or a reusable gotcha. Write one atomic, self-contained note (use names, not pronouns) prefixed with exactly one of [PREFERENCE], [DECISION], [CONVENTION], [CORRECTION], or [NOTE]. Skip transient task details, secrets, anything derivable from the repo, and your own suggestions.`;

/** Build the proactive `crosmos_recall` tool: search memory before answering. */
export function recallTool(ctx: Ctx): ToolDefinition {
    return tool({
        description: RECALL_DESCRIPTION,
        args: {
            query: tool.schema.string().describe("what to recall, as a compact search query"),
        },
        async execute(args) {
            const spaceId = await ctx.spaceId();
            if (!spaceId) return "crosmos: no memory space configured.";

            const query = args.query.trim();
            if (!query) return "crosmos: provide a query to search.";

            const res = await ctx.crosmos.search.hybrid(
                { space_id: spaceId, query, limit: 10, include_source: true },
                { timeout: 5000, maxRetries: 0 }
            );
            if (!res.candidates.length) return "crosmos: no memories found.";
            return res.candidates.map((c) => `- ${c.content.trim()}`).join("\n");
        },
    });
}

/** Build the proactive `crosmos_save` tool: persist a distilled, durable fact. */
export function saveTool(ctx: Ctx): ToolDefinition {
    return tool({
        description: SAVE_DESCRIPTION,
        args: {
            content: tool.schema.string().describe("one atomic, self-contained fact to remember"),
        },
        async execute(args) {
            const spaceId = await ctx.spaceId();
            if (!spaceId) return "crosmos: no memory space configured.";

            const content = sanitize(args.content.trim());
            if (!content) return "crosmos: nothing to save.";

            const git = await ctx.git();
            await ctx.crosmos.sources.ingest({
                space_id: spaceId,
                sources: [
                    {
                        content,
                        content_type: "text",
                        meta: {
                            source: "opencode",
                            type: "manual_save",
                            project: git.project,
                            repo: git.repo,
                            branch: git.branch,
                        },
                    },
                ],
            });
            return "crosmos: saved.";
        },
    });
}
