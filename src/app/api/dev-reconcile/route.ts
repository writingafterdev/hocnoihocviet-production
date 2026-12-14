// TEMPORARY dev-only route: runs the "reconcile" call on saved versions with Muse. Never committed.
import { NextResponse } from 'next/server';
import { env } from '@/lib/ai/env';
import { callMuse } from '@/lib/ai/providers/muse';
import { essayCall } from '@/lib/ai/essay-review';
import { systemText } from '@/lib/ai/system';
import { findPrompt } from '@/content/prompts';

export async function POST(req: Request) {
  if (process.env.NODE_ENV === 'production' || !/^localhost(:\d+)?$/.test(req.headers.get('host') || '')) return new NextResponse('no', { status: 404 });
  const { promptId, sections, target, recon } = await req.json();
  const prompt = findPrompt(promptId);
  if (!prompt) return NextResponse.json({ ok: false, error: 'no_prompt' });
  const c = essayCall('reconcile', prompt, sections, [], '', { target }, undefined, recon);
  try {
    const r = await callMuse(await env(), { system: systemText(c.task, c.schema, c.grounded, c.tail), input: c.input, maxTokens: 6000, timeoutMs: 120_000 });
    return NextResponse.json({ ok: true, text: r.text, input: r.input, output: r.output });
  } catch (e) {
    return NextResponse.json({ ok: false, error: String((e as Error)?.message || e).slice(0, 200) });
  }
}
