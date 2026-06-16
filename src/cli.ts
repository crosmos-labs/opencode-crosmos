#!/usr/bin/env node
import { createClient } from "./lib/client";
import { loadConfig } from "./lib/config";
import { credentialsPath, writeCredentials } from "./lib/credentials";
import { addPlugin, removePlugin, resolveConfigPath } from "./lib/opencode-config";
import { resolveSpaceId } from "./lib/space";

const PLUGIN_NAME = "@crosmos/opencode";
const CMD = "bunx @crosmos/opencode";

const HELP = `${PLUGIN_NAME} — automatic, persistent memory for opencode

usage:
  ${CMD} install [--project]                  add the plugin to your opencode config
  ${CMD} uninstall [--project]                remove it
  ${CMD} set-key <csk_…> [--base-url <url>]   save the api key to ~/.crosmos/credentials.json
  ${CMD} status                               check connectivity and resolved space
`;

/** Value following a flag (e.g. --base-url <url>), or undefined. */
function flagValue(args: string[], flag: string): string | undefined {
    const i = args.indexOf(flag);
    return i >= 0 ? args[i + 1] : undefined;
}

/** Positional args, skipping flags and their values. */
function positionals(args: string[]): string[] {
    const out: string[] = [];
    for (let i = 0; i < args.length; i++) {
        const a = args[i];
        if (a === undefined) continue;
        if (a === "--base-url") {
            i++;
            continue;
        }
        if (!a.startsWith("-")) out.push(a);
    }

    return out;
}

/** Add the plugin to the opencode config and hint at next steps. */
function cmdInstall(args: string[]): void {
    const path = resolveConfigPath(args.includes("--project"));
    const result = addPlugin(path, PLUGIN_NAME);

    console.log(
        result === "exists" ? `already installed in ${path}` : `installed ${PLUGIN_NAME} in ${path}`
    );
    if (!loadConfig().apiKey)
        console.log(`next: run \`${CMD} set-key <csk_…>\` or set CROSMOS_API_KEY`);
}

/** Remove the plugin from the opencode config. */
function cmdUninstall(args: string[]): void {
    const path = resolveConfigPath(args.includes("--project"));
    const result = removePlugin(path, PLUGIN_NAME);

    console.log(
        result === "removed" ? `removed ${PLUGIN_NAME} from ${path}` : `not present in ${path}`
    );
}

/** Persist the api key (and optional base url) to the shared credentials file. */
function cmdSetKey(args: string[]): void {
    const key = positionals(args)[0];
    if (!key) {
        console.error(`usage: ${CMD} set-key <csk_…> [--base-url <url>]`);
        process.exitCode = 1;
        return;
    }

    const baseUrl = flagValue(args, "--base-url");
    writeCredentials({ api_key: key, ...(baseUrl ? { base_url: baseUrl } : {}) });
    console.log(`saved key to ${credentialsPath()}`);
}

/** Report connectivity and the resolved memory space. */
async function cmdStatus(): Promise<void> {
    const config = loadConfig();
    const client = createClient(config);
    if (!client) {
        console.log(`crosmos: no api key. run \`${CMD} set-key <csk_…>\` or set CROSMOS_API_KEY.`);
        return;
    }

    try {
        await client.health.check();
        const spaceId = await resolveSpaceId(client, config);
        console.log(
            `crosmos: connected${spaceId ? `, space ${spaceId}` : " (no space resolved — set CROSMOS_SPACE_NAME)"}.`
        );
    } catch {
        console.log("crosmos: unreachable (check api key / base url).");
    }
}

/** Dispatch a CLI subcommand. */
async function main(): Promise<void> {
    const [cmd, ...args] = process.argv.slice(2);
    switch (cmd) {
        case "install":
            return cmdInstall(args);
        case "uninstall":
            return cmdUninstall(args);
        case "set-key":
            return cmdSetKey(args);
        case "status":
            return cmdStatus();
        default:
            console.log(HELP);
    }
}

main().catch((err) => {
    console.error(err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
});
