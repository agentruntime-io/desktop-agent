# Splitting into `browser-agent` and `desktop-agent`

This monorepo is the **staging ground** for two GitHub repos under [agentruntime-io](https://github.com/agentruntime-io):

| GitHub repo | Source paths in this tree |
|-------------|---------------------------|
| [browser-agent](https://github.com/agentruntime-io/browser-agent) | `server/`, `extension/`, `openai-test-client/`, `docs/`, root `README.md`, `split/browser-agent/` overlays |
| [desktop-agent](https://github.com/agentruntime-io/desktop-agent) | Everything under `desktop/` (flattened to repo root), `split/desktop-agent/` overlays, **repeated** `docs/*` from browser canonical set |

**Repeated docs:** See [`docs/REPEATED_DOCS.md`](../docs/REPEATED_DOCS.md). Assemble stamps each repeated file with a **Repeated doc** callout and canonical GitHub link.

**Not exported** (stay here or elsewhere): `persona/`, local Cursor rules you do not copy, uncommitted experiments.

## Assemble locally

From the monorepo root (PowerShell):

```powershell
.\split\assemble-repos.ps1 -Repo both
```

Output: `../_repo-staging/browser-agent` and `../_repo-staging/desktop-agent` (sibling of this repo).

## Push to GitHub

```powershell
.\split\assemble-repos.ps1 -Repo both -Push
```

Creates an initial commit in each staging folder and pushes `main` to `agentruntime-io/*`. Commit messages include `[skip ci]` so sync pushes do not start workflows. Safe to re-run after edits here; use `-ForcePush` only if you intend to overwrite remote history.

**CI:** GitHub Actions in both repos are **manual** (`workflow_dispatch` only). Run from the Actions tab or `gh workflow run CI --repo agentruntime-io/browser-agent`.

## After the move

1. Clone each repo separately; build with the README in that repo.
2. **Cursor MCP:** use the `.cursor/mcp.json` in each repo (`browser-automation` vs `desktop-automation` server ids unchanged).
3. **Hybrid flows:** install **both** MCP servers; pair browser extension to the browser-agent bridge port.
4. Optional: add this monorepo as archived or trim to `persona/` only.

## MCP server names vs repo names

| GitHub repo | MCP `mcpServers` key | Entrypoint |
|-------------|----------------------|------------|
| `browser-agent` | `browser-automation` | `server/dist/main.js` |
| `desktop-agent` | `desktop-automation` | `dist/main.js` |
