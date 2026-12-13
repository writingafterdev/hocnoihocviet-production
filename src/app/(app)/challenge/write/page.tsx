import type { Metadata } from 'next';
import { ChallengeWrite } from '@/features/challenge/ChallengeWrite';

export const metadata: Metadata = { title: 'Viết đoạn · Thử thách · hocnoihocviet', robots: { index: false, follow: false } };

export default function Page() {
  return <ChallengeWrite />;
}
