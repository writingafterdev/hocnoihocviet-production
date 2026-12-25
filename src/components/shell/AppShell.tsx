'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { Logo } from '@/components/brand/Logo';
import { NavIcon, type NavIconName } from '@/components/brand/NavIcon';
import { cn } from '@/lib/utils';
import { usePro } from '@/lib/pro/plan';
import { UpgradeButton, UserMenu } from './UserMenu';
import { UsageRing } from '@/features/pro/UsageRing';
import { attemptIdOf, useFromHistory } from '@/features/attempts/origin';
import { useChatDot } from '@/features/chat/unread';
import { HelpButton } from '@/features/guide/HelpButton';

/** One page in the menu. `match`: the paths that count as being on it. */
interface Item { label: string; href: string; match: string[]; icon: NavIconName; soon?: boolean }

const inside = (path: string, base: string) => path === base || path.startsWith(base + '/');
const on = (path: string, it: Item) => !it.soon && it.match.some((m) => inside(path, m));

/** Writing opens a menu: Task 2 and Task 1 side by side. */
const writing = (task1: boolean): { label: string; items: Item[] }[] => [
  { label: 'Task 2', items: [
    { label: 'Phát triển ý', href: '/prove', match: ['/prove'], icon: 'drill' },
    { label: 'Luyện viết', href: '/writing', match: ['/writing', '/write'], icon: 'write' },
    { label: 'Chép sample', href: '/copy', match: ['/copy'], icon: 'copy' },
  ] },
  { label: 'Task 1', items: [
    { label: 'Luyện viết', href: '/task1', match: ['/task1'], icon: 'write', soon: !task1 },
    { label: 'Chép sample', href: '/copy', match: [], icon: 'copy', soon: true },
  ] },
];
const BEFORE: Item[] = [
  { label: 'Trang chủ', href: '/home', match: ['/home'], icon: 'home' },
  { label: 'Tài liệu', href: '/tai-lieu', match: ['/tai-lieu'], icon: 'cafe' },
];
const AFTER: Item[] = [
  { label: 'Từ vựng', href: '/vocab', match: ['/vocab'], icon: 'vocab' },
];
/** Lịch sử opens a menu with the student's own work. */
const HISTORY: Item[] = [
  { label: 'Bài đã viết', href: '/attempts', match: ['/attempts'], icon: 'essays' },
  { label: 'Mạch ý đã chứng minh', href: '/drills', match: ['/drills'], icon: 'chains' },
];
const LAST: Item[] = [
  { label: 'Trò chiện', href: '/tro-chien', match: ['/tro-chien'], icon: 'idea' },
];
/** Thử thách is open to admins only for now. */
const CHALLENGE: Item = { label: 'Thử thách', href: '/challenge', match: ['/challenge'], icon: 'drill' };

const tab = (active: boolean) => cn(
  'flex h-9 items-center gap-2 whitespace-nowrap rounded-lg px-3 font-sans text-sm transition-colors',
  // Inactive needs an explicit transparent background: the Writing tab is a <button>, which the browser fills grey.
  active ? 'bg-[#F5F5F5] font-semibold text-ink' : 'bg-transparent font-medium text-[#525252] hover:bg-[#FAFAFA] hover:text-ink',
);

function TopLink({ it, path, dot }: { it: Item; path: string; dot?: boolean }) {
  const active = on(path, it);
  return (
    <Link href={it.href} aria-current={active ? 'page' : undefined} className={tab(active)} data-tour={'nav:' + it.href}>
      <NavIcon name={it.icon} className="hidden size-[18px] xl:inline" />{it.label}
      {dot && <span className="size-2 shrink-0 rounded-full bg-tomato" role="img" aria-label={it.href === '/challenge' ? 'Có thử thách mới' : 'Có tin mới'} />}
    </Link>
  );
}

