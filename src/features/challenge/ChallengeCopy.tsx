'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { WorkspaceHeader } from '@/components/shell/BrandHeader';
import type { GuidedSample } from '@/core/essay/guided-data';
import { GuidedWriting } from '@/features/task2/sample-copy/GuidedWriting';

/** Step 2: Chép sample from the top of the sample: the intro and the first body are enough to pass (so the student has the context), the rest of the essay is optional; a buyer's "Dùng thử" needs only the intro. */

export function ChallengeCopy({ sample }: { sample: GuidedSample & { source: string } }) {
  const router = useRouter();
  const [ok, setOk] = useState<'wait' | 'yes' | 'no'>('wait');
  const [trial, setTrial] = useState(false);
  useEffect(() => {
    fetch('/api/challenge', { credentials: 'same-origin' }).then(async (r) => {
      if (!r.ok) return setOk('no');
      const { run } = await r.json();
      if (!run) return router.replace('/challenge');
      // A student copies the sample dealt to them, not another one.
      if (run.sampleId !== sample.id) return router.replace('/challenge/copy/' + run.sampleId);
      setTrial(!!run.trial);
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
        <GuidedWriting sample={sample} saveKey={'ch2-' + sample.id} passAfter={trial ? 0 : 1} textLabel="Bài mẫu" onBack={() => router.push('/challenge')} backLabel={trial ? 'Dùng thử' : 'Thử thách'}
          onFinish={finish} onNext={() => router.push('/challenge')} nextLabel={trial ? 'Về dùng thử' : 'Về thử thách'} />
      </div>
    </div>
  );
}
