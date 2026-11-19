---
name: desktop-agent
description: Control the user's real desktop (mouse, keyboard, clipboard, windows, screenshots) through the desktop-agent CLI or MCP tools. Use for native apps and anything outside a browser tab, for screenshots of one window even when covered, and with browser-agent for hybrid tasks. Currently implemented for Windows only; read the file for the user's operating system.
---

# desktop-agent

Real mouse, keyboard, clipboard and window control, plus screenshots. Works from a shell (`desktop-agent ...`, no MCP host needed) or as MCP tools (`desktop_*`). It acts with the user's privileges on their real machine, so it is careful by default.

**Pick the file for the operating system, then read it:**

| OS | Status | File |
|---|---|---|
| Windows 10 or 11 | Implemented (Win32 `SendInput`) | [windows.md](windows.md) |
| macOS | Not implemented. Design notes only | [macos.md](macos.md) |
| Linux | Not implemented. Design notes only | [linux.md](linux.md) |

Other platforms return a clear error. Do not promise a capability the OS file does not list.

## Rules that apply on every OS

1. **Real input moves the user's real cursor and keyboard.** Test only on a scratch window you opened yourself. Never test with sensitive windows open or in front. One agent acts at a time.
2. **Look before you act.** List windows, confirm the foreground window, take a screenshot, then act. Always verify the foreground window before typing.
3. **Never type or paste credentials, one-time codes or card numbers.** Stop and ask the user to do that step.
4. Do not click anything that sends, buys, deletes, installs or publishes unless the user asked for that exact action. Never spend money or in-app currency.
5. Do not read or print windows unrelated to the task. Filter lists first.
6. Input tools are off until the environment enables them (`DESKTOP_AUTOMATION_ENABLED=1`). Do not turn that on yourself. A block list (`DESKTOP_AUTOMATION_BLOCKED_TITLES`) refuses input while a matching window (password manager, bank) is in front: never work around it.
7. After each action, take a small screenshot (a region or one window) to confirm it landed. Prefer cropping over full screens.

## The loop

`windows` (find the window) → `focus <title>` → `info` (confirm the screen and foreground window) → `shot --window <title>` or `shot --grid 8` → pick a spot → `probe x y` (move there, report where the cursor really went, no click) → `click x y` → `shot --region ...` to verify.

## With browser-agent (hybrid)

Use browser-agent for what is inside a web page (elements, refs, tabs, profiles) and desktop-agent for the operating system around it (native dialogs, file pickers, other apps, which window is in front, which monitor). A page canvas or game that ignores browser-agent's page events can still be clicked with real desktop input; capture just that window with `shot --window` and convert coordinates from the picture. See `docs/HYBRID.md`.

## Quoting

The shell reads the line first. In PowerShell put text in single quotes; use `type -` or `clip write -` to read text from stdin when it contains `&`, quotes or newlines. Details: the README's quoting section.
