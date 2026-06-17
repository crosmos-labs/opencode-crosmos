import { basename } from "node:path";
import type { Plugin } from "@opencode-ai/plugin";
import { createClient } from "./lib/client";
import { loadConfig } from "./lib/config";
import { createContext } from "./lib/context";
import { captureSession } from "./memory/capture";
import { injectSessionDirective } from "./memory/policy";
import { recallTool, saveTool } from "./memory/tool";

/** opencode-crosmos: recall on session start, capture on idle, on-demand `crosmos` tool. */
export const CrosmosPlugin: Plugin = async (input, options) => {
    const config = loadConfig(options);
    const crosmos = createClient(config);
    if (!crosmos) return {};

    const ctx = createContext(input, crosmos, config);

    return {
        "chat.message": async (msg, output) => {
            injectSessionDirective(msg, output, basename(ctx.directory));
        },
        event: async ({ event }) => {
            if (event.type === "session.idle")
                await captureSession(ctx, event.properties.sessionID);
        },
        tool: { crosmos_recall: recallTool(ctx), crosmos_save: saveTool(ctx) },
    };
};

export default CrosmosPlugin;
