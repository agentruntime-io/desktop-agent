# npm — `@agentruntime-labs/desktop-agent`

Windows only.

**GitHub Actions:** add repo secret `NPM_TOKEN`; push tag `v*` or run **Publish npm** (`.github/workflows/publish-npm.yml`).

## Publish

```powershell
cd dev_tools\desktop-agent
npm whoami
npm install
npm run build
npm publish --access public
```

From the monorepo (both packages):

```powershell
cd dev_tools
.\scripts\publish-agent-npm.ps1
```

### First publish + bypass publish tokens (staged review)

Same as browser-agent: see `browser-agent/RELEASE-NPM.md` (placeholder `0.0.0-stage` on the website vs installable `0.1.x` on the registry, 2FA publish, `npm stage list` / approve).

Verify:

```powershell
npm view @agentruntime-labs/desktop-agent version
npx @agentruntime-labs/desktop-agent doctor
```

## End users

```bash
npx @agentruntime-labs/desktop-agent install
```
