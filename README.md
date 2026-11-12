Repo: https://github.com/agentruntime-io/desktop-agent

# desktop-agent


Local stdio MCP server for **real OS mouse and keyboard** on Windows via Win32 `SendInput`. No paid nut.js dependency.

Use with **[browser-agent](https://github.com/agentruntime-io/browser-agent)** when extension synthetic clicks fail (Draft.js, strict `isTrusted` checks), or standalone for **native Windows apps** (video editors, file dialogs, DAWs).

## Requirements

- Windows 10/11
- Node.js 18+
- Cursor (or any MCP host)

## Install CLI (Cursor / Claude)

```bash
npm install
npm run build
desktop-agent install
```

Published:

```bash
npx @agentruntime-labs/desktop-agent install
```

Commands: `install`, `uninstall`, `doctor` (`desktop-agent install --help`).

## Manual MCP config (optional)

Add to `.cursor/mcp.json` (or use the CLI above):

```json
"desktop-automation": {
  "type": "stdio",
  "command": "node",
  "args": ["${workspaceFolder}/dist/main.js"],
  "env": {
    "DESKTOP_AUTOMATION_ENABLED": "1",
    "DESKTOP_AUTOMATION_HUMAN_LIKE": "1"
  }
}
```

Restart Cursor after changing MCP config.

## Environment

| Variable | Default | Purpose |
|---|---|---|
| `DESKTOP_AUTOMATION_ENABLED` | off | **Required** for mutating tools (move, click, drag, type, key, scroll, focus, clipboard) |
| `DESKTOP_AUTOMATION_HUMAN_LIKE` | off | Inter-action pacing, eased mouse moves, typed char delays |
| `DESKTOP_AUTOMATION_HUMAN_LIKE_MIN_MS` | 400 | Min gap between act tools |
| `DESKTOP_AUTOMATION_HUMAN_LIKE_MAX_MS` | 1200 | Max random gap between act tools |

## Tools

| Tool | Mutating | Description |
|---|---|---|
| `desktop_session_open` | no | Start workflow; returns `desktopSessionId` |
| `desktop_session_resume` | no | Resume prior session |
| `desktop_get_screen_info` | no | Screen size, virtual screen bounds, active window title |
| `desktop_get_cursor` | no | Current mouse position |
| `desktop_list_windows` | no | Visible windows with hwnd, title, bounds |
| `desktop_screenshot` | no | Full-screen or region PNG; optional `gridStep`, `showCursor` |
| `desktop_get_window_client_rect` | no | Win32 client-area screen origin |
| `desktop_debug_snapshot` | no | Screen + cursor + windows + optional screenshot bundle |
| `desktop_wait_for` | no | Poll until foreground window title contains substring |
| `desktop_resolve_grid_cell` | no | Decode cell id (e.g. C4) → centerX/centerY |
| `desktop_probe_click` | yes | Move to x,y; return cursor delta + optional grid screenshot |
| `desktop_move_mouse` | yes | Move cursor to screen x,y |
| `desktop_click` | yes | Click at x,y (left/right/middle, optional double) |
| `desktop_drag` | yes | Click-hold-drag-release (timeline scrub, trim handles) |
| `desktop_scroll` | yes | Wheel scroll at x,y (`deltaY` vertical, `deltaX` horizontal) |
| `desktop_type_text` | yes | Type into focused control |
| `desktop_press_key` | yes | Key or combo (`Enter`, `ctrl+l`, `alt+tab`, media keys) |
| `desktop_focus_window` | yes | Focus window by title substring |
| `desktop_clipboard_set` | yes | Write text to clipboard |
| `desktop_clipboard_get` | no | Read clipboard text |
| `desktop_clipboard_paste` | yes | Ctrl+V paste at focused control |

Pass `desktopSessionId` from `desktop_session_open` on related calls.

## Native app workflow (video editors, etc.)

```
1. desktop_session_open
2. desktop_list_windows titleContains=Resolve   → pick app
3. desktop_focus_window titleContains=DaVinci Resolve
4. desktop_get_window_client_rect               → clientScreenX/Y for region offsets
5. desktop_screenshot gridStep:100 left/top/width/height  → crop to timeline panel
6. desktop_resolve_grid_cell cellId=C4 gridStep:100 originX:... originY:...
7. desktop_drag fromX,fromY toX,toY             → scrub timeline or trim clip
8. desktop_scroll deltaX:3                      → horizontal timeline pan
9. desktop_press_key key=j                      → playback shortcut
10. desktop_wait_for windowTitleContains=Export → wait for render dialog
```

Import media via clipboard:

```
desktop_clipboard_set text="C:\path\to\clip.mp4"
desktop_focus_window titleContains=Resolve
desktop_press_key key=ctrl+i                    → import (app-specific)
desktop_clipboard_paste
desktop_press_key key=Enter
```

## Hybrid browser workflow

```
1. browser_session_open + browser_navigate https://x.com/compose
2. browser_get_element_screen_rect(ref) → centerX, centerY
3. desktop_focus_window titleContains=Chrome
4. desktop_probe_click x:centerX y:centerY screenshot:true
5. desktop_click centerX, centerY
6. desktop_type_text "hello"
```

Fallback when no DOM ref (OS dialogs): `desktop_screenshot(gridStep: 100)` → cell id → `desktop_resolve_grid_cell` → `desktop_click`.

## Safety

- Moves your **real** cursor and sends **real** keystrokes to the focused app.
- Default-off gate (`DESKTOP_AUTOMATION_ENABLED`) prevents accidental control.
- Not for CAPTCHA bypass or stealth automation.
- macOS/Linux: tools return errors until implemented.

## Development

```bash
npm run build
npm test
```
