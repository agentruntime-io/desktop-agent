# Security policy

desktop-agent sends real mouse and keyboard input to your computer, so security reports matter.

## Reporting a vulnerability

Please do **not** open a public issue for a security problem.

- Use **GitHub private vulnerability reporting**: the **Security** tab of this repository, then **Report a vulnerability**.
- Or email **security@agentruntime.io**. Send what you found, how to reproduce it, and the version (`npm ls -g @agentruntime-labs/desktop-agent`).

We aim to acknowledge a report within 5 working days. We will tell you when it is fixed, and credit you if you want.

## What is in scope

- The MCP server and the command line daemon (`src/`, `cli/`): for example another program or a web page gaining control through the daemon's local API, the daemon token leaking, or an input tool working while `DESKTOP_AUTOMATION_ENABLED` is not set.
- The package published on npm as `@agentruntime-labs/desktop-agent`.

## Known design limits (not vulnerabilities)

- An agent you connect can click, type and read your screen and clipboard with your privileges. See [docs/SAFETY.md](docs/SAFETY.md) for what it can do and how to limit it (`install --read-only`, `DESKTOP_AUTOMATION_BLOCKED_TITLES`).
- A program running as you can read `~/.ar_desktop/daemon.json` and use the daemon.
- Windows blocks input from a non-elevated process to an elevated window.

## Supported versions

Only the latest release on npm receives fixes.
