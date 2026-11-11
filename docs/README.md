> **Repeated doc (repo independence).** Canonical copy: [browser-agent `docs/README.md`](https://github.com/agentruntime-io/browser-agent/blob/main/docs/README.md). Prefer editing the canonical repo, then `split/assemble-repos.ps1`; or edit both copies deliberately.

# Documentation


> **desktop-agent note:** This index and the linked design docs are **repeated** from browser-agent for repo independence. This repo's MCP runtime is documented in the root `README.md` (docs/DESKTOP_MCP.md, docs/HYBRID.md).
Docs for the **browser automation** project: a small, auditable stack that connects your **real** browser profile to local agents via MCP—without stealth, fingerprint games, or a parallel “automation browser.”

**Run / build / test:** see the repository [README.md](../README.md).

## How to read this

1. [Vision](./VISION.md) — what we are building and what “legit” means here  
2. [Architecture](./ARCHITECTURE.md) — components and data flow  
3. [Safety](./SAFETY.md) — threat model, gates, and non-goals  
4. [MVP](./MVP.md) — first shippable slice and tool list  
5. [MESSAGES](./MESSAGES.md) — WebSocket wire protocol (pairing, envelopes, errors)  
6. [MCP tools](./MCP_TOOLS.md) — MCP tool names + JSON Schemas + bridge mapping  
7. [Extension manifest](./EXTENSION_MANIFEST.md) — MV3 permissions and host access  
8. [Reference projects](./REFERENCE_PROJECTS.md) — Phase 1 study list (read, don’t blindly fork)  
9. [Repeated docs](./REPEATED_DOCS.md) — which files are copied across browser-agent / desktop-agent  
10. [Hybrid flows](./HYBRID.md) — in **desktop-agent** canonical; repeated in browser-agent after assemble  
11. [Desktop MCP summary](./DESKTOP_MCP.md) — in **desktop-agent** canonical; repeated in browser-agent after assemble

## Glossary

| Term | Meaning |
|------|--------|
| **Legit browser (this repo)** | Legitimate, user-trustworthy control of **your existing** Chrome/Brave (etc.) session—not a new browser engine and not a spoofed automation profile. |
| **Connector** | The extension + localhost bridge + MCP server that exposes a **minimal** tool surface. |
| **Connected tab** | The tab (or explicit tab id) the user/agent has scoped for the current session. |
