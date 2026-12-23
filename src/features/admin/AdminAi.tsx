'use client';

import { useEffect, useState } from 'react';
import { VND_PER_USD } from '@/lib/ai/config';
import { AiByEmail } from './AiByEmail';
import { AiModels } from './AiModels';
import { AiOrder } from './AiOrder';
import { KIND_COLOR, KIND_NAME } from './kinds';
import { ModelLogo, MODEL_NAME, type ModelId } from './ModelLogos';
import { logoOf, vnd } from './money';

interface Feature { kind: string; uses: number; usd: number; avg: number; parts: { label: string; usd: number; avg: number }[] }
interface Model { model: string; requests: number; errors: number; usd: number }

const PRO_PRICE = 99_000;
const PART_NAME: Record<string, string> = { scores: 'Chấm điểm', sample: 'Bài mẫu ẩn', better: 'Nhận xét ý và mạch bài', polish: 'Câu cần viết lại', compare: 'So với lần chấm trước', recap: 'Những thứ cần nhớ', explain: 'So sánh 2 bản', lengthen: 'Thêm câu cho đủ từ', flow: 'Ý tưởng và mạch', lr: 'Từ vựng', gra: 'Ngữ pháp', overall: 'Điểm tổng và nhận xét' };
const card: React.CSSProperties = { borderRadius: 14, boxShadow: '0 0 0 1px #E3E8F0', background: '#fff' };
const h2: React.CSSProperties = { margin: 0, fontSize: 22, fontWeight: 700, letterSpacing: '-.02em' };

