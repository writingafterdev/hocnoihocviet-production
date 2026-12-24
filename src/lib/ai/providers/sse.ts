/** Reading an OpenAI-style streamed reply ("data: {…}" lines) into the shape of an ordinary one. */
export interface StreamedReply {
  text: string;
  model?: string;
  finish?: string;
  usage: { input: number; cached: number; output: number };
}

/** Why a stream gave no usable reply: nothing written for too long, ended half way, or the gateway reported an error inside it. */
export class StreamError extends Error {
  constructor(public status: 'stalled' | 'dropped' | 'stream_error', public usage: StreamedReply['usage']) { super('vilao_' + status); }
}

interface Chunk {
  model?: string;
  error?: unknown;
  choices?: { delta?: { content?: string | null; reasoning_content?: string | null; reasoning?: string | null }; finish_reason?: string | null }[];
  usage?: { prompt_tokens?: number; completion_tokens?: number; prompt_tokens_details?: { cached_tokens?: number } } | null;
}

/**
 * Collects the whole reply. `silentMs`: how long the model may write nothing at all, neither thinking nor answer (the gateway's own ": ping" lines
 * don't count), before the call is given up as stuck. `onStuck` closes the connection then. `onWriting` is told each time the model writes.
 */
export async function readStream(body: ReadableStream<Uint8Array>, silentMs: number, onStuck: () => void = () => {}, onWriting: () => void = () => {}): Promise<StreamedReply> {
  const reader = body.getReader();
  const dec = new TextDecoder();
  const out: StreamedReply = { text: '', usage: { input: 0, cached: 0, output: 0 } };
  let buf = '', done = false, wrote = Date.now();
  const line = (l: string) => {
    if (!l.startsWith('data:')) return;
    const d = l.slice(5).trim();
    if (d === '[DONE]') { done = true; return; }
    let j: Chunk;
    try { j = JSON.parse(d) as Chunk; } catch { return; }
    if (j.error) throw new StreamError('stream_error', out.usage);
    if (j.model) out.model = j.model;
    if (j.usage) out.usage = { input: j.usage.prompt_tokens || 0, cached: j.usage.prompt_tokens_details?.cached_tokens || 0, output: j.usage.completion_tokens || 0 };
    const c = j.choices?.[0];
    if (c?.finish_reason) out.finish = c.finish_reason;
    if (c?.delta?.content) out.text += c.delta.content;
    if (c?.delta?.content || c?.delta?.reasoning_content || c?.delta?.reasoning) { wrote = Date.now(); onWriting(); }
  };
  const STUCK = Symbol();
  try {
    while (!done) {
      let timer: ReturnType<typeof setTimeout> | undefined;
      const quiet = new Promise<typeof STUCK>((ok) => { timer = setTimeout(() => ok(STUCK), Math.max(0, wrote + silentMs - Date.now())); });
      const got = await Promise.race([reader.read(), quiet]).finally(() => clearTimeout(timer));
      if (got === STUCK) throw new StreamError('stalled', out.usage);
      buf += got.done ? dec.decode() + '\n' : dec.decode(got.value, { stream: true });
      for (let i = buf.indexOf('\n'); i >= 0; i = buf.indexOf('\n')) { line(buf.slice(0, i).trim()); buf = buf.slice(i + 1); }
      if (got.done) break;
    }
  } catch (err) {
    if (err instanceof StreamError) onStuck();
    throw err;
  } finally { reader.cancel().catch(() => {}); }
  // Neither the closing mark nor a reason to stop: the connection was cut while the model was still writing.
  if (!done && !out.finish) throw new StreamError('dropped', out.usage);
  return out;
}
