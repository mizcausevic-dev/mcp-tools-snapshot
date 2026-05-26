// Capture a real MCP server's tools/list by spawning it as a stdio subprocess
// and speaking just enough JSON-RPC 2.0 (initialize + tools/list) to get the
// payload. Zero runtime deps; the protocol subset is implemented here.

export interface JsonRpcRequest {
  jsonrpc: "2.0";
  id: number;
  method: string;
  params?: Record<string, unknown>;
}

export interface JsonRpcResponse {
  jsonrpc: "2.0";
  id: number;
  result?: unknown;
  error?: { code: number; message: string; data?: unknown };
}

export interface McpTool {
  name: string;
  description?: string;
  inputSchema?: Record<string, unknown>;
  outputSchema?: Record<string, unknown>;
}

export interface ToolsListResult {
  tools: McpTool[];
}

export interface InitializeResult {
  protocolVersion: string;
  serverInfo: { name: string; version: string };
  capabilities: Record<string, unknown>;
}

export interface SnapshotResult {
  /** What `tools/list` returned (the `{ tools: [...] }` shape that feeds scanner/generator/diff). */
  tools: ToolsListResult;
  /** What `initialize` returned, for provenance. */
  server: InitializeResult;
  /** ISO timestamp the snapshot was taken. */
  capturedAt: string;
  /** The command used to launch the server, for reproducibility. */
  command: string;
}

export interface SnapshotOptions {
  /** Subprocess argv: first entry is the binary, rest are args. */
  command: string[];
  /** Working directory for the subprocess. Defaults to cwd. */
  cwd?: string;
  /** Extra environment for the subprocess. */
  env?: Record<string, string>;
  /** Total timeout (ms) for the snapshot operation. Default 15000. */
  timeoutMs?: number;
  /** Client identity sent in `initialize`. */
  clientName?: string;
  clientVersion?: string;
  /** MCP protocol version sent in `initialize`. */
  protocolVersion?: string;
}
