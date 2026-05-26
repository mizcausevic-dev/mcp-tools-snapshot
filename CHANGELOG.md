# Changelog

## v0.1.0 — 2026-05-26

- Initial release: capture an MCP server's `tools/list` by spawning it as a stdio subprocess.
- Minimal JSON-RPC 2.0 stdio transport implemented inline (zero runtime deps): handles request/response correlation, notifications, line-buffered streaming, timeouts, stderr capture, and clean teardown.
- `snapshot()` performs `initialize` → `notifications/initialized` → `tools/list`, returning the tools payload alongside server info, capture timestamp, and the command used (for provenance).
- Output composes directly with `mcp-registry-risk-scanner`, `mcp-tool-card-generator`, and `mcp-tools-diff` — `--tools-only` emits the exact `{tools: [...]}` shape they consume.
- Library API (`snapshot`, `StdioJsonRpcClient`, `withClient`) + CLI (`mcp-tools-snapshot`, `--out`, `--tools-only`, `--timeout`).
- Tests run against an in-repo mock MCP server fixture (no external server needed): happy path, custom tools, timeout, init-error, malformed response, early-exit.
- Node 20/22 CI (lint, typecheck, coverage, build, demo, `npm audit`), AGPL-3.0-or-later, Dependabot.
