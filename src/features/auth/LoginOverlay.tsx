'use client';

import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { Suspense, useEffect, useRef, useState } from 'react';
import { X } from 'lucide-react';
import { authClient, signIn, useSession } from '@/lib/auth-client';
import { launched } from '@/lib/launch';
import { AuthCard } from '@/components/auth/auth-card';
import { track } from '@/lib/track';
import { onLoginRequest } from './login-store';

/** Only same-site paths are allowed as the post-login destination. */
const safeNext = (n: string | null) => (n && n.startsWith('/') && !n.startsWith('//') ? n : '/home');

const alert = 'm-0 mt-4 rounded-[10px] bg-tomato-soft px-3.5 py-2.5 text-[13.5px] leading-[1.5] text-[#B33A1A]';
const FADE = 180;

/** The sign-in card, floating over whatever page the student is on. It opens from `openLogin()` or from a `?login=/where/to/go` address (what /login and the sign-in redirects send people to). */
export function LoginOverlay() {
  return <Suspense><Overlay /></Suspense>;
}

function Overlay() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const { data: session } = useSession();
  const [asked, setAsked] = useState<string | null>(null);
  useEffect(() => onLoginRequest(setAsked), []);

  const fromUrl = params.has('login');
  const next = safeNext(params.get('login') || asked);
  const error = params.get('error');
  const open = (fromUrl || asked !== null) && !session;

  // Already signed in but sent here: go on to where they were heading.
  useEffect(() => { if (session && fromUrl) router.replace(next); }, [session, fromUrl, next, router]);

  // Fade in after mounting, fade out before unmounting.
  const [mounted, setMounted] = useState(false);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    if (open) { setMounted(true); const f = requestAnimationFrame(() => setShown(true)); return () => cancelAnimationFrame(f); }
    setShown(false);
    const t = setTimeout(() => setMounted(false), FADE);
    return () => clearTimeout(t);
  }, [open]);

  const close = () => { setAsked(null); if (params.has('login')) router.replace(pathname); };
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('keydown', key); document.body.style.overflow = prev; };
  }); // eslint-disable-line react-hooks/exhaustive-deps

  const [busy, setBusy] = useState(false);
  /** Google's page is opening: the button shows a spinner until the browser leaves (or an error comes back). */
  const [googling, setGoogling] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  /** The student must tick the box (Terms + Privacy Policy) before Google opens; the tick is kept to be sent once they are signed in. */
  const [agreed, setAgreed] = useState(false);
  const card = useRef<HTMLDivElement>(null);
  useEffect(() => { if (shown) card.current?.querySelector('button')?.focus({ preventScroll: true }); }, [shown]);

  const google = async () => {
    if (!agreed) { setFailure('agree'); return; }
    track('login_click');
    try { localStorage.setItem('hnhv-consent', new Date().toISOString()); } catch { /* storage blocked: the server still has the sign-in */ }
    setBusy(true); setGoogling(true); setFailure(null);
    try {
      const { error: e } = await signIn.social({ provider: 'google', callbackURL: next, errorCallbackURL: '/?login=' + encodeURIComponent(next) });
      if (e) { setBusy(false); setGoogling(false); setFailure((e.status ? e.status + ' · ' : '') + (e.message || e.statusText || 'unknown error')); }
    } catch (err) {
      setBusy(false); setGoogling(false); setFailure(err instanceof Error ? err.message : String(err));
    }
  };
  /** Local development only: one shared test account, created on first use (the server refuses it on the live site). */
  const devLogin = async () => {
    setBusy(true); setFailure(null);
    const cred = { email: 'dev@localhost.test', password: 'dev-password-123' };
    let r = await signIn.email(cred);
    if (r.error) { await authClient.signUp.email({ ...cred, name: 'Dev' }); r = await signIn.email(cred); }
    if (r.error) { setBusy(false); setFailure(r.error.message || 'dev login failed'); } else { setBusy(false); setAsked(null); router.replace(next); router.refresh(); }
  };

  if (!mounted) return null;
  return (
    <div
      role="dialog" aria-modal="true" aria-label="Đăng nhập"
      onMouseDown={(e) => { if (e.target === e.currentTarget) close(); }}
      className="fixed inset-0 z-[100] grid place-items-center overflow-y-auto p-4 backdrop-blur-[3px]"
      style={{ background: 'rgba(23,23,23,0.42)', opacity: shown ? 1 : 0, transition: `opacity ${FADE}ms ease` }}
    >
      <div ref={card} className="relative w-full max-w-[400px]" style={{ transform: shown ? 'none' : 'translateY(10px) scale(0.98)', transition: `transform ${FADE + 60}ms cubic-bezier(.22,1,.36,1)` }}>
        <button type="button" onClick={close} aria-label="Đóng" className="absolute right-3 top-3 z-10 grid size-8 cursor-pointer place-items-center rounded-lg border-0 bg-transparent text-ink-soft hover:bg-paper-2 hover:text-ink"><X size={18} /></button>
        <AuthCard
          title="Đăng nhập"
          label={googling ? 'Đang mở Google…' : 'Tiếp tục với Google'}
          busy={googling}
          onGoogle={() => { if (!busy) google(); }}
          art="/illustrations/person-typing-essay-on-laptop-digital-writing-or-blogging.svg"
        >
          <span className="mt-4 flex cursor-pointer items-start gap-2 text-left text-caption-1-regular text-text-tertiary">
            <input id="agree" type="checkbox" checked={agreed} onChange={(e) => { setAgreed(e.target.checked); if (e.target.checked && failure === 'agree') setFailure(null); }} className="mt-[3px] size-4 shrink-0 cursor-pointer accent-[#2F62C4]" />
            <label htmlFor="agree" className="cursor-pointer">Mình đồng ý với <Link href="/terms" className="underline">Điều khoản</Link> và <Link href="/privacy" className="underline">Chính sách quyền riêng tư</Link>, trong đó có việc bài viết được gửi ra nước ngoài cho các dịch vụ AI xử lý (bài viết có thể được dùng để huấn luyện AI), và mình từ 16 tuổi trở lên hoặc đã có cha mẹ đồng ý.</label>
          </span>
          {failure === 'agree' && <p role="alert" className={alert}>Bạn tick ô đồng ý ở trên trước nhé.</p>}
          {failure && failure !== 'agree' && <p role="alert" className={alert}>Chưa mở được trang đăng nhập Google. Chi tiết: <code>{failure}</code></p>}
          {error && <p role="alert" className={alert}>{/not_open|not_allowed|unable_to_create_user/i.test(error) ? (launched() ? 'Tài khoản này chưa được mở quyền dùng thử. Hãy dùng email bạn đã đăng ký.' : 'Học Nói Học Viết mở cho mọi người lúc 20:00 ngày 20/12. Trước đó chỉ tài khoản đã có mới đăng nhập được nha.') : 'Chưa đăng nhập được. Thử lại nhé.'}</p>}
          {process.env.NODE_ENV !== 'production' && <button type="button" disabled={busy} onClick={devLogin} className="mt-3 h-10 w-full cursor-pointer rounded-[10px] border-0 bg-blue-soft text-sm font-semibold text-blue-deep">Đăng nhập thử (chỉ trên máy dev)</button>}
        </AuthCard>
      </div>
    </div>
  );
}
