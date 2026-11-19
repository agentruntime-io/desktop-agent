// SPDX-License-Identifier: Apache-2.0
import * as z from 'zod';

export function asStructured<S extends z.ZodType>(schema: S, data: unknown): z.infer<S> {
    return schema.parse(data);
}

export const SessionOpenOutput = z.object({
    desktopSessionId: z.string(),
    label: z.string().optional(),
    enabled: z.boolean(),
    platform: z.string()
});

export const SessionResumeOutput = z.object({
    desktopSessionId: z.string(),
    resumed: z.boolean(),
    label: z.string().optional()
});

export const ScreenInfoOutput = z.object({
    width: z.number(),
    height: z.number(),
    platform: z.string(),
    activeWindowTitle: z.string().nullable().optional(),
    virtualScreen: z
        .object({ left: z.number(), top: z.number(), width: z.number(), height: z.number() })
        .optional(),
    desktopSessionId: z.string().optional()
});

export const CursorOutput = z.object({
    x: z.number(),
    y: z.number(),
    desktopSessionId: z.string().optional()
});

export const MoveMouseOutput = z.object({
    x: z.number(),
    y: z.number(),
    desktopSessionId: z.string().optional(),
    humanPaceWarning: z.string().optional()
});

export const ClickOutput = z.object({
    x: z.number(),
    y: z.number(),
    button: z.enum(['left', 'right', 'middle']),
    doubleClick: z.boolean(),
    desktopSessionId: z.string().optional(),
    humanPaceWarning: z.string().optional()
});

export const ScrollOutput = z.object({
    x: z.number(),
    y: z.number(),
    deltaY: z.number(),
    deltaX: z.number().optional(),
    desktopSessionId: z.string().optional(),
    humanPaceWarning: z.string().optional()
});

export const DragOutput = z.object({
    fromX: z.number(),
    fromY: z.number(),
    toX: z.number(),
    toY: z.number(),
    button: z.enum(['left', 'right', 'middle']),
    desktopSessionId: z.string().optional(),
    humanPaceWarning: z.string().optional()
});

export const TypeTextOutput = z.object({
    typed: z.boolean(),
    length: z.number(),
    durationMs: z.number(),
    desktopSessionId: z.string().optional(),
    humanPaceWarning: z.string().optional()
});

export const PressKeyOutput = z.object({
    key: z.string(),
    desktopSessionId: z.string().optional(),
    humanPaceWarning: z.string().optional()
});

export const ScreenshotOutput = z.object({
    screenshot: z.object({
        mimeType: z.string(),
        dataBase64: z.string(),
        width: z.number(),
        height: z.number()
    }),
    grid: z
        .object({
            step: z.number(),
            origin: z.tuple([z.number(), z.number()]),
            labeledEvery: z.number(),
            cellIdFormat: z.literal('battleship')
        })
        .optional(),
    cursor: z.object({ x: z.number(), y: z.number() }).optional(),
    region: z
        .object({ left: z.number(), top: z.number(), width: z.number(), height: z.number() })
        .optional(),
    window: z
        .object({
            hwnd: z.number(),
            title: z.string(),
            windowRect: z.object({ left: z.number(), top: z.number(), width: z.number(), height: z.number() }),
            wasMinimized: z.boolean()
        })
        .optional(),
    desktopSessionId: z.string().optional()
});

export const FocusWindowOutput = z.object({
    focused: z.boolean(),
    windowTitle: z.string().optional(),
    titleContains: z.string(),
    alreadyFocused: z.boolean().optional(),
    desktopSessionId: z.string().optional(),
    humanPaceWarning: z.string().optional()
});

export const WindowClientRectOutput = z.object({
    found: z.boolean(),
    windowTitle: z.string().optional(),
    windowRect: z
        .object({ left: z.number(), top: z.number(), width: z.number(), height: z.number() })
        .optional(),
    clientRect: z
        .object({ left: z.number(), top: z.number(), width: z.number(), height: z.number() })
        .optional(),
    clientScreenX: z.number().optional(),
    clientScreenY: z.number().optional(),
    desktopSessionId: z.string().optional()
});

export const ProbeClickOutput = z.object({
    requested: z.object({ x: z.number(), y: z.number() }),
    actual: z.object({ x: z.number(), y: z.number() }),
    delta: z.object({ dx: z.number(), dy: z.number() }),
    screenshot: ScreenshotOutput.shape.screenshot.optional(),
    grid: ScreenshotOutput.shape.grid.optional(),
    cursor: z.object({ x: z.number(), y: z.number() }).optional(),
    desktopSessionId: z.string().optional(),
    humanPaceWarning: z.string().optional()
});

export const ResolveGridCellOutput = z.object({
    cellId: z.string(),
    centerX: z.number(),
    centerY: z.number(),
    column: z.string(),
    row: z.number(),
    gridStep: z.number(),
    origin: z.tuple([z.number(), z.number()]),
    desktopSessionId: z.string().optional()
});

export const ListWindowsOutput = z.object({
    windows: z.array(
        z.object({
            hwnd: z.number(),
            title: z.string(),
            windowRect: z.object({
                left: z.number(),
                top: z.number(),
                width: z.number(),
                height: z.number()
            }),
            isForeground: z.boolean(),
            isMinimized: z.boolean(),
            desktopId: z.string().optional(),
            onCurrentDesktop: z.boolean().optional()
        })
    ),
    count: z.number(),
    desktopSessionId: z.string().optional()
});

export const WaitForOutput = z.object({
    matched: z.boolean(),
    activeWindowTitle: z.string().nullable().optional(),
    elapsedMs: z.number(),
    timedOut: z.boolean(),
    desktopSessionId: z.string().optional()
});

export const DebugSnapshotOutput = z.object({
    screen: ScreenInfoOutput.omit({ desktopSessionId: true }),
    cursor: CursorOutput.omit({ desktopSessionId: true }),
    windows: ListWindowsOutput.shape.windows,
    screenshot: ScreenshotOutput.shape.screenshot.optional(),
    grid: ScreenshotOutput.shape.grid.optional(),
    desktopSessionId: z.string().optional()
});

export const ClipboardOutput = z.object({
    text: z.string().optional(),
    length: z.number().optional(),
    pasted: z.boolean().optional(),
    desktopSessionId: z.string().optional(),
    humanPaceWarning: z.string().optional()
});
