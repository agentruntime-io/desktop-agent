// SPDX-License-Identifier: Apache-2.0
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import * as z from 'zod';
import { gridCellToCoords } from './gridCells.js';
import { overlayGridOnPng } from './gridOverlay.js';
import type { DesktopPlatform } from './platform/index.js';
import { errFromException, invalidArg, okToolOutput, structuredError } from './toolHelpers.js';
import { WindowCaptureError } from './windowErrors.js';
import {
    ClickOutput,
    ClipboardOutput,
    CursorOutput,
    DebugSnapshotOutput,
    DragOutput,
    FocusWindowOutput,
    ListWindowsOutput,
    WindowClientRectOutput,
    ProbeClickOutput,
    ResolveGridCellOutput,
    MoveMouseOutput,
    PressKeyOutput,
    ScreenInfoOutput,
    ScrollOutput,
    ScreenshotOutput,
    TypeTextOutput,
    WaitForOutput
} from './toolSchemas.js';
import { registerWrappedTool, type ToolRuntime } from './toolRuntime.js';
import { sleep } from './humanLike.js';

export function registerDesktopTools(
    mcp: McpServer,
    runtime: ToolRuntime,
    platform: DesktopPlatform
): void {
    registerWrappedTool(
        mcp,
        runtime,
        'desktop_get_screen_info',
        {
            title: 'Screen size and active window',
            description:
                'Returns primary screen dimensions and foreground window title. Read-only; does not move mouse.',
            inputSchema: z.object({}),
            outputSchema: ScreenInfoOutput
        },
        async () => {
            try {
                const metrics = platform.getScreenMetrics();
                const activeWindowTitle = await platform.getActiveWindowTitle();
                const virtualScreen = platform.getVirtualScreenMetrics();
                return okToolOutput(ScreenInfoOutput, {
                    ...metrics,
                    activeWindowTitle,
                    virtualScreen
                });
            } catch (e) {
                return errFromException(e);
            }
        },
        false
    );

    registerWrappedTool(
        mcp,
        runtime,
        'desktop_get_cursor',
        {
            title: 'Current mouse cursor position',
            description: 'Returns screen coordinates of the mouse cursor. Read-only.',
            inputSchema: z.object({}),
            outputSchema: CursorOutput
        },
        async () => {
            try {
                return okToolOutput(CursorOutput, platform.getCursorPosition());
            } catch (e) {
                return errFromException(e);
            }
        },
        false
    );

    registerWrappedTool(
        mcp,
        runtime,
        'desktop_move_mouse',
        {
            title: 'Move mouse cursor',
            description:
                'Moves the real OS mouse cursor to screen coordinates (pixels from top-left); the user\'s cursor really moves. Sends no click. ' +
                'With DESKTOP_AUTOMATION_HUMAN_LIKE=1 uses eased multi-step movement.',
            inputSchema: z.object({
                x: z.number().describe('Screen X coordinate'),
                y: z.number().describe('Screen Y coordinate')
            }),
            outputSchema: MoveMouseOutput
        },
        async (args) => {
            try {
                const x = args['x'] as number;
                const y = args['y'] as number;
                await platform.moveMouse(x, y);
                return okToolOutput(MoveMouseOutput, { x, y });
            } catch (e) {
                return errFromException(e);
            }
        }
    );

    registerWrappedTool(
        mcp,
        runtime,
        'desktop_click',
        {
            title: 'Click at screen coordinates',
            description:
                'Moves the real cursor then performs a real OS click on whatever is at x,y on the VISIBLE desktop (windows can overlap, or the target can be on another virtual desktop). It is real OS input, so it reaches native apps and OS dialogs as well as web pages. ' +
                'Do not pass guessed coordinates. Derive x,y from browser_get_element_screen_rect or desktop_resolve_grid_cell; ' +
                'run desktop_probe_click first to verify cursor placement (screenshot: true), then click.',
            inputSchema: z.object({
                x: z.number(),
                y: z.number(),
                button: z.enum(['left', 'right', 'middle']).optional(),
                doubleClick: z.boolean().optional()
            }),
            outputSchema: ClickOutput
        },
        async (args) => {
            try {
                const x = args['x'] as number;
                const y = args['y'] as number;
                const button = (args['button'] as 'left' | 'right' | 'middle' | undefined) ?? 'left';
                const doubleClick = (args['doubleClick'] as boolean | undefined) ?? false;
                await platform.clickAt(x, y, button, doubleClick);
                return okToolOutput(ClickOutput, { x, y, button, doubleClick });
            } catch (e) {
                return errFromException(e);
            }
        }
    );

    registerWrappedTool(
        mcp,
        runtime,
        'desktop_scroll',
        {
            title: 'Scroll mouse wheel at position',
            description:
                'Moves the real cursor to x,y then sends mouse-wheel input to the window under it. deltaY positive = scroll up, negative = down. ' +
                'deltaX positive = scroll right (timeline pan in video editors).',
            inputSchema: z.object({
                x: z.number(),
                y: z.number(),
                deltaY: z.number().optional().describe('Vertical wheel delta; negative scrolls down'),
                deltaX: z.number().optional().describe('Horizontal wheel delta; positive scrolls right')
            }),
            outputSchema: ScrollOutput
        },
        async (args) => {
            try {
                const x = args['x'] as number;
                const y = args['y'] as number;
                const deltaY = (args['deltaY'] as number | undefined) ?? 0;
                const deltaX = (args['deltaX'] as number | undefined) ?? 0;
                if (deltaY === 0 && deltaX === 0) return invalidArg('Provide deltaY and/or deltaX.', 'Pass deltaY (vertical) and/or deltaX (horizontal), e.g. deltaY: -3 to scroll down.');
                await platform.scrollAt(x, y, deltaY, deltaX);
                return okToolOutput(ScrollOutput, { x, y, deltaY, deltaX });
            } catch (e) {
                return errFromException(e);
            }
        }
    );

    registerWrappedTool(
        mcp,
        runtime,
        'desktop_type_text',
        {
            title: 'Type text at focused control',
            description:
                'Types Unicode text via real OS keyboard events into whatever control is focused RIGHT NOW (the foreground window, not a chosen target). ' +
                'Call desktop_focus_window first and confirm with desktop_get_screen_info; never type secrets into a window you have not verified.',
            inputSchema: z.object({
                text: z.string().describe('Text to type')
            }),
            outputSchema: TypeTextOutput
        },
        async (args) => {
            try {
                const text = args['text'] as string;
                if (!text) return invalidArg('text is required.', 'Pass the text to type.');
                const result = await platform.typeText(text);
                return okToolOutput(TypeTextOutput, { typed: true, ...result });
            } catch (e) {
                return errFromException(e);
            }
        }
    );

    registerWrappedTool(
        mcp,
        runtime,
        'desktop_press_key',
        {
            title: 'Press keyboard key or combo',
            description:
                'Presses a key combo using real OS keyboard events in the foreground window. Examples: Enter, Tab, Escape, ctrl+l, ctrl+shift+t, alt+tab. ' +
                'Combos act on the whole desktop (win+r, alt+f4, win+ctrl+left switches virtual desktop): confirm the foreground window first.',
            inputSchema: z.object({
                key: z.string().describe('Key name or combo with +')
            }),
            outputSchema: PressKeyOutput
        },
        async (args) => {
            try {
                const key = (args['key'] as string)?.trim();
                if (!key) return invalidArg('key is required.', 'Pass a key or combo such as Enter, ctrl+l, alt+tab.');
                await platform.pressKeyCombo(key);
                return okToolOutput(PressKeyOutput, { key });
            } catch (e) {
                return errFromException(e);
            }
        }
    );

    registerWrappedTool(
        mcp,
        runtime,
        'desktop_screenshot',
        {
            title: 'Capture screen screenshot',
            description:
                'Captures the primary screen as PNG (base64). Optional region crops to a rectangle ' +
                '(use desktop_get_window_client_rect for app panels). gridStep draws labeled grid lines. ' +
                'showCursor draws crosshair at current cursor.',
            inputSchema: z.object({
                gridStep: z
                    .number()
                    .int()
                    .min(10)
                    .max(500)
                    .optional()
                    .describe('Draw grid every N pixels; labels on axes'),
                showCursor: z
                    .boolean()
                    .optional()
                    .describe('Overlay crosshair at current cursor position'),
                left: z.number().optional().describe('Region left (screen pixels)'),
                top: z.number().optional().describe('Region top (screen pixels)'),
                width: z.number().optional().describe('Region width'),
                height: z.number().optional().describe('Region height'),
                windowTitleContains: z
                    .string()
                    .optional()
                    .describe(
                        'Capture just this window (PrintWindow): works even when covered by other windows. Cannot be combined with a region.'
                    ),
                restoreIfMinimized: z
                    .boolean()
                    .optional()
                    .describe(
                        'With windowTitleContains: if the window is minimised, restore it without focus, capture, then minimise it again.'
                    )
            }),
            outputSchema: ScreenshotOutput
        },
        async (args) => {
            try {
                const gridStep = args['gridStep'] as number | undefined;
                const winNeedle = (args['windowTitleContains'] as string | undefined)?.trim();
                if (winNeedle) {
                    if (args['left'] != null || args['top'] != null || args['width'] != null || args['height'] != null) {
                        return invalidArg(
                            'windowTitleContains cannot be combined with a region.',
                            'Use either windowTitleContains (one window) or left/top/width/height (screen crop).'
                        );
                    }
                    let w;
                    try {
                        w = await platform.captureWindow(winNeedle, {
                            restoreIfMinimized: args['restoreIfMinimized'] === true
                        });
                    } catch (e) {
                        if (e instanceof WindowCaptureError) {
                            return structuredError({
                                error: e.code,
                                message: e.message,
                                hint: e.hint,
                                recoveryTools: ['desktop_list_windows', 'desktop_screenshot']
                            });
                        }
                        throw e;
                    }
                    let png: Buffer = Buffer.from(w.dataBase64, 'base64');
                    let grid;
                    if (gridStep != null && gridStep > 0) {
                        const overlaid = await overlayGridOnPng(png, { step: gridStep });
                        png = overlaid.buffer;
                        grid = {
                            ...overlaid.grid,
                            origin: [w.window.windowRect.left, w.window.windowRect.top] as [number, number]
                        };
                    }
                    return okToolOutput(ScreenshotOutput, {
                        screenshot: {
                            mimeType: w.mimeType,
                            dataBase64: png.toString('base64'),
                            width: w.width,
                            height: w.height
                        },
                        grid,
                        window: w.window
                    });
                }
                const showCursor = args['showCursor'] === true;
                const left = args['left'] as number | undefined;
                const top = args['top'] as number | undefined;
                const width = args['width'] as number | undefined;
                const height = args['height'] as number | undefined;
                const hasRegion =
                    left != null || top != null || width != null || height != null;
                if (hasRegion && (left == null || top == null || width == null || height == null)) {
                    return invalidArg('Region requires left, top, width, and height.', 'Pass all four, or none for a full-screen capture. desktop_get_window_client_rect gives an app panel region.');
                }
                const cursorPosition = showCursor ? platform.getCursorPosition() : undefined;
                const shot = await platform.captureScreen({
                    gridStep,
                    showCursor,
                    cursorPosition,
                    region: hasRegion
                        ? { left: left!, top: top!, width: width!, height: height! }
                        : undefined
                });
                const { grid, cursor, region, ...screenshotFields } = shot;
                return okToolOutput(ScreenshotOutput, {
                    screenshot: screenshotFields,
                    grid,
                    cursor,
                    region
                });
            } catch (e) {
                return errFromException(e);
            }
        },
        false
    );

    registerWrappedTool(
        mcp,
        runtime,
        'desktop_focus_window',
        {
            title: 'Focus window by title substring',
            description:
                'Brings the first visible window whose title contains the given text to the foreground (the user\'s view; if the window is on another virtual desktop the view switches to it). ' +
                'Does not change maximize/restore size (only restores if minimized). ' +
                'Skips Win32 calls when that window is already foreground.',
            inputSchema: z.object({
                titleContains: z.string().describe('Substring of window title, e.g. Chrome or Notepad')
            }),
            outputSchema: FocusWindowOutput
        },
        async (args) => {
            try {
                const titleContains = (args['titleContains'] as string)?.trim();
                if (!titleContains) return invalidArg('titleContains is required.', 'Pass a window title substring; desktop_list_windows shows candidates.');
                const result = await platform.focusWindowByTitle(titleContains);
                return okToolOutput(FocusWindowOutput, { ...result, titleContains });
            } catch (e) {
                return errFromException(e);
            }
        }
    );

    registerWrappedTool(
        mcp,
        runtime,
        'desktop_get_window_client_rect',
        {
            title: 'Win32 window client screen origin',
            description:
                'Returns GetWindowRect + ClientToScreen for the foreground window or first title match. ' +
                'Use to validate browser_get_element_screen_rect mapping (clientScreenX/Y + viewport offset).',
            inputSchema: z.object({
                titleContains: z
                    .string()
                    .optional()
                    .describe('Optional window title substring; defaults to foreground window')
            }),
            outputSchema: WindowClientRectOutput
        },
        async (args) => {
            try {
                const titleContains = (args['titleContains'] as string | undefined)?.trim();
                const result = platform.getWindowClientScreenRect(titleContains || undefined);
                return okToolOutput(WindowClientRectOutput, result);
            } catch (e) {
                return errFromException(e);
            }
        },
        false
    );

    registerWrappedTool(
        mcp,
        runtime,
        'desktop_probe_click',
        {
            title: 'Probe cursor at screen coordinates',
            description:
                'Calibration loop: moves cursor to x,y, returns actual GetCursorPos delta. ' +
                'Optional grid screenshot with showCursor. Use after browser_get_element_screen_rect to verify alignment.',
            inputSchema: z.object({
                x: z.number(),
                y: z.number(),
                screenshot: z.boolean().optional().describe('Capture grid screenshot after move'),
                gridStep: z.number().int().min(10).max(500).optional()
            }),
            outputSchema: ProbeClickOutput
        },
        async (args) => {
            try {
                const x = args['x'] as number;
                const y = args['y'] as number;
                await platform.moveMouse(x, y);
                const actual = platform.getCursorPosition();
                const out: Record<string, unknown> = {
                    requested: { x, y },
                    actual,
                    delta: { dx: actual.x - x, dy: actual.y - y }
                };
                if (args['screenshot'] === true) {
                    const gridStep = (args['gridStep'] as number | undefined) ?? 100;
                    const shot = await platform.captureScreen({
                        gridStep,
                        showCursor: true,
                        cursorPosition: actual
                    });
                    const { grid, cursor, ...screenshotFields } = shot;
                    out.screenshot = screenshotFields;
                    out.grid = grid;
                    out.cursor = cursor ?? actual;
                }
                return okToolOutput(ProbeClickOutput, out);
            } catch (e) {
                return errFromException(e);
            }
        }
    );

    registerWrappedTool(
        mcp,
        runtime,
        'desktop_resolve_grid_cell',
        {
            title: 'Battleship grid cell to screen coords',
            description:
                'Decodes cell id (e.g. C4) using grid.step from desktop_screenshot into centerX/centerY for desktop_click.',
            inputSchema: z.object({
                cellId: z.string().min(2).describe('Battleship cell like C4'),
                gridStep: z.number().int().min(10).max(500),
                originX: z.number().optional(),
                originY: z.number().optional()
            }),
            outputSchema: ResolveGridCellOutput
        },
        async (args) => {
            try {
                const cellId = (args['cellId'] as string).trim();
                const gridStep = args['gridStep'] as number;
                const origin: [number, number] = [
                    (args['originX'] as number | undefined) ?? 0,
                    (args['originY'] as number | undefined) ?? 0
                ];
                const decoded = gridCellToCoords(cellId, gridStep, origin);
                return okToolOutput(ResolveGridCellOutput, {
                    cellId,
                    gridStep,
                    origin,
                    ...decoded
                });
            } catch (e) {
                return errFromException(e);
            }
        },
        false
    );

    registerWrappedTool(
        mcp,
        runtime,
        'desktop_drag',
        {
            title: 'Drag from one screen point to another',
            description:
                'Click-hold-drag-release at screen coordinates. Use for timeline scrubbing, clip trimming, ' +
                'panel resizing, and slider controls in native apps (video editors, DAWs, etc.). ' +
                'Derive coords from desktop_screenshot grid or desktop_get_window_client_rect + offsets.',
            inputSchema: z.object({
                fromX: z.number(),
                fromY: z.number(),
                toX: z.number(),
                toY: z.number(),
                button: z.enum(['left', 'right', 'middle']).optional()
            }),
            outputSchema: DragOutput
        },
        async (args) => {
            try {
                const fromX = args['fromX'] as number;
                const fromY = args['fromY'] as number;
                const toX = args['toX'] as number;
                const toY = args['toY'] as number;
                const button = (args['button'] as 'left' | 'right' | 'middle' | undefined) ?? 'left';
                await platform.dragAt(fromX, fromY, toX, toY, button);
                return okToolOutput(DragOutput, { fromX, fromY, toX, toY, button });
            } catch (e) {
                return errFromException(e);
            }
        }
    );

    registerWrappedTool(
        mcp,
        runtime,
        'desktop_list_windows',
        {
            title: 'List visible Windows applications',
            description:
                'Returns visible top-level windows with hwnd, title, bounds, foreground/minimized state. ' +
                'Use before desktop_focus_window to pick the right app (e.g. DaVinci Resolve vs Premiere). ' +
                'Optional titleContains filter.',
            inputSchema: z.object({
                titleContains: z.string().optional().describe('Filter by title substring')
            }),
            outputSchema: ListWindowsOutput
        },
        async (args) => {
            try {
                const titleContains = (args['titleContains'] as string | undefined)?.trim();
                const windows = platform.listWindows(titleContains || undefined);
                return okToolOutput(ListWindowsOutput, { windows, count: windows.length });
            } catch (e) {
                return errFromException(e);
            }
        },
        false
    );

    registerWrappedTool(
        mcp,
        runtime,
        'desktop_wait_for',
        {
            title: 'Wait for window title change',
            description:
                'Polls until the foreground window title contains a substring, or timeout. ' +
                'Use after launching an app, opening a dialog, or export completion. ' +
                'Example: windowTitleContains "Export" after starting a render.',
            inputSchema: z.object({
                windowTitleContains: z.string().describe('Substring expected in foreground window title'),
                timeoutMs: z.number().int().min(500).max(120_000).optional(),
                pollMs: z.number().int().min(100).max(3000).optional()
            }),
            outputSchema: WaitForOutput
        },
        async (args) => {
            try {
                const needle = (args['windowTitleContains'] as string)?.trim();
                if (!needle) return invalidArg('windowTitleContains is required.', 'Pass the substring expected in the foreground window title.');
                const timeoutMs = (args['timeoutMs'] as number | undefined) ?? 15_000;
                const pollMs = (args['pollMs'] as number | undefined) ?? 400;
                const start = Date.now();
                let activeWindowTitle: string | null = null;
                while (Date.now() - start < timeoutMs) {
                    activeWindowTitle = await platform.getActiveWindowTitle();
                    if (activeWindowTitle?.toLowerCase().includes(needle.toLowerCase())) {
                        return okToolOutput(WaitForOutput, {
                            matched: true,
                            activeWindowTitle,
                            elapsedMs: Date.now() - start,
                            timedOut: false
                        });
                    }
                    await sleep(pollMs);
                }
                activeWindowTitle = await platform.getActiveWindowTitle();
                return okToolOutput(WaitForOutput, {
                    matched: false,
                    activeWindowTitle,
                    elapsedMs: Date.now() - start,
                    timedOut: true
                });
            } catch (e) {
                return errFromException(e);
            }
        },
        false
    );

    registerWrappedTool(
        mcp,
        runtime,
        'desktop_debug_snapshot',
        {
            title: 'Desktop state diagnostic bundle',
            description:
                'Returns screen info, cursor, window list, and optional grid screenshot in one call. ' +
                'Use when stuck in a native app to understand current state before acting.',
            inputSchema: z.object({
                screenshot: z.boolean().optional().describe('Include grid screenshot'),
                gridStep: z.number().int().min(10).max(500).optional(),
                titleContains: z.string().optional().describe('Filter window list')
            }),
            outputSchema: DebugSnapshotOutput
        },
        async (args) => {
            try {
                const metrics = platform.getScreenMetrics();
                const activeWindowTitle = await platform.getActiveWindowTitle();
                const virtualScreen = platform.getVirtualScreenMetrics();
                const cursor = platform.getCursorPosition();
                const titleContains = (args['titleContains'] as string | undefined)?.trim();
                const windows = platform.listWindows(titleContains || undefined);
                const out: Record<string, unknown> = {
                    screen: { ...metrics, activeWindowTitle, virtualScreen },
                    cursor,
                    windows
                };
                if (args['screenshot'] === true) {
                    const gridStep = (args['gridStep'] as number | undefined) ?? 100;
                    const shot = await platform.captureScreen({
                        gridStep,
                        showCursor: true,
                        cursorPosition: cursor
                    });
                    const { grid, ...screenshotFields } = shot;
                    out.screenshot = screenshotFields;
                    out.grid = grid;
                }
                return okToolOutput(DebugSnapshotOutput, out);
            } catch (e) {
                return errFromException(e);
            }
        },
        false
    );

    registerWrappedTool(
        mcp,
        runtime,
        'desktop_clipboard_set',
        {
            title: 'Set system clipboard text',
            description:
                'OVERWRITES the user\'s Windows clipboard with the given text (the previous contents are lost). Pair with desktop_clipboard_paste to paste file paths ' +
                'into import dialogs, or text into search boxes.',
            inputSchema: z.object({
                text: z.string().describe('Text to copy to clipboard')
            }),
            outputSchema: ClipboardOutput
        },
        async (args) => {
            try {
                const text = args['text'] as string;
                platform.setClipboardText(text);
                return okToolOutput(ClipboardOutput, { text, length: text.length });
            } catch (e) {
                return errFromException(e);
            }
        }
    );

    registerWrappedTool(
        mcp,
        runtime,
        'desktop_clipboard_get',
        {
            title: 'Read system clipboard text',
            description: 'Returns the current clipboard text to the agent. Read-only, but the clipboard may hold secrets (passwords, tokens) the user copied.',
            inputSchema: z.object({}),
            outputSchema: ClipboardOutput
        },
        async () => {
            try {
                const text = platform.getClipboardText();
                return okToolOutput(ClipboardOutput, { text, length: text.length });
            } catch (e) {
                return errFromException(e);
            }
        },
        false
    );

    registerWrappedTool(
        mcp,
        runtime,
        'desktop_clipboard_paste',
        {
            title: 'Paste clipboard at focused control',
            description:
                'Sends Ctrl+V to the foreground window, pasting whatever the clipboard holds into the focused control. ' +
                'Call desktop_clipboard_set first to paste file paths or text.',
            inputSchema: z.object({}),
            outputSchema: ClipboardOutput
        },
        async () => {
            try {
                await platform.pasteClipboard();
                return okToolOutput(ClipboardOutput, { pasted: true });
            } catch (e) {
                return errFromException(e);
            }
        }
    );
}
