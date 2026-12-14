'use client';

import { useCallback, useEffect, useState } from 'react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ChatAvatar, ChatName, TAG_INFO, type Authors, type Msg, type Status } from './shared';
import './chat.css';

const COLS: { id: Status; name: string }[] = [{ id: 'new', name: 'Mới' }, { id: 'review', name: 'Đang xem xét' }, { id: 'doing', name: 'Đang làm' }, { id: 'done', name: 'Xong' }];
type Filter = 'all' | 'idea' | 'bug';

/** The board of suggestions and bugs: every private message the admin tagged Góp ý or Lỗi is a card; move it along the four columns. */
export function AdminBoard() {
  const [cards, setCards] = useState<Msg[]>([]);
  const [authors, setAuthors] = useState<Authors>({});
  const [filter, setFilter] = useState<Filter>('all');
  const [open, setOpen] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      const r = await fetch('/api/admin/chat?view=board', { credentials: 'same-origin', cache: 'no-store' });
      if (!r.ok) return;
      const d = await r.json();
      setCards(d.messages); setAuthors(d.authors);
    } catch { /* try again on the next open */ }
  }, []);
  useEffect(() => { load(); const t = setInterval(load, 15000); return () => clearInterval(t); }, [load]);

  const move = async (c: Msg, dir: -1 | 1) => {
    const i = COLS.findIndex((x) => x.id === c.status) + dir;
    if (i < 0 || i >= COLS.length) return;
    const status = COLS[i].id;
    setCards((p) => p.map((x) => (x.id === c.id ? { ...x, status } : x)));
    await fetch('/api/admin/chat', { method: 'POST', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'status', id: c.id, status }) });
  };

  const shown = cards.filter((c) => filter === 'all' || c.tag === filter);
  return (
    <div className="bd">
      <div className="bd-filters" role="group" aria-label="Lọc thẻ">
        {([['all', 'Tất cả'], ['idea', 'Góp ý'], ['bug', 'Lỗi']] as const).map(([v, t]) => (
          <button key={v} type="button" className="ch-filter" aria-pressed={filter === v} onClick={() => setFilter(v)}>{t}</button>
        ))}
      </div>
      <div className="bd-cols">
        {COLS.map((col, ci) => {
          const list = shown.filter((c) => c.status === col.id);
          return (
            <section key={col.id} className="bd-col" aria-label={col.name}>
              <div className="bd-col-h"><b>{col.name}</b><span>{list.length}</span></div>
              {list.map((c) => {
                const a = authors[c.userId];
                const tag = c.tag === 'bug' ? TAG_INFO.bug : TAG_INFO.idea;
                return (
                  <article key={c.id} className="bd-card">
                    <div><Badge variant={tag.variant}>{tag.label}</Badge></div>
                    <button type="button" className="bd-text" aria-expanded={open === c.id} onClick={() => setOpen(open === c.id ? null : c.id)}>{c.body}</button>
                    <div className="bd-foot">
                      <span className="bd-who"><ChatAvatar id={c.userId} a={a} px={24} /><ChatName a={a} /></span>
                      <span className="bd-move">
                        <Button variant="outline" size="icon-xs" aria-label="Chuyển sang cột trước" disabled={ci === 0} onClick={() => move(c, -1)}>‹</Button>
                        <Button variant="outline" size="icon-xs" aria-label="Chuyển sang cột sau" disabled={ci === COLS.length - 1} onClick={() => move(c, 1)}>›</Button>
                      </span>
                    </div>
                  </article>
                );
              })}
              {!list.length && (
                <div className="bd-empty">{/* eslint-disable-next-line @next/next/no-img-element */}<img src="/illustrations/finishing-tasks-on-checklist-task-completion-or-productivity-concept.svg" alt="" /><span>Chưa có gì</span></div>
              )}
            </section>
          );
        })}
      </div>
    </div>
  );
}
