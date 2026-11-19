// SPDX-License-Identifier: Apache-2.0
import { randomUUID } from 'node:crypto';
import type { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import * as z from 'zod';
import { desktopEnabled } from './config.js';
import {
    createHumanPaceState,
    humanLikeEnabled,
    humanPaceRapidHint,
    isHumanActTool,
    waitBeforeHumanAct,
    type HumanPaceState
} from './humanLike.js';
import { BLOCKED_TITLES_ENV, INPUT_TOOLS, matchBlockedTitle, parseBlockedTitles } from './guard.js';
import { disabledError, structuredError, errFromException, okToolOutput, withImageBlock, withSessionFields } from './toolHelpers.js';
import { SessionOpenOutput, SessionResumeOutput } from './toolSchemas.js';

const DEFAULT_SESSION = 'default';

export type ToolResult = {
    content: Array<{ type: 'text'; text: string } | { type: 'image'; data: string; mimeType: string }>;
    structuredContent?: Record<string, unknown>;
    isError?: true;
};

type Handler = (args: Record<string, unknown>) => Promise<ToolResult>;

export type DesktopSession = {
    id: string;
    label?: string;
    createdAt: string;
};

export class ToolRuntime {
    private activeSessionId = DEFAULT_SESSION;
    private readonly sessions = new Map<string, DesktopSession>();
    private readonly humanPace = new Map<string, HumanPaceState>();
    private foregroundTitle: (() => Promise<string | null>) | null = null;

    /** Lets the input guard see which window is in front (set once at startup). */
    setForegroundTitleProvider(fn: () => Promise<string | null>): void {
        this.foregroundTitle = fn;
    }

    constructor() {
        this.ensureSession(DEFAULT_SESSION);
        if (humanLikeEnabled()) {
            console.error(
                '[desktop-automation] DESKTOP_AUTOMATION_HUMAN_LIKE=1 (inter-action pacing, eased mouse, typed delays)'
            );
        }
        if (!desktopEnabled()) {
            console.error(
                '[desktop-automation] DESKTOP_AUTOMATION_ENABLED is off — mutating tools return disabled until set to 1'
            );
        } else {
            console.error('[desktop-automation] DESKTOP_AUTOMATION_ENABLED=1');
        }
    }

    private paceState(sid: string): HumanPaceState {
        let s = this.humanPace.get(sid);
        if (!s) {
            s = createHumanPaceState();
            this.humanPace.set(sid, s);
        }
        return s;
    }

    ensureSession(id: string): DesktopSession {
        let s = this.sessions.get(id);
        if (!s) {
            s = { id, createdAt: new Date().toISOString() };
            this.sessions.set(id, s);
        }
        return s;
    }

    resolveSessionId(explicit?: string): string {
        const id = explicit?.trim() || this.activeSessionId || DEFAULT_SESSION;
        return this.ensureSession(id).id;
    }

    openSession(label?: string): DesktopSession {
        const id = `ds_${randomUUID().replace(/-/g, '').slice(0, 16)}`;
        const s: DesktopSession = { id, label, createdAt: new Date().toISOString() };
        this.sessions.set(id, s);
        this.activeSessionId = id;
        return s;
    }

    resumeSession(id: string): DesktopSession | null {
        const s = this.sessions.get(id);
        if (!s) return null;
        this.activeSessionId = id;
        return s;
    }

    requireEnabled(): ToolResult | null {
        if (desktopEnabled()) return null;
        return disabledError();
    }

    wrap(toolName: string, handler: Handler, mutating = false): Handler {
        return async (args: unknown) => {
            const raw = (args ?? {}) as Record<string, unknown>;
            const sid = this.resolveSessionId(raw['desktopSessionId'] as string | undefined);
            const rest = { ...raw, desktopSessionId: sid };

            if (mutating) {
                const gate = this.requireEnabled();
                if (gate) return gate;
                const blocked = await this.checkBlocked(toolName);
                if (blocked) return blocked;
            }

            if (mutating && humanLikeEnabled() && isHumanActTool(toolName)) {
                await waitBeforeHumanAct(this.paceState(sid));
            }

            const result = await handler(rest);
            return this.finalize(sid, toolName, result);
        };
    }

    /** Optional guard: refuse input while a window whose title matches DESKTOP_AUTOMATION_BLOCKED_TITLES is in front. */
    private async checkBlocked(toolName: string): Promise<ToolResult | null> {
        if (!INPUT_TOOLS.has(toolName) || !this.foregroundTitle) return null;
        const blocked = parseBlockedTitles(process.env[BLOCKED_TITLES_ENV]);
        if (blocked.length === 0) return null;
        const title = await this.foregroundTitle();
        const hit = matchBlockedTitle(title, blocked);
        if (!hit) return null;
        return structuredError({
            error: 'blocked_window',
            message: `Input refused: the foreground window ("${title}") matches the blocklist entry "${hit}".`,
            hint: `${BLOCKED_TITLES_ENV} lists window titles that must never receive input. Focus a different window (desktop_focus_window) or ask the user to change the setting.`,
            recoveryTools: ['desktop_get_screen_info', 'desktop_list_windows', 'desktop_focus_window']
        });
    }

    finalize(sid: string, toolName: string, result: ToolResult): ToolResult {
        if (result.isError) return result;

        let structured = result.structuredContent as Record<string, unknown> | undefined;
        let text = (result.content[0] as { text?: string } | undefined)?.text ?? '';

        if (!structured) {
            try {
                const parsed = JSON.parse(text) as unknown;
                if (parsed && typeof parsed === 'object') structured = parsed as Record<string, unknown>;
            } catch {
                /* plain */
            }
        }

        const rapid = humanLikeEnabled() ? humanPaceRapidHint(this.paceState(sid)) : null;
        if (structured) {
            structured = withSessionFields(structured, sid, rapid);
            text = JSON.stringify(structured, null, 2);
        }

        return withImageBlock({
            ...result,
            content: [{ type: 'text', text }],
            structuredContent: structured
        });
    }

    registerSessionTools(mcp: McpServer, platformName: string): void {
        mcp.registerTool(
            'desktop_session_open',
            {
                title: 'Open desktop automation session',
                description:
                    'Creates desktopSessionId for related desktop_* tool calls. ' +
                    'Mutating tools require DESKTOP_AUTOMATION_ENABLED=1.',
                inputSchema: z.object({
                    label: z.string().optional()
                }),
                outputSchema: SessionOpenOutput
            },
            async (args) => {
                const s = this.openSession(args.label);
                return okToolOutput(SessionOpenOutput, {
                    desktopSessionId: s.id,
                    label: s.label,
                    enabled: desktopEnabled(),
                    platform: platformName
                });
            }
        );

        mcp.registerTool(
            'desktop_session_resume',
            {
                title: 'Resume desktop automation session',
                description: 'Re-attach to a prior desktopSessionId from desktop_session_open.',
                inputSchema: z.object({
                    desktopSessionId: z.string()
                }),
                outputSchema: SessionResumeOutput
            },
            async (args) => {
                const s = this.resumeSession(args.desktopSessionId);
                if (!s) {
                    return {
                        content: [
                            {
                                type: 'text' as const,
                                text: JSON.stringify({
                                    desktopSessionId: args.desktopSessionId,
                                    resumed: false
                                })
                            }
                        ],
                        structuredContent: {
                            desktopSessionId: args.desktopSessionId,
                            resumed: false
                        }
                    };
                }
                return okToolOutput(SessionResumeOutput, {
                    desktopSessionId: s.id,
                    resumed: true,
                    label: s.label
                });
            }
        );
    }
}

export function registerWrappedTool(
    mcp: McpServer,
    runtime: ToolRuntime,
    name: string,
    meta: {
        title: string;
        description: string;
        inputSchema: z.ZodType;
        outputSchema: z.ZodType;
    },
    handler: Handler,
    mutating = true
): void {
    const schema =
        meta.inputSchema instanceof z.ZodObject
            ? meta.inputSchema.extend({
                  desktopSessionId: z
                      .string()
                      .optional()
                      .describe('From desktop_session_open; pass on related runs.')
              })
            : meta.inputSchema;

    mcp.registerTool(
        name,
        { ...meta, inputSchema: schema },
        runtime.wrap(name, handler, mutating) as (args: unknown) => Promise<ToolResult>
    );
}

export { errFromException };
