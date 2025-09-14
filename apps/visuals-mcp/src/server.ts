import express, { Request, Response } from 'express';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';

function getServer(): McpServer {
  const server = new McpServer({ name: 'visuals', version: '1.0.0' });
  const log = (...a: any[]) => console.log('[visuals]', ...a);

  server.registerTool(
    'pick_nano_banana_prompt',
    {
      title: 'Pick Nano Banana Prompt',
      description: 'Choose a short, vivid prompt based on intent/mode/size',
      inputSchema: { intent: z.string(), mode: z.string().optional(), size: z.string().optional() },
    },
    async (args: any) => {
      log('tool pick_nano_banana_prompt called', args);
      const { intent, mode = 'photo', size = '1024x1024' } = args;
      return {
        content: [{ type: 'text', text: JSON.stringify({
          chosen_id: mode === 'bw' ? 'bw-line-art-001' : 'photo-sunlit-001',
          filled_prompt: mode === 'bw' ?
            `Black-and-white line art, bold outlines, printable coloring page: ${intent}` :
            `High-quality photo-style, whimsical, golden-hour lighting: ${intent}`,
          rationale: 'Best-fit template for mode.', size, mode,
        }) }],
      };
    }
  );

  server.registerTool(
    'generate_nano_banana_image',
    {
      title: 'Generate Nano Banana Image',
      description: 'Return placeholder image URLs/base64 for local dev',
      inputSchema: { prompt: z.string(), n: z.number().optional(), size: z.string().optional(), mode: z.string().optional() },
    },
    async (args: any) => {
      log('tool generate_nano_banana_image called', args);
      const { prompt, n = 1, size = '1024x1024', mode = 'photo' } = args;
      const count = Math.max(1, Math.min(4, Number(n) || 1));
      const svgB64 = (modeLabel: string, idx?: number) => Buffer.from(
        `<svg width='1024' height='1024' xmlns='http://www.w3.org/2000/svg'>\n` +
        `<rect width='1024' height='1024' fill='#fff'/>\n` +
        `<text x='50%' y='45%' dy='.35em' font-size='40px' text-anchor='middle' fill='#333'>` +
        `Nano Banana (${modeLabel})` +
        `</text>\n` +
        (idx !== undefined ? `<text x='50%' y='55%' dy='.35em' font-size='28px' text-anchor='middle' fill='#777'>#${idx + 1}</text>\n` : '') +
        `</svg>`
      ).toString('base64');
      const images = Array.from({ length: count }, (_, i) => ({ url: `data:image/svg+xml;base64,${svgB64(mode, i)}` }));
      return { content: [{ type: 'text', text: JSON.stringify({ prompt, size, mode, images }) }] };
    }
  );

  return server;
}

const app = express();
app.use(express.json({ limit: '2mb' }));
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, MCP-Session-Id, Mcp-Session-Id');
  if (req.method === 'OPTIONS') return res.status(204).end();
  next();
});
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, MCP-Session-Id, Mcp-Session-Id');
  res.setHeader('Access-Control-Expose-Headers', 'MCP-Session-Id, Mcp-Session-Id');
  if (req.method === 'OPTIONS') return res.status(204).end();
  next();
});

// Stateless Streamable HTTP endpoints
app.post('/mcp', async (req: Request, res: Response) => {
  try {
    const server = getServer();
    const method = (req.body && (req.body as any).method) || 'unknown';
    const tool = (req.body && (req.body.params && (req.body.params.name || req.body.params.tool || req.body.params.id))) || undefined;
    console.log('[visuals]', 'POST /mcp', 'method=', method, tool ? `tool=${tool}` : '');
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
    res.on('close', () => { try { transport.close(); } catch {} try { server.close(); } catch {} });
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

const PORT = Number(process.env.PORT || 4313);
const HOST = process.env.HOST || '127.0.0.1';
app.listen(PORT, HOST, () => {
  console.error(`visuals MCP ready (stateless streamable_http) at http://localhost:${PORT}/mcp`);
});
