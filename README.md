# mcp-tools-snapshot

Capture a real **MCP server's `tools/list`** to a JSON file by spawning it as a stdio subprocess. Zero runtime dependencies — the JSON-RPC subset needed for `initialize` + `tools/list` is implemented in this repo.

The bridge between a running MCP server and the static-analysis toolkit: [`mcp-registry-risk-scanner`](https://github.com/mizcausevic-dev/mcp-registry-risk-scanner) (manifest risk), [`mcp-tool-card-generator`](https://github.com/mizcausevic-dev/mcp-tool-card-generator) (per-tool disclosure), [`mcp-tools-diff`](https://github.com/mizcausevic-dev/mcp-tools-diff) (drift detection). All three want `tools/list` JSON; this is how you get it from a live server without hand-curating fixtures.

## Why

The trio works on **JSON files**, not running servers. Until now you had to copy a `tools/list` response from a session log or hand-write one. In CI that doesn't scale: you want yesterday's snapshot diffed against today's snapshot, generated automatically against the actual server binary. This is the missing first step.

Pure transport. No network. The only side effect is spawning the MCP server you told it to.

## Install

```bash
npm install -g mcp-tools-snapshot   # CLI
npm install mcp-tools-snapshot      # library
```

Requires Node ≥ 20.

## CLI

```bash
# capture the full snapshot (server info + tools + provenance)
mcp-tools-snapshot --out today.json -- npx my-mcp-server

# capture just the `{tools:[...]}` body that scanner/generator/diff consume
mcp-tools-snapshot --tools-only --out today.json -- npx my-mcp-server

# chain into mcp-tools-diff for a CI gate
mcp-tools-snapshot --tools-only --out new.json -- npx my-mcp-server
mcp-tools-diff prev.json new.json --strict
```

Exit codes: `0` ok, `2` usage/IO/protocol error.

## Library

```ts
import { snapshot } from "mcp-tools-snapshot";

const result = await snapshot({
  command: ["npx", "my-mcp-server"],
  timeoutMs: 10000
});
console.log(result.server.serverInfo, result.tools.tools.length);
```

## What it captures

```json
{
  "server": { "protocolVersion": "2025-06-18", "serverInfo": { "name": "...", "version": "..." }, "capabilities": {} },
  "tools": { "tools": [ { "name", "description", "inputSchema" }, ... ] },
  "capturedAt": "2026-05-26T01:23:45.678Z",
  "command": "npx my-mcp-server"
}
```

The `tools` field is the exact shape the sister tools (scanner, generator, diff) consume. The `server` and `capturedAt` fields are provenance for audit / change reports.

## License

AGPL-3.0-or-later — see [LICENSE](LICENSE).
