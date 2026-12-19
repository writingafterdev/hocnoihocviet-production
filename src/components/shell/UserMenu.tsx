'use client';

import { Avatar } from '@/features/account/Avatar';
import { useLook } from '@/features/account/look';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState } from 'react';
import { signOut, useSession } from '@/lib/auth-client';
import { dropPro, grantPro, setBuyer, useBuyer, usePro } from '@/lib/pro/plan';
import { ProBeam } from '@/components/ui/pro-beam';
import { LoginLink } from '@/features/auth/LoginLink';


/** Avatar (Google photo, or the cloud) with "Trang cá nhân", "Cài đặt" and "Đăng xuất". Shows a login link when signed out. */
export function UserMenu({ placement = 'down', variant = 'avatar' }: { placement?: 'down' | 'up'; variant?: 'avatar' | 'row' }) {
  const router = useRouter();
  const { data, isPending } = useSession();
  const [open, setOpen] = useState(false);
  const [admin, setAdmin] = useState(false);
  const pro = usePro();
  const buyer = useBuyer();
  const { look } = useLook();
  const ref = useRef<HTMLDivElement>(null);
  const signedIn = !!data;
  // Whether to show the admin link: asked once, the first time the menu opens.
  const asked = useRef(false);
  useEffect(() => {
    if (!open || !signedIn || asked.current) return;
    asked.current = true;
    fetch('/api/admin/me', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).then((d) => { if (d && d.admin) setAdmin(true); }, () => {});
  }, [open, signedIn]);

  useEffect(() => {
    if (!open) return;
    const close = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', close); document.addEventListener('keydown', esc);
    return () => { document.removeEventListener('mousedown', close); document.removeEventListener('keydown', esc); };
  }, [open]);

  // The avatar: a 28px picture in its ring, 36px in all, the height of the header's other controls.
  if (isPending) return <span style={{ width: 36, height: 36 }} />;
  if (!data) return <LoginLink style={{ fontFamily: 'var(--font-sans)', fontSize: 13.5, fontWeight: 600, color: '#171717' }}>Đăng nhập</LoginLink>;

  // Cast: better-auth's inferred type collapses with strictNullChecks off.
  const user = (data as unknown as { user: unknown }).user as { name: string; email: string; image?: string | null };
  const item: React.CSSProperties = { display: 'block', width: '100%', textAlign: 'left', padding: '10px 14px', borderRadius: 8, fontFamily: 'var(--font-sans)', fontSize: 13.5, color: '#171717', background: 'none', border: 'none', cursor: 'pointer' };
  return (
    <div ref={ref} style={{ position: 'relative' }}>
      {variant === 'row' ? (
        <button type="button" onClick={() => setOpen(!open)} aria-haspopup="menu" aria-expanded={open} aria-label="Tài khoản" className="cl-rv" style={{ display: 'flex', alignItems: 'center', gap: 10, width: '100%', padding: 8, border: 'none', borderRadius: 10, background: open ? 'rgba(0,0,0,0.045)' : 'none', cursor: 'pointer', textAlign: 'left', fontFamily: 'var(--font-sans)' }}>
          <ProBeam radius={18} kind="avatar">
            <span style={{ width: 32, height: 32, borderRadius: 9999, background: 'var(--brand-blue-soft)', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', fontSize: 11, fontWeight: 600, color: 'var(--brand-blue-deep)', flexShrink: 0 }}>
              <Avatar image={user.image} look={look} />
            </span>
          </ProBeam>
          <span style={{ minWidth: 0, flex: 1 }}>
            <span style={{ display: 'block', fontSize: 13.5, fontWeight: 600, color: '#171717', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user.name || user.email}</span>
            <span style={{ display: 'block', fontSize: 12, color: '#737373', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{pro ? 'Pro' : user.email}</span>
          </span>
        </button>
      ) : (
      <ProBeam radius={14} kind="avatar">
      <button type="button" onClick={() => setOpen(!open)} aria-haspopup="menu" aria-expanded={open} aria-label="Tài khoản" data-tour="avatar" style={{ width: 28, height: 28, padding: 0, border: 'none', borderRadius: 9999, background: 'var(--brand-blue-soft)', overflow: 'hidden', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', fontFamily: 'var(--font-sans)', fontSize: 12, fontWeight: 600, color: 'var(--brand-blue-deep)' }}>
        <Avatar image={user.image} look={look} />
      </button>
      </ProBeam>
      )}
      {open && (
        <div role="menu" style={{ position: 'absolute', ...(placement === 'up' ? { left: 0, bottom: 'calc(100% + 8px)' } : { right: 0, top: 'calc(100% + 8px)' }), zIndex: 60, width: variant === 'row' ? '100%' : 240, padding: 6, borderRadius: 10, border: '1px solid #E5E5E5', background: '#fff', boxShadow: 'var(--shadow-ambient-high)' }}>
          <div style={{ padding: '10px 14px 12px', borderBottom: '1px solid #F0F0F0', marginBottom: 6 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontFamily: 'var(--font-sans)', fontSize: 13.5, fontWeight: 600, color: '#171717' }}>
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user.name}</span>
              {pro && <span style={{ flexShrink: 0, borderRadius: 6, padding: '1px 6px', fontSize: 10.5, fontWeight: 700, letterSpacing: '0.04em', color: '#fff', background: 'linear-gradient(135deg, #2F62C4, #8B5CF6 55%, #FF5C33)' }}>PRO</span>}
              {buyer && <span className="lab-buy" style={{ flexShrink: 0 }}>MACRO</span>}
            </div>
            <div style={{ fontFamily: 'var(--font-sans)', fontSize: 12, color: '#737373', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{user.email}</div>
          </div>
          <Link role="menuitem" href="/account" onClick={() => setOpen(false)} className="cl-rv" style={item}>Trang cá nhân</Link>
          <Link role="menuitem" href="/settings" onClick={() => setOpen(false)} className="cl-rv" style={item}>Cài đặt</Link>
          {admin && <Link role="menuitem" href="/admin" onClick={() => setOpen(false)} className="cl-rv" style={item}>Quản trị</Link>}
          {admin && <button role="menuitem" type="button" className="cl-rv" style={item} onClick={async () => { if (pro) await dropPro(); else await grantPro(); setOpen(false); }}>{pro ? 'Hạ xuống gói thường' : 'Bật Pro (để thử)'}</button>}
          {admin && <button role="menuitem" type="button" className="cl-rv" style={item} onClick={async () => { await setBuyer(!buyer); setOpen(false); }}>{buyer ? 'Tắt nhãn MACRO' : 'Bật nhãn MACRO (để thử)'}</button>}
          <button role="menuitem" type="button" className="cl-rv" style={item} onClick={() => signOut({ fetchOptions: { onSuccess: () => { router.push('/'); router.refresh(); } } })}>Đăng xuất</button>
        </div>
      )}
    </div>
  );
}

/** "Nâng cấp Pro" in the Pro look, left of the avatar, for signed-in accounts that aren't Pro. */
export function UpgradeButton() {
  const { data } = useSession();
  const pro = usePro();
  if (!data || pro) return null;
  return (
    <span className="pro-ring" style={{ ['--pro-r' as string]: '10px', padding: 1.5 }}>
      <Link href="/pricing" className="hnhv-upgrade" style={{ display: 'inline-flex', alignItems: 'center', flexShrink: 0, height: 32, padding: '0 12px', borderRadius: 8.5, fontFamily: 'var(--font-sans)', fontSize: 13, fontWeight: 600, whiteSpace: 'nowrap' }}>Nâng cấp Pro</Link>
    </span>
  );
}
