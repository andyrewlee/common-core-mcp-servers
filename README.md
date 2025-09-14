Common Core MCP Servers (Express + TypeScript)

This repo hosts three HTTP MCP servers (Express, TypeScript) used by Inkeep Agents via `mcpTool`:

- Common Core Standards MCP → http://localhost:4311/mcp
- Classroom MCP → http://localhost:4312/mcp
- Visuals MCP → http://localhost:4313/mcp

The servers implement the tools described in:

- classroom-mcp.md
- common-core-standards-mcp.md
- visuals-mcp.md

What’s different vs. the markdown stubs: those show stdio transport using `@modelcontextprotocol/sdk`. Here, we expose an HTTP endpoint at `/mcp` with a simple MCP‑compatible shape that Inkeep’s `mcpTool` can call.

Run locally

- Prereqs: Node 20+ (22 recommended)
- Install deps: `pnpm i` (or `npm i`)
- Start one server:
  - Standards: `pnpm dev:standards` (http://localhost:4311/mcp)
  - Classroom: `pnpm dev:classroom` (http://localhost:4312/mcp)
  - Visuals: `pnpm dev:visuals` (http://localhost:4313/mcp)

HTTP contract

- GET `/mcp` → `{ protocol, server, tools }` where `tools[*]` has `{ name, description, inputSchema }`.
- POST `/mcp` (JSON‑RPC): `{ jsonrpc: "2.0", id, method: "tools/list" }` or `{ method: "tools/call", params: { name, arguments } }`.
- POST `/mcp` (simple): `{ tool: "name", arguments: { ... } }`.
- POST `/mcp/tools/:name` with JSON body = arguments.

Notes

- All tools return `{ content: [{ type: 'json', text: '<stringified JSON>' }] }` to mirror common MCP responses.
- CORS is open (`Access-Control-Allow-Origin: *`) for easy local development.

