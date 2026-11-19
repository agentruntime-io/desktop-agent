// SPDX-License-Identifier: Apache-2.0
import { columnIndexToLetters } from './gridCells.js';
import { Jimp, loadFont } from 'jimp';
import { SANS_8_WHITE } from 'jimp/fonts';

export type GridMeta = {
    step: number;
    origin: [number, number];
    labeledEvery: number;
    cellIdFormat: 'battleship';
};

export type GridOverlayOptions = {
    step: number;
    showCursor?: { x: number; y: number };
    labeledEvery?: number;
};

const GRID_RGBA = 0x888888aa;
const CURSOR_RGBA = 0xff3333ff;

/** Snap a screen coordinate to the nearest grid intersection. */
export function snapToGrid(x: number, y: number, step: number): { x: number; y: number } {
    const s = Math.max(10, step);
    return {
        x: Math.round(x / s) * s,
        y: Math.round(y / s) * s
    };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function drawHLine(image: any, y: number, color: number): void {
    const w = image.width as number;
    const yy = Math.max(0, Math.min(image.height - 1, y));
    for (let x = 0; x < w; x++) {
        image.setPixelColor(color, x, yy);
    }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function drawVLine(image: any, x: number, color: number): void {
    const h = image.height as number;
    const xx = Math.max(0, Math.min(image.width - 1, x));
    for (let y = 0; y < h; y++) {
        image.setPixelColor(color, xx, y);
    }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function drawCrosshair(image: any, cx: number, cy: number, arm: number, color: number): void {
    const w = image.width as number;
    const h = image.height as number;
    const x0 = Math.max(0, cx - arm);
    const x1 = Math.min(w - 1, cx + arm);
    const y0 = Math.max(0, cy - arm);
    const y1 = Math.min(h - 1, cy + arm);
    for (let x = x0; x <= x1; x++) {
        image.setPixelColor(color, x, Math.round(cy));
    }
    for (let y = y0; y <= y1; y++) {
        image.setPixelColor(color, Math.round(cx), y);
    }
}

/**
 * Draws a labeled grid on a screenshot for deterministic click targeting.
 * Agent reads labels + returns numeric screen coords (or grid step multiples).
 */
export async function overlayGridOnPng(
    pngBuffer: Buffer,
    options: GridOverlayOptions
): Promise<{ buffer: Buffer; grid: GridMeta }> {
    const step = Math.max(10, Math.min(500, Math.round(options.step)));
    const labeledEvery = options.labeledEvery ?? step;
    const image = await Jimp.read(pngBuffer);
    const w = image.width;
    const h = image.height;

    for (let x = 0; x < w; x += step) {
        drawVLine(image, x, GRID_RGBA);
    }
    for (let y = 0; y < h; y += step) {
        drawHLine(image, y, GRID_RGBA);
    }

    let font: Awaited<ReturnType<typeof loadFont>> | null = null;
    try {
        font = await loadFont(SANS_8_WHITE);
    } catch {
        font = null;
    }

    if (font) {
        for (let col = 0; col * step < w; col++) {
            const x = col * step;
            const label = columnIndexToLetters(col);
            image.print({ font, x: x + Math.max(2, step / 2 - 4), y: 2, text: label });
        }
        for (let row = 1; (row - 1) * step < h; row++) {
            const y = (row - 1) * step;
            image.print({ font, x: 2, y: y + Math.max(2, step / 2 - 4), text: String(row) });
        }
        for (let x = 0; x < w; x += labeledEvery) {
            image.print({ font, x: x + 2, y: Math.min(h - 12, 14), text: String(x) });
        }
        for (let y = labeledEvery; y < h; y += labeledEvery) {
            image.print({ font, x: Math.min(w - 40, w - 36), y: y + 2, text: String(y) });
        }
    }

    if (options.showCursor) {
        const { x, y } = options.showCursor;
        drawCrosshair(image, x, y, 12, CURSOR_RGBA);
        if (font) {
            image.print({
                font,
                x: Math.min(w - 80, Math.max(0, x + 14)),
                y: Math.min(h - 14, Math.max(0, y + 14)),
                text: `${Math.round(x)},${Math.round(y)}`
            });
        }
    }

    const outBuf = await image.getBuffer('image/png');
    return {
        buffer: Buffer.from(outBuf),
        grid: { step, origin: [0, 0], labeledEvery, cellIdFormat: 'battleship' }
    };
}
