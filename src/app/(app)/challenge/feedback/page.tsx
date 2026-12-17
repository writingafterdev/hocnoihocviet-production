import type { Metadata } from 'next';
import { ChallengeFeedback } from '@/features/challenge/ChallengeFeedback';

export const metadata: Metadata = { title: 'Góp ý · Dùng thử · hocnoihocviet', robots: { index: false, follow: false } };

export default function Page() {
  return <ChallengeFeedback />;
}
