'use client';

import Link from 'next/link';
import { useEffect, useMemo, useRef } from 'react';
import { toast } from '@/components/ui/toast';
import { AttemptWorkspace } from '@/features/attempts/AttemptWorkspace';
import { createAttempt, type Attempt, type AttemptStore } from '@/features/attempts/store';
import { SAMPLE_CHAINS, SAMPLE_DRAFTS, SAMPLE_PROMPT_ID, sampleReview } from '@/content/sample-review';
import { onTourBlocked, tour } from './flag';

const ID = 'tour';

/** The sample attempt, kept in memory: edits stay on the page until it is closed, nothing is sent. */
function memoryStore(): AttemptStore {
  const a: Attempt = createAttempt(SAMPLE_PROMPT_ID, SAMPLE_CHAINS.map((c) => ({ ...c, steps: [...c.steps] })));
  a.id = ID;
  a.essay = { ...a.essay, drafts: { ...SAMPLE_DRAFTS }, seconds: 2280, review: sampleReview() };
  let saved = a;
  return {
    get: async () => saved,
    save: async (x) => { saved = x; },
    listForPrompt: async () => [saved],
    list: async () => [saved],
  };
}

const btn: React.CSSProperties = { display: 'inline-flex', alignItems: 'center', height: 36, padding: '0 14px', borderRadius: 9, fontFamily: 'var(--font-sans)', fontSize: 13.5, fontWeight: 600, textDecoration: 'none' };

/** /thu: the real Luyện viết workspace on the assessed sample essay, for visitors without an account. */
export function TourWorkspace() {
  const store = useMemo(memoryStore, []);
  // Set before the screens mount so their first call is already stopped.
  tour.on = true;
  const last = useRef(0);
  useEffect(() => {
    tour.on = true;
    const off = onTourBlocked(() => {
      if (Date.now() - last.current < 4000) return;
      last.current = Date.now();
      toast('Đây là bài mẫu để xem thử nên AI chưa chạy.', { description: 'Đăng nhập để tự viết và được chấm thật nhé.', action: { label: 'Bắt đầu', onClick: () => { location.href = '/login'; } } });
    });
    return () => { off(); tour.on = false; };
  }, []);

  const header = (
    <header style={{ height: 56, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '0 24px', borderBottom: '1px solid #EEF0F3', background: '#fff' }}>
      <Link href="/" aria-label="hocnoihocviet, trang chủ" style={{ display: 'flex', alignItems: 'center' }}>
        <img src="/assets/brand/wordmark.svg" alt="Học Nói Học Viết" style={{ height: 28, width: 'auto', display: 'block' }} />
      </Link>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
        <Link href="/login" style={{ ...btn, color: '#171717', background: '#fff', border: '1px solid #E5E5E5' }}>Đăng nhập</Link>
        <span className="pro-fill"><Link href="/login" style={btn}>Bắt đầu viết</Link></span>
      </div>
    </header>
  );

  return (
    <div style={{ height: '100dvh', display: 'flex', flexDirection: 'column', background: '#fff' }}>
      <AttemptWorkspace attemptId={ID} store={store} root="/thu" home={{ href: '/', label: 'Trang chủ' }} header={header} />
    </div>
  );
}
