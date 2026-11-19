// SPDX-License-Identifier: Apache-2.0
import koffi from 'koffi';
import { humanMoveSteps, humanTypeDelayMs, sleep } from '../../humanLike.js';
import { POINT, user32 } from './ffi.js';

const INPUT_MOUSE = 0;
const INPUT_KEYBOARD = 1;

const MOUSEEVENTF_MOVE = 0x0001;
const MOUSEEVENTF_LEFTDOWN = 0x0002;
const MOUSEEVENTF_LEFTUP = 0x0004;
const MOUSEEVENTF_RIGHTDOWN = 0x0008;
const MOUSEEVENTF_RIGHTUP = 0x0010;
const MOUSEEVENTF_MIDDLEDOWN = 0x0020;
const MOUSEEVENTF_MIDDLEUP = 0x0040;
const MOUSEEVENTF_WHEEL = 0x0800;
const MOUSEEVENTF_HWHEEL = 0x1000;
const MOUSEEVENTF_ABSOLUTE = 0x8000;

const KEYEVENTF_KEYUP = 0x0002;
const KEYEVENTF_UNICODE = 0x0004;

const MOUSEINPUT = koffi.struct('MOUSEINPUT', {
    dx: 'long',
    dy: 'long',
    mouseData: 'uint32',
    dwFlags: 'uint32',
    time: 'uint32',
    dwExtraInfo: 'uintptr'
});

const KEYBDINPUT = koffi.struct('KEYBDINPUT', {
    wVk: 'uint16',
    wScan: 'uint16',
    dwFlags: 'uint32',
    time: 'uint32',
    dwExtraInfo: 'uintptr'
});

const INPUT = koffi.struct('INPUT', {
    type: 'uint32',
    u: koffi.union({
        mi: MOUSEINPUT,
        ki: KEYBDINPUT
    })
});

const SendInput = user32.func('unsigned int __stdcall SendInput(unsigned int nInputs, INPUT *pInputs, int cbSize)');
const GetCursorPos = user32.func('bool __stdcall GetCursorPos(_Out_ POINT *lpPoint)');

const GetSystemMetrics = user32.func('int __stdcall GetSystemMetrics(int nIndex)');

const SM_CXSCREEN = 0;
const SM_CYSCREEN = 1;

const VK: Record<string, number> = {
    backspace: 0x08,
    tab: 0x09,
    enter: 0x0d,
    return: 0x0d,
    escape: 0x1b,
    esc: 0x1b,
    space: 0x20,
    delete: 0x2e,
    del: 0x2e,
    home: 0x24,
    end: 0x23,
    pageup: 0x21,
    pagedown: 0x22,
    left: 0x25,
    up: 0x26,
    right: 0x27,
    down: 0x28,
    shift: 0x10,
    ctrl: 0x11,
    control: 0x11,
    alt: 0x12,
    meta: 0x5b,
    win: 0x5b,
    cmd: 0x5b,
    f1: 0x70,
    f2: 0x71,
    f3: 0x72,
    f4: 0x73,
    f5: 0x74,
    f6: 0x75,
    f7: 0x76,
    f8: 0x77,
    f9: 0x78,
    f10: 0x79,
    f11: 0x7a,
    f12: 0x7b,
    insert: 0x2d,
    ins: 0x2d,
    pause: 0x13,
    printscreen: 0x2c,
    prtsc: 0x2c,
    capslock: 0x14,
    numlock: 0x90,
    scrolllock: 0x91,
    volumeup: 0xaf,
    volumedown: 0xae,
    volumemute: 0xad,
    mediaplay: 0xb3,
    mediastop: 0xb2,
    medianext: 0xb0,
    mediaprev: 0xb1
};

function inputSize(): number {
    return koffi.sizeof(INPUT);
}

function screenSize(): { width: number; height: number } {
    return {
        width: GetSystemMetrics(SM_CXSCREEN),
        height: GetSystemMetrics(SM_CYSCREEN)
    };
}

