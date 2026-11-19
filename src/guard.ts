// SPDX-License-Identifier: Apache-2.0
/** Tools that send real keyboard/mouse input to whatever window is in front (checked against the blocklist). */
export const INPUT_TOOLS = new Set([
    'desktop_click',
    'desktop_drag',
    'desktop_scroll',
    'desktop_type_text',
    'desktop_press_key',
    'desktop_clipboard_paste'
]);

export const BLOCKED_TITLES_ENV = 'DESKTOP_AUTOMATION_BLOCKED_TITLES';

/** Parse a comma- or semicolon-separated list of title substrings (case-insensitive, blanks dropped). */
export function parseBlockedTitles(raw: string | undefined): string[] {
    return (raw ?? '')
        .split(/[;,]/)
        .map((s) => s.trim().toLowerCase())
        .filter((s) => s.length > 0);
}

/** The blocklist entry that matches the foreground window title, or null. */
export function matchBlockedTitle(title: string | null | undefined, blocked: string[]): string | null {
    if (!title || blocked.length === 0) return null;
    const t = title.toLowerCase();
    return blocked.find((b) => t.includes(b)) ?? null;
}
