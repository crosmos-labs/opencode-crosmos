import type { Part, UserMessage } from "@opencode-ai/sdk";
import { claimInjection } from "../lib/sessions";

/** One-time, session-start instruction pointing the agent at crosmos memory. */
function sessionDirective(project: string): string {
    const name = project || "this project";
    return [
        `You have persistent project memory for "${name}" via the crosmos_recall and crosmos_save tools.`,
        "Before substantial work, call crosmos_recall once to load this project's conventions, decisions,",
        "and the user's coding preferences, so you have prior context.",
        "Throughout the session, call crosmos_recall before answering anything that may depend on past work,",
        "preferences, or decisions, and call crosmos_save when a durable, user-specific fact surfaces.",
        "Skip both for self-contained, generic questions.",
    ].join(" ");
}

/**
 * On the first message of a session, append the one-time directive as a synthetic part.
 * Synchronous and side-effect-free beyond the push — no git, no network, never blocks the turn.
 */
export function injectSessionDirective(
    input: { sessionID: string; messageID?: string },
    output: { message: UserMessage; parts: Part[] },
    project: string
): void {
    if (!claimInjection(input.sessionID)) return;

    output.parts.push({
        id: `prt_crosmos-${output.message.id}`,
        sessionID: input.sessionID,
        messageID: input.messageID ?? output.message.id,
        type: "text",
        text: sessionDirective(project),
        synthetic: true,
    });
}
