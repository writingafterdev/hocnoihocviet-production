import type { Metadata } from 'next';
import { AttemptHistory } from '@/features/attempts/AttemptHistory';
import { Guide } from '@/features/guide/store';

export const metadata: Metadata = { title: 'Bài đã viết · hocnoihocviet' };

export default function Page() {
  return <><Guide id="history" /><AttemptHistory /></>;
}
