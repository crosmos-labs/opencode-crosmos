import { type ToolDefinition, tool } from "@opencode-ai/plugin";
import type { Ctx } from "../lib/context";
import { sanitize } from "../lib/redact";

/** Human-readable connectivity status for the crosmos tool. */
async function statusText(ctx: Ctx, spaceId: string | null): Promise<string> {
    try {
        await ctx.crosmos.health.check();
        return `crosmos: connected${spaceId ? `, space ${spaceId}` : " (no space resolved)"}.`;
    } catch {
        return "crosmos: unreachable (check api key / base url).";
    }
}

/** Build the provider-agnostic `crosmos` tool: search, add, or status. */
export function crosmosTool(ctx: Ctx): ToolDefinition {
    return tool({
        description:
            "Persistent project memory (crosmos). mode 'search' recalls facts, 'add' saves a fact, 'status' checks connectivity.",
        args: {
            mode: tool.schema.enum(["search", "add", "status"]),
            query: tool.schema.string().optional().describe("search text for mode=search"),
            content: tool.schema.string().optional().describe("fact to remember for mode=add"),
        },
        async execute(args) {
            const spaceId = await ctx.spaceId();
            if (args.mode === "status") return statusText(ctx, spaceId);
            if (!spaceId) return "crosmos: no memory space configured.";

            if (args.mode === "add") {
                const content = sanitize((args.content ?? "").trim());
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
            }

            const query = (args.query ?? "").trim();
            if (!query) return "crosmos: provide a query to search.";

            const res = await ctx.crosmos.search.hybrid({
                space_id: spaceId,
                query,
                limit: 10,
                include_source: true,
            });
            if (!res.candidates.length) return "crosmos: no memories found.";
            return res.candidates.map((c) => `- ${c.content.trim()}`).join("\n");
        },
    });
}
