// SPDX-License-Identifier: Apache-2.0
import { isWindows } from '../config.js';
import type { MouseButton } from './win32/input.js';
import type { WindowInfo } from './win32/window.js';

export type DesktopPlatform = {
    platform: string;
    getCursorPosition: () => { x: number; y: number };
    moveMouse: (x: number, y: number) => Promise<void>;
    clickAt: (
        x: number,
        y: number,
        button?: MouseButton,
        doubleClick?: boolean
    ) => Promise<void>;
    dragAt: (
        fromX: number,
        fromY: number,
        toX: number,
        toY: number,
        button?: MouseButton
    ) => Promise<void>;
    scrollAt: (x: number, y: number, deltaY: number, deltaX?: number) => Promise<void>;
    typeText: (text: string) => Promise<{ length: number; durationMs: number }>;
    pressKeyCombo: (combo: string) => Promise<void>;
    getScreenMetrics: () => { width: number; height: number; platform: string };
    getVirtualScreenMetrics: () => { left: number; top: number; width: number; height: number };
    captureScreen: (options?: {
        gridStep?: number;
        showCursor?: boolean;
        cursorPosition?: { x: number; y: number };
        region?: { left: number; top: number; width: number; height: number };
    }) => Promise<{
        dataBase64: string;
        mimeType: string;
        width: number;
        height: number;
        grid?: { step: number; origin: [number, number]; labeledEvery: number; cellIdFormat: 'battleship' };
        cursor?: { x: number; y: number };
        region?: { left: number; top: number; width: number; height: number };
    }>;
    captureWindow: (
        titleContains: string,
        options?: { restoreIfMinimized?: boolean }
    ) => Promise<{
        dataBase64: string;
        mimeType: string;
        width: number;
        height: number;
        window: {
            hwnd: number;
            title: string;
            windowRect: { left: number; top: number; width: number; height: number };
            wasMinimized: boolean;
        };
    }>;
    focusWindowByTitle: (titleContains: string) => Promise<{ focused: boolean; windowTitle?: string }>;
    getActiveWindowTitle: () => Promise<string | null>;
    listWindows: (titleContains?: string) => WindowInfo[];
    getWindowClientScreenRect: (titleContains?: string) => {
        found: boolean;
        windowTitle?: string;
        windowRect?: { left: number; top: number; width: number; height: number };
        clientRect?: { left: number; top: number; width: number; height: number };
        clientScreenX?: number;
        clientScreenY?: number;
    };
    setClipboardText: (text: string) => void;
    getClipboardText: () => string;
    pasteClipboard: () => Promise<void>;
};

function unsupported(): never {
    throw new Error(
        `Desktop automation is only implemented for Windows (win32). Current platform: ${process.platform}`
    );
}

const stub: DesktopPlatform = {
    platform: process.platform,
    getCursorPosition: unsupported,
    moveMouse: unsupported,
    clickAt: unsupported,
    dragAt: unsupported,
    scrollAt: unsupported,
    typeText: unsupported,
    pressKeyCombo: unsupported,
    getScreenMetrics: unsupported,
    getVirtualScreenMetrics: unsupported,
    captureScreen: unsupported,
    captureWindow: unsupported,
    focusWindowByTitle: unsupported,
    getActiveWindowTitle: unsupported,
    listWindows: unsupported,
    getWindowClientScreenRect: unsupported,
    setClipboardText: unsupported,
    getClipboardText: unsupported,
    pasteClipboard: unsupported
};

let cached: DesktopPlatform | null = null;

export async function loadPlatform(): Promise<DesktopPlatform> {
    if (cached) return cached;
    if (isWindows()) {
        const input = await import('./win32/input.js');
        const screen = await import('./win32/screen.js');
        const window = await import('./win32/window.js');
        const clipboard = await import('./win32/clipboard.js');
        cached = {
            platform: 'win32',
            getCursorPosition: input.getCursorPosition,
            moveMouse: input.moveMouse,
            clickAt: input.clickAt,
            dragAt: input.dragAt,
            scrollAt: input.scrollAt,
            typeText: input.typeText,
            pressKeyCombo: input.pressKeyCombo,
            getScreenMetrics: input.getScreenMetrics,
            getVirtualScreenMetrics: screen.getVirtualScreenMetrics,
            captureScreen: screen.captureScreen,
            captureWindow: (await import('./win32/windowCapture.js')).captureWindow,
            focusWindowByTitle: window.focusWindowByTitle,
            getActiveWindowTitle: window.getActiveWindowTitle,
            listWindows: window.listVisibleWindows,
            getWindowClientScreenRect: window.getWindowClientScreenRect,
            setClipboardText: clipboard.setClipboardText,
            getClipboardText: clipboard.getClipboardText,
            pasteClipboard: async () => {
                await input.pressKeyCombo('ctrl+v');
            }
        };
        return cached;
    }
    cached = stub;
    return cached;
}
