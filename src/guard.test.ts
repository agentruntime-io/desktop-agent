// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { INPUT_TOOLS, matchBlockedTitle, parseBlockedTitles } from './guard.js';

describe('guard', () => {
    it('parses comma/semicolon lists, lower-cased, blanks dropped', () => {
        expect(parseBlockedTitles(' KeePass, Bitwarden ;; Password ')).toEqual(['keepass', 'bitwarden', 'password']);
        expect(parseBlockedTitles(undefined)).toEqual([]);
        expect(parseBlockedTitles('')).toEqual([]);
    });
    it('matches by case-insensitive substring', () => {
        const b = parseBlockedTitles('keepass,bank');
        expect(matchBlockedTitle('MyVault - KeePass', b)).toBe('keepass');
        expect(matchBlockedTitle('Notepad', b)).toBeNull();
        expect(matchBlockedTitle(null, b)).toBeNull();
        expect(matchBlockedTitle('anything', [])).toBeNull();
    });
    it('guards the tools that send input, not pure reads', () => {
        for (const t of ['desktop_click', 'desktop_type_text', 'desktop_press_key', 'desktop_clipboard_paste']) {
            expect(INPUT_TOOLS.has(t)).toBe(true);
        }
        expect(INPUT_TOOLS.has('desktop_screenshot')).toBe(false);
    });
});
