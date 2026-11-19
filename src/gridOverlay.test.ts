// SPDX-License-Identifier: Apache-2.0
import { describe, expect, it } from 'vitest';
import { Jimp } from 'jimp';
import { overlayGridOnPng, snapToGrid } from './gridOverlay.js';

describe('snapToGrid', () => {
    it('snaps to nearest step', () => {
        expect(snapToGrid(247, 353, 100)).toEqual({ x: 200, y: 400 });
        expect(snapToGrid(250, 350, 100)).toEqual({ x: 300, y: 400 });
    });

    it('clamps minimum step', () => {
        expect(snapToGrid(15, 15, 5)).toEqual({ x: 20, y: 20 });
    });
});

describe('overlayGridOnPng', () => {
    it('returns png buffer and grid metadata', async () => {
        const img = new Jimp({ width: 200, height: 150, color: 0x000000ff });
        const base = await img.getBuffer('image/png');
        const { buffer, grid } = await overlayGridOnPng(Buffer.from(base), {
            step: 50,
            showCursor: { x: 100, y: 75 }
        });
        expect(grid.step).toBe(50);
        expect(grid.origin).toEqual([0, 0]);
        expect(grid.cellIdFormat).toBe('battleship');
        expect(buffer.length).toBeGreaterThan(100);
        const readBack = await Jimp.read(buffer);
        expect(readBack.width).toBe(200);
        expect(readBack.height).toBe(150);
    });
});
