import express, { Request, Response } from 'express';
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StreamableHTTPServerTransport } from '@modelcontextprotocol/sdk/server/streamableHttp.js';
import { z } from 'zod';
import { randomUUID } from 'node:crypto';

function getServer(): McpServer {
  const server = new McpServer({ name: 'classroom', version: '1.0.0' });
  const log = (...a: any[]) => console.log('[classroom]', ...a);

  server.registerTool(
    'vision_answer_key_from_image',
    {
      title: 'Answer Key from Image',
      description: 'Stub: extract AnswerKey from image URL',
      inputSchema: { image_url: z.string() },
    },
    async (args: any) => {
      log('tool vision_answer_key_from_image called', args);
      const { image_url } = args;
      return { content: [{ type: 'text', text: JSON.stringify({ image_url, answer_key: { items: [{ id: 'Q1', answer: '3/4' }, { id: 'Q2', answer: '5/8' }] } }) }] };
    }
  );

  server.registerTool(
    'vision_plan_lesson_from_image',
    {
      title: 'Plan Lesson from Image',
      description: 'Stub: produce LessonPlan from image + optional standards[]',
      inputSchema: { image_url: z.string(), standards: z.array(z.string()).optional() },
    },
    async (args: any) => {
      log('tool vision_plan_lesson_from_image called', args);
      const { image_url, standards = [] } = args;
      return { content: [{ type: 'text', text: JSON.stringify({ image_url, lesson_plan: {
        objective: 'Interpret a fraction a/b as division a ÷ b.',
        materials: ['whiteboard', 'fractions strips'],
        timing: { launch: 5, work: 30, share: 10, exit: 5 },
        differentiation: { emerging: 'Use unit fractions', on_level: 'Word problems', advanced: 'Compare two interpretations' },
        standards,
      } }) }] };
    }
  );

  server.registerTool(
    'generate_cfu_from_lesson',
    {
      title: 'Generate CFU from Lesson',
      description: 'Stub: return 3 CFU items from a lesson plan',
      inputSchema: { lesson_plan: z.record(z.any()) },
    },
    async (args: any) => {
      log('tool generate_cfu_from_lesson called', args);
      return { content: [{ type: 'text', text: JSON.stringify({ from: 'lesson_plan', cfus: [
        { level: 'emerging', prompt: 'Shade 3/4 of a rectangle.' },
        { level: 'on-level', prompt: 'Explain why 3/4 = 6/8.' },
        { level: 'advanced', prompt: 'Create a word problem for 5/8.' },
      ] }) }] };
    }
  );

  server.registerTool(
    'vision_grade_from_images',
    {
      title: 'Grade from Images',
      description: 'Stub: grade a student image with an AnswerKey',
      inputSchema: { student_image_url: z.string(), answer_key_json: z.record(z.any()) },
    },
    async (args: any) => {
      log('tool vision_grade_from_images called', args);
      const { student_image_url, answer_key_json } = args;
      const total = Array.isArray((answer_key_json as any)?.items) ? (answer_key_json as any).items.length : 2;
      const score = Math.max(0, Math.min(total, 2));
      const report = { score, total, mistakes: total > 1 ? ['Q2: denominator mismatch'] : [] };
      return { content: [{ type: 'text', text: JSON.stringify({ student_image_url, report }) }] };
    }
  );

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
    console.log('[classroom]', 'POST /mcp', 'method=', method, tool ? `tool=${tool}` : '');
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

const PORT = Number(process.env.PORT || 4312);
const HOST = process.env.HOST || '127.0.0.1';
app.listen(PORT, HOST, () => {
  console.error(`classroom MCP ready (stateless streamable_http) at http://localhost:${PORT}/mcp`);
});
