# Hybrid browser + desktop

This MCP server sends **real OS input** (Win32). It does not see the DOM.

For web automation, use **[browser-agent](https://www.npmjs.com/package/@agentruntime-labs/browser-agent)** for structure, refs, and navigation. When `browser_click_element` cannot do it (canvas or widget content that ignores synthetic page events, or a native dialog outside the page), use real OS input on your own desktop:

1. `browser_get_element_screen_rect` (browser MCP) → `centerX` / `centerY`
2. `desktop_probe_click` → `desktop_click` (this MCP)

Enable both servers in Cursor (see each repo’s `.cursor/mcp.json`).

## From a shell (no MCP host)

Both packages have the same CLI conventions (daemon on first use, loopback HTTP + token file, `--json`), so the flow works from a script:

```powershell
browser-agent call get_element_screen_rect ref=e12 --json      # -> centerX, centerY
desktop-agent focus Chrome
desktop-agent probe 640 400 --shot                              # verify cursor placement
desktop-agent click 640 400
desktop-agent type "hello"
```

The two daemons are independent (`~/.ar_browser` and `~/.ar_desktop`) and can run together. Only one agent should act at a time: there is one physical cursor and keyboard.
