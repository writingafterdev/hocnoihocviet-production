import type { Metadata } from 'next';
import { Chat } from '@/features/chat/Chat';

export const metadata: Metadata = { title: 'Trò chiện · hocnoihocviet' };

/** Trò chiện: the group chat and the private channel to the admin. */
export default function Page() {
  return <Chat />;
}
