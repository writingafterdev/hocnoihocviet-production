'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { WorkspaceHeader } from '@/components/shell/BrandHeader';
import type { GuidedSample } from '../task2/guided/data';
import { GuidedWriting } from '../task2/guided/GuidedWriting';

/** Step 2: Chép mẫu, one paragraph only: the second body, with the intro and first body already on the left. */
export const COPY_PARAGRAPH = 2;

export function ChallengeCopy({ sample }: { sample: GuidedSample & { source: string } }) {
  const router = useRouter();
  const [ok, setOk] = useState<'wait' | 'yes' | 'no'>('wait');
  useEffect(() => {
    fetch('/api/challenge', { credentials: 'same-origin' }).then(async (r) => {
      if (!r.ok) return setOk('no');
      const { run } = await r.json();
      if (!run) return router.replace('/challenge');
      // A student copies the sample dealt to them, not another one.
      if (run.sampleId !== sample.id) return router.replace('/challenge/copy/' + run.sampleId);
      setOk('yes');
    }, () => setOk('no'));
  }, [router, sample.id]);
  const finish = () => { fetch('/api/challenge', { method: 'PATCH', credentials: 'same-origin', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ copyDone: true }) }).catch(() => {}); };

  if (ok === 'no') return <div style={{ minHeight: '100%', background: '#fff', display: 'grid', placeItems: 'center', fontFamily: 'var(--font-sans)', color: '#737373' }}>Không tìm thấy trang này.</div>;
  if (ok === 'wait') return <div style={{ minHeight: '100%', background: '#fff' }} />;
  return (
    <div style={{ height: '100%', background: '#fff', display: 'flex', flexDirection: 'column' }}>
      <WorkspaceHeader />
      <div style={{ flex: 1, minHeight: 0 }}>
        <GuidedWriting sample={sample} saveKey={'ch-' + sample.id} onlyParagraph={COPY_PARAGRAPH} textLabel="Bài mẫu" onBack={() => router.push('/challenge')} backLabel="Thử thách"
          onFinish={finish} onNext={() => router.push('/challenge')} nextLabel="Về thử thách" />
      </div>
    </div>
  );
}
