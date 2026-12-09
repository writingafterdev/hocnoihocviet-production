'use client';

import { useCallback, useEffect, useState } from 'react';

interface ModelRow {
  model: string;
  today: { ok: number; limited: number; failed: number; tokens: number; avgMs: number | null };
  week: { ok: number; limited: number; failed: number };
  last: { status: string; at: number | null } | null;
}
interface KeyRow { n: number; tail: string; today: { ok: number; limited: number; bad: number }; last: { status: string; at: number | null } | null }
interface KeyProbe { n: number; tail: string; model: string; status: string; ms: number; note: string }
interface AiInfo { byKind?: { kind: string; model: string; n: number }[]; provider: 'gemini' | 'anthropic' | 'none'; keys: number; keyList?: KeyRow[]; custom: boolean; fallback: string | null; models: ModelRow[] }
interface Probe { model: string; status: string; ms: number; note: string }

const num = (n: number) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const secs = (ms: number | null) => (ms == null ? '—' : (ms / 1000).toFixed(1) + ' s');
const PROBE: Record<string, { label: string; cls: string }> = {
  ok: { label: 'Chạy được', cls: 'ok' }, '429': { label: 'Hết lượt', cls: 'warn' }, '404': { label: 'Sai tên', cls: 'bad' },
  '400': { label: 'Không hỗ trợ', cls: 'bad' }, '401': { label: 'Sai khoá', cls: 'bad' }, '403': { label: 'Sai khoá', cls: 'bad' },
};

/**
 * Admin "Mô hình AI": the provider in use and, for Gemini, each model in rotation order with today's calls (answered,
 * used up, failed), tokens and average time, the last 7 days, and a button that sends one tiny request per model.
 */
