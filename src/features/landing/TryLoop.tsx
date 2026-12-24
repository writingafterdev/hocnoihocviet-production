import { useEffect, useState } from 'react';
import { matchesFix } from '../task2/essay/InlineFix';
import type { FixTask } from '../task2/essay/FixFlow';
import type { Note } from '../task2/essay/write/Marked';
import { newRound, type Round } from '../task2/essay/write/round';
import { roundHint, useRound } from '../task2/essay/write/useRound';
import type { Texts } from '@/core/essay/anchors';

/** ② Luyện viết on the landing page: the app's own way of fixing an essay (useRound), with two written-in comments judged without the AI. */

const NOTES = {
  1: { title: 'Câu chung chung, không thêm bước', where: 'Thân bài 1', old: 'It is very important for children.', why: 'Câu “It is very important for children” chỉ nói lại điều ai cũng biết, mạch ý chưa đi thêm bước nào.', how: 'nói rõ bố mẹ đi học rồi thì tránh được những lỗi gì với em bé.', model: 'Because of this, parents who join a course make fewer dangerous mistakes in the first year.', vi: 'Nhờ vậy, bố mẹ đi học sẽ ít mắc lỗi nguy hiểm hơn trong năm đầu.', phrases: [['make fewer mistakes', 'ít mắc lỗi hơn'], ['in the first year', 'trong năm đầu'], ['dangerous mistakes', 'những lỗi nguy hiểm']], frames: [['Because of this, ___ who ___ make fewer ___.', 'Nêu kết quả của việc đi học.'], ['___ learn how to ___, so ___ is less likely to ___.', 'Đi từ điều học được tới điều tránh được.']] },
  2: { title: 'Chỉ là cảm nghĩ, chưa có lý do', where: 'Thân bài 2', old: 'It is a waste of time.', why: '“It is a waste of time” mới là cảm nghĩ thôi, chưa nói vì sao lại phí thời gian.', how: 'nói rõ khoá học bắt họ nghe lại điều gì họ đã làm mỗi ngày.', model: 'For them, a compulsory course would only repeat what they already do every day.', vi: 'Với họ, khoá học bắt buộc chỉ lặp lại những gì họ làm mỗi ngày.', phrases: [['repeat what they already do', 'lặp lại điều họ đã làm'], ['every day', 'mỗi ngày'], ['a compulsory course', 'khoá học bắt buộc']], frames: [['For ___, a ___ would only repeat ___.', 'Nêu điều khoá học chỉ lặp lại.'], ['___ already ___ every day, so ___ adds nothing.', 'Vì họ đã làm rồi nên khoá học thừa.']] },
} as const;
const SECTIONS = [['intro', 'Mở bài', '40–55 từ'], ['body1', 'Thân bài 1', '85–100 từ'], ['body2', 'Thân bài 2', '85–100 từ'], ['conclusion', 'Kết bài', '30–45 từ']] as const;
const ESSAY: Texts = {
  intro: 'It is sometimes argued that parents should attend childcare training. I agree that such training should be compulsory for most parents, but not for all of them.',
  body1: 'On the one hand, training would help new parents. Many first-time parents have never been taught how to feed a baby safely. ' + NOTES[1].old + ' As a result, children grow up safer and healthier.',
  body2: 'On the other hand, some parents already know these skills. Paediatricians and nursery teachers learn them at work. ' + NOTES[2].old + ' Therefore, experienced parents should not be forced to attend.',
  conclusion: 'In conclusion, childcare training should be required for most parents, with exemptions for trained professionals.',
};
const TASKS: FixTask[] = ([1, 2] as const).map((n) => ({
  item: { key: String(n), where: NOTES[n].where, label: NOTES[n].title, text: NOTES[n].why, sectionId: 'body' + n, quote: NOTES[n].old },
  crit: 'tr', title: NOTES[n].title, how: NOTES[n].how, ask: [], ok: '', model: NOTES[n].model, vi: NOTES[n].vi,
}));
const MARKS: Note[] = TASKS.map((t, k) => ({ item: t.item, crit: 'tr', n: k + 1 }));
const pairs = (x: readonly (readonly [string, string])[]) => x.map(([en, vi]) => ({ en, vi }));
const count = (t: string) => t.trim().split(/\s+/).filter(Boolean).length;

