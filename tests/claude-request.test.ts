// The request the main route sends: cache, thinking and JSON shape for Claude, provider routing on OpenRouter.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isClaude, messagesBody, messagesHeaders, viaOpenRouter } from '@/lib/ai/providers/claude';

const schema = { type: 'object', required: ['a'], properties: { a: { type: 'string' } } };
const env = (o: Partial<CloudflareEnv>) => ({ ANTHROPIC_API_KEY: 'k', ...o }) as CloudflareEnv;

test('Claude ids are recognised directly and through OpenRouter', () => {
  assert.ok(isClaude('claude-haiku-5-5'));
  assert.ok(isClaude('anthropic/claude-haiku-5.5'));
  assert.ok(!isClaude('z-ai/glm-5.3-flash'));
});

test('on OpenRouter: Bearer auth and Anthropic first, never `fallbacks`', () => {
  const e = env({ AI_BASE_URL: 'https://openrouter.ai/api' });
  assert.ok(viaOpenRouter(e));
  assert.equal(messagesHeaders(e, 'anthropic/claude-haiku-5.5').authorization, 'Bearer k');
  const b = messagesBody('anthropic/claude-haiku-5.5', true, { task: 't', input: 'i', schema });
  assert.deepEqual(b.provider, { order: ['anthropic'], allow_fallbacks: true });
  assert.equal(b.fallbacks, undefined);
});

test('direct Claude: x-api-key and server-side fallbacks', () => {
  const e = env({});
  assert.equal(messagesHeaders(e, 'claude-haiku-5-5')['x-api-key'], 'k');
  assert.equal(messagesBody('claude-haiku-5-5', false, { task: 't', input: 'i' }).fallbacks, 'default');
});

test('Claude caches the method and task for 1 hour and enforces the JSON shape', () => {
  const b = messagesBody('claude-haiku-5-5', false, { task: 't', input: 'i', schema }) as { system: { cache_control: unknown }[]; output_config: { format?: unknown }; thinking: unknown };
  assert.equal(b.system.length, 2);
  assert.deepEqual(b.system[1].cache_control, { type: 'ephemeral', ttl: '1h' });
  assert.deepEqual(b.output_config.format, { type: 'json_schema', schema });
  assert.deepEqual(b.thinking, { type: 'adaptive' });
});

test('a split call (tail) caches the input and asks for the shape in the uncached tail', () => {
  const b = messagesBody('claude-haiku-5-5', false, { task: 't', input: 'essay', schema, tail: 'write TR' }) as { messages: { content: { text: string; cache_control?: unknown }[] }[]; output_config: { format?: unknown } };
  const [cached, after] = b.messages[0].content;
  assert.equal(cached.text, 'essay');
  assert.ok(cached.cache_control);
  assert.ok(after.text.startsWith('write TR'));
  assert.equal(after.cache_control, undefined);
  assert.equal(b.output_config.format, undefined);
});

test('other models get a plain request, capped at 8192 tokens', () => {
  const b = messagesBody('qwen3.8-flash', false, { task: 't', input: 'i', schema, maxTokens: 16000 });
  assert.equal(b.max_tokens, 8192);
  assert.equal(b.thinking, undefined);
});
