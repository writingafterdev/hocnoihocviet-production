import type { Metadata } from 'next';
import { Pricing } from '@/features/pro/Pricing';

export const metadata: Metadata = { title: 'Bảng giá · hocnoihocviet' };

export default function Page() {
  return <Pricing />;
}
