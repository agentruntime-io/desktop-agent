# Contributing

Thanks for looking. Issues and pull requests are welcome.

- **Security problems:** do not use a public issue; see [SECURITY.md](SECURITY.md).
- **Scope:** desktop-agent gives an agent the same input you have at the keyboard and mouse, for you to use on your own computer. Pull requests that add stealth or anti-detection behaviour, captcha solving, or ways to control machines you do not own will not be accepted.
- **Safety:** if you add a tool that sends input or changes the desktop, make it refuse unless `DESKTOP_AUTOMATION_ENABLED=1`, apply the blocked-titles guard, say its real effects in the tool description, and add it to the tool review in [docs/SAFETY.md](docs/SAFETY.md).
- **Privacy:** the tool makes no network calls and keeps no log of what was on screen. A change to that needs the privacy policy updated first.

## Build and test

```powershell
npm install
npm run build
npm test
```

`scripts/live-desktop-test.mjs` drives your real desktop; read [docs/SAFETY.md](docs/SAFETY.md) before running it.

Licence: contributions are accepted under Apache-2.0 (see [LICENSE](LICENSE)).
