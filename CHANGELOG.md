# Changelog

All notable changes to `@agentruntime-labs/desktop-agent`. Versions follow semver; 0.x may change between minors.

## 0.3.2 - 2026-11-30

The repository is public from this version. Small hardening and wording; no change to what the tools do.

- Daemon bearer token is now compared in constant time (`cli/daemon.mjs`).
- Tool descriptions say "real OS input" instead of "trusted input" (`src/main.ts`, `src/tools.ts`); README and `docs/HYBRID.md` describe the browser pairing in plain terms.
- Added `SECURITY.md` and `CONTRIBUTING.md`; `package.json` gets `bugs`. The publish workflow now runs only for `v*` tags or by hand from `main`, checks the tag against `package.json`, runs the tests first and publishes with npm provenance; actions are pinned to commit SHAs.
- Removed design notes inherited from browser-agent and the maintainer notes from the repository (they live in the AgentRuntime monorepo).
- `scripts/live-desktop-test.mjs` uses the `BROWSER_AGENT_*` setting names.

## 0.3.1 - 2026-11-22

Links only; no behaviour change. The README, shipped docs and `package.json` no longer link to the private GitHub repository (404 for users): they link to the npm pages and https://www.agentruntime.io/labs/desktop-agent, and the README links the privacy policy (https://www.agentruntime.io/legal/desktop-agent-privacy).

## 0.3.0 - 2026-11-19

### Licence and release readiness
- **Relicensed from MIT to Apache-2.0.** Added `LICENSE` (full Apache-2.0 text), `NOTICE`, `docs/THIRD_PARTY_LICENSES.md` (all runtime dependencies are permissive; no GPL/AGPL/unknown) and an `SPDX-License-Identifier: Apache-2.0` header on every source file.
- README rewritten (install via `npx` / `npm link`, CLI, tools, multi-host, safety, troubleshooting, shell quoting guide). `docs/SAFETY.md` rewritten for desktop-agent with a tool-by-tool review. `docs/MCP_TOOLS.md` documents the real tools.
- `files` now ships LICENSE, NOTICE, CHANGELOG and the safety/tool/licence docs, and excludes compiled test files.

### Safety
- New optional guard `DESKTOP_AUTOMATION_BLOCKED_TITLES`: click, drag, scroll, type, press and paste are refused (`blocked_window`) while a window whose title matches is in front.
- `desktop-agent install --read-only` installs without enabling input tools. The default install output now states plainly that input is enabled.
- Tool descriptions state real-world effects (clipboard overwrite, desktop-wide key combos, desktop switch on focus, input goes to the foreground window).

### CLI
- `type -` and `clip write -` read text from stdin (no shell quoting needed).

## 0.2.0 - 2026-11-19

### Added
- **Shell CLI** (no MCP host needed): `daemon`, `stop`, `status`, `wait`, `tools`, `call`, and shortcuts `info cursor windows focus rect wait-for move click dblclick rclick drag scroll probe cell type press shot snapshot window clip`. A background daemon (loopback HTTP + bearer token, `~/.ar_desktop/daemon.json`) starts on first use; `--json`; images saved to `~/.ar_desktop/cli-out`; `--focus <title>` focuses before acting.
- **Window capture** with `PrintWindow`: `desktop_screenshot windowTitleContains` (CLI `shot --window`) captures covered windows and windows on other virtual desktops; `restoreIfMinimized` / `--restore` for minimised ones.
- **Virtual desktops:** `desktop_list_windows` reports `desktopId` and `onCurrentDesktop`.
- **Multi-host visibility:** each server process registers in `~/.ar_desktop/instances`; `status` lists connected hosts. `paths` command; `--port`/`--claude-port` accepted for browser-agent parity.
- Structured `invalid_argument`, `window_not_found`, `window_minimized`, `window_blank`, `capture_failed` errors with hints.

### Fixed
- Screenshots failed when the environment set `NoDefaultCurrentDirectoryInExePath=1`.
- `desktop_list_windows` hid minimised windows; they are now listed with their restored size.

## 0.1.1
- Win32 out-param fixes (cursor and window rects), clipboard UTF-8, MCP image blocks for screenshots, live desktop test.

## 0.1.0
- Initial MCP server with install CLI for Cursor and Claude Desktop.
