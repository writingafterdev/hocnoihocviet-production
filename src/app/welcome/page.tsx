import type { Metadata } from 'next';
import { Welcome } from '@/features/onboarding/Welcome';

export const metadata: Metadata = { title: 'Làm quen · hocnoihocviet' };

export default function Page() {
  return <Welcome />;
}
