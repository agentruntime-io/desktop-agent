> **Repeated doc (repo independence).** Canonical copy: [browser-agent `docs/REFERENCE_PROJECTS.md`](https://github.com/agentruntime-io/browser-agent/blob/main/docs/REFERENCE_PROJECTS.md). Prefer editing the canonical repo, then `split/assemble-repos.ps1`; or edit both copies deliberately.

# Reference projects (Phase 1 study)

Use these to **learn patterns and tool semantics**. Prefer **copying ideas** into a **small** codebase you own; avoid adopting large permission or injection models wholesale.

| Project | Use for | Caution |
|---------|---------|---------|
| **[real-browser-mcp](https://github.com/ofershap/real-browser-mcp)** | Extension + localhost + MCP loop; real profile. | Audit manifest & tools; gate `evaluate`/network if present. |
| **[chrome-devtools-mcp](https://github.com/ChromeDevTools/chrome-devtools-mcp)** | Tool naming/behavior reference. | Puppeteer/debug automation—not your daily-profile trust model. |
| **[mcp-chrome](https://github.com/hangwin/mcp-chrome)** | Feature inventory (tabs, extraction). | Broad permissions; MAIN-world injection patterns—do not mirror for v0. |
| **BrowserMCP-class products** | UX/setup benchmarks. | Treat as **opaque** until fully source-audited. |
| **[OpenChrome](https://github.com/shaun0927/openchrome)** | Optional engineering ideas (structure, retries). | **Not** a foundation if you reject stealth/anti-bot posture. |
| **[Nanobrowser](https://github.com/nanobrowser/nanobrowser)** | Side panel, task UX, confirmations. | Heavy product surface—not the MCP bridge reference. |

## Study outputs (checklist)

For each reference you actually clone/run, write down:

1. **Transport** — WebSocket vs native messaging; auth story.  
2. **Permissions** — manifest entries and why.  
3. **Snapshot model** — how refs are generated and kept stable.  
4. **Risky tools** — eval, injection, network, debugger.  
5. **What you will **not** port** — explicit list.

Store notes under `docs/notes/` (optional, per your workflow) so design decisions stay traceable.
