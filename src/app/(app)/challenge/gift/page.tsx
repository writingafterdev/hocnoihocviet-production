import type { Metadata } from 'next';
import { ChallengeGift } from '@/features/challenge/ChallengeGift';

export const metadata: Metadata = { title: 'Gift · Thử thách · hocnoihocviet', robots: { index: false, follow: false } };

export default function Page() {
  return <ChallengeGift />;
}
