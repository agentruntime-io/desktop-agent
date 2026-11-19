# MCP tools

Tools exposed by the desktop-agent stdio MCP server (`dist/main.js`, server name `desktop-automation`). Names are `desktop_*` (letters, digits, underscores only, so Cursor accepts them). Every tool has a Zod `inputSchema`/`outputSchema` and returns `structuredContent`; the text block mirrors it as JSON. Screenshots also arrive as an MCP **image content block** (the text block carries a marker instead of base64).

**Gate:** mutating tools return a structured `disabled` error unless `DESKTOP_AUTOMATION_ENABLED=1`.
**Sessions:** every tool accepts an optional `desktopSessionId` (from `desktop_session_open`); omitted → the active/default session.
**Without an MCP host:** every tool below is callable from a shell, `desktop-agent call <tool> [json | key=value ...]`, or via a shortcut (last column). See README "Shell CLI".

All coordinates are **screen pixels** (virtual screen, origin top-left of the primary monitor; negative values occur on monitors left of/above it).

## Tools

| Tool | Mutating | Input (required **bold**) | Output | CLI shortcut |
|---|---|---|---|---|
| `desktop_session_open` | no | `label?` | `desktopSessionId, enabled, platform` | – |
| `desktop_session_resume` | no | **`desktopSessionId`** | `resumed` | – |
| `desktop_get_screen_info` | no | – | `width, height, activeWindowTitle, virtualScreen` | `info` |
| `desktop_get_cursor` | no | – | `x, y` | `cursor` |
| `desktop_list_windows` | no | `titleContains?` | `windows[{hwnd,title,windowRect,isForeground,isMinimized,desktopId?,onCurrentDesktop?}], count` | `windows [filter]` |
| `desktop_get_window_client_rect` | no | `titleContains?` (default foreground) | `found, windowRect, clientRect, clientScreenX, clientScreenY` | `rect [title]` |
| `desktop_screenshot` | no | `gridStep?, showCursor?, left?/top?/width?/height?` (all four or none), or `windowTitleContains` + `restoreIfMinimized?` (one window via PrintWindow; works when covered; not combinable with a region) | `screenshot{mimeType,dataBase64,width,height}, grid?, cursor?, region?, window?` | `shot` |
| `desktop_debug_snapshot` | no | `screenshot?, gridStep?, titleContains?` | screen + cursor + windows (+ screenshot) | `snapshot [--shot]` |
| `desktop_wait_for` | no | **`windowTitleContains`**, `timeoutMs?, pollMs?` | `matched, timedOut, elapsedMs` | `wait-for <title>` |
| `desktop_resolve_grid_cell` | no | **`cellId, gridStep`**, `originX?, originY?` | `centerX, centerY, column, row` | `cell <id> --grid n` |
| `desktop_clipboard_get` | no | – | `text, length` | `clip read` |
| `desktop_probe_click` | yes | **`x, y`**, `screenshot?, gridStep?` | `requested, actual, delta` | `probe x y` |
| `desktop_move_mouse` | yes | **`x, y`** | `x, y` | `move x y` |
| `desktop_click` | yes | **`x, y`**, `button?, doubleClick?` | `x, y, button, doubleClick` | `click` / `dblclick` / `rclick` |
| `desktop_drag` | yes | **`fromX, fromY, toX, toY`**, `button?` | same | `drag x1 y1 x2 y2` |
| `desktop_scroll` | yes | **`x, y`**, `deltaY?, deltaX?` (≥ one; `deltaY>0` = up, `deltaX>0` = right) | same | `scroll <dir> [n]` |
| `desktop_type_text` | yes | **`text`** | `typed, length, durationMs` | `type <text>` |
| `desktop_press_key` | yes | **`key`** (`Enter`, `ctrl+l`, `alt+tab`, media keys) | `key` | `press <key>` |
| `desktop_focus_window` | yes | **`titleContains`** | `focused, windowTitle, alreadyFocused?` | `focus <title>` |
| `desktop_clipboard_set` | yes | **`text`** | `text, length` | `clip write <text>` |
| `desktop_clipboard_paste` | yes | – | `pasted` | `clip paste` |

## Errors

Same shape as browser-agent: `isError: true` and a single text block holding JSON:

```json
{ "error": "invalid_argument", "message": "text is required.", "hint": "Pass the text to type.", "recoveryTools": ["desktop_get_screen_info"] }
```

Codes: `disabled` (gate off), `invalid_argument` (missing/contradictory input), `window_not_found` / `window_minimized` / `window_blank` / `capture_failed` (window capture), `internal` (other Win32/capture failure). From the CLI the text is printed as-is and the exit code is 1.

## Hybrid with browser-agent

`browser_get_element_screen_rect(ref)` → `centerX/centerY` → `desktop_probe_click` → `desktop_click`. Details: [HYBRID.md](HYBRID.md).

## Not provided (browser-agent only)

DOM/refs, tabs, viewport and colour-scheme emulation, recording, hidden-window screenshots. Screen screenshots capture what is on screen; use `windowTitleContains` to capture a covered window (and `restoreIfMinimized` for a minimised one).
