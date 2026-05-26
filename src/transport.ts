import { spawn, type ChildProcess } from "node:child_process";

import type { JsonRpcRequest, JsonRpcResponse } from "./types.js";

/**
 * Stdio JSON-RPC client for the MCP protocol. The wire format is one JSON
 * message per line (newline-delimited JSON) on stdin/stdout. Stderr is
 * captured for error reporting; it is not part of the protocol.
 */
export class StdioJsonRpcClient {
  private child: ChildProcess;
  private nextId = 1;
  private pending = new Map<
    number,
    { resolve: (r: JsonRpcResponse) => void; reject: (e: Error) => void }
  >();
  private stdoutBuf = "";
  private stderrBuf = "";
  private closed = false;
  private exitPromise: Promise<void>;

  constructor(command: string[], cwd?: string, env?: Record<string, string>) {
    if (command.length === 0) throw new Error("command must have at least one entry");
    const [bin, ...args] = command as [string, ...string[]];
    this.child = spawn(bin, args, {
      cwd,
      env: { ...process.env, ...(env ?? {}) },
      stdio: ["pipe", "pipe", "pipe"]
    });

    this.child.stdout?.setEncoding("utf8");
    this.child.stdout?.on("data", (chunk: string) => this.onStdout(chunk));
    this.child.stderr?.setEncoding("utf8");
    this.child.stderr?.on("data", (chunk: string) => {
      this.stderrBuf += chunk;
      if (this.stderrBuf.length > 64 * 1024) {
        this.stderrBuf = this.stderrBuf.slice(-64 * 1024);
      }
    });
    this.child.on("error", (err) => this.rejectAll(err));
    this.exitPromise = new Promise((resolve) => {
      this.child.on("close", () => {
        this.closed = true;
        this.rejectAll(new Error(`server exited early. stderr: ${this.stderrBuf.trim()}`));
        resolve();
      });
    });
  }

  private onStdout(chunk: string): void {
    this.stdoutBuf += chunk;
    let nl: number;
    while ((nl = this.stdoutBuf.indexOf("\n")) >= 0) {
      const line = this.stdoutBuf.slice(0, nl).trim();
      this.stdoutBuf = this.stdoutBuf.slice(nl + 1);
      if (!line) continue;
      let msg: JsonRpcResponse;
      try {
        msg = JSON.parse(line) as JsonRpcResponse;
      } catch {
        // Non-JSON noise on stdout — keep, surface via stderr buffer.
        this.stderrBuf += `[non-json stdout] ${line}\n`;
        continue;
      }
      const handler = this.pending.get(msg.id);
      if (handler) {
        this.pending.delete(msg.id);
        handler.resolve(msg);
      }
    }
  }

  private rejectAll(err: Error): void {
    for (const { reject } of this.pending.values()) reject(err);
    this.pending.clear();
  }

  /** Send a request and resolve with its response. */
  async call<T>(method: string, params?: Record<string, unknown>): Promise<T> {
    if (this.closed) throw new Error("client is closed");
    const id = this.nextId++;
    const req: JsonRpcRequest = { jsonrpc: "2.0", id, method };
    if (params) req.params = params;
    const line = `${JSON.stringify(req)}\n`;

    return new Promise<T>((resolve, reject) => {
      this.pending.set(id, {
        resolve: (r) => {
          if (r.error) reject(new Error(`${method}: ${r.error.message}`));
          else resolve(r.result as T);
        },
        reject
      });
      this.child.stdin?.write(line, (err) => {
        if (err) {
          this.pending.delete(id);
          reject(err);
        }
      });
    });
  }

  /** Fire-and-forget notification (no id, no response). */
  notify(method: string, params?: Record<string, unknown>): void {
    if (this.closed) return;
    const msg = { jsonrpc: "2.0" as const, method, ...(params ? { params } : {}) };
    this.child.stdin?.write(`${JSON.stringify(msg)}\n`);
  }

  /** Gracefully close stdin and wait for the subprocess to exit. */
  async close(): Promise<void> {
    if (!this.closed) {
      this.child.stdin?.end();
    }
    await this.exitPromise;
  }

  /** Force-terminate the subprocess. */
  kill(): void {
    if (!this.closed) this.child.kill();
  }

  get stderr(): string {
    return this.stderrBuf;
  }
}

/** Run `body` against a freshly-spawned client, then ensure cleanup. */
export async function withClient<T>(
  command: string[],
  cwd: string | undefined,
  env: Record<string, string> | undefined,
  timeoutMs: number,
  body: (c: StdioJsonRpcClient) => Promise<T>
): Promise<T> {
  const client = new StdioJsonRpcClient(command, cwd, env);
  let timer: NodeJS.Timeout | undefined;
  try {
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(() => reject(new Error(`snapshot timed out after ${timeoutMs}ms`)), timeoutMs);
    });
    const result = await Promise.race([body(client), timeout]);
    return result;
  } finally {
    if (timer) clearTimeout(timer);
    client.kill();
    await client.close().catch(() => {});
  }
}
