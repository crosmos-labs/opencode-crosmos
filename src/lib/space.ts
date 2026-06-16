import type Crosmos from "crosmos";
import type { CrosmosConfig } from "./config";

/** Resolve the space id: explicit id, then name lookup, then first space; else null. */
export async function resolveSpaceId(
    client: Crosmos,
    config: CrosmosConfig
): Promise<string | null> {
    if (config.spaceId) return config.spaceId;

    try {
        if (config.spaceName) {
            const byName = await client.spaces.list({ name: config.spaceName });
            if (byName.spaces[0]) return byName.spaces[0].id;
        }

        const all = await client.spaces.list();
        return all.spaces[0]?.id ?? null;
    } catch {
        return null;
    }
}
