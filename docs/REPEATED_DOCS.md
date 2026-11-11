> **Repeated doc (repo independence).** Canonical copy: [browser-agent `docs/REPEATED_DOCS.md`](https://github.com/agentruntime-io/browser-agent/blob/main/docs/REPEATED_DOCS.md). Prefer editing the canonical repo, then `split/assemble-repos.ps1`; or edit both copies deliberately.

# Repeated docs (repo independence)

Some markdown is **copied into both** [browser-agent](https://github.com/agentruntime-io/browser-agent) and [desktop-agent](https://github.com/agentruntime-io/desktop-agent) so each clone is usable without the other. Each repeated file starts with a **Repeated doc** callout naming the **canonical** repo/path.

**Source of truth for assembly:** this monorepo’s `docs/` plus `split/*/docs/` overlays. Re-sync with `.\split\assemble-repos.ps1`.

## Matrix

| Document | Canonical repo | Repeated in | Notes |
|----------|----------------|-------------|--------|
| `docs/ARCHITECTURE.md` | browser-agent | desktop-agent | Extension + bridge architecture |
| `docs/EXTENSION_MANIFEST.md` | browser-agent | desktop-agent | MV3; relevant for hybrid users |
| `docs/MCP_TOOLS.md` | browser-agent | desktop-agent | Browser MCP tools + bridge |
| `docs/MESSAGES.md` | browser-agent | desktop-agent | WebSocket wire protocol |
| `docs/MVP.md` | browser-agent | desktop-agent | |
| `docs/README.md` | browser-agent | desktop-agent | Doc index (desktop intro added on repeat) |
| `docs/REFERENCE_PROJECTS.md` | browser-agent | desktop-agent | |
| `docs/SAFETY.md` | browser-agent | desktop-agent | |
| `docs/VISION.md` | browser-agent | desktop-agent | |
| `docs/SPLIT_REPOS.md` | browser-agent | desktop-agent | Split/history notes |
| `docs/HYBRID.md` | desktop-agent | browser-agent | Browser + desktop pairing |
| `docs/DESKTOP_MCP.md` | desktop-agent | browser-agent | Desktop MCP summary (full detail: desktop-agent `README.md`) |

## Editing workflow

1. **Prefer editing canonical side** (table above), then run assemble and push both repos.
2. **Emergency edit in one GitHub repo only:** update the other copy or drift is intentional—remove/update the repeated callout if you fork content permanently.
