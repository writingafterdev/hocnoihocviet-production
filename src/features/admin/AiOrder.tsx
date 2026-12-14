import { Fragment } from 'react';
import { KIND_COLOR, KIND_NAME } from './kinds';
import { MODEL_NAME, ModelLogo, type ModelId } from './ModelLogos';

interface Step { id: ModelId; note?: string }

/** The small jobs: Gemini's free tier first, then Muse; GLM only for the jobs marked cheap; Claude last (only when its key is set). */
const SMALL: Step[] = [{ id: 'gemini' }, { id: 'muse', note: 'thử 1 lần' }, { id: 'glm', note: 'việc đánh dấu rẻ' }, { id: 'claude', note: 'nếu có khoá' }];
/** Task 2 grading: Muse alone for everyone, a second try, then Gemini so a part never goes missing. */
const ESSAY: Step[] = [{ id: 'muse' }, { id: 'muse', note: 'thử lại 1 lần' }, { id: 'gemini', note: 'nhận xét yếu hơn' }];
/** Task 1 grading: never Muse, never GLM. */
const TASK1: Step[] = [{ id: 'gemini' }, { id: 'claude', note: 'nếu có khoá' }];

const ROWS: { kind: string; steps: Step[] }[] = [
  { kind: 'essay', steps: ESSAY },
  { kind: 'task1', steps: TASK1 },
  { kind: 'chain', steps: SMALL },
  { kind: 'hint', steps: SMALL },
  { kind: 'assist', steps: SMALL },
  { kind: 'fix', steps: SMALL },
  { kind: 'guided', steps: SMALL },
  { kind: 'translate', steps: SMALL },
  { kind: 'vocab', steps: SMALL },
];

/** Admin "Thứ tự dự phòng": for each AI feature, which model answers first and which takes over when it fails (read from lib/ai/ask.ts: keep it in step). */
export function AiOrder() {
  return (
    <div className="adm-card" style={{ overflow: 'hidden' }} id="thu-tu-du-phong">
      <div style={{ padding: '20px 24px 8px' }}>
        <h2 className="adm-h2">Thứ tự dự phòng</h2>
        <p className="adm-sub" style={{ margin: '6px 0 0', lineHeight: 1.5 }}>Mỗi tính năng AI chạy từ trái sang phải: model đầu tiên trả lời, lỗi hoặc hết lượt thì sang model kế bên.</p>
      </div>
      <div style={{ padding: '4px 24px 20px', overflowX: 'auto' }}>
        {ROWS.map((r) => (
          <div key={r.kind} style={{ display: 'flex', alignItems: 'center', gap: 14, padding: '10px 0', borderTop: '1px solid #F0F0F0', minWidth: 640 }}>
            <span style={{ display: 'flex', alignItems: 'center', gap: 8, width: 170, flexShrink: 0, fontSize: 14, fontWeight: 600 }}>
              <span style={{ width: 10, height: 10, borderRadius: 3, background: KIND_COLOR[r.kind] || '#A3A3A3' }} />{KIND_NAME[r.kind] || r.kind}
            </span>
            <span style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
              {r.steps.map((s, i) => (
                <Fragment key={i}>
                  {i > 0 && <span aria-hidden="true" style={{ color: '#A3A3A3', fontSize: 14 }}>→</span>}
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: 7, padding: '6px 10px', border: '1px solid #E5E5E5', borderRadius: 8, background: i === 0 ? '#F7F9FD' : '#fff', fontSize: 13.5, fontWeight: 500 }}>
                    <ModelLogo id={s.id} />{MODEL_NAME[s.id]}
                    {s.note && <span style={{ fontSize: 12, fontWeight: 400, color: '#737373' }}>{s.note}</span>}
                  </span>
                </Fragment>
              ))}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}
