import { redirect } from 'next/navigation';
import { MACROS } from '@/content/macros';

/** Input opens on the first macro; each macro has its own page (/tai-lieu/A1). */
export default function Page() {
  redirect('/tai-lieu/' + MACROS[0].code);
}
