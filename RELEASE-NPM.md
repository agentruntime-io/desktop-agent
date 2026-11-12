# npm — `@agentruntime-labs/desktop-agent`

Windows only.

## Publish

```powershell
cd dev_tools\desktop-agent
npm whoami
npm install
npm run build
npm publish --access public
```

Verify:

```powershell
npm view @agentruntime-labs/desktop-agent version
npx @agentruntime-labs/desktop-agent@latest doctor
```

## End users

```bash
npx @agentruntime-labs/desktop-agent install
```
