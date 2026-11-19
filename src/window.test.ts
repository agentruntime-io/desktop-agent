// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';

/** Mirrors title matching in win32/window.ts (pure logic). */
function titleMatches(title: string | null, needle: string): boolean {
    if (!title) return false;
    return title.toLowerCase().includes(needle.toLowerCase());
}

describe('focus window title matching', () => {
    it('matches Cursor in electron title', () => {
        expect(titleMatches('mcp.json - browser_automation - Cursor', 'cursor')).toBe(true);
    });

    it('rejects empty title', () => {
        expect(titleMatches('', 'cursor')).toBe(false);
        expect(titleMatches(null, 'cursor')).toBe(false);
    });
});