/** A page inside the Writing menu (or the small-screen menu); one that is not open yet shows "Sắp có". */
function MenuLink({ it, path, onPick, dot }: { it: Item; path: string; onPick: () => void; dot?: boolean }) {
  const active = on(path, it);
  if (it.soon) return (
    <span className="flex h-9 items-center gap-2.5 rounded-[10px] px-2 font-sans text-sm font-medium text-[#A3A3A3]">
      <NavIcon name={it.icon} className="opacity-45" />{it.label}<span className="ml-auto text-xs">Sắp có</span>
    </span>
  );
  return (
    <Link href={it.href} onClick={onPick} aria-current={active ? 'page' : undefined}
      className={cn('flex h-9 items-center gap-2.5 rounded-[10px] px-2 font-sans text-sm transition-colors', active ? 'bg-[#F7F9FD] font-semibold text-[#2F62C4]' : 'font-medium text-ink hover:bg-[#FAFAFA]')}>
      <NavIcon name={it.icon} />{it.label}
      {dot && <span className="size-2 shrink-0 rounded-full bg-tomato" role="img" aria-label={it.href === '/challenge' ? 'Có thử thách mới' : 'Có tin mới'} />}
    </Link>
  );
}

/** Closes a popup on a click outside it, on Escape, and when the page changes. */
function usePopup(path: string) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { setOpen(false); }, [path]);
  useEffect(() => {
    if (!open) return;
    const away = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', away); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', away); document.removeEventListener('keydown', esc); };
  }, [open]);
  return { open, setOpen, ref };
}

const Chevron = ({ up }: { up?: boolean }) => (
  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="#737373" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"
    style={{ transform: up ? 'rotate(180deg)' : 'none', transition: 'transform var(--duration-fast) var(--ease-smooth-out)' }}><path d="m6 9 6 6 6-6" /></svg>
);

/**
 * The app frame: one header across the top with the logo on the left, the menu in the centre and the account on the
 * right, and the page under it with the whole width. Writing opens a menu with Task 2 and Task 1 side by side, and
 * Lịch sử one with the student's essays and proved mạch ý. On a narrow screen the menu folds into one "Menu" button.
 */
