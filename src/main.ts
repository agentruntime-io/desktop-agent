// SPDX-License-Identifier: Apache-2.0
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { desktopEnabled, isWindows } from './config.js';
import { loadPlatform } from './platform/index.js';
import { clientLabel, registerInstance } from './instances.js';
import { registerDesktopTools } from './tools.js';
import { ToolRuntime } from './toolRuntime.js';

async function main(): Promise<void> {
    const platform = await loadPlatform();
    const runtime = new ToolRuntime();

    console.error(`[desktop-automation] platform=${platform.platform}`);

    if (!isWindows()) {
        console.error('[desktop-automation] WARNING: only Windows (win32) is implemented');
    }

    const mcp = new McpServer(
        { name: 'desktop-automation', version: '0.3.0' },
        {
            instructions:
                'OS-level mouse, keyboard, and screen control on Windows via Win32 SendInput (real trusted input). ' +
                'Requires DESKTOP_AUTOMATION_ENABLED=1 for mutating tools (move, click, drag, type, key, scroll, focus, clipboard). ' +
                'Optional DESKTOP_AUTOMATION_HUMAN_LIKE=1 for pacing and eased mouse movement. ' +
                'Call desktop_session_open at the start of a workflow; pass desktopSessionId on related tools. ' +
                'Hybrid with browser-automation: browser_get_element_screen_rect(ref) → desktop_click(centerX, centerY). ' +
                'Native apps (video editors, file dialogs): desktop_list_windows → desktop_focus_window → ' +
                'desktop_screenshot(gridStep, region from desktop_get_window_client_rect) → grid cell → click/drag. ' +
                'Video editing: desktop_drag for timeline scrub/trim; desktop_scroll deltaX for horizontal pan; ' +
                'desktop_press_key for J/K/L shortcuts; desktop_clipboard_set + desktop_clipboard_paste for import paths. ' +
                'desktop_wait_for polls foreground window title after exports/dialogs. ' +
                'desktop_debug_snapshot bundles screen+cursor+windows+screenshot when stuck. ' +
                'Calibrate with desktop_probe_click. Win32 validation: desktop_get_window_client_rect. ' +
                'Use desktop_get_screen_info before focus; skip desktop_focus_window if activeWindowTitle already matches. ' +
                'This moves your real cursor — use only on machines you trust the agent to control.'
        }
    );

    runtime.setForegroundTitleProvider(() => platform.getActiveWindowTitle());
    runtime.registerSessionTools(mcp, platform.platform);
    registerDesktopTools(mcp, runtime, platform);

    // Visible to `desktop-agent status`; every host spawns its own server, so several can run at once.
    const instance = registerInstance({
        enabled: desktopEnabled(),
        client: clientLabel(null, process.env['DESKTOP_AUTOMATION_CLIENT'])
    });
    for (const sig of ['SIGINT', 'SIGTERM'] as const) {
        process.on(sig, () => {
            instance.remove();
            process.exit(0);
        });
    }
    process.on('exit', instance.remove);
    mcp.server.oninitialized = () => instance.update(clientLabel(mcp.server.getClientVersion()));

    const transport = new StdioServerTransport();
    await mcp.connect(transport);

    if (desktopEnabled() && isWindows()) {
        console.error('[desktop-automation] ready (mutating tools enabled)');
    } else {
        console.error('[desktop-automation] ready (read-only until DESKTOP_AUTOMATION_ENABLED=1)');
    }
}

main().catch((e) => {
    console.error('[desktop-automation] fatal', e);
    process.exit(1);
});
