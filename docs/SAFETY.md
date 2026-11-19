# Safety and threat model

desktop-agent gives an agent the same power you have at the keyboard and mouse. This document lists exactly what it can do, what stops it, and how to test it without risking your own data. Review date: 2026-11-19, version 0.3.0.

## Assets at risk

- **Anything visible or focused on your desktop**: documents, mail, chats, admin consoles, password managers.
- **Your clipboard** (may hold passwords or tokens).
- **Your screen contents** (screenshots go to the agent and, through it, to the model provider).
- **Account and system actions** reachable by keystroke (send, submit, delete, `alt+f4`, `win+r`).

## Actors

| Actor | Capability | Concern |
|---|---|---|
| **Agent (LLM + MCP client / CLI user)** | Calls any tool with the arguments it chooses | Mis-targeted clicks and typing; prompt injection from text on screen that tells it to act |
| **Local MCP server / daemon** | Runs as you, sends real input | Must not phone home (it makes no network calls except the loopback daemon API) |
| **Other local processes** | May reach `127.0.0.1` | Daemon API requires a random bearer token in `~/.ar_desktop/daemon.json`. Any process running as **you** can read that file, so it is protection against other users and browser pages, not against your own malware |
| **Web pages** | None | The daemon binds `127.0.0.1` only and rejects requests without the token; there is no page-callable API |

## Tool review

Every tool, whether it sends input, and its guard rails. "Gate" = refuses unless `DESKTOP_AUTOMATION_ENABLED=1`. "Blocklist" = also refused while a window matching `DESKTOP_AUTOMATION_BLOCKED_TITLES` is in front.

### Tools that send real input or change the desktop (gate; description carries a warning)

| Tool | Effect on the real desktop | Guard rails |
|---|---|---|
| `desktop_move_mouse` | Moves the user's cursor | Gate. No click |
| `desktop_probe_click` | Moves the cursor to x,y and reports where it landed (despite its name it does **not** click) | Gate |
| `desktop_click` | Clicks at x,y on the **visible** desktop, whatever is there | Gate, blocklist. Description tells the agent not to guess coordinates and to probe first |
| `desktop_drag` | Press, drag, release at screen points | Gate, blocklist |
| `desktop_scroll` | Wheel input to the window under x,y | Gate, blocklist |
| `desktop_type_text` | Types into the **foreground** control, not a chosen target | Gate, blocklist. Description: focus and verify the foreground window first; never type secrets into an unverified window |
| `desktop_press_key` | Any key combo to the foreground window: `alt+f4`, `win+r`, `win+ctrl+left` act on the whole desktop | Gate, blocklist. Description warns about desktop-wide combos |
| `desktop_focus_window` | Changes the foreground window; switches your view to another virtual desktop if needed | Gate. Description says so |
| `desktop_clipboard_set` | **Overwrites** the user's clipboard (previous contents lost) | Gate. Description says so |
| `desktop_clipboard_paste` | Sends Ctrl+V to the foreground window | Gate, blocklist |

### Read-only tools (no gate; they work even without `DESKTOP_AUTOMATION_ENABLED`)

`desktop_session_open/resume`, `desktop_get_screen_info`, `desktop_get_cursor`, `desktop_list_windows`, `desktop_get_window_client_rect`, `desktop_wait_for`, `desktop_resolve_grid_cell`, `desktop_debug_snapshot`, `desktop_screenshot`, `desktop_clipboard_get`.

These send no input, but they **disclose**: screenshots show everything on screen (including other windows when capturing the screen; `windowTitleContains` captures one window, even a covered or other-desktop one), window titles can contain document names and email subjects, and `desktop_clipboard_get` returns whatever the clipboard holds. `desktop-agent install --read-only` leaves exactly this set enabled.

## Defaults, stated plainly

- **Input is off unless enabled.** The server refuses input tools until `DESKTOP_AUTOMATION_ENABLED=1`.
- **`desktop-agent install` enables it** (and human-like pacing) so an installed agent can work. This is a deliberate default, announced in the installer output; `--read-only` opts out.
- **The CLI daemon enables it** for its own child server, because running a CLI command is the opt-in. Note this means the *first* CLI command of any kind, even `windows`, starts a daemon that can send input to anyone who holds the token.
- **Nothing is typed or clicked on startup.** No tool has a default text, target window or coordinates; every input requires explicit arguments. There is no hidden default that types into your windows.
- **No blocklist by default.** Tight limits are opt-in (`DESKTOP_AUTOMATION_BLOCKED_TITLES`); the platform trusts the agent unless you configure otherwise.
- No telemetry, no network calls, no persistent logging of typed text. State lives in `~/.ar_desktop` (daemon file, saved CLI screenshots, instance registry). CLI screenshots accumulate in `~/.ar_desktop/cli-out/`; delete them when finished, they may contain sensitive content.

## Configurable guard rail: blocked windows

`DESKTOP_AUTOMATION_BLOCKED_TITLES="keepass,bitwarden,password,bank"` (comma or semicolon separated, case-insensitive substrings). While the foreground window title contains an entry, the tools marked "blocklist" return `blocked_window` with a hint instead of acting. Limits: it checks the **foreground** window, not the window under a click point or the process; a window that changes its title or becomes foreground between the check and the input is not caught. Treat it as a seatbelt, not a sandbox.

## Known limits and risks

- **No target verification.** Input goes to whatever is in front. Agents should call `desktop_get_screen_info` (or use `--focus`/`desktop_focus_window`) immediately before typing. A window can take focus between that check and the keystrokes.
- **Multiple agents** share one cursor and keyboard and will interfere. One agent acts at a time (see README).
- **Elevated windows** ignore input from a non-elevated process (Windows UIPI); the tool reports success but nothing happens.
- **Virtual desktops:** clicks hit the visible desktop only.
- **Prompt injection:** text visible on screen is untrusted data. Do not let an agent act on instructions found in a window, document or web page.
- **`scripts/live-desktop-test.mjs`** drives the real desktop (clicks, types, Ctrl+A / Ctrl+C) and needs a sibling `browser-agent` checkout. If its test window loses focus, those keys reach whatever is in front. Close sensitive windows before running it, and do not touch the keyboard meanwhile.
- **Out of scope:** CAPTCHA bypass, stealth or anti-detection, controlling machines you do not own.

## Testing safely

1. Use a **scratch window you created for the test**: a small test form, a test app, or a new Notepad *file you opened yourself* (Windows 11 Notepad reuses one window with tabs; check what is in front first).
2. Close or minimise password managers, mail and chat. Set `DESKTOP_AUTOMATION_BLOCKED_TITLES` for anything you cannot close.
3. Start read-only: `desktop-agent windows`, `desktop-agent shot --window <scratch>`.
4. Act with `--focus <scratch title>` on every command, and confirm with `desktop-agent info` that the scratch window is in front.
5. Never test with real credentials, and never `type` text you would not want in an unintended window.
6. When done: `desktop-agent stop`, delete `~/.ar_desktop/cli-out`, close the scratch window.

## Tools and tiers (summary)

| Tier | Tools | Posture |
|---|---|---|
| A: read | everything in the read-only list | always available; screenshots and clipboard read disclose data |
| B: input | click, drag, scroll, type, press, paste | needs `DESKTOP_AUTOMATION_ENABLED=1`; blocklist applies |
| C: desktop-level | focus_window, clipboard_set, press_key desktop combos | needs `DESKTOP_AUTOMATION_ENABLED=1`; effects extend beyond one window (focus, desktop switch, clipboard) |

## Reporting a problem

Open an issue on the repository. Do not include screenshots or clipboard content that you consider sensitive.
