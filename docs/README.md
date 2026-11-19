# desktop-agent documentation

Start with the repository [README](../README.md) (install, CLI, tools, safety, troubleshooting).

| Document | What it covers |
|---|---|
| [SAFETY.md](SAFETY.md) | Threat model, tool-by-tool review, defaults, guard rails, safe testing |
| [MCP_TOOLS.md](MCP_TOOLS.md) | Every MCP tool: inputs, outputs, error codes, CLI shortcut |
| [HYBRID.md](HYBRID.md) | Using desktop-agent together with browser-agent |
| [DESKTOP_MCP.md](DESKTOP_MCP.md) | Entrypoint snippet and summary for MCP hosts |
| [ALIGNMENT.md](ALIGNMENT.md) | How the CLI, daemon and multi-host model line up with browser-agent |
| [THIRD_PARTY_LICENSES.md](THIRD_PARTY_LICENSES.md) | Licences of all runtime dependencies |

Other files in this folder (`VISION`, `ARCHITECTURE`, `MESSAGES`, `MVP`, `EXTENSION_MANIFEST`, `REFERENCE_PROJECTS`, `REPEATED_DOCS`, `SPLIT_REPOS`) are design notes inherited from browser-agent's browser-extension stack. They do not describe this package and are not published to npm.
