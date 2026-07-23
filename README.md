# Minimal MCP HTTP Server (TypeScript)

A minimal Model Context Protocol server using the official
[`@modelcontextprotocol/sdk`](https://github.com/modelcontextprotocol/typescript-sdk),
exposed over the Streamable HTTP transport with explicit session handling.

## Layout

- `src/server.ts` — builds an `McpServer` (one `echo` tool, one static resource).
- `src/index.ts` — Express app that wires the transport to a single `/mcp`
  endpoint and manages one transport/server pair per session.

## Endpoint wiring

All traffic goes through `/mcp`, dispatched by HTTP method:

| Method | Purpose |
| --- | --- |
| `POST` | Send a JSON-RPC request/notification/response. The first `POST` from a client must be an `initialize` request. |
| `GET` | Opens the server-to-client SSE stream for out-of-band notifications. |
| `DELETE` | Explicitly terminates the session. |

## Session handling

- On the first `POST` (an `initialize` request, no `mcp-session-id` header
  yet), a new `StreamableHTTPServerTransport` and a dedicated `McpServer` are
  created for that client. The SDK generates a session id (`randomUUID()`)
  and hands it back via `onsessioninitialized`, at which point it's stored in
  an in-memory `Map<sessionId, transport>`.
- The transport's response includes an `mcp-session-id` header; the client
  must echo that header on every subsequent request.
- Later `POST`/`GET`/`DELETE` calls look up the transport by that header and
  reuse the same transport/server pair — no re-initialization needed.
- `transport.onclose` removes the entry from the map so sessions don't leak
  once a client disconnects or calls `DELETE`.

Each session gets its own `McpServer` instance, so tool/resource state never
leaks across clients.

## Running

```bash
npm install
npm run dev     # ts-node/tsx dev run on http://localhost:3000/mcp
# or
npm run build && npm start
```

## Trying it with curl

Initialize a session (note the `Accept` header — the SDK's HTTP transport
requires both `application/json` and `text/event-stream`):

```bash
curl -i -X POST http://localhost:3000/mcp \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -d '{
    "jsonrpc": "2.0",
    "id": 1,
    "method": "initialize",
    "params": {
      "protocolVersion": "2025-03-26",
      "capabilities": {},
      "clientInfo": { "name": "curl-client", "version": "0.0.1" }
    }
  }'
```

Grab the `mcp-session-id` response header, then call the `echo` tool:

```bash
curl -i -X POST http://localhost:3000/mcp \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/json, text/event-stream' \
  -H 'mcp-session-id: <session-id-from-above>' \
  -d '{
    "jsonrpc": "2.0",
    "id": 2,
    "method": "tools/call",
    "params": { "name": "echo", "arguments": { "text": "hello" } }
  }'
```

Terminate the session:

```bash
curl -i -X DELETE http://localhost:3000/mcp \
  -H 'mcp-session-id: <session-id-from-above>'
```

> **Note:** this environment's sandbox blocks outbound access to the npm
> registry, so `npm install` could not be run here to smoke-test the server.
> The code follows the documented `StreamableHTTPServerTransport` API from
> `@modelcontextprotocol/sdk`; please run `npm install && npm run dev` locally
> to verify before relying on it.
