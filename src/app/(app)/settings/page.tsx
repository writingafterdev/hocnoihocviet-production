import type { Metadata } from 'next';
import { Settings } from '@/features/account/Settings';

export const metadata: Metadata = { title: 'Cài đặt · hocnoihocviet' };

export default function Page() {
  return <Settings />;
}
