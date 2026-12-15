import type { Metadata } from 'next';
import { REFUND } from '@/content/legal';
import { LegalPage } from '@/features/legal/LegalPage';

export const metadata: Metadata = { title: 'Chính sách thanh toán, giao nhận và hoàn trả · hocnoihocviet' };

export default function Page() {
  return <LegalPage doc={REFUND} page="/refund" />;
}