/** Admin "AI": what one use of each feature costs on average, what a Pro student costs a month, which models answer, who spends the most, and the fallback order. */
export function AdminAi() {
  const [feats, setFeats] = useState<Feature[] | null>(null);
  const [essayPro, setEssayPro] = useState(0);
  const [models, setModels] = useState<Model[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [mix, setMix] = useState({ essay: 20, assist: 60, fix: 60, translate: 100 });
  useEffect(() => {
    fetch('/api/admin/features', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).then((d) => d && (setFeats(d.features), setEssayPro(d.essayPro?.avg || 0))).catch(() => {});
    fetch('/api/admin/summary?days=30', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).then((d) => d && setModels(d.ai.models)).catch(() => {});
  }, []);

  // One row per model (every Gemini model counts as "Gemini", every Vilao one as "DeepSeek"), the busiest first.
  const grouped = Object.values((models || []).reduce<Record<string, Model>>((acc, m) => {
    const k = logoOf(m.model), a = acc[k] || { model: k, requests: 0, errors: 0, usd: 0 };
    a.requests += m.requests; a.errors += m.errors; a.usd += m.usd; acc[k] = a; return acc;
  }, {})).filter((m) => m.requests > 0).sort((a, b) => Number(a.model === 'old') - Number(b.model === 'old') || b.requests - a.requests);
  const rows = (feats || []).slice().sort((a, b) => b.avg - a.avg);
  const maxAvg = Math.max(1e-9, ...rows.map((f) => f.avg));
  const avgOf = (k: string) => (k === 'essay' && essayPro ? essayPro : feats?.find((f) => f.kind === k)?.avg || 0);
  const sliders: { k: keyof typeof mix; label: string; max: number; unit: string }[] = [
    { k: 'essay', label: 'Bài Task 2 được chấm', max: 60, unit: 'bài' },
    { k: 'assist', label: 'Lần bấm trợ giúp từng bước', max: 300, unit: 'lần' },
    { k: 'fix', label: 'Câu được sửa', max: 300, unit: 'câu' },
    { k: 'translate', label: 'Lần dịch', max: 300, unit: 'lần' },
  ];
  const month = sliders.reduce((s, x) => s + mix[x.k] * avgOf(x.k) * VND_PER_USD, 0);
  const pct = (month / PRO_PRICE) * 100;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 28 }}>
      <div style={{ display: 'flex', gap: 24, flexWrap: 'wrap', alignItems: 'flex-start' }}>
        <section style={{ flex: '999 1 620px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 14 }}>
          <h2 style={h2}>Mỗi lần dùng tốn bao nhiêu</h2>
          <div style={{ ...card, overflow: 'hidden' }}>
            <div style={{ display: 'flex', gap: 16, padding: '12px 20px', background: '#F7F9FD', borderBottom: '1px solid #E3E8F0', fontSize: 13, fontWeight: 600, color: '#525C69' }}>
              <span style={{ flex: '1 1 200px' }}>Tính năng</span><span style={{ flex: '0 0 60px', textAlign: 'right' }}>Lượt</span><span style={{ flex: '0 0 190px' }}>Trung bình mỗi lần</span><span style={{ flex: '0 0 84px', textAlign: 'right' }}>Tổng chi</span>
            </div>
            {!feats && <div style={{ padding: '20px', color: '#737373', fontSize: 14 }}>Đang tải…</div>}
            {rows.map((f) => (
              <div key={f.kind} style={{ borderBottom: '1px solid #EEF1F6' }}>
                <button type="button" aria-expanded={open === f.kind} onClick={() => setOpen(open === f.kind ? null : f.kind)} style={{ display: 'flex', alignItems: 'center', gap: 16, width: '100%', boxSizing: 'border-box', padding: '14px 20px', border: 0, background: 'transparent', textAlign: 'left', cursor: 'pointer', font: 'inherit', color: 'inherit' }}>
                  <span style={{ flex: '1 1 200px', minWidth: 0, display: 'flex', alignItems: 'center', gap: 12, fontSize: 15, fontWeight: 600 }}>
                    <span style={{ flex: 'none', width: 10, height: 10, borderRadius: 3, background: KIND_COLOR[f.kind] || '#A3A3A3' }} />{KIND_NAME[f.kind] || f.kind}
                  </span>
                  <span className="adm-num" style={{ flex: '0 0 60px', textAlign: 'right', fontSize: 15 }}>{f.uses}</span>
                  <span style={{ flex: '0 0 190px', display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ flex: 1, height: 8, borderRadius: 4, background: '#EEF1F6', overflow: 'hidden' }}><span style={{ display: 'block', height: '100%', width: (f.avg / maxAvg) * 100 + '%', borderRadius: 4, background: KIND_COLOR[f.kind] || '#A3A3A3' }} /></span>
                    <span className="adm-num" title={'$' + f.avg.toFixed(5)} style={{ flex: '0 0 62px', textAlign: 'right', fontSize: 15, fontWeight: 700 }}>{f.uses && f.usd > 0 ? vnd(f.avg) : '—'}</span>
                  </span>
                  <span className="adm-num" style={{ flex: '0 0 84px', textAlign: 'right', fontSize: 15, color: '#2B3440' }}>{f.usd > 0 ? vnd(f.usd) : '—'}</span>
                </button>
                {open === f.kind && (
                  <div style={{ padding: '4px 20px 18px 42px', display: 'flex', flexDirection: 'column', gap: 10 }}>
                    {f.parts.length ? f.parts.map((p) => (
                      <div key={p.label} style={{ display: 'flex', alignItems: 'center', gap: 12, fontSize: 14 }}>
                        <span style={{ flex: '0 0 170px', color: '#2B3440' }}>{PART_NAME[p.label] || p.label || 'Một lần gọi'}</span>
                        <span style={{ flex: 1, maxWidth: 240, height: 6, borderRadius: 3, background: '#EEF1F6', overflow: 'hidden' }}><span style={{ display: 'block', height: '100%', width: (p.usd / f.parts[0].usd) * 100 + '%', background: KIND_COLOR[f.kind] || '#A3A3A3', opacity: 0.7 }} /></span>
                        <span className="adm-num" style={{ fontWeight: 600, minWidth: 56 }}>{vnd(p.avg)}</span>
                      </div>
                    )) : <span style={{ fontSize: 13.5, color: '#525C69' }}>Chưa có lượt tốn tiền nào.</span>}
                  </div>
                )}
              </div>
            ))}
            <div style={{ padding: '14px 20px', fontSize: 13.5, lineHeight: 1.5, color: '#525C69' }}>Tính từ 24/12, ngày đầu chỉ còn Vilao và Gemini. Lượt Gemini miễn phí không có trong số tiền.</div>
          </div>
        </section>

        <div style={{ flex: '1 1 340px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: 24 }}>
          <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h2 style={h2}>Một người Pro tốn bao nhiêu</h2>
            <div style={{ ...card, padding: 22, display: 'flex', flexDirection: 'column', gap: 18 }}>
              {sliders.map((x) => (
                <div key={x.k} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
                    <label htmlFor={'mix-' + x.k} style={{ fontSize: 14.5, fontWeight: 600 }}>{x.label}</label>
                    <span className="adm-num" style={{ fontSize: 14.5, color: '#2B3440' }}>{mix[x.k]} {x.unit}</span>
                  </div>
                  <input id={'mix-' + x.k} type="range" min={0} max={x.max} value={mix[x.k]} onChange={(e) => setMix({ ...mix, [x.k]: Number(e.target.value) })} style={{ width: '100%', accentColor: '#2F62C4', margin: 0 }} />
                </div>
              ))}
              <div style={{ height: 1, background: '#E3E8F0' }} />
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
                  <span style={{ fontSize: 14.5, fontWeight: 600 }}>Chi AI mỗi tháng</span>
                  <span className="adm-num" style={{ fontSize: 26, fontWeight: 700, letterSpacing: '-.02em', color: '#2F62C4' }}>{Math.round(month).toLocaleString('vi-VN')} ₫</span>
                </div>
                <div style={{ height: 10, borderRadius: 5, background: '#EEF1F6', overflow: 'hidden' }}><span style={{ display: 'block', height: '100%', width: Math.min(100, Math.max(1, pct)) + '%', borderRadius: 5, background: '#2F62C4' }} /></div>
                <span style={{ fontSize: 14, lineHeight: 1.5, color: '#525C69' }}>Chiếm {pct.toFixed(1).replace('.', ',')}% của {PRO_PRICE.toLocaleString('vi-VN')} ₫ một người Pro trả mỗi tháng.</span>
              </div>
            </div>
          </section>

          <section style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <h2 style={h2}>Mô hình có trả lời không</h2>
            <div style={{ ...card, padding: '8px 22px' }}>
              {!models && <div style={{ padding: '14px 0', color: '#737373', fontSize: 14 }}>Đang tải…</div>}
              {models && !models.length && <div style={{ padding: '14px 0', color: '#737373', fontSize: 14 }}>Chưa có lượt AI nào trong 30 ngày.</div>}
              {grouped.map((m) => {
                const ok = m.requests - m.errors, rate = ok / m.requests;
                return (
                  <div key={m.model} style={{ padding: '14px 0', borderBottom: '1px solid #EEF1F6', display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 12 }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 15, fontWeight: 600 }}><ModelLogo id={m.model as ModelId} />{MODEL_NAME[m.model as ModelId]}</span>
                      <span className="adm-num" style={{ fontSize: 14.5, fontWeight: 700, color: rate >= 0.95 ? '#2D881A' : rate >= 0.8 ? '#B07A0A' : '#D2401B' }}>{ok} / {m.requests} trả lời</span>
                    </div>
                    <div style={{ height: 8, borderRadius: 4, background: '#FADAD4', overflow: 'hidden' }}><span style={{ display: 'block', height: '100%', width: rate * 100 + '%', borderRadius: 4, background: '#2D881A' }} /></div>
                    {m.errors > 0 && <span style={{ fontSize: 13.5, color: '#525C69' }}>{m.errors} lượt lỗi trong 30 ngày.</span>}
                  </div>
                );
              })}
            </div>
          </section>
        </div>
      </div>

      <AiByEmail />
      <AiOrder />
      <details>
        <summary style={{ cursor: 'pointer', fontSize: 16, fontWeight: 700, padding: '6px 0' }}>Cài đặt AI: khoá API và hạn mức</summary>
        <div style={{ paddingTop: 12 }}><AiModels /></div>
      </details>
    </div>
  );
}
