const SECRET_PATTERNS: RegExp[] = [
    /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
    /\bBearer\s+[A-Za-z0-9._~+/=-]{20,}/gi,
    /\b(?:csk|sk|pk)_[A-Za-z0-9._-]{16,}\b/g,
    /\b[A-Za-z0-9._%+-]+:[A-Za-z0-9._~+/=-]{20,}@/g,
    /\b[A-Z0-9_]*(?:API[_-]?KEY|TOKEN|SECRET|PASSWORD|PASSWD)[A-Z0-9_]*\s*[:=]\s*["']?[^"'\s]{8,}["']?/gi,
];

const PRIVATE_BLOCK = /<private>[\s\S]*?<\/private>/gi;

/** Remove <private>…</private> spans entirely (capture opt-out). */
export function stripPrivate(text: string): string {
    return text.replace(PRIVATE_BLOCK, "");
}

/** Mask known secret shapes (keys, tokens, passwords) with a placeholder. */
export function redactSecrets(text: string): string {
    let out = text;
    for (const re of SECRET_PATTERNS) out = out.replace(re, "[REDACTED_SECRET]");

    return out;
}

/** Strip private spans then mask secrets — applied before any ingest. */
export function sanitize(text: string): string {
    return redactSecrets(stripPrivate(text));
}
