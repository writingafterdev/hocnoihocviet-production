import type { Metadata } from 'next';
import { Dashboard } from '@/features/dashboard/Dashboard';

export const metadata: Metadata = { title: 'Trang chủ · hocnoihocviet' };

/** Where everyone lands when they open the app, whether or not a Thử thách is open. */
export default function Page() {
  return <Dashboard />;
}