export function AiModels() {
  const [info, setInfo] = useState<AiInfo | null>(null);
  const [probe, setProbe] = useState<Record<string, Probe> | null>(null);
  const [probing, setProbing] = useState(false);
  const [keyProbe, setKeyProbe] = useState<Record<number, KeyProbe> | null>(null);
  const [probingKeys, setProbingKeys] = useState(false);
  const load = useCallback(async () => {
    try { const r = await fetch('/api/admin/ai', { credentials: 'same-origin' }); if (r.ok) setInfo(await r.json()); } catch { /* keep the last data */ }
  }, []);
  useEffect(() => { load(); }, [load]);
  const runProbe = async () => {
    setProbing(true);
    try {
      const r = await fetch('/api/admin/ai', { method: 'POST', credentials: 'same-origin' });
      if (r.ok) { const d: { results: Probe[] } = await r.json(); setProbe(Object.fromEntries(d.results.map((p) => [p.model, p]))); }
    } catch { /* leave the last result */ }
    setProbing(false);
    load();
  };

  const runKeyProbe = async () => {
    setProbingKeys(true);
    try {
      const r = await fetch('/api/admin/ai?what=keys', { method: 'POST', credentials: 'same-origin' });
      if (r.ok) { const d: { keys: KeyProbe[] } = await r.json(); setKeyProbe(Object.fromEntries(d.keys.map((p) => [p.n, p]))); }
    } catch { /* leave the last result */ }
    setProbingKeys(false);
    load();
  };

  if (!info) return null;
  const answered = info.models.reduce((s, m) => s + m.today.ok, 0);
  return (
    <div className="adm-card" style={{ overflow: 'hidden' }} id="mo-hinh">
      <div style={{ padding: '20px 24px 16px', display: 'flex', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
        <div style={{ flexGrow: 1, minWidth: 0 }}>
          <h2 className="adm-h2">Mô hình AI</h2>
          <p className="adm-sub" style={{ margin: '6px 0 0', lineHeight: 1.5 }}>
            {info.provider === 'gemini'
              ? <>Google AI Studio · <span className="adm-num">{info.keys}</span> khoá · mỗi lượt bắt đầu ở một khoá khác nhau; khoá hết lượt thì sang khoá sau, mọi khoá hết lượt thì sang mô hình sau{info.custom ? ' · danh sách đặt trong GEMINI_MODELS' : ''}.</>
              : info.provider === 'anthropic' ? <>Đang dùng {info.fallback}. Đặt GEMINI_API_KEYS trong Cloudflare để chuyển sang Gemini.</>
              : <>Chưa có khoá AI nào: AI đang tắt.</>}
          </p>
        </div>
        {info.provider === 'gemini' && <button type="button" className="adm-btn sm" onClick={runProbe} disabled={probing}>{probing ? 'Đang kiểm tra…' : 'Kiểm tra từng mô hình'}</button>}
      </div>
      {info.provider === 'gemini' && (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', minWidth: 640, borderCollapse: 'collapse', fontSize: 14 }}>
            <thead>
              <tr style={{ background: '#FAFAF8' }}>
                <th className="adm-th" scope="col" style={{ textAlign: 'left', padding: '12px 24px' }}>Mô hình</th>
                <th className="adm-th" scope="col" style={{ textAlign: 'right', padding: '12px 12px' }}>Trả lời</th>
                <th className="adm-th" scope="col" style={{ textAlign: 'right', padding: '12px 12px' }}>Hết lượt</th>
                <th className="adm-th" scope="col" style={{ textAlign: 'right', padding: '12px 12px' }}>Lỗi</th>
                <th className="adm-th" scope="col" style={{ textAlign: 'right', padding: '12px 12px' }}>Token</th>
                <th className="adm-th" scope="col" style={{ textAlign: 'right', padding: '12px 12px' }}>TB / lượt</th>
                <th className="adm-th" scope="col" style={{ textAlign: 'left', padding: '12px 24px 12px 12px' }}>Trạng thái</th>
              </tr>
            </thead>
            <tbody>
              {info.models.map((m, i) => {
                const p = probe?.[m.model];
                const pill = p ? PROBE[p.status] || { label: 'Lỗi ' + p.status, cls: 'bad' } : null;
                return (
                  <tr key={m.model} className="adm-row" style={{ borderTop: '1px solid #F0F0F0' }}>
                    <th scope="row" style={{ textAlign: 'left', padding: '12px 24px', fontWeight: 600 }}>
                      <span className="adm-num" style={{ color: '#A3A3A3', fontWeight: 500, marginRight: 8 }}>{i + 1}</span>{m.model}
                      <div className="adm-sub">7 ngày: <span className="adm-num">{num(m.week.ok)}</span> trả lời · <span className="adm-num">{num(m.week.limited)}</span> hết lượt · <span className="adm-num">{num(m.week.failed)}</span> lỗi</div>
                    </th>
                    <td className="adm-num" style={{ textAlign: 'right', padding: '12px' }}>{num(m.today.ok)}</td>
                    <td className="adm-num" style={{ textAlign: 'right', padding: '12px', color: m.today.limited ? '#2F62C4' : '#A3A3A3' }}>{num(m.today.limited)}</td>
                    <td className="adm-num" style={{ textAlign: 'right', padding: '12px', color: m.today.failed ? '#B33A1A' : '#A3A3A3' }}>{num(m.today.failed)}</td>
                    <td className="adm-num" style={{ textAlign: 'right', padding: '12px', color: '#525252' }}>{m.today.tokens ? num(m.today.tokens) : '—'}</td>
                    <td className="adm-num" style={{ textAlign: 'right', padding: '12px', color: '#525252' }}>{secs(m.today.avgMs)}</td>
                    <td style={{ padding: '12px 24px 12px 12px' }}>
                      {pill ? <span className={'adm-pill ' + pill.cls}>{pill.label}{p!.status === 'ok' ? ' · ' + secs(p!.ms) : ''}</span>
                        : m.last ? <span className="adm-sub">Lần cuối: {m.last.status === '200' ? 'trả lời' : m.last.status.startsWith('429') ? 'hết lượt' : 'lỗi ' + m.last.status.split(':')[0]}</span>
                        : <span className="adm-sub">Chưa dùng hôm nay</span>}
                      {/* Google's own words for a failure: shown, not hidden in a tooltip. */}
                      {(p && p.status !== 'ok' && p.note) || (!p && m.last && m.last.status.includes(': ')) ? <div className="adm-sub" style={{ marginTop: 4, maxWidth: 280, overflowWrap: 'anywhere', color: '#B33A1A' }}>{p ? p.note : m.last!.status.slice(m.last!.status.indexOf(': ') + 2)}</div> : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <Capacity models={info.models.map((m) => m.model)} keys={info.keys} todayOk={Object.fromEntries(info.models.map((m) => [m.model, m.today.ok]))} />
          <ByKind rows={info.byKind || []} models={info.models.map((m) => m.model)} />
          {!!info.keyList?.length && <KeyTable keys={info.keyList} probe={keyProbe} probing={probingKeys} onProbe={runKeyProbe} />}
          <p className="adm-sub" style={{ margin: 0, padding: '12px 24px 18px', lineHeight: 1.5 }}>
            Hôm nay <span className="adm-num">{num(answered)}</span> lượt được trả lời. Số liệu tính theo ngày giờ Việt Nam; hạn mức miễn phí của Google đặt lại lúc nửa đêm giờ California.
            Nút kiểm tra gửi một yêu cầu rất ngắn tới mỗi mô hình, dùng một lượt của mỗi mô hình.
          </p>
        </div>
      )}
    </div>
  );
}

/** What a key's last call or probe says, in words. */
function keyState(status: string): { label: string; cls: string } {
  if (status === 'ok' || status.startsWith('200')) return { label: 'Dùng được', cls: 'ok' };
  if (status.startsWith('429')) return { label: 'Hết lượt', cls: 'warn' };
  if (/^(400|401|403)/.test(status)) return { label: 'Khoá sai', cls: 'bad' };
  return { label: 'Lỗi ' + status.split(/[ :·]/)[0], cls: 'bad' };
}

/**
 * "Khoá API": each Gemini key by its last 4 characters, with today's answered, used-up and refused calls and its state
 * (from the last call, or from "Kiểm tra từng khoá", which sends one tiny request per key on a Flash Lite model).
 */
function KeyTable({ keys, probe, probing, onProbe }: { keys: KeyRow[]; probe: Record<number, KeyProbe> | null; probing: boolean; onProbe: () => void }) {
  return (
    <div style={{ borderTop: '1px solid #F0F0F0' }}>
      <div style={{ padding: '16px 24px 10px', display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
        <h3 className="adm-h2" style={{ fontSize: 15, margin: 0, flexGrow: 1 }}>Khoá API</h3>
        <button type="button" className="adm-btn sm" onClick={onProbe} disabled={probing}>{probing ? 'Đang kiểm tra…' : 'Kiểm tra từng khoá'}</button>
      </div>
      <table style={{ width: '100%', minWidth: 640, borderCollapse: 'collapse', fontSize: 14 }}>
        <thead>
          <tr style={{ background: '#FAFAF8' }}>
            <th className="adm-th" scope="col" style={{ textAlign: 'left', padding: '12px 24px' }}>Khoá</th>
            <th className="adm-th" scope="col" style={{ textAlign: 'right', padding: '12px 12px' }}>Trả lời</th>
            <th className="adm-th" scope="col" style={{ textAlign: 'right', padding: '12px 12px' }}>Hết lượt</th>
            <th className="adm-th" scope="col" style={{ textAlign: 'right', padding: '12px 12px' }}>Bị từ chối</th>
            <th className="adm-th" scope="col" style={{ textAlign: 'left', padding: '12px 24px 12px 12px' }}>Trạng thái</th>
          </tr>
        </thead>
        <tbody>
          {keys.map((k) => {
            const p = probe?.[k.n];
            const state = p ? keyState(p.status) : k.last ? keyState(k.last.status) : null;
            const note = p ? (p.status !== 'ok' ? p.note : 'Thử bằng ' + p.model + ' · ' + secs(p.ms)) : k.last && !k.last.status.startsWith('200') ? k.last.status.replace(/^\d+ · /, '') : '';
            return (
              <tr key={k.n} className="adm-row" style={{ borderTop: '1px solid #F0F0F0' }}>
                <th scope="row" style={{ textAlign: 'left', padding: '12px 24px', fontWeight: 600 }}>
                  <span className="adm-num" style={{ color: '#A3A3A3', fontWeight: 500, marginRight: 8 }}>{k.n}</span>Khoá {k.n} <span className="adm-num" style={{ color: '#737373', fontWeight: 500 }}>· …{k.tail}</span>
                </th>
                <td className="adm-num" style={{ textAlign: 'right', padding: '12px' }}>{num(k.today.ok)}</td>
                <td className="adm-num" style={{ textAlign: 'right', padding: '12px', color: k.today.limited ? '#2F62C4' : '#A3A3A3' }}>{num(k.today.limited)}</td>
                <td className="adm-num" style={{ textAlign: 'right', padding: '12px', color: k.today.bad ? '#B33A1A' : '#A3A3A3' }}>{num(k.today.bad)}</td>
                <td style={{ padding: '12px 24px 12px 12px' }}>
                  {state ? <span className={'adm-pill ' + state.cls}>{state.label}</span> : <span className="adm-sub">Chưa dùng hôm nay</span>}
                  {note && <div className="adm-sub" style={{ marginTop: 4, maxWidth: 300, overflowWrap: 'anywhere', color: state?.cls === 'ok' ? undefined : '#B33A1A' }}>{note}</div>}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

/**
 * Google AI Studio's free tier, per key (one key per project) and model: requests per minute and per day. Google's
 * numbers as of 3/12/2026; update here if they change. A model missing from this list counts as unknown.
 */
const FREE_TIER: Record<string, { rpm: number; rpd: number }> = {
  'gemini-3-flash-preview': { rpm: 5, rpd: 20 },
  'gemini-3.6-flash': { rpm: 5, rpd: 20 },
  'gemini-4-hydrogen': { rpm: 5, rpd: 20 },
  'gemini-3.8-flash': { rpm: 5, rpd: 20 },
  'gemini-3.5-flash-lite': { rpm: 15, rpd: 500 },
  'gemini-3.1-flash-lite': { rpm: 15, rpd: 500 },
};

/** "Tổng hạn mức": every model's free allowance times the number of keys, per minute and per day, and the total. */
function Capacity({ models, keys, todayOk }: { models: string[]; keys: number; todayOk: Record<string, number> }) {
  const rows = models.map((m) => ({ m, t: FREE_TIER[m] }));
  const rpm = rows.reduce((s, r) => s + (r.t ? r.t.rpm * keys : 0), 0);
  const rpd = rows.reduce((s, r) => s + (r.t ? r.t.rpd * keys : 0), 0);
  const unknown = rows.filter((r) => !r.t).length;
  // Grading, Task 1 and the long paragraph review skip the Lite models, so they share what the other models have left today.
  // A Task 2 grading is 6 calls (scores, flow, tr, cc, lr, gra). Approximate: our day starts at midnight in Vietnam, Google's at midnight in California.
  const strong = rows.filter((r) => r.t && !r.m.includes('-lite'));
  const left = strong.reduce((a, r) => a + Math.max(0, r.t!.rpd * keys - (todayOk[r.m] || 0)), 0);
  const cap = strong.reduce((a, r) => a + r.t!.rpd * keys, 0);
  const cell = { textAlign: 'right' as const, padding: '12px' };
  return (
    <div style={{ borderTop: '1px solid #F0F0F0' }}>
      <div style={{ padding: '16px 24px 10px' }}>
        <h3 className="adm-h2" style={{ fontSize: 15, margin: 0 }}>Tổng hạn mức</h3>
        <p className="adm-sub" style={{ margin: '6px 0 0' }}>Hạn mức miễn phí của mỗi mô hình nhân với <span className="adm-num">{keys}</span> khoá.</p>
      </div>
      <table style={{ width: '100%', minWidth: 640, borderCollapse: 'collapse', fontSize: 14 }}>
        <thead>
          <tr style={{ background: '#FAFAF8' }}>
            <th className="adm-th" scope="col" style={{ textAlign: 'left', padding: '12px 24px' }}>Mô hình</th>
            <th className="adm-th" scope="col" style={cell}>Mỗi khoá / phút</th>
            <th className="adm-th" scope="col" style={cell}>Mỗi khoá / ngày</th>
            <th className="adm-th" scope="col" style={cell}>Tổng / phút</th>
            <th className="adm-th" scope="col" style={{ ...cell, paddingRight: 24 }}>Tổng / ngày</th>
          </tr>
        </thead>
        <tbody>
          {rows.map(({ m, t }) => (
            <tr key={m} className="adm-row" style={{ borderTop: '1px solid #F0F0F0' }}>
              <th scope="row" style={{ textAlign: 'left', padding: '12px 24px', fontWeight: 600 }}>{m}</th>
              <td className="adm-num" style={{ ...cell, color: '#525252' }}>{t ? t.rpm : '—'}</td>
              <td className="adm-num" style={{ ...cell, color: '#525252' }}>{t ? num(t.rpd) : '—'}</td>
              <td className="adm-num" style={cell}>{t ? num(t.rpm * keys) : '—'}</td>
              <td className="adm-num" style={{ ...cell, paddingRight: 24 }}>{t ? num(t.rpd * keys) : '—'}</td>
            </tr>
          ))}
          <tr style={{ borderTop: '1px solid #E5E5E5', background: '#F7F9FD' }}>
            <th scope="row" style={{ textAlign: 'left', padding: '12px 24px', fontWeight: 700 }}>Tổng cộng</th>
            <td /><td />
            <td className="adm-num" style={{ ...cell, fontWeight: 700, color: '#2F62C4' }}>{num(rpm)}</td>
            <td className="adm-num" style={{ ...cell, paddingRight: 24, fontWeight: 700, color: '#2F62C4' }}>{num(rpd)}</td>
          </tr>
        </tbody>
      </table>
      <p className="adm-sub" style={{ margin: 0, padding: '12px 24px 0', lineHeight: 1.5 }}>
        Hôm nay còn khoảng <span className="adm-num" style={{ color: '#2F62C4', fontWeight: 700 }}>{num(left)}</span> / <span className="adm-num">{num(cap)}</span> lượt cho các mô hình không phải Lite, đủ chấm khoảng <span className="adm-num" style={{ color: '#2F62C4', fontWeight: 700 }}>{num(Math.floor(left / 6))}</span> bài Task 2 (mỗi bài 6 lượt). Hết thì bài chấm sang gói trả phí.
      </p>
      {unknown > 0 && <p className="adm-sub" style={{ margin: 0, padding: '10px 24px 0' }}>{unknown} mô hình chưa có số hạn mức nên chưa tính vào tổng.</p>}
    </div>
  );
}

const KIND_NAME: Record<string, string> = {
  essay: 'Chấm Task 2', task1: 'Chấm Task 1', guided: 'Viết có hướng dẫn', fix: 'Sửa câu', chain: 'Kiểm tra mạch ý',
  hint: 'Gợi ý', translate: 'Dịch', vocab: 'Từ vựng', assist: 'Trợ giúp',
};

const MUSE = 'meta/muse-spark-1.3-contributor';

/** "Ai trả lời việc gì": for the last 7 days, how many calls of each kind each model (or the cheap / paid route) answered. Counting starts from when this was added. */
function ByKind({ rows, models }: { rows: { kind: string; model: string; n: number }[]; models: string[] }) {
  const kinds = Object.keys(KIND_NAME).filter((k) => rows.some((r) => r.kind === k));
  const cols = [...models, ...(rows.some((r) => r.model === 'glm') ? ['glm'] : []), ...(rows.some((r) => r.model === MUSE) ? [MUSE] : []), ...(rows.some((r) => r.model === 'paid') ? ['paid'] : [])];
  const n = (k: string, m: string) => rows.find((r) => r.kind === k && r.model === m)?.n || 0;
  return (
    <div style={{ borderTop: '1px solid #F0F0F0' }}>
      <div style={{ padding: '16px 24px 10px' }}>
        <h3 className="adm-h2" style={{ fontSize: 15, margin: 0 }}>Ai trả lời việc gì</h3>
        <p className="adm-sub" style={{ margin: '6px 0 0' }}>7 ngày gần nhất, tính từ lúc bắt đầu ghi nhận.</p>
      </div>
      {kinds.length ? (
        <table style={{ width: '100%', minWidth: 640, borderCollapse: 'collapse', fontSize: 14 }}>
          <thead>
            <tr style={{ background: '#FAFAF8' }}>
              <th className="adm-th" scope="col" style={{ textAlign: 'left', padding: '12px 24px' }}>Việc</th>
              {cols.map((m) => <th key={m} className="adm-th" scope="col" style={{ textAlign: 'right', padding: '12px' }}>{m === 'paid' ? 'Trả phí' : m === 'glm' ? 'GLM' : m === MUSE ? 'Muse' : m.replace('gemini-', '')}</th>)}
            </tr>
          </thead>
          <tbody>
            {kinds.map((k) => (
              <tr key={k} className="adm-row" style={{ borderTop: '1px solid #F0F0F0' }}>
                <th scope="row" style={{ textAlign: 'left', padding: '12px 24px', fontWeight: 600 }}>{KIND_NAME[k]}</th>
                {cols.map((m) => <td key={m} className="adm-num" style={{ textAlign: 'right', padding: '12px', color: n(k, m) ? '#171717' : '#A3A3A3' }}>{n(k, m) ? num(n(k, m)) : '—'}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      ) : <p className="adm-sub" style={{ margin: 0, padding: '0 24px 14px' }}>Chưa có lượt nào được ghi nhận.</p>}
    </div>
  );
}