function toAbsolute(x: number, y: number): { ax: number; ay: number } {
    const { width, height } = screenSize();
    const ax = Math.round((x * 65535) / Math.max(1, width - 1));
    const ay = Math.round((y * 65535) / Math.max(1, height - 1));
    return { ax, ay };
}

function sendInputs(inputs: object[]): void {
    if (inputs.length === 0) return;
    const n = SendInput(inputs.length, inputs, inputSize());
    if (n !== inputs.length) {
        throw new Error(`SendInput sent ${n}/${inputs.length} events`);
    }
}

export function getCursorPosition(): { x: number; y: number } {
    const pt = { x: 0, y: 0 };
    if (!GetCursorPos(pt)) {
        throw new Error('GetCursorPos failed');
    }
    return { x: pt.x, y: pt.y };
}

export function moveMouseAbsolute(x: number, y: number): void {
    const { ax, ay } = toAbsolute(x, y);
    sendInputs([
        {
            type: INPUT_MOUSE,
            u: {
                mi: {
                    dx: ax,
                    dy: ay,
                    mouseData: 0,
                    dwFlags: MOUSEEVENTF_MOVE | MOUSEEVENTF_ABSOLUTE,
                    time: 0,
                    dwExtraInfo: 0
                }
            }
        }
    ]);
}

export async function moveMouse(x: number, y: number): Promise<void> {
    const from = getCursorPosition();
    await humanMoveSteps(from, { x, y }, (px, py) => moveMouseAbsolute(px, py));
}

export type MouseButton = 'left' | 'right' | 'middle';

function buttonFlags(button: MouseButton, down: boolean): number {
    if (button === 'left') return down ? MOUSEEVENTF_LEFTDOWN : MOUSEEVENTF_LEFTUP;
    if (button === 'right') return down ? MOUSEEVENTF_RIGHTDOWN : MOUSEEVENTF_RIGHTUP;
    return down ? MOUSEEVENTF_MIDDLEDOWN : MOUSEEVENTF_MIDDLEUP;
}

export async function clickAt(
    x: number,
    y: number,
    button: MouseButton = 'left',
    doubleClick = false
): Promise<void> {
    await moveMouse(x, y);
    const clicks = doubleClick ? 2 : 1;
    for (let i = 0; i < clicks; i++) {
        sendInputs([
            {
                type: INPUT_MOUSE,
                u: {
                    mi: {
                        dx: 0,
                        dy: 0,
                        mouseData: 0,
                        dwFlags: buttonFlags(button, true),
                        time: 0,
                        dwExtraInfo: 0
                    }
                }
            },
            {
                type: INPUT_MOUSE,
                u: {
                    mi: {
                        dx: 0,
                        dy: 0,
                        mouseData: 0,
                        dwFlags: buttonFlags(button, false),
                        time: 0,
                        dwExtraInfo: 0
                    }
                }
            }
        ]);
        if (doubleClick && i === 0) await sleep(80);
    }
}

export async function scrollAt(
    x: number,
    y: number,
    deltaY: number,
    deltaX = 0
): Promise<void> {
    await moveMouse(x, y);
    const inputs: object[] = [];
    if (deltaY !== 0) {
        inputs.push({
            type: INPUT_MOUSE,
            u: {
                mi: {
                    dx: 0,
                    dy: 0,
                    mouseData: Math.round(deltaY * 120),
                    dwFlags: MOUSEEVENTF_WHEEL,
                    time: 0,
                    dwExtraInfo: 0
                }
            }
        });
    }
    if (deltaX !== 0) {
        inputs.push({
            type: INPUT_MOUSE,
            u: {
                mi: {
                    dx: 0,
                    dy: 0,
                    mouseData: Math.round(deltaX * 120),
                    dwFlags: MOUSEEVENTF_HWHEEL,
                    time: 0,
                    dwExtraInfo: 0
                }
            }
        });
    }
    if (inputs.length > 0) sendInputs(inputs);
}

