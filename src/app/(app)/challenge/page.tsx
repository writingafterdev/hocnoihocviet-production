import type { Metadata } from 'next';
import { ChallengeHome } from '@/features/challenge/ChallengeHome';

export const metadata: Metadata = { title: 'Thử thách · hocnoihocviet', robots: { index: false, follow: false } };

export default function Page() {
  return <ChallengeHome />;
}
