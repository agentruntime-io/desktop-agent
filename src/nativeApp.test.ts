// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { isHumanActTool } from './humanLike.js';

describe('native app act tools', () => {
    it('includes drag and clipboard tools', () => {
        expect(isHumanActTool('desktop_drag')).toBe(true);
        expect(isHumanActTool('desktop_clipboard_paste')).toBe(true);
        expect(isHumanActTool('desktop_list_windows')).toBe(false);
        expect(isHumanActTool('desktop_wait_for')).toBe(false);
    });
});
