import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";

import { describe, it, expect } from "vitest";

import { snapshot } from "../src/snapshot.js";
import * as api from "../src/index.js";

const here = dirname(fileURLToPath(import.meta.url));
const mockServer = (): string[] => ["node", join(here, "fixtures", "mock-server.mjs")];

describe("snapshot (against mock MCP server)", () => {
  it("captures tools/list + initialize result + provenance", async () => {
    const result = await snapshot({ command: mockServer() });
    expect(result.server.serverInfo.name).toBe("mock-mcp");
    expect(result.server.protocolVersion).toBe("2025-06-18");
    expect(result.tools.tools.map((t) => t.name).sort()).toEqual(["echo", "ping"]);
    expect(result.capturedAt).toMatch(/^\d{4}-\d{2}-\d{2}T/);
    expect(result.command).toContain("mock-server.mjs");
  });

  it("honors a custom MOCK_TOOLS_JSON via env", async () => {
    const result = await snapshot({
      command: mockServer(),
      env: { MOCK_TOOLS_JSON: JSON.stringify([{ name: "only_one" }]) }
    });
    expect(result.tools.tools).toHaveLength(1);
    expect(result.tools.tools[0]!.name).toBe("only_one");
  });

  it("times out when tools/list is slow past --timeout", async () => {
    await expect(
      snapshot({ command: mockServer(), env: { MOCK_DELAY_MS: "1500" }, timeoutMs: 250 })
    ).rejects.toThrow(/timed out/);
  });

  it("surfaces an initialize error", async () => {
    await expect(snapshot({ command: mockServer(), env: { MOCK_INIT_ERROR: "1" } })).rejects.toThrow(
      /init failed/
    );
  });

  it("rejects a malformed tools/list payload", async () => {
    await expect(snapshot({ command: mockServer(), env: { MOCK_BAD_RESPONSE: "1" } })).rejects.toThrow(
      /malformed tools\/list/
    );
  });

  it("rejects an empty command", async () => {
    await expect(snapshot({ command: [] })).rejects.toThrow(/non-empty argv/);
  });

  it("rejects a server that exits before responding", async () => {
    await expect(snapshot({ command: ["node", "-e", "process.exit(0)"], timeoutMs: 2000 })).rejects.toThrow();
  });
});

describe("public API", () => {
  it("re-exports snapshot + StdioJsonRpcClient + withClient", () => {
    expect(typeof api.snapshot).toBe("function");
    expect(typeof api.StdioJsonRpcClient).toBe("function");
    expect(typeof api.withClient).toBe("function");
  });
});
