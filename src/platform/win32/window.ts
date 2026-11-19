// SPDX-License-Identifier: Apache-2.0
import koffi from 'koffi';
import { POINT, RECT, user32 } from './ffi.js';
import { windowDesktop } from './virtualDesktop.js';

const SW_RESTORE = 9;

const WNDENUMPROC = koffi.proto('bool __stdcall WNDENUMPROC(intptr_t hWnd, intptr_t lParam)');

const EnumWindows = user32.func('bool __stdcall EnumWindows(WNDENUMPROC *lpEnumFunc, intptr_t lParam)');
const IsWindowVisible = user32.func('bool __stdcall IsWindowVisible(intptr_t hWnd)');
const GetWindowTextLengthW = user32.func('int __stdcall GetWindowTextLengthW(intptr_t hWnd)');
const GetWindowTextW = user32.func('int __stdcall GetWindowTextW(intptr_t hWnd, str16 buf, int maxCount)');
const SetForegroundWindow = user32.func('bool __stdcall SetForegroundWindow(intptr_t hWnd)');
const IsIconic = user32.func('bool __stdcall IsIconic(intptr_t hWnd)');
const ShowWindow = user32.func('bool __stdcall ShowWindow(intptr_t hWnd, int nCmdShow)');
const GetForegroundWindow = user32.func('intptr_t __stdcall GetForegroundWindow()');
const GetWindowRect = user32.func('bool __stdcall GetWindowRect(intptr_t hWnd, _Out_ RECT *lpRect)');
const WINDOWPLACEMENT = koffi.struct('DA_WINDOWPLACEMENT', {
    length: 'uint32',
    flags: 'uint32',
    showCmd: 'uint32',
    ptMinPosition: POINT,
    ptMaxPosition: POINT,
    rcNormalPosition: RECT
});
const GetWindowPlacement = user32.func('bool __stdcall GetWindowPlacement(intptr_t hWnd, _Inout_ DA_WINDOWPLACEMENT *lpwndpl)');
const GetClientRect = user32.func('bool __stdcall GetClientRect(intptr_t hWnd, _Out_ RECT *lpRect)');
const ClientToScreen = user32.func('bool __stdcall ClientToScreen(intptr_t hWnd, _Inout_ POINT *lpPoint)');
const GetWindowThreadProcessId = user32.func(
    'uint32 __stdcall GetWindowThreadProcessId(intptr_t hWnd, uint32 *lpdwProcessId)'
);
const AttachThreadInput = user32.func(
    'bool __stdcall AttachThreadInput(uint32 idAttach, uint32 idAttachTo, bool fAttach)'
);

export type WindowInfo = {
    hwnd: number;
    title: string;
    windowRect: { left: number; top: number; width: number; height: number };
    isForeground: boolean;
    isMinimized: boolean;
    /** Virtual desktop GUID (differs per desktop); absent if the API is unavailable. */
    desktopId?: string;
    /** False when the window lives on another virtual desktop (input there needs a desktop switch). */
    onCurrentDesktop?: boolean;
};

function readWindowTitle(hwnd: number): string {
    const len = GetWindowTextLengthW(hwnd);
    if (len <= 0) return '';
    const buf = Buffer.alloc((len + 1) * 2);
    GetWindowTextW(hwnd, buf, len + 1);
    return buf.toString('utf16le').replace(/\0/g, '');
}

function findWindowByTitleContains(needle: string): { hwnd: number; title: string } | null {
    const lower = needle.toLowerCase();
    let found: { hwnd: number; title: string } | null = null;

    const callback = (hwnd: number, _lParam: number): boolean => {
        if (found !== null) return false;
        if (!IsWindowVisible(hwnd)) return true;
        const title = readWindowTitle(hwnd);
        if (!title) return true;
        if (title.toLowerCase().includes(lower)) {
            found = { hwnd, title };
            return false;
        }
        return true;
    };

    EnumWindows(callback, 0);
    return found;
}

function titleMatches(title: string | null, needle: string): boolean {
    if (!title) return false;
    return title.toLowerCase().includes(needle.toLowerCase());
}

function rectFromWin32(r: { left: number; top: number; right: number; bottom: number }) {
    return {
        left: r.left,
        top: r.top,
        width: r.right - r.left,
        height: r.bottom - r.top
    };
}

function readRestoredRect(hwnd: number): { left: number; top: number; width: number; height: number } | null {
    const wp = {
        length: 44,
        flags: 0,
        showCmd: 0,
        ptMinPosition: { x: 0, y: 0 },
        ptMaxPosition: { x: 0, y: 0 },
        rcNormalPosition: { left: 0, top: 0, right: 0, bottom: 0 }
    };
    if (!GetWindowPlacement(hwnd, wp)) return null;
    return rectFromWin32(wp.rcNormalPosition);
}

function readWindowRect(hwnd: number): { left: number; top: number; width: number; height: number } | null {
    const winRect = { left: 0, top: 0, right: 0, bottom: 0 };
    if (!GetWindowRect(hwnd, winRect)) return null;
    return rectFromWin32(winRect);
}

