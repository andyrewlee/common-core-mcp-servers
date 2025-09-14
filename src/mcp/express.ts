import express, { Request, Response, NextFunction } from 'express';

export type JsonSchema = Record<string, any>;

export type McpToolDef = {
  name: string;
  description: string;
  inputSchema: JsonSchema;
  handler: (ctx: { arguments: any; req: Request }) => Promise<{ content: Array<{ type: string; text?: string; json?: any }> }>;
};

export type McpServerInfo = {
  name: string;
  version: string;
};

export type CreateMcpExpressOptions = {
  port: number;
  host?: string;
  mountPath?: string; // default '/mcp'
  logger?: (msg: string) => void;
};

function toToolSummary(t: McpToolDef) {
  return { name: t.name, description: t.description, inputSchema: t.inputSchema };
}

function allowCors(req: Request, res: Response, next: NextFunction) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  if (req.method === 'OPTIONS') return res.status(204).end();
  next();
}

export function createMcpExpressApp(server: McpServerInfo, tools: McpToolDef[]) {
  const app = express();
  app.use(express.json({ limit: '2mb' }));
  app.use(allowCors);

  const list = () => ({
    protocol: 'mcp-http-0.1',
    server,
    tools: tools.map(toToolSummary),
  });

  // Health
  app.get('/health', (_req, res) => res.json({ ok: true, server }));

  // MCP discovery
  app.get('/mcp', (_req, res) => res.json(list()));

  // JSON-RPC over HTTP (MCP-compatible)
  app.post('/mcp', async (req, res) => {
    const body = req.body || {};
    // JSON-RPC shape
    if (body && typeof body === 'object' && body.jsonrpc && body.method) {
      const id = body.id ?? null;
      try {
        if (body.method === 'tools/list') {
          return res.json({ jsonrpc: '2.0', id, result: { tools: tools.map(toToolSummary) } });
        }
        if (body.method === 'tools/call') {
          const name = body.params?.name || body.params?.tool || body.params?.id;
          const args = body.params?.arguments ?? body.params?.args ?? {};
          if (!name) throw new Error('Missing tool name');
          const tool = tools.find((t) => t.name === name);
          if (!tool) throw new Error(`Unknown tool: ${name}`);
          const result = await tool.handler({ arguments: args, req });
          return res.json({ jsonrpc: '2.0', id, result });
        }
        return res.status(400).json({ jsonrpc: '2.0', id, error: { code: -32601, message: `Unknown method: ${body.method}` } });
      } catch (err: any) {
        return res.status(400).json({ jsonrpc: '2.0', id, error: { code: -32000, message: err?.message || 'Tool error' } });
      }
    }

    // Simple RESTful shape: { tool, arguments }
    if (body && typeof body.tool === 'string') {
      const tool = tools.find((t) => t.name === body.tool);
      if (!tool) return res.status(404).json({ error: `Unknown tool: ${body.tool}` });
      try {
        const result = await tool.handler({ arguments: body.arguments ?? {}, req });
        return res.json(result);
      } catch (err: any) {
        return res.status(400).json({ error: err?.message || 'Tool error' });
      }
    }

    return res.status(400).json({ error: 'Unsupported request body. Use JSON-RPC tools/list or tools/call, or { tool, arguments }.' });
  });

  // REST: POST /mcp/tools/:name
  app.post('/mcp/tools/:name', async (req, res) => {
    const tool = tools.find((t) => t.name === req.params.name);
    if (!tool) return res.status(404).json({ error: `Unknown tool: ${req.params.name}` });
    try {
      const result = await tool.handler({ arguments: req.body ?? {}, req });
      return res.json(result);
    } catch (err: any) {
      return res.status(400).json({ error: err?.message || 'Tool error' });
    }
  });

  return app;
}

export async function startMcpHttpServer(opts: CreateMcpExpressOptions, server: McpServerInfo, tools: McpToolDef[]) {
  const { port, host = '127.0.0.1', mountPath = '/mcp', logger = (m) => console.log(m) } = opts;
  const app = createMcpExpressApp(server, tools);

  // Allow mounting under custom base path if needed
  const root = express();
  root.use(mountPath, app);

  return new Promise<void>((resolve) => {
    root.listen(port, host, () => {
      logger(`${server.name} MCP ready (http) on http://${host}:${port}${mountPath}`);
      resolve();
    });
  });
}

