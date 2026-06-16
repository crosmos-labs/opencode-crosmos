import Crosmos from "crosmos";
import type { CrosmosConfig } from "./config";

/** Create the crosmos client, or null when no API key is set (plugin no-ops). */
export function createClient(config: CrosmosConfig): Crosmos | null {
    if (!config.apiKey) return null;
    return new Crosmos({
        apiKey: config.apiKey,
        baseURL: config.baseUrl,
        maxRetries: 1,
    });
}
