# Alignment with browser-agent

Audit of desktop-agent against what browser-agent gained (shell CLI + daemon, multi-host, auto-connect), and what was changed. Reference: `browser-agent/cli/{main,daemon,control,hosts,mcp}.mjs` and `docs/MCP_TOOLS.md`.

## 1. Audit (before this change)

**Tools (21, all `desktop_*`, Zod in/out schemas, `structuredContent` + text mirror):**
`session_open/resume`, `get_screen_info`, `get_cursor`, `list_windows`, `screenshot` (region, grid, cursor overlay), `get_window_client_rect`, `debug_snapshot`, `wait_for`, `resolve_grid_cell`, `probe_click`, `move_mouse`, `click`, `drag`, `scroll`, `type_text`, `press_key`, `focus_window`, `clipboard_set/get/paste`.
Mutating tools are gated by `DESKTOP_AUTOMATION_ENABLED=1` (returns structured `disabled` error otherwise).

**Install / registration:** `desktop-agent install|uninstall|doctor`. Writes the `desktop-automation` server entry (`node dist/main.js`, env `DESKTOP_AUTOMATION_ENABLED=1`, `DESKTOP_AUTOMATION_HUMAN_LIKE=1`) into `~/.cursor/mcp.json` and every `claude_desktop_config.json` found (classic `%APPDATA%\Claude` and the MSIX `Packages\Claude_*` path). A timestamped `.bak-` copy is written first. Flags: `--cursor/--no-cursor`, `--claude/--no-claude`. No `paths`, no port flags.

**How hosts connect:** each host spawns its **own** stdio process of `dist/main.js`. There is no socket, no port, no shared state between hosts. State per process: a map of `desktopSessionId`s and human-pace timers.

**Non-MCP user today:** nothing. `npm start` starts a stdio server that waits for JSON-RPC on stdin; `scripts/live-desktop-test.mjs` is a dev test, not a CLI.

## 2. Gaps vs browser-agent

| browser-agent now has | desktop-agent before | Action |
|---|---|---|
| Shell CLI: `status wait tools call` + shortcuts, `--json` | none | **added** (`cli/control.mjs`) |
| Long-lived daemon spawning the MCP server over stdio, loopback HTTP + random bearer token, `~/.ar_browser/daemon.json` | none | **added** (`cli/daemon.mjs`, `~/.ar_desktop/daemon.json`) |
| Auto-start daemon on first command | n/a | **added** |
| Images written to a folder and replaced by a path | images only as MCP image blocks | **added** (`~/.ar_desktop/cli-out`) |
| Free-port picking | n/a | **added** (`freePort`, from 18895) |
| `paths` command, `--port/--cursor-port/--claude-port` | missing | **added** (`paths`; port flags accepted, see decisions) |
| Multi-host (one socket per MCP host) | works implicitly (one process per host) but invisible | **documented + instance registry** (see 3) |
| Auto-connect / reconnect | not needed: no socket to a remote peer | n/a |
| Structured errors with `hint` everywhere | 6 validation errors were plain text | **fixed** (`structuredError`) |
| `docs/MCP_TOOLS.md` tool tables | copy of browser-agent's browser doc (stale, wrong tools) | **rewritten** for the desktop tools |
| Unit tests for pure CLI parts | none for CLI | **added** (`cli/lib.test.mjs`, `src/instances.test.ts`) |

Not applicable: viewport/dark-mode emulation, recording, hidden-window screenshots, tabs, refs (all DOM/extension features). Hidden-window screenshots: added for desktop windows via `PrintWindow` (`desktop_screenshot windowTitleContains`, CLI `shot --window`): covered windows work directly, minimised ones with `restoreIfMinimized`/`--restore`.

## 3. Multi-host / multi-agent

**Finding:** there is no single-owner lock to remove. Every host (Cursor, Claude Desktop, the CLI daemon) runs its own server process, so any number can be connected at once. The shared resource is the one physical cursor/keyboard, which cannot be partitioned; the assumption (as in browser-agent) is **one agent acts at a time**.

**Minimal change:** each server process writes `~/.ar_desktop/instances/<pid>.json` (pid, start time, client name/version once the host initialises, mutating-enabled flag) and removes it on exit. `desktop-agent status` lists live instances (stale pid files are ignored and pruned). This gives the visibility browser-agent gets from its multi-connection list, without a coordinator and without changing tool behaviour. Failure to write the file never affects the server.

Deliberately **not** done: a cross-process input lease/mutex. It would add deadlock risk (a crashed host holding it) for a case the owner has said to assume away.

## 4. Decisions (ambiguous points, closest to browser-agent)

- **Daemon enables mutation.** The CLI daemon spawns the server with `DESKTOP_AUTOMATION_ENABLED=1` (typing the command is the explicit opt-in). `--human` turns on `DESKTOP_AUTOMATION_HUMAN_LIKE=1`. MCP host entries are unchanged.
- **Port flags.** There is no extension socket, so `--port/--cursor-port/--claude-port` are accepted by `install` for command-line compatibility with browser-agent but have no effect (a note is printed). `--claude-port` therefore does not break scripts shared between both packages.
- **Tool prefix.** `call click` resolves to `desktop_click`; `desktop_click` also works.
- **`windows`, `shot`, `click`, `press`, `clip`** keep browser-agent's names/meaning. `click` takes screen coordinates (`click 640 400` or `click 640,400`), not refs. `focus <title>` replaces browser-agent's `window focus <id>` (windows are matched by title substring); `window focus <title>` is accepted as an alias.
- **`status` exit code** is 0 when the daemon answers a read-only call, 1 otherwise.
- **Hybrid flow** (`docs/HYBRID.md`): `browser-agent call get_element_screen_rect ref=e12` → `desktop-agent click <centerX> <centerY>`, both from a shell, no MCP host.

## 4b. Bug found while testing

`desktop_screenshot` failed with `'screenCapture_1.3.2.exe' is not recognized` whenever the process environment had `NoDefaultCurrentDirectoryInExePath=1` (set by some agent harnesses): `screenshot-desktop`'s helper `.bat` calls its `.exe` by bare name from the cwd, which `cmd.exe` then refuses to search. Fixed in `src/platform/win32/screen.ts` by clearing that variable for the server process before capturing. This affected MCP hosts too, not just the CLI.

## 4c. Virtual desktops (tested)

- `desktop_list_windows` lists windows of all desktops and reports `desktopId` (GUID, via the documented `IVirtualDesktopManager`) and `onCurrentDesktop`. Minimised windows are now listed too (a size filter used to hide them).
- `desktop_screenshot windowTitleContains` (PrintWindow) captures a window on another desktop without switching.
- `desktop_focus_window` on a window of another desktop switches the user's view to it; click/type then work. A window that is already foreground on a non-visible desktop also receives typed keys, but screen-coordinate clicks always hit the *visible* desktop, so never click blind.
- Moving windows between desktops is not exposed (Windows only lets the owning process do it).

## 5. Left open

- `install` was run against the real configs (Cursor, Claude classic and MSIX); backups `.bak-<stamp>` sit next to each file. Restart both hosts to pick it up. Version bumped to 0.2.0 (not published).
- Windows 11 Notepad reuses one window/process, so use a dedicated scratch window for tests (this change was tested against a throwaway WinForms window).

- Cursor/Claude Desktop restart is still needed after `install` (host limitation).
- npm version bump / publish not done (no commits or pushes requested).
- No multi-monitor DPI-awareness work: coordinates are whatever the Win32 layer reports today.
