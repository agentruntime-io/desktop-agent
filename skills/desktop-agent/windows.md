# desktop-agent on Windows (10 and 11)

Status: implemented. Built on Win32 `SendInput`, `PrintWindow` and the virtual-desktop APIs. No paid dependency.

## Commands (CLI)

`desktop-agent help-control` is the full list. The ones you use most:

| Task | Command |
|---|---|
| Is it running | `desktop-agent status` (starts the daemon on first use) |
| Screen and foreground window | `info` |
| Find windows | `windows [filter]` (shows bounds, minimised flag, virtual desktop) |
| Bring a window forward | `focus <title>` (may switch virtual desktop) |
| Screenshot | `shot --window <title>` (just that window), `shot --region l,t,w,h`, `shot --grid 8 --cursor` (grid for picking spots) |
| Click | `probe x y` then `click x y [--right\|--middle\|--double]`, `drag x1 y1 x2 y2`, `scroll down 3 --at x,y` |
| Type and keys | `type 'text'` (or `type -` from stdin), `press ctrl+s`, `press alt+tab` |
| Clipboard | `clip read`, `clip write 'text'`, `clip paste` |
| Any action in one command | add `--focus '<title>'` to focus that window first |

Coordinates are screen pixels. `cell C4 --grid 8` converts a grid cell id from a gridded screenshot to pixels.

## Windows-specific behaviour to rely on

- **Covered windows:** `shot --window <title>` uses `PrintWindow`, so it works while other windows cover the window and for windows on another virtual desktop.
- **Minimised windows are not drawn:** add `--restore` (restores without focus, captures, minimises again; flashes briefly).
- **Blank results:** protected or GPU-only content (DRM video, some games) can return a blank image, reported as `window_blank`. Capture the screen region instead (`shot --client <title>`, needs the window visible).
- **Virtual desktops:** `windows` lists every desktop with `desktopId` and `onCurrentDesktop`. Capture works on any desktop. Input reaches only the visible desktop; `focus` on another desktop's window switches your view to it first.
- **Elevated (admin) windows ignore input** from a non-elevated process. Run the host elevated or avoid that window.
- **Multiple monitors:** the virtual screen can have negative coordinates; use `info` and `windows` bounds, not guesses.
- **DPI scaling:** coordinates are real screen pixels. A browser's CSS pixels differ by the display scale; convert with the picture you took, not by assumption.
- **Notepad on Windows 11** reuses an existing window and tabs. Check what is in front before using it as a scratch window.

## Safety on Windows

Keys such as `alt+f4`, `win+r`, `ctrl+alt+del` combinations are possible: never send them unless the task is exactly that. Set `DESKTOP_AUTOMATION_BLOCKED_TITLES=keepass,bitwarden,password,bank` before working near sensitive windows. See `docs/SAFETY.md`.

## Test conditions that are safe

Open your own scratch Notepad document (or a test form), put a known marker in it, and verify clicks and typing by taking a region screenshot of that window afterwards. Close it when finished.
