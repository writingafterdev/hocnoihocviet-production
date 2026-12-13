import type { Metadata } from 'next';
import { ChallengeShare } from '@/features/challenge/ChallengeShare';

export const metadata: Metadata = { title: 'Share · Thử thách · hocnoihocviet', robots: { index: false, follow: false } };

export default function Page() {
  return <ChallengeShare />;
}
