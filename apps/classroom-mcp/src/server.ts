import { startMcpHttpServer, McpToolDef } from '../../../src/mcp/express.js';

const serverInfo = { name: 'classroom', version: '1.0.0' } as const;

const tools: McpToolDef[] = [
  {
    name: 'vision_answer_key_from_image',
    description: 'Stub: extract AnswerKey from image URL',
    inputSchema: { type: 'object', properties: { image_url: { type: 'string' } }, required: ['image_url'] },
    async handler({ arguments: { image_url } }) {
      const key = { items: [{ id: 'Q1', answer: '3/4' }, { id: 'Q2', answer: '5/8' }] };
      return { content: [{ type: 'json', text: JSON.stringify({ image_url, answer_key: key }) }] };
    },
  },
  {
    name: 'vision_plan_lesson_from_image',
    description: 'Stub: produce LessonPlan from image + optional standards[]',
    inputSchema: {
      type: 'object',
      properties: { image_url: { type: 'string' }, standards: { type: 'array', items: { type: 'string' } } },
      required: ['image_url']
    },
    async handler({ arguments: { image_url, standards = [] } }) {
      const plan = {
        objective: 'Interpret a fraction a/b as division a \u00F7 b.',
        materials: ['whiteboard', 'fractions strips'],
        timing: { launch: 5, work: 30, share: 10, exit: 5 },
        differentiation: {
          emerging: 'Use unit fractions',
          on_level: 'Word problems',
          advanced: 'Compare two interpretations'
        },
        standards,
      };
      return { content: [{ type: 'json', text: JSON.stringify({ image_url, lesson_plan: plan }) }] };
    },
  },
  {
    name: 'generate_cfu_from_lesson',
    description: 'Stub: return 3 CFU items from a lesson plan',
    inputSchema: { type: 'object', properties: { lesson_plan: { type: 'object' } }, required: ['lesson_plan'] },
    async handler({ arguments: { lesson_plan } }) {
      const cfus = [
        { level: 'emerging', prompt: 'Shade 3/4 of a rectangle.' },
        { level: 'on-level', prompt: 'Explain why 3/4 = 6/8.' },
        { level: 'advanced', prompt: 'Create a word problem for 5/8.' },
      ];
      return { content: [{ type: 'json', text: JSON.stringify({ from: 'lesson_plan', cfus }) }] };
    },
  },
  {
    name: 'vision_grade_from_images',
    description: 'Stub: grade a student image with an AnswerKey',
    inputSchema: {
      type: 'object',
      properties: { student_image_url: { type: 'string' }, answer_key_json: { type: 'object' } },
      required: ['student_image_url', 'answer_key_json']
    },
    async handler({ arguments: { student_image_url, answer_key_json } }) {
      const total = Array.isArray(answer_key_json?.items) ? answer_key_json.items.length : 2;
      const score = Math.max(0, Math.min(total, 2));
      const report = { score, total, mistakes: total > 1 ? ['Q2: denominator mismatch'] : [] };
      return { content: [{ type: 'json', text: JSON.stringify({ student_image_url, report }) }] };
    },
  },
];

const PORT = Number(process.env.PORT || 4312);
const HOST = process.env.HOST || '127.0.0.1';

await startMcpHttpServer({ port: PORT, host: HOST, mountPath: '/mcp' }, serverInfo, tools);

