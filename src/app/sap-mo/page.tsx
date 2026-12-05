import type { Metadata } from 'next';
import { Countdown } from '@/features/countdown/Countdown';

export const metadata: Metadata = {
  title: 'Sắp mở · hocnoihocviet',
  description: 'Học Nói Học Viết mở cho mọi người lúc 20:00 ngày 20/12.',
};

/** The countdown. Before launch the middleware shows it in place of every page for visitors without an account. */
export default function Page() {
  return <Countdown />;
}
