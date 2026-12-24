'use client';

import dynamic from 'next/dynamic';
import { useEffect, useRef, useState, type CSSProperties } from 'react';

/**
 * "Học Nói Học Viết có gìiii?": a hands-on demo of three screens, faked locally (no account, no AI calls).
 * ① Phát triển ý: write steps between two given ends, ask for one Gợi ý, Kiểm tra.
 * ② Luyện viết: an essay with two notes; fix each in its comment or by typing straight into the essay (TryLoop, the app's own fix round).
 * ③ Chép sample: type the English sentence over masked word chips.
 */

const CONFETTI = '/illustrations/lettering-new-with-confetti-and-stars.svg';
const TABS = [['idea', 'Phát triển ý'], ['loop', 'Luyện viết'], ['copy', 'Chép sample']] as const;
type Tab = (typeof TABS)[number][0];

const PROMPT = 'Caring for children is an important responsibility. Some people believe that all parents should be required to take childcare training courses. To what extent do you agree or disagree?';

// The app's own fix round: loaded only when this demo is reached, so the page stays light.
const Loop = dynamic(() => import('./TryLoop').then((m) => m.TryLoop), { ssr: false });

const pinned = () => window.matchMedia('(min-width: 1001px)').matches;

export function TryIt() {
  const [tab, setTab] = useState<Tab>('idea');
  // How far through the pinned section the page is, 0–3 (one unit per demo). Drives the tab and the bar fills.
  const [prog, setProg] = useState(0);
  const [pin, setPin] = useState(false);
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    let raf = 0;
    const read = () => {
      raf = 0;
      const on = pinned(); setPin(on);
      const el = ref.current; if (!el || !on) return;
      const total = el.offsetHeight - window.innerHeight; if (total <= 0) return;
      const p = Math.min(1, Math.max(0, -el.getBoundingClientRect().top / total)) * TABS.length;
      setProg(p);
      setTab(TABS[Math.min(TABS.length - 1, Math.floor(p))][0]);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(read); };
    read();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => { window.removeEventListener('scroll', onScroll); window.removeEventListener('resize', onScroll); if (raf) cancelAnimationFrame(raf); };
  }, []);

  // Clicking a step scrolls to the start of its stretch (when pinned), so the page and the tab stay in step.
  const pick = (i: number) => {
    const el = ref.current;
    if (el && pinned()) {
      const total = el.offsetHeight - window.innerHeight;
      const top = el.getBoundingClientRect().top + window.scrollY;
      window.scrollTo({ top: top + total * (i / TABS.length) + 2, behavior: 'smooth' });
    } else { setTab(TABS[i][0]); setProg(i + 1); }
  };

  const at = TABS.findIndex((t) => t[0] === tab);
  const fill = (i: number) => (pin ? Math.min(1, Math.max(0, prog - i)) : i <= at ? 1 : 0) * 100 + '%';
  return (
    <section ref={ref} className="ld-try-pin" id="try">
      <div className="ld-try-stick">
        {/* The tray: a soft gradient with the app's illustrations peeking out behind the window. */}
        <div className="ld-tray">
          <div className="ld-tiles" aria-hidden="true">
            <img className="ld-tile" src="/illustrations/man-coming-up-with-innovative-idea.svg" alt="" style={{ ['--d' as string]: '7.5s', left: 6, bottom: 18, width: 132 } as CSSProperties} />
            <img className="ld-tile" src="/illustrations/people-flying-on-a-rocket-and-reaching-stars.svg" alt="" style={{ ['--d' as string]: '8.2s', right: 4, top: 10, width: 120 } as CSSProperties} />
          </div>
          <div role="tablist" aria-label="Tính năng" className="ld-steps">
            {TABS.map(([k, label], i) => (
              <button key={k} role="tab" type="button" className="ld-step" aria-selected={tab === k} style={{ ['--fill' as string]: fill(i) } as CSSProperties} onClick={() => pick(i)}>{label}</button>
            ))}
          </div>
          <div className="ld-bezel">
            <div className="ld-frame">
              <div className="ld-frame-in">
                {tab === 'idea' && <Idea />}
                {tab === 'loop' && <Loop prompt={PROMPT} />}
                {tab === 'copy' && <Copy />}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

/* ① Phát triển ý */

const HINT = 'Sống trong nghèo đói thì chuyện tiền bạc và việc học của một gia đình bị ảnh hưởng ra sao nè?';
const MBX = ['live in poverty', 'struggle to make ends meet', 'lack access to education and healthcare', 'limited social mobility', 'rising crime', 'weaker social security'];
const rail: CSSProperties = { position: 'absolute', left: 8, width: 1, background: '#E5E5E5' };

function Idea() {
  const [steps, setSteps] = useState(['']);
  const [hints, setHints] = useState(2);
  const [hinted, setHinted] = useState(false);
  const [checked, setChecked] = useState<'' | 'jump' | 'ok'>('');
  const filled = steps.filter((s) => s.trim());
  const jumpIdx = steps.reduce((k, s, i) => (s.trim() ? i : k), -1);
  const last = jumpIdx >= 0 ? steps[jumpIdx].trim() : '';
  const short = last.length > 42 ? last.slice(0, 40) + '…' : last;

  const change = (i: number, v: string) => {
    const ns = steps.slice(); ns[i] = v;
    while (ns.length > 1 && !ns[ns.length - 1].trim() && !ns[ns.length - 2].trim()) ns.pop();
    if (ns[ns.length - 1].trim() && ns.length < 5) ns.push('');
    setSteps(ns); setChecked('');
  };

  return (
    <div className="ld-g ld-g-idea" data-side={checked || undefined}>
      <div style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 12 }}>
        <section className="ld-card ld-pad" style={{ padding: '20px 34px', display: 'flex', flexDirection: 'column', gap: 12 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 10 }}><span className="ld-cap">Chứng minh câu này</span><span style={{ borderRadius: 5, padding: '4px 8px', background: '#FFF0EB', color: '#B33A1A', fontSize: 12, fontWeight: 500 }}>Nguyên nhân</span></span>
          <p style={{ margin: 0, fontSize: 21, lineHeight: 1.5 }}><span style={{ color: '#2D6E1E' }}>Living in poverty</span> leads to <span style={{ color: '#B33A1A' }}>weaker social security</span>.</p>
        </section>
        <section className="ld-card" style={{ flex: 1, minHeight: 0, display: 'flex', flexDirection: 'column', overflow: 'hidden' }}>
          <div className="ld-scroll ld-pad" style={{ flex: 1, minHeight: 0, overflowY: 'auto', padding: '20px 32px 16px 34px' }}>
            <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column' }}>
              <li style={{ display: 'flex', gap: 18 }}>
                <div style={{ position: 'relative', width: 17, flexShrink: 0 }}><span style={{ ...rail, top: 34, bottom: 0 }} /><span style={{ position: 'absolute', top: 25, left: 0, width: 17, height: 17, boxSizing: 'border-box', borderRadius: 999, border: '4px solid #fff', background: '#2D881A' }} /></div>
                <div style={{ flex: 1, padding: '6px 10px 10px', display: 'flex', flexDirection: 'column', gap: 4 }}><span style={{ fontSize: 12, fontWeight: 500, color: '#2D6E1E' }}>Nguyên nhân · đề cho</span><span style={{ fontSize: 15, fontWeight: 500, lineHeight: 1.5, color: '#2D6E1E' }}>Living in poverty</span></div>
              </li>
              {steps.map((s, i) => {
                const noted = checked === 'jump' && i === jumpIdx;
                return (
                  <li key={i} style={{ display: 'flex', gap: 18, minHeight: 46 }}>
                    <div style={{ position: 'relative', width: 17, flexShrink: 0 }}>
                      <span style={{ ...rail, top: 0, bottom: 0 }} />
                      {noted && <span style={{ position: 'absolute', left: 7, width: 3, borderRadius: 2, background: '#D2401B', top: 20, bottom: -14, zIndex: 1 }} />}
                      <span style={{ position: 'absolute', top: 11, left: 0, width: 17, height: 17, boxSizing: 'border-box', borderRadius: 999, border: '4px solid #fff', zIndex: 2, background: s.trim() ? '#D4D4D4' : '#E5E5E5' }} />
                    </div>
                    <div style={{ flex: 1, minWidth: 0, display: 'flex', alignItems: 'flex-start', gap: 8, padding: '6px 10px', margin: '2px 0', borderRadius: 10, background: noted ? '#FFF0EB' : 'transparent' }}>
                      <AutoText className="ld-ta" aria-label={'Bước ' + (i + 1)} value={s} onChange={(v) => change(i, v)}
                        placeholder={i === 0 ? (hinted ? HINT : 'Chuyện này tác động tới ai, ra sao?') : 'Rồi chuyện gì xảy ra tiếp?'}
                        style={{ flex: 1, minWidth: 0, minHeight: 24, fontSize: 15, lineHeight: 1.55, color: '#262626' }} />
                      {noted && <span style={{ flexShrink: 0, marginTop: 2, minWidth: 22, height: 20, boxSizing: 'border-box', padding: '0 6px', borderRadius: 5, border: '1px solid #B33A1A', background: '#fff', color: '#B33A1A', fontSize: 10.5, fontWeight: 700, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>1</span>}
                    </div>
                  </li>
                );
              })}
              <li style={{ display: 'flex', gap: 18 }}>
                <div style={{ position: 'relative', width: 17, flexShrink: 0 }}><span style={{ ...rail, top: 0, bottom: 0 }} /></div>
                <div style={{ flex: 1, padding: '2px 0 10px', display: 'flex', alignItems: 'center', gap: 10 }}>
                  <span className="pro-fill"><button type="button" onClick={() => { if (hints > 0 && !hinted) { setHinted(true); setHints(hints - 1); } }} style={{ display: 'inline-flex', alignItems: 'center', height: 30, borderRadius: 8, fontSize: 13, fontWeight: 500, padding: '0 10px' }}>Gợi ý</button></span>
                  <span className="ld-cap">còn {hints} lượt cho câu này</span>
                </div>
              </li>
              <li style={{ display: 'flex', gap: 18 }}>
                <div style={{ position: 'relative', width: 17, flexShrink: 0 }}><span style={{ ...rail, top: 0, height: 34 }} /><span style={{ position: 'absolute', top: 29, left: 4, width: 9, height: 9, borderRadius: 2, background: '#B8862B', boxShadow: '0 0 0 4px #fff' }} /></div>
                <div style={{ flex: 1, padding: '6px 10px', display: 'flex', flexDirection: 'column', gap: 4 }}><span style={{ fontSize: 12, fontWeight: 500, color: '#B33A1A' }}>Kết quả · đề cho</span><span style={{ fontSize: 15, fontWeight: 500, lineHeight: 1.5, color: '#B33A1A' }}>Weaker social security</span></div>
              </li>
            </ol>
          </div>
          <div className="ld-acts" style={{ borderTop: '1px solid #F0F0F0', background: '#FAFAFA', padding: '12px 22px', display: 'flex', alignItems: 'center', gap: 10, minHeight: 60, boxSizing: 'border-box' }}>
            {checked ? (
              <>
                <b style={{ fontSize: 13, fontWeight: 600 }}>Viết mạch ý này thành một đoạn văn</b>
                <button type="button" className="ld-btn" style={{ marginLeft: 'auto' }}>Tự viết</button>
                <span className="pro-fill"><button type="button" className="ld-pri">Viết có hướng dẫn</button></span>
              </>
            ) : (
              <span className="pro-fill" style={{ marginLeft: 'auto', opacity: filled.length ? 1 : 0.35 }}>
                <button type="button" className="ld-pri" onClick={() => { if (filled.length) setChecked(filled.length < 2 ? 'jump' : 'ok'); }}>Kiểm tra</button>
              </span>
            )}
          </div>
        </section>
      </div>
      {checked && (
        <aside className="ld-scroll" style={{ minWidth: 0, display: 'flex', flexDirection: 'column', gap: 10, overflowY: 'auto', padding: 2 }}>
          <span className="ld-cap">{checked === 'jump' ? '1 nhận xét' : 'Không có nhận xét'}</span>
          {checked === 'jump' ? (
            <div style={{ padding: '12px 14px', borderRadius: 12, border: '1px solid #F0F0F0', background: '#fff', display: 'flex', flexDirection: 'column', gap: 7 }}>
              <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}><span style={{ minWidth: 22, height: 20, borderRadius: 5, background: '#FFF0EB', color: '#B33A1A', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontSize: 10.5, fontWeight: 700 }}>1</span><span style={{ fontSize: 13, fontWeight: 600, color: '#B33A1A' }}>Nhảy cóc</span></span>
              <span style={{ fontSize: 13, lineHeight: 1.55, color: '#404040' }}>Chỗ “{short}” nhảy hơi xa tới “an ninh xã hội suy giảm” rồi nè, thiếu mất đoạn người nghèo khó tìm việc rồi dễ phạm tội đóa :(</span>
              <span style={{ fontSize: 13, lineHeight: 1.55, fontWeight: 500 }}><span style={{ color: '#737373' }}>Cách sửa: </span>thêm một bước ở giữa: thiếu tiền trang trải cuộc sống, không được học hành nên khó tìm việc làm ổn định nhaaa :)</span>
            </div>
          ) : (
            <div style={{ padding: '12px 14px', borderRadius: 12, border: '1px solid #F0F0F0', background: '#fff', display: 'flex', flexDirection: 'column', gap: 7 }}>
              <span style={{ fontSize: 13, fontWeight: 600, color: '#2D6E1E' }}>Mạch ý đi được rồi nè!</span>
              <span style={{ fontSize: 13, lineHeight: 1.55, color: '#404040' }}>Từ nghèo đói tới an ninh xã hội, mỗi bước đều nối được với bước trước, không nhảy cóc chỗ nào. Giờ viết nó thành đoạn văn thôi.</span>
            </div>
          )}
          <section style={{ marginTop: 6, borderRadius: 12, background: '#F7F9FD', border: '1px solid #DCE7F7', padding: '16px 18px', display: 'flex', flexDirection: 'column', gap: 10 }}>
            <span className="ld-cap">Mạch của missbacxiu</span>
            <div style={{ display: 'flex', flexDirection: 'column', fontSize: 14, fontWeight: 500, lineHeight: 1.45 }}>
              {MBX.map((t, i) => <span key={t} style={{ display: 'flex', flexDirection: 'column' }}>{i > 0 && <span style={{ margin: '3px 0 3px 7px', color: '#77A1DD', fontSize: 12, lineHeight: 1 }}>↓</span>}<span>{t}</span></span>)}
            </div>
          </section>
        </aside>
      )}
    </div>
  );
}

