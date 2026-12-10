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
    await DB.prepare('insert into ai_cost (userId, month, kind, calls, usd, input, cached, output) values (?1, ?2, ?3, 1, ?4, ?5, ?6, ?7) on conflict (userId, month, kind) do update set calls = calls + 1, usd = usd + ?4, input = input + ?5, cached = cached + ?6, output = output + ?7')
      .bind(userId, costMonth(), kind, c.usd, c.input, c.cached, c.output).run();
  } catch { ready = null; }
}
