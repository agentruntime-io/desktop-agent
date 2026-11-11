# Hybrid browser + desktop

This MCP server sends **real OS input** (Win32). It does not see the DOM.

For web automation, use **[browser-agent](https://github.com/agentruntime-io/browser-agent)** for structure, refs, and navigation. When `browser_click_element` fails or the page requires trusted events:

1. `browser_get_element_screen_rect` (browser MCP) → `centerX` / `centerY`
2. `desktop_probe_click` → `desktop_click` (this MCP)

Enable both servers in Cursor (see each repo’s `.cursor/mcp.json`).
