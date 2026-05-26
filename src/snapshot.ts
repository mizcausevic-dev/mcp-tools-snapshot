import { withClient } from "./transport.js";
import type {
  InitializeResult,
  SnapshotOptions,
  SnapshotResult,
  ToolsListResult
} from "./types.js";

const DEFAULTS = {
  timeoutMs: 15000,
  clientName: "mcp-tools-snapshot",
  clientVersion: "0.1.0",
  protocolVersion: "2025-06-18"
} as const;

/** Snapshot an MCP server's tools/list via a stdio subprocess connection. */
export async function snapshot(opts: SnapshotOptions): Promise<SnapshotResult> {
  if (!opts.command || opts.command.length === 0) {
    throw new Error("command must be a non-empty argv array");
  }
  const timeoutMs = opts.timeoutMs ?? DEFAULTS.timeoutMs;
  const clientName = opts.clientName ?? DEFAULTS.clientName;
  const clientVersion = opts.clientVersion ?? DEFAULTS.clientVersion;
  const protocolVersion = opts.protocolVersion ?? DEFAULTS.protocolVersion;

  return withClient(opts.command, opts.cwd, opts.env, timeoutMs, async (client) => {
    const initialize = await client.call<InitializeResult>("initialize", {
      protocolVersion,
      clientInfo: { name: clientName, version: clientVersion },
      capabilities: {}
    });
    // Per MCP, the client sends `notifications/initialized` after init.
    client.notify("notifications/initialized");
    const tools = await client.call<ToolsListResult>("tools/list");
    if (!tools || !Array.isArray(tools.tools)) {
      throw new Error("server returned a malformed tools/list response");
    }
    return {
      tools,
      server: initialize,
      capturedAt: new Date().toISOString(),
      command: opts.command.join(" ")
    };
  });
}
