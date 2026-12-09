'use client';

import { useEffect, useState } from 'react';

interface Thing { crit: string; title: string; note: string; bad: string; good: string }
interface Saved { id: string; promptId: string; prompt: string; things: Thing[]; at: number }

const CHIP: Record<string, { bg: string; fg: string; name: string }> = {
  tr: { bg: '#F8DDD8', fg: '#B33A1A', name: 'TR' }, cc: { bg: '#E1E9F8', fg: '#2F62C4', name: 'CC' },
  lr: { bg: '#DDEFD8', fg: '#2D6E1E', name: 'LR' }, gra: { bg: '#E6E0F5', fg: '#4B3A9A', name: 'GRA' },
};
const day = (at: number) => new Date(at).toLocaleDateString('vi-VN', { day: 'numeric', month: 'numeric', year: 'numeric' });

/** "Những thứ cần nhớ": the summaries the student saved from the congrats card, newest first, each opening to its list. */
export function SavedRecaps() {
  const [items, setItems] = useState<Saved[] | null>(null);
  const [open, setOpen] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    fetch('/api/me/recaps', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : Promise.reject())).then((d: { items: Saved[] }) => setItems(d.items)).catch(() => setItems([]));
  }, []);

  const remove = async (id: string) => {
    setFailed(false);
    const r = await fetch('/api/me/recaps', { method: 'DELETE', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id }) }).catch(() => null);
    if (r?.ok) setItems((xs) => (xs || []).filter((x) => x.id !== id));
    else setFailed(true);
  };

  if (items && !items.length) return null;
  return (
    <section className="pf-card pf-box">
      <div className="pf-box-h"><h2>Những thứ cần nhớ</h2></div>
      {items === null ? <p className="pf-muted">Đang tải…</p> : (
        <div>
          {items.map((it, i) => {
            const on = open === it.id;
            return (
              <div key={it.id} style={{ borderTop: i ? '1px solid #F0F2F6' : 'none' }}>
                <button type="button" aria-expanded={on} onClick={() => setOpen(on ? null : it.id)}
                  style={{ display: 'flex', alignItems: 'center', gap: 12, width: '100%', padding: '12px 0', border: 0, background: 'none', cursor: 'pointer', font: 'inherit', textAlign: 'left' }}>
                  <span style={{ flex: 1, minWidth: 0, fontSize: 14, fontWeight: 600, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{it.prompt || 'Bài đã lưu'}</span>
                  <span style={{ flexShrink: 0, fontSize: 13, color: '#737373' }}>{it.things.length} điều · {day(it.at)}</span>
                </button>
                {/* Slides open and closed (the app's .co-fold); closed, it is out of the tab order. */}
                <div className="co-fold" data-open={on ? '' : undefined}>
                  <div inert={!on} aria-hidden={!on} style={{ minHeight: 0, overflow: 'hidden' }}>
                    {it.things.map((t, k) => {
                      const c = CHIP[t.crit] || CHIP.lr;
                      return (
                        <div key={k} style={{ display: 'flex', flexDirection: 'column', gap: 4, padding: '8px 0 12px' }}>
                          <div style={{ display: 'flex', alignItems: 'flex-start', gap: 8 }}>
                            <span style={{ flexShrink: 0, marginTop: 2, borderRadius: 6, padding: '1px 7px', fontSize: 11.5, fontWeight: 700, background: c.bg, color: c.fg }}>{c.name}</span>
                            <span style={{ fontSize: 14, fontWeight: 600, lineHeight: 1.45 }}>{t.title}</span>
                          </div>
                          <span style={{ fontSize: 13.5, lineHeight: 1.6, color: '#525252' }}>{t.note}</span>
                          {t.bad && <span style={{ fontSize: 13, color: '#737373' }}>✗ {t.bad}</span>}
                          {t.good && <span style={{ fontSize: 13, color: '#171717' }}>✓ {t.good}</span>}
                        </div>
                      );
                    })}
                    <button type="button" className="pf-link" onClick={() => remove(it.id)} style={{ marginBottom: 12 }}>Xoá khỏi hồ sơ</button>
                  </div>
                </div>
              </div>
            );
          })}
          {failed && <p role="alert" className="pf-err">Chưa xoá được. Thử lại nhé.</p>}
        </div>
      )}
    </section>
  );
}
