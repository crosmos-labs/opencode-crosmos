import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { applyEdits, modify, parse } from "jsonc-parser";

const FORMAT = { formattingOptions: { insertSpaces: true, tabSize: 2 } };

/** Outcome of a plugin-array mutation. */
export type PluginEdit = "added" | "exists" | "removed" | "absent";

/** Name of a plugin entry (string or `[name, options]` tuple). */
function entryName(entry: unknown): string | undefined {
    if (typeof entry === "string") return entry;
    if (Array.isArray(entry) && typeof entry[0] === "string") return entry[0];
    return undefined;
}

/** True if a plugin entry refers to `name`, ignoring any `@version` suffix. */
function isPlugin(entry: unknown, name: string): boolean {
    const n = entryName(entry);
    return !!n && (n === name || n.startsWith(`${name}@`));
}

/** Global opencode config directory (honors XDG_CONFIG_HOME). */
function globalDir(): string {
    return join(process.env.XDG_CONFIG_HOME ?? join(homedir(), ".config"), "opencode");
}

/** Config file to edit: project `./opencode.json`, or the global json/jsonc. */
export function resolveConfigPath(project: boolean): string {
    if (project) return join(process.cwd(), "opencode.json");
    const dir = globalDir();
    const jsonc = join(dir, "opencode.jsonc");
    return existsSync(jsonc) ? jsonc : join(dir, "opencode.json");
}

/** Read a config's raw text and its current plugin array (text "{}" if missing/empty). */
function load(path: string): { text: string; plugins: unknown[] } {
    const raw = existsSync(path) ? readFileSync(path, "utf8") : "";
    const text = raw.trim() ? raw : "{}";
    const parsed = parse(text) ?? {};

    return { text, plugins: Array.isArray(parsed.plugin) ? parsed.plugin : [] };
}

/** Write text back with a trailing newline, creating the parent directory. */
function save(path: string, text: string): void {
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, text.endsWith("\n") ? text : `${text}\n`);
}

/** Add `name` to the config plugin array, preserving comments and formatting. */
export function addPlugin(path: string, name: string): PluginEdit {
    const { text, plugins } = load(path);
    if (plugins.some((e) => isPlugin(e, name))) return "exists";

    const edits = plugins.length
        ? modify(text, ["plugin", plugins.length], name, { ...FORMAT, isArrayInsertion: true })
        : modify(text, ["plugin"], [name], FORMAT);
    save(path, applyEdits(text, edits));
    return "added";
}

/** Remove `name` from the config plugin array if present. */
export function removePlugin(path: string, name: string): PluginEdit {
    if (!existsSync(path)) return "absent";

    const { text, plugins } = load(path);
    const index = plugins.findIndex((e) => isPlugin(e, name));
    if (index < 0) return "absent";

    save(path, applyEdits(text, modify(text, ["plugin", index], undefined, FORMAT)));
    return "removed";
}
