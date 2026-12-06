import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Trò chiện · hocnoihocviet' };

/** Trò chiện: its place in the menu, while what goes in it is being decided. */
export default function Page() {
  return (
    <div className="flex min-h-full flex-col items-center justify-center gap-4 px-6 py-16 text-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/illustrations/two-colleagues-teammates-work-friends.svg" alt="" className="h-48 w-auto" />
      <h1 className="font-sans text-2xl font-semibold text-ink">Trò chiện</h1>
      <p className="font-sans text-sm text-[#525252]">Sắp có nhaaa</p>
    </div>
  );
}