/** Force foreground using AttachThreadInput when Windows blocks SetForegroundWindow. */
function forceForeground(hwnd: number): void {
    const foregroundHwnd = GetForegroundWindow();
    if (foregroundHwnd === hwnd) return;

    const fgThread = GetWindowThreadProcessId(foregroundHwnd, null);
    const targetThread = GetWindowThreadProcessId(hwnd, null);
    const attached = fgThread !== targetThread && AttachThreadInput(fgThread, targetThread, true);
    SetForegroundWindow(hwnd);
    if (attached) AttachThreadInput(fgThread, targetThread, false);
}

/** List visible top-level windows with title and bounds. */
export function listVisibleWindows(titleContains?: string): WindowInfo[] {
    const needle = titleContains?.trim().toLowerCase();
    const foregroundHwnd = GetForegroundWindow();
    const results: WindowInfo[] = [];

    const callback = (hwnd: number, _lParam: number): boolean => {
        if (!IsWindowVisible(hwnd)) return true;
        const title = readWindowTitle(hwnd);
        if (!title) return true;
        if (needle && !title.toLowerCase().includes(needle)) return true;
        const minimized = IsIconic(hwnd);
        // A minimised window's GetWindowRect is a taskbar stub (-32000); report the size it restores to instead.
        const windowRect = minimized ? readRestoredRect(hwnd) : readWindowRect(hwnd);
        if (!windowRect || windowRect.width < 50 || windowRect.height < 50) return true;
        results.push({
            hwnd,
            title,
            windowRect,
            isForeground: hwnd === foregroundHwnd,
            isMinimized: minimized,
            ...windowDesktop(hwnd)
        });
        return true;
    };

    EnumWindows(callback, 0);
    results.sort((a, b) => {
        if (a.isForeground !== b.isForeground) return a.isForeground ? -1 : 1;
        return a.title.localeCompare(b.title);
    });
    return results;
}

/** Win32 outer window bounds + client-area origin in screen pixels. */
export function getWindowClientScreenRect(titleContains?: string): {
    found: boolean;
    windowTitle?: string;
    windowRect?: { left: number; top: number; width: number; height: number };
    clientRect?: { left: number; top: number; width: number; height: number };
    clientScreenX?: number;
    clientScreenY?: number;
} {
    const needle = titleContains?.trim();
    let hwnd = GetForegroundWindow();
    let title = readWindowTitle(hwnd);

    if (needle && !titleMatches(title, needle)) {
        const match = findWindowByTitleContains(needle);
        if (!match) {
            return { found: false };
        }
        hwnd = match.hwnd;
        title = match.title;
    }

    const winRect = { left: 0, top: 0, right: 0, bottom: 0 };
    const clientRect = { left: 0, top: 0, right: 0, bottom: 0 };
    const origin = { x: 0, y: 0 };

    if (!GetWindowRect(hwnd, winRect) || !GetClientRect(hwnd, clientRect) || !ClientToScreen(hwnd, origin)) {
        return { found: false, windowTitle: title || undefined };
    }

    return {
        found: true,
        windowTitle: title || undefined,
        windowRect: rectFromWin32(winRect),
        clientRect: rectFromWin32(clientRect),
        clientScreenX: origin.x,
        clientScreenY: origin.y
    };
}

/** Bring a window to foreground without changing maximize/restore size. */
export async function focusWindowByTitle(titleContains: string): Promise<{
    focused: boolean;
    windowTitle?: string;
    alreadyFocused?: boolean;
}> {
    const needle = titleContains.trim();
    if (!needle) return { focused: false };

    const foregroundHwnd = GetForegroundWindow();
    const activeTitle = readWindowTitle(foregroundHwnd);
    if (titleMatches(activeTitle, needle)) {
        return { focused: true, windowTitle: activeTitle, alreadyFocused: true };
    }

    const match = findWindowByTitleContains(needle);
    if (!match) return { focused: false };

    if (IsIconic(match.hwnd)) {
        ShowWindow(match.hwnd, SW_RESTORE);
    }
    forceForeground(match.hwnd);

    return { focused: true, windowTitle: match.title };
}

export async function getActiveWindowTitle(): Promise<string | null> {
    const hwnd = GetForegroundWindow();
    const title = readWindowTitle(hwnd);
    return title || null;
}

const SW_SHOWNOACTIVATE = 4;
const SW_SHOWMINNOACTIVE = 7;

/** First visible top-level window whose title contains `needle` (case-insensitive). */
export function findWindowHandle(needle: string): { hwnd: number; title: string } | null {
    const n = needle.trim();
    return n ? findWindowByTitleContains(n) : null;
}

export function isMinimized(hwnd: number): boolean {
    return IsIconic(hwnd);
}

export function getWindowBounds(hwnd: number): { left: number; top: number; width: number; height: number } | null {
    return readWindowRect(hwnd);
}

/** Restore a minimised window at its last size without activating it. */
export function showWindowNoActivate(hwnd: number): void {
    ShowWindow(hwnd, SW_SHOWNOACTIVATE);
}

/** Minimise without changing the foreground window. */
export function minimizeNoActivate(hwnd: number): void {
    ShowWindow(hwnd, SW_SHOWMINNOACTIVE);
}

const SW_MINIMIZE = 6;

/** Minimise (may take focus on some systems); used only as a fallback when the no-activate minimise did not stick. */
export function minimizeWindow(hwnd: number): void {
    ShowWindow(hwnd, SW_MINIMIZE);
}
