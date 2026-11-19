// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import {
    createHumanPaceState,
    humanLikeEnabled,
    humanPaceRapidHint,
    isHumanActTool,
    waitBeforeHumanAct
} from './humanLike.js';

describe('humanLike', () => {
    it('isHumanActTool identifies mutating desktop tools', () => {
        expect(isHumanActTool('desktop_click')).toBe(true);
        expect(isHumanActTool('desktop_get_cursor')).toBe(false);
    });

    it('humanPaceRapidHint fires after 3 acts', () => {
        const state = createHumanPaceState();
        state.recentActMs = [1000, 1100, 1200];
        process.env['DESKTOP_AUTOMATION_HUMAN_LIKE'] = '1';
        expect(humanLikeEnabled()).toBe(true);
        expect(humanPaceRapidHint(state)).toMatch(/3\+ desktop act tools/);
        delete process.env['DESKTOP_AUTOMATION_HUMAN_LIKE'];
    });

    it('waitBeforeHumanAct returns 0 when human-like off', async () => {
        delete process.env['DESKTOP_AUTOMATION_HUMAN_LIKE'];
        const state = createHumanPaceState();
        const waited = await waitBeforeHumanAct(state);
        expect(waited).toBe(0);
    });
});
