# Releasing `@agentruntime-labs/desktop-agent` to npm

Windows only. Licence: Apache-2.0. Current version: **0.3.0**.

## What the package ships (`files` in package.json)

`bin/`, `cli/` (without `*.test.mjs`), `dist/` (without `*.test.*` and source maps), `README.md`, `LICENSE`, `NOTICE`, `CHANGELOG.md`, `package.json`, and `docs/SAFETY.md`, `docs/MCP_TOOLS.md`, `docs/HYBRID.md`, `docs/THIRD_PARTY_LICENSES.md`. npm also adds `docs/README.md` automatically (any README is included); it is the desktop docs index. Not shipped: `src/`, tests, `scripts/`, `.github/`, `.cursor/`, the inherited browser-agent design docs, `node_modules`.

Expected tarball for 0.3.0: about 61 files, 60 kB packed, 214 kB unpacked.

## Pre-release checklist

1. **Version and changelog.** Bump `version` in package.json (`npm version <x.y.z> --no-git-tag-version`), add the section to `CHANGELOG.md`, update the version line in `docs/SAFETY.md`.
2. **Licences.** Re-run the dependency audit and refresh `docs/THIRD_PARTY_LICENSES.md`:
   ```powershell
   npm ls --omit=dev --all --long
   ```
   Every production dependency must be permissive (MIT, ISC, BSD, Apache-2.0, BlueOak). Stop on GPL, AGPL, LGPL, MPL, SSPL or unknown. If a dependency ships an Apache `NOTICE`, add its text to `NOTICE`. The `license` field must read `Apache-2.0` in package.json and in the root entry of package-lock.json. Every file under `src/`, `cli/`, `bin/` and `scripts/` carries `// SPDX-License-Identifier: Apache-2.0`.
3. **Clean build and tests.**
   ```powershell
   Remove-Item -Recurse -Force dist
   npm ci
   npm run build
   npm test
   ```
4. **Review the tarball** (no secrets, no test junk):
   ```powershell
   npm pack --dry-run
   ```
   Check: LICENSE and NOTICE present; no `*.test.*`, `.map`, `.env`, `src/`, `scripts/`; no tokens or personal paths. A scan of the 0.3.0 tarball found no key-like strings, no `C:\Users` paths and no test files.
5. **Live smoke test on a scratch window** (see `docs/SAFETY.md` "Testing safely"): `desktop-agent windows`, `focus`, `type`, `press`, `click`, `shot --window`, `clip`, `status`, `stop`, then clean up.
6. **Install check:** `node bin/desktop-agent.js doctor`, and `install --read-only --no-cursor --no-claude` prints the expected notice.

## Publish

```powershell
cd dev_tools\desktop-agent
npm whoami
npm publish --access public
```

(`prepublishOnly` runs the build.) From the monorepo, both packages: `dev_tools\scripts\publish-agent-npm.ps1`.

**GitHub Actions:** add repo secret `NPM_TOKEN`; push tag `v*` or run **Publish npm** (`.github/workflows/publish-npm.yml`).

First publish with bypass tokens and staged review: same as browser-agent, see its `RELEASE-NPM.md` (2FA publish, `npm stage list` / approve).

## Verify

```powershell
npm view @agentruntime-labs/desktop-agent version license
npx @agentruntime-labs/desktop-agent doctor
```

## End users

```powershell
npx @agentruntime-labs/desktop-agent install            # enables input tools (see Safety)
npx @agentruntime-labs/desktop-agent install --read-only
```
