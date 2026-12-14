// TEMPORARY dev-only benchmark route: one grading call on ONE named Gemini model with the app's AI Studio keys. Never committed.
import { NextResponse } from 'next/server';
import { env } from '@/lib/ai/env';
import { callGemini } from '@/lib/ai/providers/gemini';
import { essayCall } from '@/lib/ai/essay-review';
import { systemText } from '@/lib/ai/system';
import { PROMPTS } from '@/content/prompts';

export async function POST(req: Request) {
  if (process.env.NODE_ENV === 'production' || !/^localhost(:\d+)?$/.test(req.headers.get('host') || '')) return new NextResponse('no', { status: 404 });
  const { model, part, promptId, sections, target, threads } = await req.json();
  const prompt = PROMPTS.find((p) => p.id === promptId);
  if (!prompt) return NextResponse.json({ ok: false, error: 'no_prompt' });
  const c = essayCall(part, prompt, sections, [], "", { target }, threads);
  const t0 = Date.now();
  try {
    const r = await callGemini(await env(), { system: systemText(c.task, c.schema, c.grounded, c.tail), input: c.input, maxTokens: 16000, timeoutMs: 240_000, effort: c.effort, only: [model], modelCapMs: 240_000 });
    return NextResponse.json({ ok: true, text: r.text, stop: r.stop, input: r.input, output: r.output, model: r.model, ms: Date.now() - t0 });
  } catch (e) {
    return NextResponse.json({ ok: false, error: String((e as Error)?.message || e).slice(0, 200), ms: Date.now() - t0 });
  }
}