/** A textarea that grows with its text (measured after every render: a comment beside it makes it narrower). */
function AutoText({ value, onChange, style, ...rest }: { value: string; onChange: (v: string) => void; style?: CSSProperties; className?: string; placeholder?: string; 'aria-label'?: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { const el = ref.current; if (el) { el.style.height = 'auto'; el.style.height = el.scrollHeight + el.offsetHeight - el.clientHeight + 'px'; } });
  return <textarea ref={ref} rows={1} value={value} onChange={(e) => onChange(e.target.value)} style={style} {...rest} />;
}

/* ③ Chép sample */

const SAMPLE = 'However, applying the rule to every parent ignores paediatricians, nursery teachers and experienced parents, who would mostly be taught what they already know.';
const mask = (w: string) => { const m = w.match(/^(.*?)([.,]?)$/)!; const core = m[1], n = core.length, keep = n > 9 ? 3 : n > 6 ? 2 : 1; return core.slice(0, keep) + '*'.repeat(Math.max(0, n - keep)) + m[2]; };

function Copy() {
  const [typed, setTyped] = useState('');
  const [done, setDone] = useState(false);
  const words = SAMPLE.split(' ');
  const tw = typed.split(/\s+/).filter((w, i, a) => w || i < a.length - 1);
  const finished = /\s$/.test(typed);
  let good = 0;
  const chips = words.map((w, i) => {
    const t = tw[i];
    const isDone = t !== undefined && (i < tw.length - 1 || finished || t.toLowerCase() === w.toLowerCase());
    if (t !== undefined && t.toLowerCase() === w.toLowerCase()) { good++; return { t: w, s: 'ok' }; }
    if (isDone && t) return { t: mask(w), s: 'bad' };
    return { t: mask(w), s: '' };
  });
  const allGood = good === words.length;
  const tagFor = (b: string, rest?: string, solid?: boolean) => <span className="ld-tag" style={solid ? { background: '#2F62C4', color: '#fff' } : undefined}><b style={{ fontWeight: 600 }}>{b}</b>{rest && ' · ' + rest}</span>;

  return (
    <>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', paddingBottom: 12 }}><span style={{ fontSize: 13, fontWeight: 500, color: '#737373' }}>← Chép sample</span><span style={{ fontSize: 12, color: '#737373' }}>Câu <b style={{ color: '#171717' }}>7</b> / 12</span></div>
      <div style={{ display: 'flex', gap: 6, marginBottom: 16 }}>
        <span style={{ flex: 1, height: 4, borderRadius: 999, background: '#77A1DD' }} /><span style={{ flex: 1, height: 4, borderRadius: 999, background: '#77A1DD' }} /><span style={{ flex: 1, height: 4, borderRadius: 999, background: 'linear-gradient(90deg, #77A1DD 50%, #F0F0F0 50%)' }} /><span style={{ flex: 1, height: 4, borderRadius: 999, background: '#F0F0F0' }} />
      </div>
      <div className="ld-g ld-g-copy">
        <section className="ld-card ld-scroll ld-pad" style={{ minHeight: 0, overflowY: 'auto', padding: '18px 22px' }}>
          <div style={{ border: '1px solid #D4D4D4', padding: '12px 16px' }}><p style={{ margin: 0, fontSize: 13, fontWeight: 600, fontStyle: 'italic', lineHeight: 1.55, color: '#20252D' }}>{PROMPT}</p></div>
          <div className="ld-wide" style={{ fontSize: 12, fontWeight: 500, margin: '22px 0 12px' }}>Bài mẫu</div>
          <div className="ld-wide" style={{ display: 'flex', flexDirection: 'column', gap: 14 }}>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>{tagFor('Ai cần nhất', 'Cha mẹ lần đầu chưa từng được dạy chăm trẻ')}<span style={{ fontSize: 15, lineHeight: 1.75, color: '#404040' }}>The case for compulsory training is strongest for first-time parents, many of whom have never been taught how to feed a baby safely or recognise early signs of illness.</span></div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>{tagFor('Họ được gì', 'Biết cách làm thay vì thử rồi sai trên con')}<span style={{ fontSize: 15, lineHeight: 1.75, color: '#404040' }}>A well-designed course gives them practical knowledge that they would otherwise gain only through trial and error, often at their baby&apos;s expense.</span></div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>{tagFor('Ai không cần', undefined, true)}<span style={{ borderRadius: 8, border: '1px dashed #B9CBEA', padding: '10px 12px', fontSize: 13, color: '#77A1DD' }}>Câu bạn đang chép</span></div>
          </div>
        </section>
        <div className="ld-scroll" style={{ minHeight: 0, overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: 16, padding: 2 }}>
          <section className="ld-card ld-pad" style={{ padding: '20px 24px' }}>
            <span className="ld-tag" style={{ display: 'inline-block', marginBottom: 12 }}><b style={{ fontWeight: 600 }}>Ai không cần</b></span>
            <p style={{ margin: 0, fontSize: 19, fontWeight: 600, lineHeight: 1.5 }}>Tuy nhiên, áp dụng cho mọi cha mẹ là bỏ qua bác sĩ nhi, giáo viên mầm non và những cha mẹ có kinh nghiệm, những người phần lớn sẽ được dạy điều họ đã biết.</p>
          </section>
          <section className="ld-card ld-pad" style={{ padding: '20px 24px' }}>
            {!done ? (
              <>
                <div style={{ height: 4, borderRadius: 999, background: '#F0F0F0', overflow: 'hidden', marginBottom: 14 }}><div style={{ height: '100%', background: '#77A1DD', width: Math.round((good / words.length) * 100) + '%' }} /></div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>{chips.map((c, i) => <span key={i} className="ld-chip-w" data-s={c.s}>{c.t}</span>)}</div>
                <AutoText aria-label="Câu tiếng Anh của bạn" value={typed} onChange={setTyped} placeholder="Gõ câu tiếng Anh của bạn ở đây…" style={{ display: 'block', width: '100%', boxSizing: 'border-box', marginTop: 16, minHeight: 96, resize: 'none', borderRadius: 12, border: '1px solid #E5E5E5', outline: 'none', fontSize: 15.5, lineHeight: 1.7, color: '#262626', padding: '12px 16px' }} />
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 12 }}>
                  <button type="button" style={{ height: 36, display: 'inline-flex', alignItems: 'center', gap: 6, padding: '0 12px', borderRadius: 8, border: '1px solid #E5E5E5', background: '#fff', fontSize: 14, fontWeight: 500, color: '#262626' }} aria-label="Câu trước">←<span className="ld-wide">Câu trước</span></button>
                  <button type="button" onClick={() => setTyped(SAMPLE + ' ')} style={{ border: 'none', background: 'none', fontSize: 12, fontWeight: 600, color: '#737373', padding: '6px 4px' }}>Hiện đáp án</button>
                  <button type="button" className="ld-pri" disabled={!allGood} onClick={() => setDone(true)} style={{ marginLeft: 'auto', borderRadius: 8 }}>Câu tiếp</button>
                </div>
              </>
            ) : (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', gap: 10, padding: '8px 0' }}>
                <img src={CONFETTI} alt="" style={{ width: 150 }} />
                <span style={{ fontSize: 22, fontWeight: 700 }}>Chúc mừng bạn nhóoo!!!!</span>
                <button type="button" className="ld-btn" onClick={() => { setDone(false); setTyped(''); }}>Chép lại câu này</button>
              </div>
            )}
          </section>
        </div>
      </div>
    </>
  );
}
