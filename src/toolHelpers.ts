// SPDX-License-Identifier: Apache-2.0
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

/** Validation failure: structured error with a hint, same shape as every other desktop_* error. */
export function invalidArg(message: string, hint: string) {
    return structuredError({
        error: 'invalid_argument',
        message,
        hint,
        recoveryTools: ['desktop_get_screen_info']
    });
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

const OMITTED = '<omitted: returned as MCP image content block>';

type ContentBlock = { type: 'text'; text: string } | { type: 'image'; data: string; mimeType: string };

/** Find a screenshot payload either at the top level or under `screenshot`. */
function findImage(s: Record<string, unknown> | undefined): { data: string; mimeType: string } | null {
    if (!s) return null;
    const candidates = [s, s['screenshot'] as Record<string, unknown> | undefined];
    for (const c of candidates) {
        if (c && typeof c['dataBase64'] === 'string' && (c['dataBase64'] as string).length > 0) {
            return { data: c['dataBase64'] as string, mimeType: String(c['mimeType'] ?? 'image/png') };
        }
    }
    return null;
}

/**
 * Screenshots: return a real MCP image content block so vision clients can see the picture, and keep the
 * text block small (base64 replaced by a marker). structuredContent is untouched and still carries
 * dataBase64 for programmatic consumers and session logs. The text block stays first (content[0]) because
 * the runtime reads it.
 */
export function withImageBlock<T extends { content: Array<{ type: 'text'; text: string }>; structuredContent?: Record<string, unknown>; isError?: true }>(
    result: T
): Omit<T, 'content'> & { content: ContentBlock[] } {
    const image = result.isError ? null : findImage(result.structuredContent);
    if (!image) return result as Omit<T, 'content'> & { content: ContentBlock[] };
    const text = (result.content[0]?.text ?? '').split(image.data).join(OMITTED);
    return { ...result, content: [{ type: 'text', text }, { type: 'image', data: image.data, mimeType: image.mimeType }] };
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
