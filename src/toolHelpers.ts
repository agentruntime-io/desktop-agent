import * as z from 'zod';
import { asStructured } from './toolSchemas.js';

export type StructuredErrorBody = {
    error: string;
    message: string;
    hint?: string;
    recoveryTools?: string[];
};

export function errText(msg: string) {
    return {
        content: [{ type: 'text' as const, text: msg }],
        isError: true as const
    };
}

export function structuredError(body: StructuredErrorBody) {
    return errText(JSON.stringify(body, null, 2));
}

export function errFromException(e: unknown) {
    return structuredError({
        error: 'internal',
        message: String(e),
        hint: 'Unexpected desktop automation error.',
        recoveryTools: ['desktop_get_screen_info', 'desktop_get_cursor']
    });
}

export function okToolOutput<S extends z.ZodType>(schema: S, data: unknown) {
    const structuredContent = asStructured(schema, data);
    return {
        content: [{ type: 'text' as const, text: JSON.stringify(structuredContent) }],
        structuredContent: structuredContent as Record<string, unknown>
    };
}

export function disabledError(): ReturnType<typeof structuredError> {
    return structuredError({
        error: 'disabled',
        message: 'Desktop automation is disabled.',
        hint: 'Set DESKTOP_AUTOMATION_ENABLED=1 in the MCP server env and restart Cursor.',
        recoveryTools: ['desktop_session_open']
    });
}

export function withSessionFields(
    data: Record<string, unknown>,
    sessionId: string,
    humanPaceWarning?: string | null
): Record<string, unknown> {
    const out: Record<string, unknown> = { ...data, desktopSessionId: sessionId };
    if (humanPaceWarning) out['humanPaceWarning'] = humanPaceWarning;
    return out;
}