const dot = (bg: string, sq?: boolean) => <span style={{ marginTop: 4, width: 9, height: 9, flexShrink: 0, borderRadius: sq ? 2 : 999, background: bg }} />;

const NARROW = '(max-width: 1000px)';

export function TryLoop({ prompt }: { prompt: string }) {
  const [{ texts, round }, setS] = useState<{ texts: Texts; round: Round }>(() => ({ texts: ESSAY, round: newRound() }));
  // On a phone each comment sits right under its own paragraph, and only the two paragraphs that have one are shown.
  const [narrow, setNarrow] = useState(() => window.matchMedia(NARROW).matches);
  useEffect(() => { const m = window.matchMedia(NARROW), on = () => setNarrow(m.matches); m.addEventListener('change', on); return () => m.removeEventListener('change', on); }, []);
  const r = useRound({
    texts, round, notes: MARKS, tasks: TASKS,
    update: (fn, next) => setS((s) => ({ texts: next || s.texts, round: fn(s.round) })),
    judge: (t, _before, _after, typed) => (matchesFix(t, typed) || count(typed) >= 8
      ? { solved: true, reply: 'Đã sửa xong chỗ này.', ask: '' }
      : { solved: false, reply: typed ? 'câu này mới đổi chữ thôi, chưa thêm được bước nào nè. Bấm Gợi ý để xem cụm từ và khung câu nhé.' : 'bỏ câu này thì mạch ý thiếu mất một bước. Bấm Gợi ý để xem cụm từ và khung câu nhé.', ask: '' }),
    help: async (t) => { const n = NOTES[Number(t.item.key) as 1 | 2]; return { move: '', phrases: pairs(n.phrases), frames: pairs(n.frames) }; },
  });
  const cards = r.cards();
  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: 8, paddingBottom: 12 }}>
        <span style={{ fontSize: 12.5, color: '#737373', marginRight: 4 }}>Đã sửa <b style={{ color: '#171717' }}>{r.solvedN}</b> / 2</span>
        <span className="pro-fill" style={{ opacity: r.solvedN === 2 ? 1 : 0.45 }}><button type="button" className="ld-pri">Chấm lại</button></span>
      </div>
      <div className="ld-g ld-g-loop">
        <aside className="ld-card ld-wide" style={{ minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <div style={{ padding: '16px 16px 14px', borderBottom: '1px solid #F0F0F0' }}><div style={{ border: '1px solid #D4D4D4', padding: '12px 14px' }}><p style={{ margin: 0, fontSize: 12.5, fontWeight: 600, fontStyle: 'italic', lineHeight: 1.55, color: '#20252D' }}>{prompt}</p></div></div>
          <div style={{ flex: 1, minHeight: 0, overflow: 'hidden', padding: 14, display: 'flex', flexDirection: 'column', gap: 12 }}>
            <span className="ld-cap">Dàn bài · 2 thân bài</span>
            <div style={{ borderRadius: 10, border: '1px dashed #E5E5E5', padding: '9px 12px', fontSize: 12, color: '#A3A3A3' }}>Mở bài · không cần mạch ý</div>
            <div style={{ borderRadius: 12, border: '1px solid #E5E5E5', overflow: 'hidden' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 14px', borderBottom: '1px solid #F0F0F0' }}><span style={{ fontSize: 13, fontWeight: 600 }}>Thân bài 1</span><span style={{ borderRadius: 6, padding: '3px 6px', background: '#F5F5F5', fontSize: 12, fontWeight: 500 }}>Tác động</span></div>
              <div style={{ padding: '10px 14px 12px', display: 'flex', flexDirection: 'column', gap: 8, fontSize: 12.5, lineHeight: 1.45, color: '#404040' }}>
                <span style={{ display: 'flex', gap: 10 }}>{dot('#2D881A')}Requiring every parent to complete childcare training</span>
                <span style={{ display: 'flex', gap: 10 }}>{dot('#D4D4D4')}Bố mẹ lần đầu học cách cho ăn, xử lý cơn quấy khóc</span>
                <span style={{ display: 'flex', gap: 10 }}>{dot('#D4D4D4')}Họ bớt mắc lỗi nguy hiểm trong năm đầu</span>
                <span style={{ display: 'flex', gap: 10, color: '#B33A1A', fontWeight: 500 }}>{dot('#B8862B', true)}Children grow up safer and healthier</span>
              </div>
            </div>
            <div style={{ borderRadius: 12, border: '1px solid #E5E5E5', padding: '10px 14px', display: 'flex', alignItems: 'center', gap: 8 }}><span style={{ fontSize: 13, fontWeight: 600 }}>Thân bài 2</span><span style={{ borderRadius: 6, padding: '3px 6px', background: '#F5F5F5', fontSize: 12, fontWeight: 500 }}>Tác động</span></div>
          </div>
        </aside>

        <section className="ld-card" style={{ minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 14, minHeight: 56, padding: narrow ? '10px 16px' : '0 24px', borderBottom: '1px solid #F0F0F0', background: '#FAFAFA' }}><span style={{ whiteSpace: 'nowrap', fontSize: 12, fontWeight: 500 }}>Bài viết</span><span style={{ fontSize: 12, color: '#737373' }}>{roundHint(r.typing, 'bài')}</span></div>
          <div className="cl-scroll ld-scroll" data-own-scroll={narrow ? undefined : true} style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: narrow ? 12 : '18px 24px', display: 'flex', flexDirection: 'column', gap: 18 }}>
            {SECTIONS.filter(([id]) => !narrow || id.startsWith('body')).map(([id, title, range]) => (
              <div key={id} style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                <span style={{ display: 'flex', alignItems: 'baseline', gap: 8 }}><span style={{ fontSize: 14, fontWeight: 600 }}>{title}</span><span style={{ fontSize: 11, color: '#A3A3A3' }}>{range}</span><span style={{ marginLeft: 'auto', fontSize: 11, fontWeight: 600, color: '#A3A3A3' }}>{count(r.typed.texts[id] || '')} từ</span></span>
                <div style={{ borderRadius: 12, border: '1px solid #E5E5E5', padding: '14px 18px' }}>{r.text(id, title, 27)}</div>
                {narrow && cards[Number(id.slice(4)) - 1]}
              </div>
            ))}
          </div>
        </section>

        <aside className="cl-scroll ld-scroll" data-own-scroll={narrow ? undefined : true} style={{ order: narrow ? -1 : undefined, minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 14, padding: 2 }}>
          <section className="ld-card" style={{ flexShrink: 0, overflow: 'hidden' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 16, padding: '12px 18px' }}><span className="pro-text" style={{ fontSize: 42, fontWeight: 600, lineHeight: 1.1 }}>6.5</span><span style={{ fontSize: 12.5, lineHeight: 1.5, color: '#525252' }}>Bài có lập trường rõ, nhưng hai thân bài còn vài câu chung chung, chưa thêm bước nào cho mạch ý.</span></div>
            <div style={{ display: 'flex', gap: 2, padding: '6px 6px 0', background: '#F5F5F5', borderTop: '1px solid #F0F0F0' }}>
              <span className="ld-score" style={{ borderRadius: '12px 12px 0 0', background: '#fff', fontWeight: 700, color: '#171717' }}>TR<b style={{ background: '#FADAD4', color: '#B33A1A' }}>6</b></span>
              <span className="ld-score">CC<b style={{ background: '#DFE9FB', color: '#1E4FA8' }}>6</b></span>
              <span className="ld-score">LR<b style={{ background: '#DDF2E3', color: '#276B3E' }}>7</b></span>
              <span className="ld-score">GRA<b style={{ background: '#E6DFFA', color: '#4B3596' }}>7</b></span>
            </div>
            <div style={{ padding: '12px 18px 14px', fontSize: 13, lineHeight: 1.55, fontWeight: 600 }}>→ Thêm một ví dụ cụ thể cho mỗi thân bài.</div>
          </section>
          {!narrow && <><span className="ld-cap">2 nhận xét</span>{cards}</>}
        </aside>
      </div>
    </>
  );
}
