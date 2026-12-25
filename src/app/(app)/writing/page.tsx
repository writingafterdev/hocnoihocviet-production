import type { Metadata } from 'next';
import { PromptLibrary } from '@/features/library/PromptLibrary';

export const metadata: Metadata = {
  title: 'Thư viện đề · hocnoihocviet',
  description: 'Thư viện đề IELTS Writing Task 2 theo chủ đề và dạng bài, có đề thi thật. Chọn một đề rồi viết cùng mình.',
};

export default function Page() {
  return <PromptLibrary />;
}
