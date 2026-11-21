# Desktop MCP (sibling server)

Win32 stdio MCP: **real** mouse, keyboard, clipboard, screenshots. Repo: [desktop-agent](https://www.npmjs.com/package/@agentruntime-labs/desktop-agent).

## Requirements

- Windows 10/11, Node 18+
- `DESKTOP_AUTOMATION_ENABLED=1` in MCP env (mutating tools off by default)

## Entrypoint

```json
"desktop-automation": {
  "command": "node",
  "args": ["${workspaceFolder}/dist/main.js"],
  "env": {
    "DESKTOP_AUTOMATION_ENABLED": "1"
  }
}
```

(Path is for **desktop-agent** clone root; browser-agent uses only the browser server in its `.cursor/mcp.json`.)

## Tools (summary)

| Tool | Role |
|------|------|
| `desktop_session_open` / `desktop_session_resume` | Session ids |
| `desktop_screenshot`, `desktop_resolve_grid_cell` | Screen + grid targeting |
| `desktop_probe_click`, `desktop_click`, `desktop_drag`, `desktop_scroll` | Pointer |
| `desktop_type_text`, `desktop_press_key` | Keyboard |
| `desktop_focus_window`, `desktop_list_windows` | Window focus |
| `desktop_clipboard_*` | Clipboard path imports |

Full table, env vars, and native-app recipes: **`README.md`** at this repo root. Per-tool schemas: [MCP_TOOLS.md](MCP_TOOLS.md). Without an MCP host: `desktop-agent call <tool>` / shortcuts (README "Shell CLI"). Alignment notes: [ALIGNMENT.md](ALIGNMENT.md).

## When to use with browser-agent

See **`docs/HYBRID.md`**.
