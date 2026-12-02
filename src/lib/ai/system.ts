import { METHOD } from './prompts/method';

/** The system prompt as one text, for providers without Anthropic's blocks: method (if grounded), task, and the JSON shape. */
export const JSON_RULE = '\n\nOUTPUT FORMAT: reply with ONE JSON object and nothing else (no markdown, no code fences, no text before or after). Inside string values never use the straight double quote character; write quotations with “ ” instead. It must match this JSON Schema exactly:\n';
export const systemText = (task: string, schema: Record<string, unknown> | undefined, grounded: boolean, tail = '') =>
  (grounded ? METHOD + '\n\n' : '') + task + tail + (schema ? JSON_RULE + JSON.stringify(schema) : '');
