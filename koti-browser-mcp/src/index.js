/**
 * Koti Browser MCP — initial scaffold.
 *
 * This endpoint intentionally exposes no browser-control tools yet.
 * The authenticated Durable Object bridge and extension pairing flow
 * must be implemented and tested before enabling browser actions.
 */

export default {
  async fetch(request, env) {
    const url = new URL(request.url);

    if (url.pathname === "/health" && request.method === "GET") {
      return Response.json({
        ok: true,
        service: "Koti Browser MCP",
        status: "scaffold",
        browserConnected: false
      });
    }

    if (url.pathname === "/mcp" && request.method === "POST") {
      let body;
      try {
        body = await request.json();
      } catch {
        return Response.json({ error: "Invalid JSON body" }, { status: 400 });
      }

      if (body?.method === "initialize") {
        return Response.json({
          jsonrpc: "2.0",
          id: body.id ?? null,
          result: {
            protocolVersion: "2025-03-26",
            capabilities: { tools: {} },
            serverInfo: {
              name: "koti-browser-mcp",
              version: "0.1.0"
            }
          }
        });
      }

      if (body?.method === "notifications/initialized") {
        return new Response(null, { status: 202 });
      }

      if (body?.method === "tools/list") {
        return Response.json({
          jsonrpc: "2.0",
          id: body.id ?? null,
          result: { tools: [] }
        });
      }

      if (body?.method === "tools/call") {
        return Response.json({
          jsonrpc: "2.0",
          id: body.id ?? null,
          error: {
            code: -32002,
            message: "Browser tools are not enabled yet. Complete bridge pairing and security checks first."
          }
        });
      }

      return Response.json({
        jsonrpc: "2.0",
        id: body?.id ?? null,
        error: { code: -32601, message: "Method not found" }
      });
    }

    return new Response("Not found", { status: 404 });
  }
};

export class BrowserBridge {
  constructor(state, env) {
    this.state = state;
    this.env = env;
  }

  async fetch() {
    return new Response("Browser bridge is not configured yet.", { status: 503 });
  }
}
