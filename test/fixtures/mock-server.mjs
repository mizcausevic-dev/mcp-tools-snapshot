#!/usr/bin/env node
// Tiny mock MCP server for tests. Reads newline-delimited JSON-RPC on stdin,
// writes responses on stdout. Behavior is tunable via env vars:
//   MOCK_TOOLS_JSON   — JSON string with the tools array to return.
//   MOCK_DELAY_MS     — delay before responding to tools/list (for timeout tests).
//   MOCK_BAD_RESPONSE — when set, return a malformed tools/list payload.
//   MOCK_INIT_ERROR   — when set, fail the initialize call.

import readline from "node:readline";

const tools = JSON.parse(
  process.env.MOCK_TOOLS_JSON ??
    JSON.stringify([
      { name: "ping", description: "Health check." },
      {
        name: "echo",
        description: "Echo back the input string.",
        inputSchema: { type: "object", properties: { msg: { type: "string" } } }
      }
    ])
);
const delayMs = Number(process.env.MOCK_DELAY_MS ?? 0);
const initError = !!process.env.MOCK_INIT_ERROR;
const badResponse = !!process.env.MOCK_BAD_RESPONSE;

const write = (obj) => process.stdout.write(JSON.stringify(obj) + "\n");

const rl = readline.createInterface({ input: process.stdin });
rl.on("line", async (line) => {
  let msg;
  try {
    msg = JSON.parse(line);
  } catch {
    return;
  }
  const { method, id, jsonrpc } = msg;
  if (jsonrpc !== "2.0") return;

  if (method === "initialize") {
    if (initError) {
      write({ jsonrpc: "2.0", id, error: { code: -32000, message: "init failed" } });
      return;
    }
    write({
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: "2025-06-18",
        serverInfo: { name: "mock-mcp", version: "0.0.1" },
        capabilities: { tools: {} }
      }
    });
  } else if (method === "notifications/initialized") {
    // No response — it's a notification.
  } else if (method === "tools/list") {
    if (delayMs > 0) await new Promise((r) => setTimeout(r, delayMs));
    const result = badResponse ? { not_tools: tools } : { tools };
    write({ jsonrpc: "2.0", id, result });
  } else {
    write({
      jsonrpc: "2.0",
      id,
      error: { code: -32601, message: `method not found: ${method}` }
    });
  }
});
rl.on("close", () => process.exit(0));
