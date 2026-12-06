import type { Metadata } from 'next';
import { Account } from '@/features/account/Account';

export const metadata: Metadata = { title: 'Tài khoản và dữ liệu · hocnoihocviet' };

export default function Page() {
  return <Account />;
}
