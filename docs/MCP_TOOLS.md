> **Repeated doc (repo independence).** Canonical copy: [browser-agent `docs/MCP_TOOLS.md`](https://github.com/agentruntime-io/browser-agent/blob/main/docs/MCP_TOOLS.md). Prefer editing the canonical repo, then `split/assemble-repos.ps1`; or edit both copies deliberately.

# MCP tools (v0 schemas)

This document specifies **MCP tool definitions** exposed by the local stdio MCP server: `name`, `description`, and **`inputSchema`** (JSON Schema; MCP defaults to **JSON Schema 2020-12** when no `$schema` is set—see [MCP tools in the spec](https://modelcontextprotocol.io/specification/2024-11-05/server/tools)).

**Implementation:** The server also registers a Zod **`outputSchema`** per tool and returns **`structuredContent`** validated at runtime (`server/src/toolSchemas.ts`). Prefer consuming **`structuredContent`** in MCP clients when available; the `text` content mirrors it as JSON for convenience.

**Cursor:** Hosts like Cursor require MCP tool `name`s to be **letters, digits, and underscores only** (no dots). Names use the `browser_*` pattern, not `browser.*`.

**v0 rule:** No arbitrary `evaluate` unless the MCP host sets **`BROWSER_AUTOMATION_ALLOW_EVAL=1`**. Console and network tools are **metadata-only** (no response bodies). Tools operate on a **connected tab** unless explicitly noted; several DOM tools accept optional **`frameId`** for subframe targeting.

## Bridge mapping

The MCP server maps each tool to a WebSocket **`request.method`** (short name) for the extension. Use this table as the single source of truth.

| MCP tool name | Bridge `method` |
|---------------|-----------------|
| `browser_navigate` | `navigate` |
| `browser_get_current_tab` | `get_current_tab` |
| `browser_get_tabs` | `get_tabs` |
| `browser_get_page_text` | `get_page_text` |
| `browser_get_page_structure` | `get_page_structure` |
| `browser_click_element` | `click_element` |
| `browser_fill_input` | `fill_input` |
| `browser_press_key` | `press_key` |
| `browser_scroll` | `scroll` |
| `browser_select_option` | `select_option` |
| `browser_hover` | `hover` |
| `browser_go_back` | `go_back` |
| `browser_reload` | `reload` |
| `browser_tab_open` | `tab_open` |
| `browser_tab_close` | `tab_close` |
| `browser_tab_activate` | `tab_activate` |
| `browser_screenshot_visible` | `screenshot_visible` |
| `browser_get_selected_text` | `get_selected_text` |
| `browser_wait` | `wait` |
| `browser_wait_for` | `wait_for` |
| `browser_ask_confirmation` | `ask_confirmation` |
| `browser_find_nodes` | *(server composes `get_page_structure`)* |
| `browser_screenshot_element` | `screenshot_element` |
| `browser_console_recent` | `console_recent` |
| `browser_network_recent` | `get_network_log` |
| `browser_set_file_input` | `set_file_input` |
| `browser_get_element_screen_rect` | `get_ref_screen_rect` |
| `browser_evaluate` | `evaluate_expression` |
| `browser_assert_url_contains` | *(server composes `get_current_tab`)* |
| `browser_assert_text_contains` | *(server composes `get_page_text`)* |

Parameters **`tabId`** and **`frameId`** (where supported) are passed through to the extension; omit **`tabId`** to use the user-connected tab from the popup.

## Shared types (informal)

These appear inside `inputSchema` / results; document as conventions until you add `outputSchema`.

| Type | Meaning |
|------|--------|
| `TabId` | Chrome internal tab id (integer). |
| `ElementRef` | Opaque string from latest snapshot for **this** tab (invalid after major navigation unless implementation refreshes). |
| `Url` | string (absolute URL of loaded page). |

---

## Tool definitions

### `browser_navigate`

Navigates the **connected** tab to an absolute **http** or **https** URL (rejects `javascript:`, `file:`, etc. at the extension).

**inputSchema:**

```json
{
  "type": "object",
  "properties": {
    "tabId": { "type": "integer", "description": "Optional; defaults to connected tab." },
    "url": { "type": "string", "minLength": 1 }
  },
  "required": ["url"],
  "additionalProperties": false
}
```

**Result (informal):** `{ "navigated": true, "tabId": 1, "url": "https://...", "pendingUrl": "..." }`

---

### `browser_get_current_tab`

Returns metadata for the **connected** tab.

**inputSchema:**

```json
{
  "type": "object",
  "properties": {},
  "additionalProperties": false
}
```

**Result (informal JSON):**

```json
{
  "tabId": 1234567890,
  "title": "Page title",
  "url": "https://example.com/",
  "windowId": 1,
  "active": true
}
```

---

### `browser_get_tabs`

**Optional in v0.** If implemented, return **minimal** metadata only (no full DOM); consider omitting from first release per [MVP](./MVP.md).

**inputSchema:**

```json
{
  "type": "object",
  "properties": {
    "activeOnly": {
      "type": "boolean",
      "description": "If true, only the active tab in the current window.",
      "default": false
    }
  },
  "additionalProperties": false
}
```

**Result:** `{ "tabs": [ { "tabId", "title", "url", "active" } ] }`

---

### `browser_get_page_text`

Extract **visible** text; server/extension must **truncate** to `maxChars`.

**inputSchema:**

```json
{
  "type": "object",
  "properties": {
    "tabId": {
      "type": "integer",
      "description": "Target tab. Omit to use the connected tab."
    },
    "maxChars": {
      "type": "integer",
      "minimum": 1000,
      "maximum": 500000,
      "default": 50000,
      "description": "Hard cap for returned text length."
    }
  },
  "additionalProperties": false
}
```

**Result:** `{ "url", "text", "truncated": true|false }`

---

### `browser_get_page_structure`

Structured snapshot for modeling + stable refs for actions. Exact node shape is implementation-defined but should stay **accessibility-oriented** (role, name, hints) rather than dumping raw HTML.

**inputSchema:**

```json
{
  "type": "object",
  "properties": {
    "tabId": { "type": "integer" },
    "maxNodes": {
      "type": "integer",
      "minimum": 10,
      "maximum": 5000,
      "default": 500
    },
    "includeRects": {
      "type": "boolean",
      "default": true,
      "description": "Include viewport-relative bounding boxes for disambiguation."
    }
  },
  "additionalProperties": false
}
```

**Result (example shape):**

```json
{
  "url": "https://example.com/",
  "viewport": { "width": 1200, "height": 800, "scrollX": 0, "scrollY": 0 },
  "nodes": [
    {
      "ref": "e12",
      "role": "button",
      "name": "Submit",
      "tag": "button",
      "hint": "Submit · primary",
      "rect": { "x": 10, "y": 200, "w": 80, "h": 32 },
      "disabled": false
    }
  ]
}
```

---

### `browser_click_element`

Click element identified by **`ref`** from the latest structure snapshot.

**inputSchema:**

```json
{
  "type": "object",
  "properties": {
    "tabId": { "type": "integer" },
    "ref": { "type": "string", "minLength": 1 },
    "button": {
      "type": "string",
      "enum": ["left", "middle", "right"],
      "default": "left"
    }
  },
  "required": ["ref"],
  "additionalProperties": false
}
```

**Result:** `{ "clicked": true, "ref": "e12" }`  
On ambiguous or stale ref: bridge returns `error` with `invalid_params` / `internal` as appropriate.

**Policy:** If classified as sensitive (e.g. role + name heuristics / form submit context), server must **not** forward** until `browser_ask_confirmation` succeeds—see [SAFETY](./SAFETY.md).

---

### `browser_fill_input`

Set value on an input/textarea/contenteditable identified by **`ref`**. **Does not submit** the form.

**inputSchema:**

```json
{
  "type": "object",
  "properties": {
    "tabId": { "type": "integer" },
    "ref": { "type": "string", "minLength": 1 },
    "value": { "type": "string" },
    "clearFirst": { "type": "boolean", "default": true }
  },
  "required": ["ref", "value"],
  "additionalProperties": false
}
```

**Result:** `{ "filled": true, "ref": "e3" }`

---

### `browser_screenshot_visible`

Capture **viewport** screenshot of the connected (or specified) tab.

**inputSchema:**

```json
{
  "type": "object",
  "properties": {
    "tabId": { "type": "integer" },
    "format": {
      "type": "string",
      "enum": ["png", "jpeg"],
      "default": "jpeg"
    },
    "quality": {
      "type": "integer",
      "minimum": 40,
      "maximum": 95,
      "default": 80,
      "description": "JPEG quality only; ignored for png."
    },
    "maxWidth": {
      "type": "integer",
      "minimum": 200,
      "maximum": 4096,
      "default": 1280
    }
  },
  "additionalProperties": false
}
```

**Result:** `{ "mimeType": "image/jpeg", "dataBase64": "..." }`  
MCP servers often return images as resources or structured content depending on SDK—document your chosen mapping in the implementation README.

---

### `browser_get_selected_text`

**inputSchema:**

```json
{
  "type": "object",
  "properties": {
    "tabId": { "type": "integer" }
  },
  "additionalProperties": false
}
```

**Result:** `{ "text": "...", "empty": false }`

---

### `browser_wait`

Bounded wait; keep semantics **explicit** to avoid agent spin-loops.

**inputSchema:**

```json
{
  "type": "object",
  "properties": {
    "tabId": { "type": "integer" },
    "ms": {
      "type": "integer",
      "minimum": 0,
      "maximum": 30000,
      "default": 500,
      "description": "Sleep duration in milliseconds (extension-side timer)."
    },
    "until": {
      "type": "string",
      "enum": ["time", "navigation_idle"],
      "default": "time",
      "description": "time = simple delay; navigation_idle = optional best-effort idle heuristic if implemented."
    }
  },
  "additionalProperties": false
}
```

**Result:** `{ "ok": true, "waitedMs": 500 }`

---

### `browser_ask_confirmation`

Human-in-the-loop gate for sensitive operations. Two-phase pattern:

1. Agent calls `browser_ask_confirmation` with **summary** + **risk** + optional `correlationId`.  
2. Extension shows native UI; user approves or denies.  
3. MCP returns outcome to the agent; subsequent **guarded** tool may require passing the returned **`approvalToken`** (implementation option).

**inputSchema:**

```json
{
  "type": "object",
  "properties": {
    "title": { "type": "string", "maxLength": 120 },
    "summary": { "type": "string", "maxLength": 4000 },
    "risk": {
      "type": "string",
      "enum": ["low", "medium", "high"],
      "description": "Agent-declared risk; server may upgrade but not downgrade."
    },
    "suggestedAction": {
      "type": "string",
      "description": "e.g. click Submit on example.com",
      "maxLength": 500
    },
    "timeoutMs": {
      "type": "integer",
      "minimum": 5000,
      "maximum": 600000,
      "default": 120000
    }
  },
  "required": ["title", "summary", "risk"],
  "additionalProperties": false
}
```

**Result (approve):**

```json
{
  "decision": "approved",
  "approvalToken": "opaque",
  "approvedAt": "2026-05-18T12:34:56.000Z"
}
```

**Result (deny/timeout):**

```json
{
  "decision": "denied",
  "reason": "user_rejected"
}
```

**Note:** If you add `approvalToken`, the server must **verify** it before forwarding a guarded `click_element` / `fill_input` that mutates sensitive UIs.

---

## Tools explicitly gated or omitted

- **`browser_evaluate`** — requires **`BROWSER_AUTOMATION_ALLOW_EVAL=1`** on the server process; still avoid untrusted expression strings.
- **Cookie/storage/header manipulation**, broad **debugger** attachment, and **dialog** override without user visibility remain out of scope for this connector.

---

## Evolution

- Add **`outputSchema`** when your SDK supports it; helps clients validate results.  
- Add **`annotations`** (read-only hints, etc.) per MCP spec as tooling matures.
