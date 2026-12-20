import { Fragment } from 'react';
import { MODEL_NAME, ModelLogo, type ModelId } from './ModelLogos';

interface Step { id?: ModelId; name?: string; note?: string }

const MUSE: Step = { id: 'muse' }, GEMINI: Step = { id: 'gemini' }, VILAO: Step = { name: 'Vilao (DeepSeek)' };

/** Read from lib/ai/ask.ts and the 20/12 routing decision: keep it in step when the routes change. */
const ROWS: { name: string; color: string; steps: Step[] }[] = [
  { name: 'Chấm Task 2 · Pro', color: '#2F62C4', steps: [MUSE, { id: 'muse', note: 'thử lại 1 lần' }, { id: 'gemini', note: 'nhận xét yếu hơn' }] },
  { name: 'Chấm bài · Miễn phí', color: '#77A1DD', steps: [{ ...VILAO, note: 'chỉ điểm tổng' }] },
  { name: 'Việc nhỏ · Pro', color: '#2D881A', steps: [VILAO, MUSE] },
  { name: 'Việc nhỏ · Miễn phí', color: '#A3A3A3', steps: [GEMINI, VILAO] },
];

/** Admin "Thứ tự mô hình": for each kind of work, which model answers first and which takes over when it fails. */
export function AiOrder() {
  return (
    <section id="thu-tu-du-phong" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
      <h2 style={{ margin: 0, fontSize: 22, fontWeight: 700, letterSpacing: '-.02em' }}>Thứ tự mô hình</h2>
      <div style={{ borderRadius: 14, boxShadow: '0 0 0 1px #E3E8F0', background: '#fff', padding: '8px 24px', overflowX: 'auto' }}>
        {ROWS.map((r) => (
          <div key={r.name} style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '14px 0', borderBottom: '1px solid #EEF1F6', minWidth: 560 }}>
            <span style={{ flex: '0 0 210px', display: 'flex', alignItems: 'center', gap: 10, fontSize: 15, fontWeight: 600 }}>
              <span style={{ flex: 'none', width: 10, height: 10, borderRadius: 3, background: r.color }} />{r.name}
            </span>
            <span style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {r.steps.map((s, i) => (
                <Fragment key={i}>
                  {i > 0 && <span aria-hidden="true" style={{ color: '#8A93A0', fontSize: 15 }}>→</span>}
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8, padding: '6px 12px', borderRadius: 8, fontSize: 14, fontWeight: 600, background: i === 0 ? '#F7F9FD' : '#fff', boxShadow: `inset 0 0 0 1px ${i === 0 ? '#B8CCEE' : '#E3E8F0'}` }}>
                    {s.id && <ModelLogo id={s.id} />}{s.id ? MODEL_NAME[s.id] : s.name}
                    {s.note && <span style={{ fontSize: 12.5, fontWeight: 400, color: '#525C69' }}>{s.note}</span>}
                  </span>
                </Fragment>
              ))}
            </span>
          </div>
        ))}
        <div style={{ padding: '14px 0', fontSize: 13.5, lineHeight: 1.5, color: '#525C69' }}>Mô hình đầu tiên trả lời. Lỗi hoặc hết lượt thì sang mô hình kế bên.</div>
      </div>
    </section>
  );
}
