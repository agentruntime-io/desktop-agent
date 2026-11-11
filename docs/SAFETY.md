> **Repeated doc (repo independence).** Canonical copy: [browser-agent `docs/SAFETY.md`](https://github.com/agentruntime-io/browser-agent/blob/main/docs/SAFETY.md). Prefer editing the canonical repo, then `split/assemble-repos.ps1`; or edit both copies deliberately.

# Safety and threat model

## Assets we protect

- **User browser session** — cookies, tokens, logged-in state.  
- **Page content** — PII, email, health/financial data visible in DOM or screenshots.  
- **Action integrity** — no silent submits, purchases, or message sends.

## Actors

| Actor | Capability | Concern |
|--------|------------|---------|
| **Local agent (LLM + MCP client)** | Calls tools with high autonomy | Constrained by policy, confirmations, and client-side navigate discipline (openai-test-client). |
| **Local MCP server** | Sees tool args and results | Must not phone home; logs controllable. |
| **Other local processes** | May try `127.0.0.1` | WebSocket requires session token (except `--insecure-no-token` dev mode). |
| **Web pages** | Cannot call MCP directly | Extension must not expose a page-invokable automation API. |

## Tool tiers (as shipped)

### Tier A — Default (read + low-risk act)

- Tab metadata; connected-tab scope.  
- Visible / accessibility-oriented **structure** (interactables + refs).  
- Read visible text / selected text.  
- Screenshot (viewport or element crop).  
- Click / fill on **explicit** refs from snapshot.  
- **browser_wait** / **browser_wait_for**.  
- **browser_find_nodes**, **browser_debug_snapshot** (read-heavy bundles).

### Tier B — Bounded diagnostics (shipped)

- **browser_console_recent** — ring buffer, capped entries.  
- **browser_network_recent** — recent requests (extension `webRequest`; documented in manifest).  
- **browser_set_file_input** — explicit path + ref; user chose file on disk.  
- **browser_assert_*** — read-only gates for agent workflows.

### Tier C — Gated / avoid by default

- **browser_evaluate** — MAIN-world `eval`; requires `BROWSER_AUTOMATION_ALLOW_EVAL=1` on server.  
- Header/cookie/storage **modification** (not exposed).  
- Request interception / MITM.  
- Dialog override without user visibility.  
- **Stealth / anti-bot / fingerprint tweaks** — explicitly out of product scope.

## Sensitive actions (require confirmation)

Examples: submit application, send message/email, checkout/pay, delete data, change security settings, OAuth consent.

**Server env (optional):**

- `BROWSER_AUTOMATION_CONFIRM_CROSS_ORIGIN=1` — in-browser prompt before cross-origin navigate.  
- `BROWSER_AUTOMATION_CONFIRM_TAB_CLOSE=1` — prompt before tab close.

**Rule:** Irreversible or account/security impact should block until the user approves in extension UI, not only LLM text.

## MCP server guardrails (all clients)

| Mechanism | Purpose |
|-----------|---------|
| **~/.ar_browser/** | Logs, session state, skills, bot-detector catalog (override: `BROWSER_AUTOMATION_HOME`). |
| **`browser_session_open` / `browser_session_resume`** | `automationSessionId` for navigate guard + resume across runs. |
| **Navigate discipline** (`BROWSER_AUTOMATION_ENFORCE_NAV_DISCIPLINE`, default on) | Evidence before next navigate; blocks batched navigates within a session. |
| **Human-like mode** (`BROWSER_AUTOMATION_HUMAN_LIKE=1`, default off) | Random pacing between act tools; extension hover-before-click and char-by-char fill; CAPTCHA/bot-wall detection on page text reads. |
| **Session JSONL** (`BROWSER_AUTOMATION_SESSION_LOG`, default on) | Audit tool sequence under `~/.ar_browser/logs/`; set `0` to disable. |
| **Skills** (`~/.ar_browser/skills/`) | Workflow guides bootstrapped from `openai-test-client/skills/`. |

## openai-test-client guardrails (optional harness)

| Mechanism | Purpose |
|-----------|---------|
| **Client skills** | Same skill files injected into the OpenAI system prompt. |
| **Client navigate discipline** (`BROWSER_AUTOMATION_CLIENT_ENFORCE_NAV=1`) | Duplicate of server guard — off by default. |
| **Client session JSONL** (`BROWSER_AUTOMATION_CLIENT_SESSION_LOG=1`) | Optional duplicate log under `./logs/`. |
| **Max tool depth** (`BROWSER_AUTOMATION_MAX_TOOL_DEPTH`, default 64) | Room for multi-site surveys without `"continue"`. |

## Permission minimization (extension)

MVP uses broad `http(s)://*/*` host permission so one target tab works across sites. **webRequest** is used for bounded network_recent. Justify tightening in [EXTENSION_MANIFEST](./EXTENSION_MANIFEST.md) when adding optional host-scoped permissions.

## Validation checklist (before “daily driver”)

Run with and without the extension on a fixed test page and compare (no intentional delta from our code):

- `navigator.webdriver` (no **extra** spoofing from us).  
- `navigator.userAgent`, `platform`, language, timezone.  
- Viewport / screen accessors.  

**Expectation:** No deliberate identity spoofing. Extension + automation may still be detected by third-party bot tests — that is informational, not a bug to “fix” with stealth.

## “Full source audit” bar (third-party)

If you integrate external packages that touch the bridge or extension, trace every path from tool call to network/browser API.