export function AppShell({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  // On the home page a Pro student's gradient runs behind the top bar too, so the bar is see-through there.
  const sky = usePro() && path === '/home';
  const [task1, setTask1] = useState(false);
  const [admin, setAdmin] = useState(false);
  const [waiting, setWaiting] = useState(0);
  /** The account may use Thử thách (the admin, or someone who bought the macro document): its tab shows. */
  const [mine, setMine] = useState<boolean | null>(null);
  /** A challenge the student has not joined yet: the Thử thách tab shows a dot. */
  const [openChallenge, setOpenChallenge] = useState(false);
  useEffect(() => { fetch('/api/admin/me', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).then((d) => { if (d && d.admin) { setAdmin(true); setWaiting(d.waiting || 0); } }, () => {}); }, []);
  useEffect(() => { if (mine === false) return; fetch('/api/challenge', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).then((d) => { if (!d) { setMine(false); return; } setMine(true); setOpenChallenge(!d.run && d.open !== false); }, () => {}); }, [path, mine]);
  const last = LAST;
  // Thử thách sits right after Trang chủ.
  const challenge = waiting ? { ...CHALLENGE, label: 'Thử thách · ' + waiting + ' chờ duyệt' } : CHALLENGE;
  const before = admin || mine ? [BEFORE[0], challenge, ...BEFORE.slice(1)] : BEFORE;
  const dotOf = (it: Item) => (it.href === '/challenge' && openChallenge) || (it.href === '/tro-chien' && chatDot);
  useEffect(() => { fetch('/api/task1/access', { credentials: 'same-origin' }).then((r) => setTask1(r.ok), () => {}); }, []);
  const groups = writing(task1);
  // An essay opened from Lịch sử keeps Lịch sử lit (and not Writing).
  const fromHistory = useFromHistory(attemptIdOf(path));
  const writingOn = !fromHistory && groups.some((g) => g.items.some((it) => on(path, it)));
  const write = usePopup(path);
  const history = usePopup(path);
  const historyOn = fromHistory || HISTORY.some((it) => on(path, it));
  const small = usePopup(path);
  const chat = useChatDot(path.startsWith('/tro-chien'));
  const chatDot = chat.dot;
  // Kept while the line folds away.
  const [lastNote, setLastNote] = useState(chat.note);
  if (chat.note && chat.note.at !== lastNote?.at) setLastNote(chat.note);

  return (
    <div className="flex h-screen h-dvh flex-col overflow-hidden bg-white">
      <header className={`relative z-30 grid h-[60px] shrink-0 grid-cols-[minmax(0,1fr)_auto_minmax(0,1fr)] items-center gap-6 border-b border-line px-6 ${sky ? 'bg-white/40 backdrop-blur-sm' : 'bg-white'}`}>
        <Link href="/home" aria-label="hocnoihocviet · Trang chủ" className="flex items-center justify-self-start"><Logo /></Link>

        <nav aria-label="Chính" className="hidden items-center gap-1 lg:flex">
          {before.map((it) => <TopLink key={it.href} it={it} path={path} dot={dotOf(it)} />)}
          <div ref={write.ref} className="relative">
            <button type="button" onClick={() => write.setOpen(!write.open)} aria-haspopup="true" aria-expanded={write.open}
              className={cn(tab(writingOn || write.open), 'cursor-pointer border-none pr-2.5')}>
              <NavIcon name="write" className="hidden size-[18px] xl:inline" />Writing<Chevron up={write.open} />
            </button>
            {write.open && (
              <div className="t-modal absolute left-1/2 top-11 grid w-[480px] -translate-x-1/2 grid-cols-2 gap-2 rounded-xl border border-line bg-white p-2 shadow-[0_1px_2px_rgba(0,0,0,.05),0_12px_32px_rgba(20,20,19,.10)]">
                {groups.map((g, k) => (
                  <div key={g.label} className={cn('flex flex-col gap-0.5 p-1', k > 0 && 'border-l border-[#F0F0F0] pl-3')}>
                    <span className="px-2 pb-1.5 pt-1 font-sans text-xs font-semibold text-[#737373]">{g.label}</span>
                    {g.items.map((it) => <MenuLink key={g.label + it.label} it={it} path={path} onPick={() => write.setOpen(false)} />)}
                  </div>
                ))}
              </div>
            )}
          </div>
          {AFTER.map((it) => <TopLink key={it.href} it={it} path={path} />)}
          <div ref={history.ref} className="relative">
            <button type="button" onClick={() => history.setOpen(!history.open)} aria-haspopup="true" aria-expanded={history.open}
              className={cn(tab(historyOn || history.open), 'cursor-pointer border-none pr-2.5')}>
              <NavIcon name="essays" className="hidden size-[18px] xl:inline" />Lịch sử<Chevron up={history.open} />
            </button>
            {history.open && (
              <div className="t-modal absolute left-1/2 top-11 flex w-[260px] -translate-x-1/2 flex-col gap-0.5 rounded-xl border border-line bg-white p-2 shadow-[0_1px_2px_rgba(0,0,0,.05),0_12px_32px_rgba(20,20,19,.10)]">
                {HISTORY.map((it) => <MenuLink key={it.href} it={it} path={path} onPick={() => history.setOpen(false)} />)}
              </div>
            )}
          </div>
          {last.map((it) => <TopLink key={it.href} it={it} path={path} dot={dotOf(it)} />)}
        </nav>

        <div className="col-start-3 flex items-center gap-3 justify-self-end">
          {/* Narrow screens: everything in one menu. */}
          <div ref={small.ref} className="relative lg:hidden">
            <button type="button" onClick={() => small.setOpen(!small.open)} aria-haspopup="true" aria-expanded={small.open} aria-label={small.open ? 'Đóng menu' : 'Mở menu'} data-tour="menu"
              className="relative flex size-9 cursor-pointer items-center justify-center rounded-[10px] border-none bg-transparent p-0 text-ink">
              {chatDot && !small.open && <span className="absolute right-1 top-1 size-2 rounded-full bg-tomato" role="img" aria-label="Có tin mới" />}
              {/* Three lines that turn into a cross while the menu is open. */}
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
                <path d="M4 6h16" style={{ transformBox: 'view-box', transformOrigin: 'center', transition: 'transform var(--duration-fast) var(--ease-smooth-out), opacity var(--duration-fast)', transform: small.open ? 'rotate(45deg) translateY(6px)' : 'none' }} />
                <path d="M4 12h16" style={{ transformBox: 'view-box', transformOrigin: 'center', transition: 'transform var(--duration-fast) var(--ease-smooth-out), opacity var(--duration-fast)', opacity: small.open ? 0 : 1 }} />
                <path d="M4 18h16" style={{ transformBox: 'view-box', transformOrigin: 'center', transition: 'transform var(--duration-fast) var(--ease-smooth-out), opacity var(--duration-fast)', transform: small.open ? 'rotate(-45deg) translateY(-6px)' : 'none' }} />
              </svg>
            </button>
            {small.open && (
              <div className="t-modal absolute right-0 top-11 flex w-[280px] max-sm:fixed max-sm:left-3 max-sm:right-3 max-sm:top-[60px] max-sm:w-auto max-sm:max-h-[calc(100dvh-72px)] max-sm:overflow-y-auto flex-col gap-0.5 rounded-xl border border-line bg-white p-2 shadow-[0_1px_2px_rgba(0,0,0,.05),0_12px_32px_rgba(20,20,19,.10)]">
                {before.map((it) => <MenuLink key={it.href} it={it} path={path} onPick={() => small.setOpen(false)} dot={dotOf(it)} />)}
                {groups.map((g) => (
                  <div key={g.label} className="flex flex-col gap-0.5 border-t border-[#F0F0F0] pt-1.5 mt-1">
                    <span className="px-2 pb-1 font-sans text-xs font-semibold text-[#737373]">Writing · {g.label}</span>
                    {g.items.map((it) => <MenuLink key={g.label + it.label} it={it} path={path} onPick={() => small.setOpen(false)} />)}
                  </div>
                ))}
                <div className="mt-1 flex flex-col gap-0.5 border-t border-[#F0F0F0] pt-1.5">
                  {AFTER.map((it) => <MenuLink key={it.href} it={it} path={path} onPick={() => small.setOpen(false)} />)}
                </div>
                <div className="mt-1 flex flex-col gap-0.5 border-t border-[#F0F0F0] pt-1.5">
                  <span className="px-2 pb-1 font-sans text-xs font-semibold text-[#737373]">Lịch sử</span>
                  {HISTORY.map((it) => <MenuLink key={it.href} it={it} path={path} onPick={() => small.setOpen(false)} />)}
                </div>
                <div className="mt-1 flex flex-col gap-0.5 border-t border-[#F0F0F0] pt-1.5">
                  {last.map((it) => <MenuLink key={it.href} it={it} path={path} onPick={() => small.setOpen(false)} dot={dotOf(it)} />)}
                </div>
              </div>
            )}
          </div>
          <UpgradeButton />
          <UsageRing />
          <HelpButton />
          <UserMenu />
        </div>
      </header>
      {/* A new message (group or private): one line under the header, until it is opened or closed. */}
      <div className="co-fold shrink-0" data-open={chat.note ? true : undefined} role="status">
        <div style={{ minHeight: 0, overflow: 'hidden' }}>
          {lastNote && (
            <div className="flex items-center gap-3 border-b border-[#DCE7F7] bg-[#EEF3FC] px-4 py-2 font-sans text-sm text-ink sm:px-6">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={lastNote.channel === 'group' ? '/icons/chat-group.png' : '/icons/chat-admin.png'} alt="" width={28} height={28} className="shrink-0" />
              <Link href={lastNote.channel === 'dm' ? '/tro-chien?kenh=admin' : '/tro-chien'} tabIndex={chat.note ? 0 : -1} className="flex min-w-0 flex-1 items-center gap-2">
                <span className="min-w-0 flex-1 truncate"><b className="font-semibold">{lastNote.from}{lastNote.channel === 'group' && ' · Nhóm Tổng'}</b>: {lastNote.text || 'đã gửi ảnh'}</span>
                <span className="shrink-0 font-semibold text-[#2F62C4]">Xem</span>
              </Link>
              <button type="button" onClick={chat.close} tabIndex={chat.note ? 0 : -1} aria-label="Đóng thông báo" className="flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border-none bg-transparent p-0 text-[#737373]">✕</button>
            </div>
          )}
        </div>
      </div>
      <main className="relative min-h-0 min-w-0 flex-1 overflow-y-auto">{children}</main>
    </div>
  );
}
