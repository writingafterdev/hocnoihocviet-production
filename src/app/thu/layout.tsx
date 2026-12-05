import type { Metadata } from 'next';
import { TourWorkspace } from '@/features/tour/TourWorkspace';

export const metadata: Metadata = { title: 'Xem thử · hocnoihocviet' };

/** The guest tour: public (outside the sign-in middleware), nothing is saved and no AI runs. Kept in the layout so /chains and /essay share one copy. */
export default function Layout({ children }: { children: React.ReactNode }) {
  return <><TourWorkspace />{children}</>;
}
