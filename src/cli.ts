#!/usr/bin/env node
import { writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

import { snapshot } from "./snapshot.js";
import type { SnapshotOptions } from "./types.js";

interface Args {
  command: string[];
  out?: string;
  toolsOnly: boolean;
  timeoutMs?: number;
  help: boolean;
}

function parseArgs(argv: string[]): Args {
  const args: Args = { command: [], toolsOnly: false, help: false };
  let i = 0;
  while (i < argv.length) {
    const a = argv[i];
    if (a === "-h" || a === "--help") {
      args.help = true;
      i++;
    } else if (a === "--out") {
      args.out = argv[++i];
      i++;
    } else if (a === "--tools-only") {
      args.toolsOnly = true;
      i++;
    } else if (a === "--timeout") {
      const v = Number(argv[++i]);
      if (!Number.isFinite(v) || v <= 0) throw new Error("--timeout must be a positive number (ms)");
      args.timeoutMs = v;
      i++;
    } else if (a === "--") {
      args.command = argv.slice(i + 1);
      break;
    } else if (!a.startsWith("-")) {
      args.command = argv.slice(i);
      break;
    } else {
      throw new Error(`Unknown option: ${a}`);
    }
  }
  return args;
}

const HELP = `mcp-tools-snapshot — capture an MCP server's tools/list to JSON

Usage:
  mcp-tools-snapshot [options] -- <command> [args...]
  mcp-tools-snapshot [options]    <command> [args...]

Spawns <command> as a stdio MCP server, runs initialize + tools/list, and
writes the result. Output composes with mcp-registry-risk-scanner /
mcp-tool-card-generator / mcp-tools-diff.

Options:
  --out <file>     Write the snapshot to a file (default: stdout).
  --tools-only     Emit only the {tools:[...]} body (the shape sister tools consume).
  --timeout <ms>   Total timeout for the snapshot (default 15000).
  -h, --help       Show this help.

Exit codes: 0 ok, 2 usage/IO error.`;

export async function run(argv: string[]): Promise<number> {
  let args: Args;
  try {
    args = parseArgs(argv);
  } catch (e) {
    process.stderr.write(`${(e as Error).message}\n`);
    return 2;
  }
  if (args.help || args.command.length === 0) {
    process.stdout.write(`${HELP}\n`);
    return args.help ? 0 : 2;
  }
  const opts: SnapshotOptions = { command: args.command };
  if (args.timeoutMs !== undefined) opts.timeoutMs = args.timeoutMs;
  let result;
  try {
    result = await snapshot(opts);
  } catch (e) {
    process.stderr.write(`error: ${(e as Error).message}\n`);
    return 2;
  }
  const payload = args.toolsOnly ? result.tools : result;
  const json = JSON.stringify(payload, null, 2);
  if (args.out) {
    writeFileSync(args.out, `${json}\n`, "utf8");
    process.stdout.write(`captured ${result.tools.tools.length} tool(s) from ${result.server.serverInfo.name} → ${args.out}\n`);
  } else {
    process.stdout.write(`${json}\n`);
  }
  return 0;
}

const invokedDirectly =
  process.argv[1] !== undefined &&
  import.meta.url === pathToFileURL(process.argv[1]).href;

if (invokedDirectly) {
  run(process.argv.slice(2)).then(
    (code) => process.exit(code),
    (e) => {
      process.stderr.write(`fatal: ${(e as Error).message}\n`);
      process.exit(2);
    }
  );
}
