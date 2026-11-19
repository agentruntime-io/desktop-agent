// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { bgraToRgba, isBlankRgba } from './pixels.js';

describe('pixels', () => {
    it('swaps B and R and forces alpha', () => {
        const out = bgraToRgba(Buffer.from([1, 2, 3, 0, 10, 20, 30, 0]));
        expect([...out]).toEqual([3, 2, 1, 255, 30, 20, 10, 255]);
    });
    it('detects blank vs non-blank images', () => {
        expect(isBlankRgba(Buffer.alloc(400, 0))).toBe(true);
        const img = Buffer.alloc(400, 255);
        img[4 * 50] = 0;
        expect(isBlankRgba(img)).toBe(false);
    });
});
