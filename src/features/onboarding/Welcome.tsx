'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Avatar, AvatarPicker } from '@/features/account/Avatar';
import { shrink, useLook } from '@/features/account/look';
import { GoalChoices } from '@/features/goal/GoalOnboarding';
import { saveGoal } from '@/features/goal/useGoal';
import { authClient, useSession } from '@/lib/auth-client';
import { Button } from '@/components/base/buttons/button';
import { Checkbox } from '@/components/base/checkbox/checkbox';
import { Input } from '@/components/base/input/input';
import { LinkButton } from '@/components/base/buttons/link-button';
import { HARD } from '@/core/onboarding/hard';
import { AuthMedia } from './media';
import { finishQuestions, useOnboarding } from './useOnboarding';
import { track } from '@/lib/track';

const STEPS = ['avatar', 'name', 'band', 'hard'] as const;
type Step = (typeof STEPS)[number];
const TITLE: Record<Step, string> = {
  avatar: 'Chọn hình đại diện cho bạn',
  name: 'Mình gọi bạn là gì nè?',
  band: 'Bạn muốn đạt band Writing mấy?',
  hard: 'Bạn hay vướng ở đâu nhất?',
};
/** The questions a new account answers before the app opens: avatar, name, target band, what they find hard. */
export function Welcome() {
  const router = useRouter();
  const { data: raw, isPending } = useSession();
  const data = raw as unknown as { user: { name: string; email: string; image?: string | null } } | null;
  const ob = useOnboarding();
  const { look, save } = useLook();
  const [step, setStep] = useState<Step>('avatar');
  const [name, setName] = useState<string | null>(null);
  const [band, setBand] = useState<number | null>(null);
  const [hard, setHard] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [handle, setHandle] = useState<string | null>(null);
  const [handleErr, setHandleErr] = useState('');
  const first = useRef<string | null>(null);
  const file = useRef<HTMLInputElement>(null);
  /** Whether this visit began as a new account: finishing the band step already counts as "has a band", so remember how we came in. */
  const arrived = useRef<boolean | null>(null);
  if (arrived.current === null && ob.known) arrived.current = ob.needs;

  useEffect(() => { if (!isPending && !data) router.replace('/login'); }, [isPending, data, router]);
  useEffect(() => { if (arrived.current === false) router.replace('/home'); }, [ob.known, router]);
  const shown = name ?? (data?.user.name || '');
  useEffect(() => { if (ob.known && ob.hard.length && !hard.length) setHard(ob.hard); }, [ob.known]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { fetch('/api/me/handle', { credentials: 'same-origin' }).then((r) => (r.ok ? r.json() : null)).then((x) => { if (x?.username) { first.current = x.username; setHandle((h) => h ?? x.username); } }).catch(() => {}); }, []);
  if (!data) return null;

  const idx = STEPS.indexOf(step);
  const go = (s: Step) => { track('onboarding_step', { step: s }); setStep(s); };
  const saveName = async () => {
    const n = shown.trim().slice(0, 60);
    setBusy(true); setHandleErr('');
    const u = (handle ?? '').trim();
    if (u && u !== first.current) {
      const r = await fetch('/api/me/handle', { method: 'PUT', credentials: 'same-origin', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ username: u }) }).catch(() => null);
      if (!r?.ok) { setBusy(false); setHandleErr(r?.status === 409 ? 'Tên này có người dùng rồi' : r?.status === 400 ? '3–20 ký tự: chữ không dấu, số, dấu chấm hoặc gạch dưới' : 'Chưa lưu được, thử lại nhé'); return; }
      first.current = u;
    }
    if (n && n !== data.user.name) await authClient.updateUser({ name: n }).catch(() => null);
    setBusy(false);
    go('band');
  };
  const saveBand = async () => { if (band == null) return; setBusy(true); await saveGoal(band); setBusy(false); go('hard'); };
  const finish = async (answers: string[]) => { setBusy(true); track('sign_up'); await finishQuestions(answers); router.replace('/home?stay=1'); };
  const upload = async (f: File | undefined) => {
    if (!f) return;
    const url = await shrink(f, 256, 256).catch(() => null);
    if (url) await save({ avatar: url, cloud: null });
  };
  const toggle = (id: string) => setHard((h) => (h.includes(id) ? h.filter((x) => x !== id) : [...h, id]));

  const back = (to: Step) => <LinkButton onClick={() => go(to)}>Quay lại</LinkButton>;

  return (
    <div className="flex min-h-screen flex-col items-center px-6 py-6 text-ink" style={{ background: 'radial-gradient(40% 50% at 8% 0%, #EEF3FC 0%, transparent 70%), radial-gradient(35% 45% at 100% 8%, #FFF0F5 0%, transparent 70%), radial-gradient(45% 55% at 92% 100%, #FFF7E1 0%, transparent 70%), radial-gradient(40% 50% at 12% 100%, #EDF7EA 0%, transparent 72%), #fff' }}>
      <span className="self-end text-[13.5px] text-ink-soft">{data.user.email}</span>
      <div className="my-auto flex w-full justify-center">
        <div className="grid min-h-[min(700px,calc(100vh-120px))] w-full max-w-[1120px] overflow-hidden rounded-3xl border border-border-button-default bg-background-primary-default shadow-xs md:grid-cols-2">
          <div key={step} className="co-rise flex flex-col gap-5 p-8 sm:p-12">
            <span className="text-caption-1-semibold tabular-nums text-text-tertiary">{idx + 1}/{STEPS.length}</span>
            <h1 className="m-0 text-title-2-medium text-text-primary">{TITLE[step]}</h1>

            {step === 'avatar' && (<>
              <span className="relative size-24 overflow-hidden rounded-full bg-blue-soft"><Avatar image={data.user.image} look={look} /></span>
              <AvatarPicker look={look} image={data.user.image} save={save} onUpload={() => file.current?.click()} />
              <input ref={file} type="file" accept="image/*" hidden onChange={(e) => { upload(e.target.files?.[0]); e.target.value = ''; }} />
              <Button className="mt-auto w-full" onClick={() => go('name')}>Tiếp tục</Button>
            </>)}

            {step === 'name' && (
              <form className="flex flex-1 flex-col gap-5" onSubmit={(e) => { e.preventDefault(); saveName(); }}>
                <Input autoFocus aria-label="Tên của bạn" value={shown} maxLength={60} onChange={setName} />
                <Input aria-label="Tên người dùng" leadingAddon="@" value={handle ?? ''} maxLength={20} isInvalid={!!handleErr} errorMessage={handleErr} onChange={(v) => { setHandle(v.toLowerCase().replace(/[^a-z0-9._]/g, '')); setHandleErr(''); }} />
                <div className="mt-auto flex flex-col items-center gap-3">
                  <Button type="submit" className="w-full" disabled={!shown.trim() || (handle ?? '').length < 3 || busy}>Tiếp tục</Button>
                  {back('avatar')}
                </div>
              </form>
            )}

            {step === 'band' && (<>
              <GoalChoices value={band} onChange={setBand} />
              <div className="mt-auto flex flex-col items-center gap-3">
                <Button className="w-full" disabled={band == null || busy} onClick={saveBand}>Tiếp tục</Button>
                {back('name')}
              </div>
            </>)}

            {step === 'hard' && (<>
              <div className="flex flex-col gap-3">
                {HARD.map((h) => <Checkbox key={h.id} isSelected={hard.includes(h.id)} onChange={() => toggle(h.id)}>{h.label}</Checkbox>)}
              </div>
              <div className="mt-auto flex flex-col items-center gap-3">
                <Button className="w-full" disabled={busy} onClick={() => finish(hard)}>Xong</Button>
                <span className="flex gap-5">{back('band')}<LinkButton onClick={() => finish([])}>Bỏ qua</LinkButton></span>
              </div>
            </>)}
          </div>
          <div className="relative hidden bg-background-secondary-default md:block"><AuthMedia /></div>
        </div>
      </div>
      <div className="mb-auto" />
    </div>
  );
}
