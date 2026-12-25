import type { Metadata } from 'next';
import { Suspense } from 'react';
import { ProveDrill } from '@/features/drill/ProveDrill';

export const metadata: Metadata = {
  title: 'Phát triển ý · hocnoihocviet',
  description: 'Bí ý khi viết Task 2? Tập nối từng bước từ nguyên nhân đến kết quả cho một câu, AI chỉ chỗ còn nhảy cóc.',
};

// ProveDrill reads ?s= (a statement to open) with useSearchParams, which needs a Suspense boundary on a static page.
export default function Page() {
  return <Suspense><ProveDrill /></Suspense>;
}
