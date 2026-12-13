'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

/** Sends the student to the screen of their own run (it depends on what they were dealt); admins only, like everything here. */
export function ChallengeGo({ to }: { to: 'copy' }) {
  const router = useRouter();
  const [missing, setMissing] = useState(false);
  useEffect(() => {
    fetch('/api/challenge', { credentials: 'same-origin' }).then(async (r) => {
      if (!r.ok) return setMissing(true);
      const { run } = await r.json();
      if (!run) return router.replace('/challenge');
      router.replace(to === 'copy' ? '/challenge/copy/' + run.sampleId : '/challenge');
    }, () => setMissing(true));
  }, [router, to]);
  return <div style={{ minHeight: '100%', background: '#fff', display: 'grid', placeItems: 'center', fontFamily: 'var(--font-sans)', color: '#737373', fontSize: 14 }}>{missing ? 'Không tìm thấy trang này.' : 'Đang mở…'}</div>;
}
