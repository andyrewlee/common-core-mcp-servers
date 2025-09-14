import { startMcpHttpServer, McpToolDef } from '../../../src/mcp/express.js';

const serverInfo = { name: 'visuals', version: '1.0.0' } as const;

const tools: McpToolDef[] = [
  {
    name: 'pick_nano_banana_prompt',
    description: 'Choose a short, vivid prompt based on intent/mode/size',
    inputSchema: {
      type: 'object',
      properties: { intent: { type: 'string' }, mode: { type: 'string' }, size: { type: 'string' } },
      required: ['intent']
    },
    async handler({ arguments: { intent, mode = 'photo', size = '1024x1024' } }) {
      const chosen_id = mode === 'bw' ? 'bw-line-art-001' : 'photo-sunlit-001';
      const filled_prompt = mode === 'bw'
        ? `Black-and-white line art, bold outlines, printable coloring page: ${intent}`
        : `High-quality photo-style, whimsical, golden-hour lighting: ${intent}`;
      return { content: [{ type: 'json', text: JSON.stringify({ chosen_id, filled_prompt, rationale: 'Best-fit template for mode.', size, mode }) }] };
    },
  },
  {
    name: 'generate_nano_banana_image',
    description: 'Return placeholder image URLs/base64 for local dev',
    inputSchema: { type: 'object', properties: { prompt: { type: 'string' }, n: { type: 'number' }, size: { type: 'string' }, mode: { type: 'string' } }, required: ['prompt'] },
    async handler({ arguments: { prompt, n = 1, size = '1024x1024', mode = 'photo' } }) {
      const count = Math.max(1, Math.min(4, Number(n) || 1));
      const svgB64 = (modeLabel: string) => Buffer.from(
        `<svg width='1024' height='1024' xmlns='http://www.w3.org/2000/svg'>\n` +
        `<rect width='1024' height='1024' fill='#fff'/>\n` +
        `<text x='50%' y='50%' dy='.35em' font-size='40px' text-anchor='middle' fill='#333'>` +
        `Nano Banana (${modeLabel})` +
        `</text>\n` +
        `</svg>`
      ).toString('base64');

      const images = Array.from({ length: count }, () => ({ url: `data:image/svg+xml;base64,${svgB64(mode)}` }));
      return { content: [{ type: 'json', text: JSON.stringify({ prompt, size, mode, images }) }] };
    },
  },
];

const PORT = Number(process.env.PORT || 4313);
const HOST = process.env.HOST || '127.0.0.1';

await startMcpHttpServer({ port: PORT, host: HOST, mountPath: '/mcp' }, serverInfo, tools);

