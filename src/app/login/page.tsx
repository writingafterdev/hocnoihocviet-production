import { redirect } from 'next/navigation';

/** There is no sign-in page any more: the card floats over the home page. Old links and the pages that send signed-out visitors here land on "/" with the card open. */
export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; error?: string }> }) {
  const { next, error } = await searchParams;
  redirect('/?login=' + encodeURIComponent(next && next.startsWith('/') && !next.startsWith('//') ? next : '/home') + (error ? '&error=' + encodeURIComponent(error) : ''));
}
