import type { PluginInput } from "@opencode-ai/plugin";
import type Crosmos from "crosmos";
import type { CrosmosConfig } from "./config";
import { type GitContext, gitContext } from "./git";
import { resolveSpaceId } from "./space";

/** Shared, lazily-resolved context handed to recall, capture, and the tool. */
export interface Ctx {
    oc: PluginInput["client"];
    crosmos: Crosmos;
    config: CrosmosConfig;
    directory: string;
    spaceId(): Promise<string | null>;
    git(): Promise<GitContext>;
}

/** Build shared context, memoizing the space-id and git lookups. */
export function createContext(input: PluginInput, crosmos: Crosmos, config: CrosmosConfig): Ctx {
    let spacePromise: Promise<string | null> | undefined;
    let gitPromise: Promise<GitContext> | undefined;

    return {
        oc: input.client,
        crosmos,
        config,
        directory: input.directory,
        spaceId() {
            spacePromise ??= resolveSpaceId(crosmos, config);
            return spacePromise;
        },
        git() {
            gitPromise ??= gitContext(input.$, input.directory);
            return gitPromise;
        },
    };
}
