import type { Metadata } from 'next';
import { Pricing } from '@/features/pro/Pricing';

export const metadata: Metadata = {
  title: 'Bảng giá · hocnoihocviet',
  description: 'Bảng giá Học Nói Học Viết: dùng miễn phí được những gì, gói Pro thêm những gì.',
};

export default function Page() {
  return <Pricing />;
}
