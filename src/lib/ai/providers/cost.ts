/**
 * What each student's Muse calls cost, per month and kind of work (dollars as OpenRouter billed them): the admin's
 * "Chi phí AI tháng này". Created on first use; best effort, never breaks a call. Calls cancelled mid-way are billed
 * but never answer, so they are not counted here (the OpenRouter bill is a little higher).
 */
const TABLE = 'create table if not exists ai_cost (userId text not null, month text not null, kind text not null, calls integer not null default 0, usd real not null default 0, input integer not null default 0, cached integer not null default 0, output integer not null default 0, primary key (userId, month, kind))';
let ready: Promise<unknown> | null = null;
export const ensureCostTable = (DB: D1Database) => (ready = ready || DB.prepare(TABLE).run().catch((err) => { ready = null; throw err; }));
export const costMonth = () => new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 7);

export async function recordCost(DB: D1Database | undefined, userId: string, kind: string, c: { usd: number; input: number; cached: number; output: number }) {
  try {
    if (!DB || !userId || !(c.usd > 0)) return;
    await ensureCostTable(DB);
    const day = new Date(Date.now() + 7 * 3600_000).toISOString().slice(0, 10);
    await DB.prepare('insert into ai_spend (userId, day, usd) values (?1, ?2, ?3) on conflict (userId, day) do update set usd = usd + ?3').bind(userId, day, c.usd).run().catch(() => {});
    await DB.prepare('insert into ai_cost (userId, month, kind, calls, usd, input, cached, output) values (?1, ?2, ?3, 1, ?4, ?5, ?6, ?7) on conflict (userId, month, kind) do update set calls = calls + 1, usd = usd + ?4, input = input + ?5, cached = cached + ?6, output = output + ?7')
      .bind(userId, costMonth(), kind, c.usd, c.input, c.cached, c.output).run();
  } catch { ready = null; }
}

/**
 * One line per OpenRouter call (Muse...), to compare models: how long it took, what it cost, how many tokens, whether it answered.
 * Created on first use; best effort, never breaks a call. Read by the admin's "So sánh model".
 */
const TRIAL_TABLE = 'create table if not exists ai_trial (id integer primary key autoincrement, at integer not null, userId text not null, kind text not null, model text not null, ms integer not null, ok integer not null, status text not null default \'\', usd real not null default 0, input integer not null default 0, cached integer not null default 0, output integer not null default 0, stop text not null default \'\', label text not null default \'\', ref text not null default \'\', provider text not null default \'\')';
let trialReady: Promise<unknown> | null = null;
// `label` is which part of the work it was (scores, flow, lr, gra, unify...), `ref` the grading's ticket: together they say which model wrote which part of one review.
export const ensureTrialTable = (DB: D1Database) => (trialReady = trialReady || (async () => {
  await DB.prepare(TRIAL_TABLE).run();
  for (const col of ['label', 'ref', 'provider']) await DB.prepare(`alter table ai_trial add column ${col} text not null default ''`).run().catch(() => {});
})().catch((err) => { trialReady = null; throw err; }));
export interface Trial { userId: string; kind: string; model: string; ms: number; ok: boolean; status: string; usd: number; input: number; cached: number; output: number; stop: string; label?: string; ref?: string; provider?: string }
export async function recordTrial(DB: D1Database | undefined, t: Trial) {
  try {
    if (!DB || !t.userId) return;
    await ensureTrialTable(DB);
    await DB.prepare('insert into ai_trial (at, userId, kind, model, ms, ok, status, usd, input, cached, output, stop, label, ref, provider) values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(Date.now(), t.userId, t.kind, t.model, Math.round(t.ms), t.ok ? 1 : 0, t.status, t.usd, t.input, t.cached, t.output, t.stop, t.label || '', t.ref || '', t.provider || '').run();
  } catch { trialReady = null; }
}
