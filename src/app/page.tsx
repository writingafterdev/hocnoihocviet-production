import type { Metadata } from 'next';
import { Landing } from '@/features/landing/Landing';

export const metadata: Metadata = {
  title: 'hocnoihocviet · Luyện viết IELTS bằng ý của chính bạn',
  description: 'Dựng mạch ý, viết từng câu với gợi ý nhỏ, nhận nhận xét rồi tự sửa. Luyện viết IELTS Writing Task 2, chép sample và từ vựng, giải thích bằng tiếng Việt.',
};

/** The public landing page. Sign-in lives at /login (signed-in visitors go on to /home from there). */
export default function Page() {
  return <Landing />;
}
