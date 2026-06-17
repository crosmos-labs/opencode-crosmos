import { readCredentials } from "./credentials";

/** Connection + space configuration, merged from plugin options then env then credentials file. */
export interface CrosmosConfig {
    apiKey?: string;
    baseUrl?: string;
    spaceId?: string;
    spaceName?: string;
}

/** Return value as a non-empty string, else undefined. */
function str(value: unknown): string | undefined {
    return typeof value === "string" && value.length > 0 ? value : undefined;
}

/** Resolve config: options (preferred) → env → shared ~/.crosmos/credentials.json. */
export function loadConfig(options?: Record<string, unknown>): CrosmosConfig {
    const o = options ?? {};
    const env = process.env;
    const creds = readCredentials();

    return {
        apiKey: str(o.apiKey) ?? str(env.CROSMOS_API_KEY) ?? str(creds.api_key),
        baseUrl: str(o.baseUrl) ?? str(env.CROSMOS_API_BASE_URL) ?? str(creds.base_url),
        spaceId: str(o.spaceId) ?? str(env.CROSMOS_SPACE_ID),
        spaceName: str(o.spaceName) ?? str(env.CROSMOS_SPACE_NAME),
    };
}
