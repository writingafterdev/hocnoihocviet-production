import type { Metadata } from 'next';
import { Profile } from '@/features/account/Profile';

export const metadata: Metadata = { title: 'Trang cá nhân · hocnoihocviet' };

export default function Page() {
  return <Profile />;
}
