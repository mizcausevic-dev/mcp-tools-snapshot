# Security Policy

`mcp-tools-snapshot` spawns the **command you give it** as a child process and
exchanges JSON-RPC messages with it on stdin/stdout. It makes no network calls
of its own.

The only side effect is launching the MCP server. Treat the `command` argument
the same way you would any subprocess invocation — don't pass untrusted input
into it, and review any MCP server binary before snapshotting it.

The captured `tools/list` JSON is the same shape MCP servers advertise to any
client; the snapshot does not exfiltrate or persist anything beyond that
response and the `initialize` server info / protocol version.

## Supported versions

Only the latest tagged release is supported.

## Reporting a vulnerability

Please use GitHub Security Advisories for private disclosure:

- [Open a security advisory](https://github.com/mizcausevic-dev/mcp-tools-snapshot/security/advisories/new)

Do not file public issues for security reports.
