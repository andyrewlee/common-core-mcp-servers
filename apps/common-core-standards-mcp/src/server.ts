import { startMcpHttpServer, McpToolDef } from '../../../src/mcp/express.js';

const serverInfo = { name: 'common-core-standards', version: '1.0.0' } as const;

// Tiny built-in sample map, per spec
const SAMPLE_SETS: Record<string, any> = {
  'US-CCSS:MATH:5.NF.B.3': {
    id: 'CCSS.MATH.CONTENT.5.NF.B.3',
    title: 'Interpret a fraction as division',
    grade: '5',
    domain: 'NF',
    statement: 'Interpret a/b as a ÷ b…',
  },
};

const tools: McpToolDef[] = [
  {
    name: 'list_jurisdictions',
    description: 'List available standards jurisdictions',
    inputSchema: { type: 'object', properties: {} },
    async handler() {
      return { content: [{ type: 'json', text: JSON.stringify(['US-CCSS']) }] };
    },
  },
  {
    name: 'get_standard_set_by_id',
    description: 'Return a tiny sample CCSS set by id',
    inputSchema: { type: 'object', properties: { id: { type: 'string' } }, required: ['id'] },
    async handler({ arguments: { id } }) {
      const out = id ? SAMPLE_SETS[id] || null : null;
      return { content: [{ type: 'json', text: JSON.stringify(out) }] };
    },
  },
];

const PORT = Number(process.env.PORT || 4311);
const HOST = process.env.HOST || '127.0.0.1';

await startMcpHttpServer({ port: PORT, host: HOST, mountPath: '/mcp' }, serverInfo, tools);

