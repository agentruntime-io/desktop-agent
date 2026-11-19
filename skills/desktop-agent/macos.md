# desktop-agent on macOS

**Status: not implemented.** Running desktop-agent on macOS returns a clear "unsupported platform" error. This file records what a port would need, so a future implementation keeps the same tool names and behaviour as the Windows version. Do not claim any of this works today.

## What a port would use (design notes)

| Capability | Likely macOS API |
|---|---|
| Mouse move and click | Quartz Event Services (`CGEventCreateMouseEvent`, `CGEventPost`) |
| Keyboard and text | `CGEventCreateKeyboardEvent`; Unicode text via `CGEventKeyboardSetUnicodeString` |
| Window list and bounds | `CGWindowListCopyWindowInfo` |
| Focus a window | Accessibility API (`AXUIElement`) or `NSRunningApplication.activate` |
| Screenshot of one window, even covered | `CGWindowListCreateImage` (or ScreenCaptureKit) |
| Clipboard | `NSPasteboard` |
| Spaces (virtual desktops) | No public API to enumerate or switch reliably; treat as unsupported at first |

## Differences the skill must teach once implemented

- **Permissions are granted by the user in System Settings** and cannot be requested by an agent: **Accessibility** (to send input) and **Screen Recording** (to capture windows). Without them input is ignored and screenshots are blank. Detect it and tell the user which one is missing.
- **Modifier key is Command**, not Control: `cmd+c`, `cmd+space`, `cmd+tab`. Key names in `press` would need a `cmd` alias.
- **Menu bar** is global and at the top of the screen, not in the window.
- **Retina scaling:** screenshot pixels are twice the point coordinates on most displays; convert before clicking.
- **Full-screen apps** live in their own Space; focusing them switches Space.
- Apple silicon and Intel behave the same for these APIs.

## Until it exists

Use browser-agent for anything inside Chrome, which works on macOS because it is a Chrome extension. For native apps, tell the user desktop-agent cannot control them on this platform yet.
