// SPDX-License-Identifier: Apache-2.0
/** Human-like pacing when DESKTOP_AUTOMATION_HUMAN_LIKE=1 (default off). */

export const HUMAN_LIKE_ENV = 'DESKTOP_AUTOMATION_HUMAN_LIKE';

export const HUMAN_ACT_TOOLS = new Set([
    'desktop_move_mouse',
    'desktop_click',
    'desktop_drag',
    'desktop_scroll',
    'desktop_type_text',
    'desktop_press_key',
    'desktop_focus_window',
    'desktop_clipboard_set',
    'desktop_clipboard_paste'
]);

export function humanLikeEnabled(): boolean {
    const v = process.env[HUMAN_LIKE_ENV]?.trim().toLowerCase();
    return v === '1' || v === 'true' || v === 'yes';
}

function envInt(name: string, fallback: number): number {
    const raw = process.env[name]?.trim();
    if (!raw) return fallback;
    const n = parseInt(raw, 10);
    return Number.isFinite(n) && n >= 0 ? n : fallback;
}

export function humanLikeMinMs(): number {
    return envInt('DESKTOP_AUTOMATION_HUMAN_LIKE_MIN_MS', 400);
}

export function humanLikeMaxMs(): number {
    const min = humanLikeMinMs();
    const max = envInt('DESKTOP_AUTOMATION_HUMAN_LIKE_MAX_MS', 1200);
    return max >= min ? max : min;
}

export function isHumanActTool(tool: string): boolean {
    return HUMAN_ACT_TOOLS.has(tool);
}

export type HumanPaceState = {
    lastActMs: number;
    recentActMs: number[];
};

export function createHumanPaceState(): HumanPaceState {
    return { lastActMs: 0, recentActMs: [] };
}

function randomBetween(min: number, max: number): number {
    if (max <= min) return min;
    return min + Math.floor(Math.random() * (max - min + 1));
}

export function sleep(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
}

export async function waitBeforeHumanAct(state: HumanPaceState): Promise<number> {
    if (!humanLikeEnabled()) return 0;
    const target = randomBetween(humanLikeMinMs(), humanLikeMaxMs());
    const now = Date.now();
    const elapsed = state.lastActMs === 0 ? target : now - state.lastActMs;
    const waitMs = state.lastActMs === 0 ? 0 : Math.max(0, target - elapsed);
    if (waitMs > 0) await sleep(waitMs);
    const ts = Date.now();
    state.lastActMs = ts;
    const cutoff = ts - 2000;
    state.recentActMs = [...state.recentActMs.filter((t) => t >= cutoff), ts];
    return waitMs;
}

export function humanPaceRapidHint(state: HumanPaceState): string | null {
    if (!humanLikeEnabled()) return null;
    if (state.recentActMs.length >= 3) {
        return 'Human-like pace: 3+ desktop act tools in 2s — pause before more mouse/keyboard actions.';
    }
    return null;
}

/** Interpolate mouse move in steps with small delays when human-like is on. */
export async function humanMoveSteps(
    from: { x: number; y: number },
    to: { x: number; y: number },
    moveFn: (x: number, y: number) => void
): Promise<void> {
    if (!humanLikeEnabled()) {
        moveFn(to.x, to.y);
        return;
    }
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const dist = Math.hypot(dx, dy);
    const steps = Math.max(2, Math.min(25, Math.ceil(dist / 40)));
    for (let i = 1; i <= steps; i++) {
        const t = i / steps;
        moveFn(Math.round(from.x + dx * t), Math.round(from.y + dy * t));
        await sleep(randomBetween(8, 24));
    }
}

export function humanTypeDelayMs(): number {
    if (!humanLikeEnabled()) return 0;
    return randomBetween(25, 75);
}
