import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { Dashboard } from '@/features/dashboard/Dashboard';
import { visitorHasChallenge } from '@/lib/pro-server';

export const metadata: Metadata = { title: 'Trang chủ · hocnoihocviet' };

/**
 * Whoever has Thử thách lands on it when they open the app. The "Trang chủ" tab and the logo go to /home?stay=1, which shows this page as before,
 * and so do the places that want the dashboard itself (the welcome after paying, the tour after the first questions).
 */
export default async function Page({ searchParams }: { searchParams: Promise<{ stay?: string }> }) {
  if (!(await searchParams).stay && (await visitorHasChallenge())) redirect('/challenge');
  return <Dashboard />;
}
