# desktop-agent on Linux

**Status: not implemented.** Running desktop-agent on Linux returns a clear "unsupported platform" error. This file records what a port would need, so a future implementation keeps the same tool names and behaviour as the Windows version. Do not claim any of this works today.

## Two very different worlds

| | X11 | Wayland |
|---|---|---|
| Fake mouse and keys | XTest extension (`xdotool` style) works | Blocked by design for ordinary apps. Needs the compositor's portal (`RemoteDesktop`), a virtual input device (`uinput`, needs permission) or a compositor-specific tool |
| Window list, focus, bounds | EWMH and `_NET_ACTIVE_WINDOW` | Compositor-specific; no general API |
| Screenshot | `XGetImage` / XComposite per window | Screencast portal (`org.freedesktop.portal.ScreenCast`), with a prompt the user must approve |
| Clipboard | X selections | `wl-clipboard`, focus rules apply |

Most current distributions default to Wayland, so a port would need a Wayland path first or a clear "log in to an X11 session" instruction.

## Differences the skill must teach once implemented

- Say which session type is running (`$XDG_SESSION_TYPE`) before promising anything.
- On Wayland, screenshots and input prompt the user through the desktop portal; an agent cannot approve them.
- Many desktops have several workspaces; list and switch with the window manager, and treat other workspaces like Windows virtual desktops (capture may work, input reaches only the visible one).
- Key names follow X keysyms (`Super` instead of `win`).
- Permissions and sandboxes (Flatpak, Snap) can block input and capture.

## Until it exists

Use browser-agent for anything inside Chrome, which works on Linux because it is a Chrome extension. For native apps, tell the user desktop-agent cannot control them on this platform yet.
