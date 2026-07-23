import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";

/**
 * Builds a fresh McpServer instance. Each HTTP session gets its own
 * server + transport pair, so state never leaks between clients.
 */
export function createMcpServer(): McpServer {
  const server = new McpServer({
    name: "minimal-http-mcp-server",
    version: "1.0.0",
  });

  server.registerTool(
    "echo",
    {
      title: "Echo",
      description: "Echoes back the provided text",
      inputSchema: { text: z.string() },
    },
    async ({ text }) => ({
      content: [{ type: "text", text }],
    })
  );

  server.registerResource(
    "server-info",
    "info://server",
    {
      title: "Server Info",
      description: "Static metadata about this MCP server",
      mimeType: "text/plain",
    },
    async (uri) => ({
      contents: [
        {
          uri: uri.href,
          text: "minimal-http-mcp-server v1.0.0",
        },
      ],
    })
  );

  return server;
}
