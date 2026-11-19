// SPDX-License-Identifier: Apache-2.0
import screenshot from 'screenshot-desktop';
import { Jimp } from 'jimp';
import { overlayGridOnPng, type GridMeta } from '../../gridOverlay.js';
import { user32 } from './ffi.js';
import { getScreenMetrics } from './input.js';

const GetSystemMetrics = user32.func('int __stdcall GetSystemMetrics(int nIndex)');

const SM_XVIRTUALSCREEN = 76;
const SM_YVIRTUALSCREEN = 77;
const SM_CXVIRTUALSCREEN = 78;
const SM_CYVIRTUALSCREEN = 79;

export type CaptureScreenOptions = {
    gridStep?: number;
    showCursor?: boolean;
    cursorPosition?: { x: number; y: number };
    region?: { left: number; top: number; width: number; height: number };
};

export function getVirtualScreenMetrics(): {
    left: number;
    top: number;
    width: number;
    height: number;
} {
    return {
        left: GetSystemMetrics(SM_XVIRTUALSCREEN),
        top: GetSystemMetrics(SM_YVIRTUALSCREEN),
        width: GetSystemMetrics(SM_CXVIRTUALSCREEN),
        height: GetSystemMetrics(SM_CYVIRTUALSCREEN)
    };
}

async function cropPng(
    pngBuffer: Buffer,
    region: { left: number; top: number; width: number; height: number }
): Promise<Buffer> {
    const image = await Jimp.read(pngBuffer);
    const x = Math.max(0, Math.round(region.left));
    const y = Math.max(0, Math.round(region.top));
    const w = Math.min(Math.round(region.width), image.width - x);
    const h = Math.min(Math.round(region.height), image.height - y);
    if (w <= 0 || h <= 0) throw new Error('Invalid screenshot region');
    image.crop({ x, y, w, h });
    return Buffer.from(await image.getBuffer('image/png'));
}

export async function captureScreen(options?: CaptureScreenOptions): Promise<{
    dataBase64: string;
    mimeType: string;
    width: number;
    height: number;
    grid?: GridMeta;
    cursor?: { x: number; y: number };
    region?: { left: number; top: number; width: number; height: number };
}> {
    const screen = getScreenMetrics();
    // screenshot-desktop runs a .bat that calls its helper .exe by bare name from the current directory. Hosts that set
    // NoDefaultCurrentDirectoryInExePath=1 (some agent harnesses do) make cmd.exe skip the cwd, so the capture fails with
    // "'screenCapture_*.exe' is not recognized". The child inherits process.env, so clear it for this process.
    delete process.env['NoDefaultCurrentDirectoryInExePath'];
    const buf = await screenshot({ format: 'png' });
    let outBuf = buf;
    let outWidth = screen.width;
    let outHeight = screen.height;
    let grid: GridMeta | undefined;
    let cursor: { x: number; y: number } | undefined;
    let regionOut = options?.region;

    if (regionOut) {
        outBuf = await cropPng(outBuf, regionOut);
        outWidth = Math.round(regionOut.width);
        outHeight = Math.round(regionOut.height);
        if (options?.showCursor && options?.cursorPosition) {
            cursor = {
                x: options.cursorPosition.x - regionOut.left,
                y: options.cursorPosition.y - regionOut.top
            };
        }
    }

    const step = options?.gridStep;
    if (step != null && step > 0) {
        if (!cursor && options?.showCursor && options?.cursorPosition) {
            cursor = regionOut
                ? {
                      x: options.cursorPosition.x - regionOut.left,
                      y: options.cursorPosition.y - regionOut.top
                  }
                : options.cursorPosition;
        } else if (!cursor && options?.showCursor) {
            cursor = options.cursorPosition;
        }
        const overlaid = await overlayGridOnPng(outBuf, {
            step,
            showCursor: options?.showCursor && cursor ? cursor : undefined
        });
        outBuf = overlaid.buffer;
        grid = overlaid.grid;
        if (grid && regionOut) {
            grid = { ...grid, origin: [regionOut.left, regionOut.top] };
        }
    }

    return {
        dataBase64: outBuf.toString('base64'),
        mimeType: 'image/png',
        width: outWidth,
        height: outHeight,
        grid,
        cursor,
        region: regionOut
    };
}

export { getScreenMetrics };
