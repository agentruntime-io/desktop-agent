# desktop-agent

Real **mouse, keyboard, clipboard and window control for Windows**, for AI agents and for you. A local MCP server (stdio) plus a shell CLI, built on Win32 `SendInput`. No paid automation dependency.

- Use it from **Cursor, Claude Desktop** or any MCP host, **or from a plain shell** with no MCP host at all.
- Pair it with **[browser-agent](https://www.npmjs.com/package/@agentruntime-labs/browser-agent)**: browser-agent sees the page (DOM, refs), and desktop-agent adds real OS-level mouse and keyboard input for what a page cannot reach: native app windows, OS dialogs and file pickers, and canvas or widget content that ignores synthetic page events. Meant for testing your own apps and automating your own desktop.
- Licence: **Apache-2.0** ([LICENSE](LICENSE), [NOTICE](NOTICE), [third-party licences](docs/THIRD_PARTY_LICENSES.md)).

> **Safety first.** This moves your **real** cursor and sends **real** keystrokes to whatever window is in front. Read [Safety](#safety) and try it on a scratch window before pointing an agent at your desktop.

## Requirements

- Windows 10 or 11 (other platforms return a clear error; nothing else is implemented)
- Node.js 18 or newer

## Install

**From npm (recommended):**

```powershell
npx @agentruntime-labs/desktop-agent install
```

This registers the `desktop-automation` MCP server in Cursor (`~/.cursor/mcp.json`) and every Claude Desktop config it finds (classic and Microsoft Store/MSIX install). A timestamped `.bak-<time>` copy of each file is written first. Restart Cursor / Claude Desktop afterwards.

Options: `--cursor/--no-cursor`, `--claude/--no-claude`, `--read-only` (install without enabling input tools, see Safety). `--port`, `--cursor-port` and `--claude-port` are accepted for compatibility with browser-agent and ignored (there is no socket). Other commands: `uninstall`, `doctor`, `paths`.

**From a source checkout** (for people with access to the repository; most users want the npm install above):

```powershell
# inside your checkout of the desktop-agent repository
npm install
npm run build
npm link            # puts `desktop-agent` on your PATH
desktop-agent install
desktop-agent doctor
```

Manual MCP config (instead of `install`), for example `.cursor/mcp.json`:

```json
"desktop-automation": {
  "type": "stdio",
  "command": "node",
  "args": ["C:/path/to/desktop-agent/dist/main.js"],
  "env": { "DESKTOP_AUTOMATION_ENABLED": "1", "DESKTOP_AUTOMATION_HUMAN_LIKE": "1" }
}
```

Without `DESKTOP_AUTOMATION_ENABLED=1` only the read-only tools work.

## Shell CLI (no MCP host needed)

Every tool is callable from a shell. The first command starts a background **daemon**: it spawns the MCP server over stdio and exposes a loopback-only HTTP API (`127.0.0.1`) protected by a random bearer token, stored in `~/.ar_desktop/daemon.json`. Mutating tools are enabled for the daemon (typing the command is the opt-in); `daemon --human` adds human-like pacing. Same conventions as browser-agent.

```powershell
desktop-agent status                       # daemon, screen, connected MCP servers (Cursor, Claude, CLI)
desktop-agent tools [--json] [name]        # list tools / show one schema
desktop-agent call click x=640 y=400       # any tool: call <tool> [json | key=value ...] (desktop_ prefix optional)
desktop-agent wait [--timeout 60]          # wait until the daemon answers
desktop-agent stop                         # stop the daemon

desktop-agent windows [filter]             # list windows (all virtual desktops, minimised too)
desktop-agent focus Notepad                # focus by title substring
desktop-agent shot [--out f.png] [--grid 100] [--cursor] [--region l,t,w,h | --window <title> [--restore] | --client <title>]
desktop-agent click 640 400 [--right|--middle|--double]   # also: dblclick, rclick, move, drag x1 y1 x2 y2
desktop-agent scroll down 3 [--at x,y]     # up|down|left|right
desktop-agent type "hello"                 # real keystrokes into the focused control
desktop-agent press ctrl+s                 # key or combo
desktop-agent clip write "text" | clip read | clip paste
desktop-agent info | cursor | rect [title] | wait-for <title> | probe x y [--shot] | cell C4 --grid 100 | snapshot
```

- `--json` prints the full result; otherwise you get the structured payload. Images are written to `~/.ar_desktop/cli-out/` (or `--out`) and printed as `image: <path>`.
- Coordinates are screen pixels: `click 640 400` or `click 640,400`.
- `--focus <title>` on any action focuses that window first, in the same command (`desktop-agent type hi --focus Notepad`). Use it in scripts: another app can take the foreground between separate commands.
- Errors: a failing tool prints its structured error (`error`, `message`, `hint`) and the command exits 1.
- `DESKTOP_AUTOMATION_HOME` moves `~/.ar_desktop`. `desktop-agent help-control` prints this list.

### Screenshots of covered, minimised and other-desktop windows

`shot --window <title>` (MCP: `desktop_screenshot` with `windowTitleContains`) renders just that window with `PrintWindow`, so it works while other windows cover it and for windows on another virtual desktop. Windows does not render minimised windows: add `--restore` (`restoreIfMinimized: true`) to restore it without focus, capture, and minimise it again (best effort; it flashes briefly). Protected or GPU-only content (DRM video, some games) can return blank, reported as `window_blank`. `shot --client <title>` instead crops the *screen* to the window's client area (needs it visible).

### Virtual desktops

`windows` lists windows on every desktop with a `desktopId` and `onCurrentDesktop`. Capture works on any desktop. Input only reaches the **visible** desktop: `focus <title>` on a window of another desktop switches your view to it, after which clicks and typing work normally. Switch back with `press win+ctrl+left` / `win+ctrl+right`.

## MCP tools

Names are `desktop_*`. Full schemas and outputs: [docs/MCP_TOOLS.md](docs/MCP_TOOLS.md). Tools marked **input** send real input or change your desktop and need `DESKTOP_AUTOMATION_ENABLED=1`.

| Tool | Kind | What it does |
|---|---|---|
| `desktop_session_open` / `_resume` | read | Create/re-attach a `desktopSessionId` (pacing and labels) |
| `desktop_get_screen_info` | read | Screen size, virtual screen, foreground window title |
| `desktop_get_cursor` | read | Cursor position |
| `desktop_list_windows` | read | Windows with bounds, minimised flag, virtual desktop |
| `desktop_get_window_client_rect` | read | Window and client-area geometry |
| `desktop_screenshot` | read | Full screen, region, or one window (`windowTitleContains`); optional grid and cursor overlay |
| `desktop_debug_snapshot` | read | Screen + cursor + windows (+ screenshot) in one call |
| `desktop_wait_for` | read | Poll until the foreground window title contains text |
| `desktop_resolve_grid_cell` | read | Grid cell id (`C4`) to pixel coordinates |
| `desktop_clipboard_get` | read | Clipboard text (may contain secrets) |
| `desktop_probe_click` | **input** | Move to x,y and report the real cursor delta (no click) |
| `desktop_move_mouse` | **input** | Move the real cursor |
| `desktop_click` | **input** | Click (left/right/middle, optional double) |
| `desktop_drag` | **input** | Press, drag, release |
| `desktop_scroll` | **input** | Mouse wheel, vertical or horizontal |
| `desktop_type_text` | **input** | Type Unicode text into the focused control |
| `desktop_press_key` | **input** | Key or combo (`Enter`, `ctrl+l`, `alt+tab`, `win+ctrl+left`) |
| `desktop_focus_window` | **input** | Bring a window to the foreground (may switch virtual desktop) |
| `desktop_clipboard_set` | **input** | Overwrite the clipboard |
| `desktop_clipboard_paste` | **input** | Send Ctrl+V to the foreground window |

Typical native-app flow: `desktop_list_windows` → `desktop_focus_window` → `desktop_get_screen_info` (confirm) → `desktop_screenshot` with a grid → `desktop_resolve_grid_cell` → `desktop_probe_click` → `desktop_click`. Errors are `isError: true` with a JSON body `{ error, message, hint, recoveryTools }`.

## Environment

| Variable | Default | Purpose |
|---|---|---|
| `DESKTOP_AUTOMATION_ENABLED` | off | **Required** for every **input** tool |
| `DESKTOP_AUTOMATION_HUMAN_LIKE` | off | Pacing between actions, eased mouse movement, typed-character delays |
| `DESKTOP_AUTOMATION_HUMAN_LIKE_MIN_MS` / `_MAX_MS` | 400 / 1200 | Gap between actions in human-like mode |
| `DESKTOP_AUTOMATION_BLOCKED_TITLES` | empty | Comma-separated window-title substrings; click/drag/scroll/type/press/paste are refused while a matching window is in front |
| `DESKTOP_AUTOMATION_HOME` | `~/.ar_desktop` | State directory (daemon file, CLI output, instance registry) |

## Several agents and hosts

There is no single-owner lock. Cursor, Claude Desktop and the CLI daemon each run their **own** server process, so any number can be connected at once. `desktop-agent status` lists the live ones. They all share one physical cursor and keyboard, so **one agent should act at a time**: two acting simultaneously will fight over the mouse. Each action should focus its target first (`--focus <title>` or `desktop_focus_window`). Each process writes a small record to `~/.ar_desktop/instances/<pid>.json` and removes it on exit (stale ones are ignored).

## Safety

What it can do: move and click your real mouse anywhere on screen, type any text, press any key combo (including `alt+f4`, `win+r`), read and overwrite your clipboard, switch windows and virtual desktops, and screenshot your screen. It acts with **your** privileges and cannot tell a harmless window from a password manager.

- Input tools are off until `DESKTOP_AUTOMATION_ENABLED=1`. `desktop-agent install` enables it by default so agents can work; use `install --read-only` to opt out.
- **Test only on a scratch window** (a throwaway Notepad *document that you opened yourself*, a test app, a WinForms form) and never with sensitive windows open or in front. Windows 11 Notepad reuses an existing window and tabs, so check what is in front first.
- Set `DESKTOP_AUTOMATION_BLOCKED_TITLES=keepass,bitwarden,password,bank` to refuse input while such windows are in front.
- Always verify the foreground window (`desktop_get_screen_info`) before `desktop_type_text`; never type credentials.
- Not for CAPTCHA bypass, stealth, or controlling machines you do not own.

Full review, tool by tool: [docs/SAFETY.md](docs/SAFETY.md).

## Quoting text on the command line

The shell reads your line before `desktop-agent` does, so text with `&`, `?`, `%`, `#`, `;`, `|`, `*`, `$`, quotes or spaces can arrive damaged, or the command may never run. That is the shell, not the CLI.

| Shell | Quoting that works | Escape | Traps |
|---|---|---|---|
| **PowerShell** | Single quotes `'...'` are literal; a `'` inside is doubled `'it''s'` | backtick `` ` `` | Unquoted `&` is a parse error. Double quotes expand `$var`. In Windows PowerShell 5.1 a `"` inside an argument passed to a program is mangled: avoid inner double quotes, and for `call` prefer `key=value` over JSON |
| **cmd.exe** | Double quotes `"..."`; single quotes are not quotes | caret `^` | Unquoted `&` splits the line. `%NAME%` expands (`%%` in batch files) |
| **bash / Git Bash / zsh** | Single quotes `'...'`; a `'` inside is `'\''`. Double quotes still expand `$`, backtick and (bash) `!` | backslash | Unquoted `&` backgrounds the command; in zsh an unquoted `?` fails with "no matches found"; `#` after a space starts a comment |

Rule of thumb: single quotes in PowerShell, bash and zsh; double quotes in cmd.

**Avoid quoting entirely** by reading the text from stdin with `-`:

- PowerShell: `@'` newline text newline `'@ | desktop-agent type -`
- bash: `desktop-agent type - <<'EOF'` newline text newline `EOF`
- Same for the clipboard: `desktop-agent clip write -`

Do not "fix" text by encoding characters (for example `&` as `%26`): that changes what is typed. `call` accepts `key=value` pairs (`call click x=640 y=400`) or a JSON object; in PowerShell 5.1 use `key=value`.

## Troubleshooting

| Symptom | Cause and fix |
|---|---|
| `disabled` error from an input tool | `DESKTOP_AUTOMATION_ENABLED` is not `1` in the host's env (`install --read-only` was used, or manual config). Re-run `desktop-agent install`, restart the host |
| Host does not show the tools | Restart Cursor / Claude Desktop after `install`. Run `desktop-agent doctor` (is `dist/main.js` built?) and `desktop-agent paths` |
| `MCP server not built` | Run `npm install && npm run build` in the clone |
| `daemon did not start` | Run `desktop-agent daemon` in a terminal to see the error. A stale `~/.ar_desktop/daemon.json` is replaced automatically; `desktop-agent stop` cleans up |
| `'screenCapture_x.exe' is not recognized` | Your environment sets `NoDefaultCurrentDirectoryInExePath=1`. Fixed in 0.2.0+ (the server clears it before capturing) |
| `window_blank` | The window shows protected or GPU-only content. Bring it on screen and use a region screenshot |
| `window_minimized` | Add `--restore` / `restoreIfMinimized: true` |
| `window_not_found` | `desktop-agent windows <part of title>`; titles are matched as substrings |
| `blocked_window` | `DESKTOP_AUTOMATION_BLOCKED_TITLES` matched the foreground window. Focus another window or change the setting |
| Clicks land in the wrong place | Another window is on top, a different virtual desktop is visible, or coordinates are guesses. `focus` first, then `probe x y --shot` to check |
| Another app steals focus between commands | Use `--focus <title>` on the action |
| `click` on another virtual desktop's window does nothing useful | Input reaches only the visible desktop; `focus <title>` switches to it first |
| Input is ignored by an elevated (admin) window | Windows blocks input from a non-elevated process to an elevated window. Run the host elevated, or avoid that window |
| PowerShell says `r` / `type` is something else | Some words are PowerShell aliases; call `desktop-agent` explicitly |

## Development

```powershell
npm run build        # tsc -> dist
npm test             # vitest (pure parts: arg parsing, coordinates, keys, guard, desktop ids ...)
node scripts/live-desktop-test.mjs   # live test: drives your REAL desktop and needs a sibling browser-agent checkout; read docs/SAFETY.md first
```

Layout: `src/` MCP server and Win32 layer (`platform/win32`), `cli/` installer, daemon and shell control, `docs/` design notes. [CHANGELOG](CHANGELOG.md), [release process](RELEASE-NPM.md), [alignment with browser-agent](docs/ALIGNMENT.md).

## Licence

Apache-2.0. See [LICENSE](LICENSE) and [NOTICE](NOTICE). Dependency licences: [docs/THIRD_PARTY_LICENSES.md](docs/THIRD_PARTY_LICENSES.md).

Privacy policy: https://www.agentruntime.io/legal/desktop-agent-privacy (it makes no network connections; what it can access and what stays on your computer).

## Skill for Claude

A Claude skill lives in `skills/desktop-agent/` with one file per operating system (`windows.md` implemented; `macos.md` and `linux.md` are design notes for ports). Copy the `desktop-agent` folder into `~/.claude/skills/` (or a project's `.claude/skills/`) to use it.
