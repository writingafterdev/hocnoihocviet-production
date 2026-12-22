'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import type { Prompt } from '@/content/prompts';
import type { Statement } from '@/content/statements';
import { drillPrompt, findDrillStatement } from '@/content/drill';
import { WorkspaceHeader } from '@/components/shell/BrandHeader';
import { DrillParagraph } from '../drill/DrillParagraph';

/** Step 4: one paragraph, written from one of the student's own chains (picked by the run), with Nhận xét and the fix loop. */
export function ChallengeWrite() {
  const router = useRouter();
  const [st, setSt] = useState<'wait' | 'no' | 'ready'>('wait');
  const [data, setData] = useState<{ s: Statement; prompt: Prompt; steps: string[] } | null>(null);
  useEffect(() => {
    fetch('/api/challenge', { credentials: 'same-origin' }).then(async (r) => {
      if (!r.ok) return setSt('no');
      const d = await r.json();
      const s = d.para ? findDrillStatement(d.para.statementId) : null;
      const prompt = s ? drillPrompt(s.promptId) : null;
      // Not there yet (the boxes are not all done): back to the home of the challenge.
      if (!d.run || !s || !prompt) return router.replace('/challenge');
      setData({ s, prompt, steps: d.para.steps }); setSt('ready');
    }, () => setSt('no'));
  }, [router]);

  if (st === 'no') return <div style={{ minHeight: '100%', background: '#fff', display: 'grid', placeItems: 'center', fontFamily: 'var(--font-sans)', color: '#737373' }}>Không tìm thấy trang này.</div>;
  if (st === 'wait' || !data) return <div style={{ minHeight: '100%', background: '#fff' }} />;
  // The first review closes the step (the comments and their fixes go on after it, nothing more is asked).
  const reviewed = (text: string) => { fetch('/api/challenge', { method: 'PATCH', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ paragraph: text, done: true }) }).catch(() => {}); };
  return (
    <div style={{ height: '100%', background: '#fff', display: 'flex', flexDirection: 'column' }}>
      <WorkspaceHeader />
      <div className="ws-shell" style={{ flex: 1, minHeight: 0, width: '100%', maxWidth: 1560, margin: '0 auto', padding: '24px 32px 24px', display: 'flex', flexDirection: 'column' }}>
        <DrillParagraph s={data.s} prompt={data.prompt} steps={data.steps} guided={false} challenge onBack={() => router.push('/challenge')} onNext={() => router.push('/challenge')} onReviewed={reviewed} />
      </div>
    </div>
  );
}
