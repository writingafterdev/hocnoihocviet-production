import type { Metadata } from 'next';
import { PromptLibrary } from '@/features/library/PromptLibrary';

export const metadata: Metadata = {
  title: 'Chép sample · hocnoihocviet',
  description: 'Chép lại bài mẫu IELTS Writing Task 2 từng câu để quen cách lập luận và dùng từ.',
};

export default function Page() {
  return <PromptLibrary mode="copy" />;
}
