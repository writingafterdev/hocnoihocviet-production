import type { Metadata } from 'next';
import { PayDone } from '@/features/pro/PayDone';

export const metadata: Metadata = { title: 'Thanh toán · hocnoihocviet' };

export default function Page() {
  return <PayDone />;
}