/** Click-drag from one screen point to another (timeline scrub, trim handles, panel resize). */
export async function dragAt(
    fromX: number,
    fromY: number,
    toX: number,
    toY: number,
    button: MouseButton = 'left'
): Promise<void> {
    await moveMouse(fromX, fromY);
    sendInputs([
        {
            type: INPUT_MOUSE,
            u: {
                mi: {
                    dx: 0,
                    dy: 0,
                    mouseData: 0,
                    dwFlags: buttonFlags(button, true),
                    time: 0,
                    dwExtraInfo: 0
                }
            }
        }
    ]);
    await humanMoveSteps({ x: fromX, y: fromY }, { x: toX, y: toY }, (px, py) => moveMouseAbsolute(px, py));
    sendInputs([
        {
            type: INPUT_MOUSE,
            u: {
                mi: {
                    dx: 0,
                    dy: 0,
                    mouseData: 0,
                    dwFlags: buttonFlags(button, false),
                    time: 0,
                    dwExtraInfo: 0
                }
            }
        }
    ]);
}

function vkForToken(token: string): number | null {
    const t = token.trim().toLowerCase();
    if (VK[t] !== undefined) return VK[t]!;
    if (t.length === 1) {
        const code = t.toUpperCase().charCodeAt(0);
        if (code >= 0x30 && code <= 0x5a) return code;
    }
    return null;
}

function keyEvent(vk: number, up: boolean): object {
    return {
        type: INPUT_KEYBOARD,
        u: {
            ki: {
                wVk: vk,
                wScan: 0,
                dwFlags: up ? KEYEVENTF_KEYUP : 0,
                time: 0,
                dwExtraInfo: 0
            }
        }
    };
}

export async function pressKeyCombo(combo: string): Promise<void> {
    const parts = combo
        .split('+')
        .map((p) => p.trim())
        .filter(Boolean);
    if (parts.length === 0) throw new Error('Empty key combo');

    const modifiers: number[] = [];
    const keys: number[] = [];
    for (const part of parts) {
        const vk = vkForToken(part);
        if (vk === null) throw new Error(`Unknown key: ${part}`);
        if (['shift', 'ctrl', 'control', 'alt', 'meta', 'win', 'cmd'].includes(part.toLowerCase())) {
            modifiers.push(vk);
        } else {
            keys.push(vk);
        }
    }
    if (keys.length === 0) keys.push(modifiers.pop()!);
    if (keys.length !== 1) throw new Error(`Expected one main key in combo, got: ${combo}`);

    const inputs: object[] = [];
    for (const m of modifiers) inputs.push(keyEvent(m, false));
    inputs.push(keyEvent(keys[0]!, false));
    inputs.push(keyEvent(keys[0]!, true));
    for (let i = modifiers.length - 1; i >= 0; i--) inputs.push(keyEvent(modifiers[i]!, true));
    sendInputs(inputs);
    await sleep(30);
}

function unicodeCharEvent(code: number, up: boolean): object {
    return {
        type: INPUT_KEYBOARD,
        u: {
            ki: {
                wVk: 0,
                wScan: code,
                dwFlags: (up ? KEYEVENTF_KEYUP : 0) | KEYEVENTF_UNICODE,
                time: 0,
                dwExtraInfo: 0
            }
        }
    };
}

export async function typeText(text: string): Promise<{ length: number; durationMs: number }> {
    const start = Date.now();
    for (const ch of text) {
        const code = ch.codePointAt(0)!;
        sendInputs([unicodeCharEvent(code, false), unicodeCharEvent(code, true)]);
        const delay = humanTypeDelayMs();
        if (delay > 0) await sleep(delay);
    }
    return { length: text.length, durationMs: Date.now() - start };
}

export function getScreenMetrics(): {
    width: number;
    height: number;
    platform: string;
} {
    const { width, height } = screenSize();
    return { width, height, platform: 'win32' };
}
