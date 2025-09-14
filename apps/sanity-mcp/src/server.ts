import express, { Request, Response } from 'express';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { randomUUID } from 'node:crypto';
import { z } from 'zod';

// Minimal server factory for the stateless sample
function getServer(): McpServer {
  const server = new McpServer({ name: 'sanity-demo-server', version: '1.0.0' });
  const log = (...a: any[]) => console.log('[sanity]', ...a);

  // Simple add tool (matches README style)
  server.registerTool(
    'add',
    {
      title: 'Addition Tool',
      description: 'Add two numbers',
      inputSchema: { a: z.number(), b: z.number() },
    },
    async (args: any) => { log('tool add called', args); const { a, b } = args; return { content: [{ type: 'text', text: String(a + b) }] }; }
  );

  return server;
}

// No-op setup hook to mirror the docs structure
async function setupServer(): Promise<void> {
  return; // nothing to set up
}

// --- Begin code block kept exactly as in docs (structure/behavior) ---
const app = express();
app.use(express.json());

app.post('/mcp', async (req: Request, res: Response) => {
  // In stateless mode, create a new instance of transport and server for each request
  // to ensure complete isolation. A single instance would cause request ID collisions
  // when multiple clients connect concurrently.
  try {
    const server = getServer(); 
    const method = (req.body && (req.body as any).method) || 'unknown';
    const tool = (req.body && (req.body.params && (req.body.params.name || req.body.params.tool || req.body.params.id))) || undefined;
    console.log('[sanity]', 'POST /mcp', 'method=', method, tool ? `tool=${tool}` : '');
    const hostHeader = String(req.headers.host || '');
    const origin = (req.headers.origin as string | undefined) || undefined;
    const allowedHosts = [
      hostHeader,
      'localhost', '127.0.0.1', '::1',
      'localhost:4314', '127.0.0.1:4314',
      'localhost:6274', '127.0.0.1:6274',
      'localhost:6277', '127.0.0.1:6277',
    ];
    const allowedOrigins = [
      ...(origin ? [origin] : []),
      'http://localhost:3000', 'http://127.0.0.1:3000',
      'http://localhost:6274', 'http://127.0.0.1:6274',
      'http://localhost:6277', 'http://127.0.0.1:6277',
    ];
    const transport: StreamableHTTPServerTransport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined, // stateless mode per docs
      // Disable protection in sanity server to isolate proxy connectivity.
      // The three primary servers keep DNS protection enabled.
      enableDnsRebindingProtection: false,
    } as any);
    res.on('close', () => {
      console.log('Request closed');
      transport.close();
      server.close();
    });
    await server.connect(transport);
    await transport.handleRequest(req as any, res as any, req.body);
  } catch (error) {
    console.error('Error handling MCP request:', error);
    if (!res.headersSent) {
      res.status(500).json({
        jsonrpc: '2.0',
        error: {
          code: -32603,
          message: 'Internal server error',
        },
        id: null,
      });
    }
  }
});

// SSE notifications not supported in stateless mode
app.get('/mcp', async (req: Request, res: Response) => {
  console.log('Received GET MCP request');
  res.writeHead(405).end(JSON.stringify({
    jsonrpc: '2.0',
    error: {
      code: -32000,
      message: 'Method not allowed.'
    },
    id: null
  }));
});

// Session termination not needed in stateless mode
app.delete('/mcp', async (req: Request, res: Response) => {
  console.log('Received DELETE MCP request');
  res.writeHead(405).end(JSON.stringify({
    jsonrpc: '2.0',
    error: {
      code: -32000,
      message: 'Method not allowed.'
    },
    id: null
  }));
});

// Start the server
const PORT = Number(process.env.PORT || 4314);
setupServer().then(() => {
  app.listen(PORT, (error?: any) => {
    if (error) {
      console.error('Failed to start server:', error);
      process.exit(1);
    }
    console.log(`MCP Stateless Streamable HTTP Server listening on port ${PORT}`);
  });
}).catch(error => {
  console.error('Failed to set up the server:', error);
  process.exit(1);
});
// --- End code block ---
