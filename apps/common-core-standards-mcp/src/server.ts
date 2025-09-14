import express, { Request, Response } from 'express';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';

// Data stub
const SAMPLE_SETS: Record<string, any> = {
  'US-CCSS:MATH:5.NF.B.3': {
    id: 'CCSS.MATH.CONTENT.5.NF.B.3',
    title: 'Interpret a fraction as division',
    grade: '5', domain: 'NF', statement: 'Interpret a/b as a ÷ b…',
  },
};

function getServer(): McpServer {
  const server = new McpServer({ name: 'common-core-standards', version: '1.0.0' });
  const log = (...a: any[]) => console.log('[standards]', ...a);

  server.registerTool('list_jurisdictions', {
    title: 'List Jurisdictions',
    description: 'List available standards jurisdictions',
    inputSchema: {},
  }, async (args: any) => {
    log('tool list_jurisdictions called', args);
    return { content: [{ type: 'text', text: JSON.stringify(['US-CCSS']) }] };
  });

  server.registerTool('get_standard_set_by_id', {
    title: 'Get Standard Set By ID',
    description: 'Return a tiny sample CCSS set by id',
    inputSchema: { id: z.string() },
  }, async (args: any) => {
    log('tool get_standard_set_by_id called', args);
    const { id } = args;
    return { content: [{ type: 'text', text: JSON.stringify(SAMPLE_SETS[id] || null) }] };
  });

  return server;
}

// Express + Streamable HTTP (stateless)
const app = express();
app.use(express.json({ limit: '2mb' }));
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, MCP-Session-Id, Mcp-Session-Id');
  if (req.method === 'OPTIONS') return res.status(204).end();
  next();
});

app.post('/mcp', async (req: Request, res: Response) => {
  try {
    const server = getServer();
    const method = (req.body && (req.body as any).method) || 'unknown';
    const tool = (req.body && (req.body.params && (req.body.params.name || req.body.params.tool || req.body.params.id))) || undefined;
    console.log('[standards]', 'POST /mcp', 'method=', method, tool ? `tool=${tool}` : '');
    const origin = (req.headers.origin as string | undefined) || undefined;
    const hostHeader = String(req.headers.host || '');
    const allowedHosts = [
      hostHeader,
      'localhost', '127.0.0.1', '::1',
      `localhost:${PORT}`, `127.0.0.1:${PORT}`,
      'localhost:6277', '127.0.0.1:6277',
      'localhost:6274', '127.0.0.1:6274',
    ];
    const allowedOrigins = [
      ...(origin ? [origin] : []),
      'http://localhost:3000', 'http://127.0.0.1:3000',
      'http://localhost:6277', 'http://127.0.0.1:6277',
      'http://localhost:6274', 'http://127.0.0.1:6274',
    ];
    const transport: StreamableHTTPServerTransport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableDnsRebindingProtection: false,
    } as any);
    res.on('close', () => {
      try { transport.close(); } catch {}
      try { server.close(); } catch {}
    });
    await server.connect(transport);
    await transport.handleRequest(req as any, res as any, req.body);
  } catch (error) {
    console.error('Error handling MCP request:', error);
    if (!res.headersSent) {
      res.status(500).json({ jsonrpc: '2.0', error: { code: -32603, message: 'Internal server error' }, id: null });
    }
  }
});

app.get('/mcp', async (_req: Request, res: Response) => {
  res.status(200).json({ ok: true, transport: 'streamable_http', mode: 'stateless', hint: 'Use POST /mcp for JSON-RPC.' });
});
app.delete('/mcp', async (_req: Request, res: Response) => {
  res.writeHead(405).end(JSON.stringify({ jsonrpc: '2.0', error: { code: -32000, message: 'Method not allowed.' }, id: null }));
});

const PORT = Number(process.env.PORT || 4311);
const HOST = process.env.HOST || '127.0.0.1';
app.listen(PORT, HOST, () => {
  console.error(`common-core-standards MCP ready (stateless streamable_http) at http://localhost:${PORT}/mcp`);
});
