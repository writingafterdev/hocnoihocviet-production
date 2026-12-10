'use client';

import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useState } from 'react';
import { authClient, signIn, useSession } from '@/lib/auth-client';
import { launched } from '@/lib/launch';
import { AuthCard } from '@/components/application/auth/auth-card';
import { AuthMedia } from '@/features/onboarding/media';
import { track } from '@/lib/track';


/** Only same-site paths are allowed as the post-login destination. */
const safeNext = (n: string | null) => (n && n.startsWith('/') && !n.startsWith('//') ? n : '/home');

const alert = 'm-0 mt-4 rounded-[10px] bg-tomato-soft px-3.5 py-2.5 text-[13.5px] leading-[1.5] text-[#B33A1A]';

/** Login: BoardUI's auth card with a drawing standing on its top edge; Google sign-in only for now (the email form is hidden). */
export function Login({ dev = false }: { dev?: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const next = safeNext(params.get('next'));
  const error = params.get('error');
  const { data: session } = useSession();
  const [busy, setBusy] = useState(false);
  /** Google's page is opening: the button shows a spinner until the browser leaves (or an error comes back). */
  const [googling, setGoogling] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);
  /** The student must tick the box (Terms + Privacy Policy) before Google opens; the tick is kept to be sent once they are signed in. */
  const [agreed, setAgreed] = useState(false);

  useEffect(() => { if (session) router.replace(next); }, [session, next, router]);

  const google = async () => {
    if (!agreed) { setFailure('agree'); return; }
    track('login_click');
    try { localStorage.setItem('hnhv-consent', new Date().toISOString()); } catch { /* storage blocked: the server still has the sign-in */ }
    setBusy(true); setGoogling(true); setFailure(null);
    try {
      const { error: e } = await signIn.social({ provider: 'google', callbackURL: next, errorCallbackURL: '/login?next=' + encodeURIComponent(next) });
      if (e) { setBusy(false); setGoogling(false); setFailure((e.status ? e.status + ' · ' : '') + (e.message || e.statusText || 'unknown error')); }
    } catch (err) {
      setBusy(false); setGoogling(false); setFailure(err instanceof Error ? err.message : String(err));
    }
  };
  /** Local development only: one shared test account, created on first use. */
  const devLogin = async () => {
    setBusy(true); setFailure(null);
    const cred = { email: 'dev@localhost.test', password: 'dev-password-123' };
    let r = await signIn.email(cred);
    if (r.error) { await authClient.signUp.email({ ...cred, name: 'Dev' }); r = await signIn.email(cred); }
    if (r.error) { setBusy(false); setFailure(r.error.message || 'dev login failed'); } else router.replace(next);
  };
  return (
    <div className="flex min-h-screen flex-col items-center px-6 py-6 text-ink" style={{ background: 'radial-gradient(40% 50% at 8% 0%, #EEF3FC 0%, transparent 70%), radial-gradient(35% 45% at 100% 8%, #FFF0F5 0%, transparent 70%), radial-gradient(45% 55% at 92% 100%, #FFF7E1 0%, transparent 70%), radial-gradient(40% 50% at 12% 100%, #EDF7EA 0%, transparent 72%), #fff' }}>
      <Link href="/home" className="inline-flex min-h-10 items-center gap-1 self-start text-[13.5px] text-ink-soft hover:text-ink">← Trang chủ</Link>
      <div className="my-auto flex w-full justify-center">
      <AuthCard
        disableForm
        providers={['google']}
        providerLabel={() => (googling ? 'Đang mở Google…' : 'Tiếp tục với Google')}
        providerBusy={googling ? 'google' : null}
        onProvider={() => { if (!busy) google(); }}
        title="Đăng nhập"
        description=""
        media={<AuthMedia />}
        footnote={<span className="mt-1 inline-flex max-w-[520px] cursor-pointer items-start gap-2 text-left"><input id="agree" type="checkbox" checked={agreed} onChange={(e) => { setAgreed(e.target.checked); if (e.target.checked && failure === 'agree') setFailure(null); }} className="mt-[3px] size-4 shrink-0 cursor-pointer accent-[#2F62C4]" /><label htmlFor="agree" className="cursor-pointer">Mình đồng ý với <Link href="/terms" className="underline">Điều khoản</Link> và <Link href="/privacy" className="underline">Chính sách quyền riêng tư</Link>, trong đó có việc bài viết được gửi ra nước ngoài cho các dịch vụ AI xử lý (bài viết có thể được dùng để huấn luyện AI), và mình từ 16 tuổi trở lên hoặc đã có cha mẹ đồng ý.</label></span>}
      >
        {failure === 'agree' && <p role="alert" className={alert}>Bạn tick ô đồng ý ở dưới trước nhé.</p>}
        {failure && failure !== 'agree' && <p role="alert" className={alert}>Chưa mở được trang đăng nhập Google. Chi tiết: <code>{failure}</code></p>}
        {error && <p role="alert" className={alert}>{/not_open|not_allowed|unable_to_create_user/i.test(error) ? (launched() ? 'Tài khoản này chưa được mở quyền dùng thử. Hãy dùng email bạn đã đăng ký.' : 'Học Nói Học Viết mở cho mọi người lúc 20:00 ngày 20/12. Trước đó chỉ tài khoản đã có mới đăng nhập được nha.') : 'Chưa đăng nhập được. Thử lại nhé.'}</p>}
        {dev && <button type="button" disabled={busy} onClick={devLogin} className="mt-3 h-10 w-full cursor-pointer rounded-[10px] border-0 bg-blue-soft text-sm font-semibold text-blue-deep">Đăng nhập thử (chỉ trên máy dev)</button>}
      </AuthCard>
      </div>
      <div className="mb-auto" />
    </div>
  );
}
