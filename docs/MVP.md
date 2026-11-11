> **Repeated doc (repo independence).** Canonical copy: [browser-agent `docs/MVP.md`](https://github.com/agentruntime-io/browser-agent/blob/main/docs/MVP.md). Prefer editing the canonical repo, then `split/assemble-repos.ps1`; or edit both copies deliberately.

# MVP scope

## Status

**v0 shipped.** The loop is proven in production dogfooding:

`MCP client → local MCP server → localhost bridge → extension → page → structured reply`

The openai-test-client + session JSONL logs validate multi-step flows (e.g. Google SERP → five bot-detector sites sequentially).

## Goal (original)

Ship a **boring**, reviewable connector with **strict** tab scope and **gated** dangerous capabilities.

## Deliverables

| Deliverable | Status |
|-------------|--------|
| **Extension** | Connects to local server; target tab; content script snapshot + actions. |
| **Bridge** | Localhost WebSocket + session binding; versioned wire (`v1`). |
| **MCP server** | stdio MCP; tools below + extras; structured outputs (Zod). |
| **openai-test-client** | Skills, session log, navigate discipline, gpt-5.1 default. |
| **Docs** | [MCP_TOOLS](./MCP_TOOLS.md), [MESSAGES](./MESSAGES.md), [SAFETY](./SAFETY.md) — keep aligned with shipped behavior. |

## MCP tools (shipped)

Canonical names and JSON Schemas: [MCP_TOOLS](./MCP_TOOLS.md).

### Core (v0)

| Tool | Purpose |
|------|---------|
| `browser_navigate` | Load http(s) URL in connected tab. |
| `browser_get_current_tab` | Title, URL, tab id. |
| `browser_get_page_text` | Visible text (bounded). |
| `browser_get_page_structure` | Snapshot with stable refs; viewportOnly + stats. |
| `browser_click_element` | Click by ref. |
| `browser_fill_input` | Fill by ref. |
| `browser_screenshot_visible` | Viewport capture. |
| `browser_wait` | Short DOM settle wait. |

### Post-v0 (shipped)

| Tool | Purpose |
|------|---------|
| `browser_wait_for` | Poll URL/text (replaces blind `browser_wait` after navigate). |
| `browser_find_nodes` | Filter structure by role/name/tag. |
| `browser_debug_snapshot` | Tab + structure + text preview + optional screenshot/network. |
| `browser_screenshot_element` | Crop element by ref. |
| `browser_console_recent` / `browser_network_recent` | Bounded diagnostics. |
| `browser_set_file_input` | File upload via ref. |
| `browser_evaluate` | Gated (`BROWSER_AUTOMATION_ALLOW_EVAL=1`). |
| `browser_assert_*` | URL/text gates for agent workflows. |
| Tab / navigation extras | `browser_go_back`, `browser_reload`, `browser_tab_*`, etc. |

## Explicitly still out of scope

- Stealth / anti-bot / fingerprint spoofing  
- Remote/cloud relay  
- Autonomous multi-tab workflows without user intent  
- Cookie/storage editing without explicit product design  

## Definition of done (v0) — met

- E2E: snapshot → click → screenshot (Playwright + real extension).  
- CI: unit + E2E under xvfb.  
- Safety doc matches gated eval and diagnostics tiers.  
- Dogfood: multi-site survey with JSONL audit trail.

## Suggested next (v0.1)

1. Client navigate discipline + depth (done in openai-test-client).  
2. SERP hub patterns in client skills (done).  
3. Optional: two-tab SERP workflow; Amazon/captcha human-in-the-loop.

See [`openai-test-client/README.md`](openai-test-client/README.md) for client env, skills, and tests.
