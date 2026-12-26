'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';
import { WorkspaceHeader } from '@/components/shell/BrandHeader';
import { findPrompt } from '@/content/prompts';
import { startAttempt } from './start';
import type { WritingMode } from './store';

export function StartAttempt({ promptId, mode = 'free' }: { promptId: string; mode?: WritingMode }) {
  const router = useRouter();
  useEffect(() => {
    let alive = true;
    startAttempt(findPrompt(promptId), mode).then((url) => { if (alive) router.replace(url); });
    return () => { alive = false; };
  }, [promptId, mode, router]);
  return <div style={{ height: '100%', background: '#fff' }}><WorkspaceHeader /></div>;
}
