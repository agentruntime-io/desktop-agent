// SPDX-License-Identifier: Apache-2.0
import koffi from 'koffi';
import { Jimp } from 'jimp';
import { bgraToRgba, isBlankRgba } from '../../pixels.js';
import { WindowCaptureError } from '../../windowErrors.js';
import { user32 } from './ffi.js';
import {
    findWindowHandle,
    getWindowBounds,
    isMinimized,
    minimizeNoActivate,
    minimizeWindow,
    showWindowNoActivate
} from './window.js';

const gdi32 = koffi.load('gdi32.dll');

const BITMAPINFOHEADER = koffi.struct('DA_BITMAPINFOHEADER', {
    biSize: 'uint32',
    biWidth: 'int32',
    biHeight: 'int32',
    biPlanes: 'uint16',
    biBitCount: 'uint16',
    biCompression: 'uint32',
    biSizeImage: 'uint32',
    biXPelsPerMeter: 'int32',
    biYPelsPerMeter: 'int32',
    biClrUsed: 'uint32',
    biClrImportant: 'uint32'
});
const BITMAPINFO = koffi.struct('DA_BITMAPINFO', { bmiHeader: BITMAPINFOHEADER, bmiColors: 'uint32' });

const GetDC = user32.func('intptr_t __stdcall GetDC(intptr_t hWnd)');
const ReleaseDC = user32.func('int __stdcall ReleaseDC(intptr_t hWnd, intptr_t hDC)');
const PrintWindow = user32.func('bool __stdcall PrintWindow(intptr_t hWnd, intptr_t hdcBlt, uint32 nFlags)');
const CreateCompatibleDC = gdi32.func('intptr_t __stdcall CreateCompatibleDC(intptr_t hdc)');
const CreateCompatibleBitmap = gdi32.func('intptr_t __stdcall CreateCompatibleBitmap(intptr_t hdc, int cx, int cy)');
const SelectObject = gdi32.func('intptr_t __stdcall SelectObject(intptr_t hdc, intptr_t h)');
const DeleteObject = gdi32.func('bool __stdcall DeleteObject(intptr_t ho)');
const DeleteDC = gdi32.func('bool __stdcall DeleteDC(intptr_t hdc)');
const GetDIBits = gdi32.func(
    'int __stdcall GetDIBits(intptr_t hdc, intptr_t hbm, uint32 start, uint32 cLines, void *lpvBits, _Inout_ DA_BITMAPINFO *lpbmi, uint32 usage)'
);

const PW_RENDERFULLCONTENT = 2;
const sleep = (ms: number): Promise<void> => new Promise((r) => setTimeout(r, ms));

export type WindowCaptureResult = {
    dataBase64: string;
    mimeType: string;
    width: number;
    height: number;
    window: { hwnd: number; title: string; windowRect: { left: number; top: number; width: number; height: number }; wasMinimized: boolean };
};

/** Render one window to PNG with PrintWindow: works for covered windows; minimised ones need restoreIfMinimized. */
export async function captureWindow(
    titleContains: string,
    options?: { restoreIfMinimized?: boolean }
): Promise<WindowCaptureResult> {
    const match = findWindowHandle(titleContains);
    if (!match) throw new WindowCaptureError(
            'window_not_found',
            `No visible window title contains "${titleContains}".`,
            'Call desktop_list_windows to see window titles (windows on other virtual desktops are not listed).'
        );
    const wasMinimized = isMinimized(match.hwnd);
    if (wasMinimized && !options?.restoreIfMinimized) {
        throw new WindowCaptureError(
            'window_minimized',
            `Window "${match.title}" is minimised, and Windows does not render minimised windows.`,
            'Pass restoreIfMinimized: true to restore it without focus, capture, and minimise it again.'
        );
    }
    if (wasMinimized) {
        showWindowNoActivate(match.hwnd);
        await sleep(400);
    }
    try {
        const rect = getWindowBounds(match.hwnd);
        if (!rect || rect.width <= 0 || rect.height <= 0) throw new Error('Window has no drawable area');
        const { width, height } = rect;
        const screenDc = GetDC(0);
        const memDc = CreateCompatibleDC(screenDc);
        const bmp = CreateCompatibleBitmap(screenDc, width, height);
        const old = SelectObject(memDc, bmp);
        try {
            if (!PrintWindow(match.hwnd, memDc, PW_RENDERFULLCONTENT)) throw new WindowCaptureError('capture_failed', 'PrintWindow failed for this window.', 'Fall back to desktop_screenshot of the screen region (window must be visible).');
            const bi = {
                bmiHeader: {
                    biSize: 40,
                    biWidth: width,
                    biHeight: -height, // top-down
                    biPlanes: 1,
                    biBitCount: 32,
                    biCompression: 0,
                    biSizeImage: 0,
                    biXPelsPerMeter: 0,
                    biYPelsPerMeter: 0,
                    biClrUsed: 0,
                    biClrImportant: 0
                },
                bmiColors: 0
            };
            const bits = Buffer.alloc(width * height * 4);
            if (GetDIBits(memDc, bmp, 0, height, bits, bi, 0) === 0) throw new WindowCaptureError('capture_failed', 'GetDIBits failed.', 'Retry, or fall back to a screen-region desktop_screenshot.');
            const rgba = bgraToRgba(bits);
            if (isBlankRgba(rgba)) {
                throw new WindowCaptureError('window_blank', 'Window rendered blank (protected, GPU-only or not yet painted content).', 'Bring it on screen (desktop_focus_window) and use a screen-region desktop_screenshot instead.');
            }
            const img = new Jimp({ width, height, data: rgba });
            const png = Buffer.from(await img.getBuffer('image/png'));
            const front = getWindowBounds(match.hwnd);
            return {
                dataBase64: png.toString('base64'),
                mimeType: 'image/png',
                width,
                height,
                window: { hwnd: match.hwnd, title: match.title, windowRect: front ?? rect, wasMinimized }
            };
        } finally {
            SelectObject(memDc, old);
            DeleteObject(bmp);
            DeleteDC(memDc);
            ReleaseDC(0, screenDc);
        }
    } finally {
        if (wasMinimized) {
            minimizeNoActivate(match.hwnd);
            await sleep(200);
            // The no-activate minimise occasionally does not stick; verify and fall back to a plain minimise.
            if (!isMinimized(match.hwnd)) {
                minimizeWindow(match.hwnd);
                await sleep(200);
            }
        }
    }
}
