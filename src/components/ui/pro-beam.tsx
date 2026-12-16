'use client';

import type { CSSProperties, ReactNode } from 'react';
import { useBuyer, usePro } from '@/lib/pro';
import { VerifiedBadge } from '@/components/ui/verified-badge';

/**
 * Pro-only buttons, when the visitor is Pro: the button face becomes a slow-moving gradient with a fine white grain
 * (`.pro-fill` in globals.css). `kind="avatar"` (the account picture, which has no face to fill) gets a thin ring in the
 * same colours instead (`.pro-ring`), with the shimmering tick at its corner: Pro (violet), and for someone who bought the
 * macro document the green ring (`.by-ring`) and green tick, both when both. Everyone else gets the plain button.
 */
export function ProBeam({ children, className, radius = 10, kind = 'button' }: { children: ReactNode; className?: string; radius?: number; kind?: 'button' | 'avatar' }) {
  const pro = usePro();
  const buyer = useBuyer();
  if (kind === 'button') return pro ? <span className={'pro-fill' + (className ? ' ' + className : '')}>{children}</span> : <>{children}</>;
  if (!pro && !buyer) return <>{children}</>;
  const tick = radius >= 16 ? 16 : 12;
  return (
    <span style={{ position: 'relative', display: 'inline-flex', flexShrink: 0 }}>
      {pro ? (
        <span className={'pro-ring' + (className ? ' ' + className : '')} style={{ ['--pro-r' as string]: radius + 4 + 'px' } as CSSProperties}>
          <span className="pro-ring-in">{children}</span>
        </span>
      ) : (
        <span className={'by-ring' + (className ? ' ' + className : '')} style={{ borderRadius: radius + 4 }}>
          <span className="by-in" style={{ borderRadius: radius + 2 }}>{children}</span>
        </span>
      )}
      <span style={{ position: 'absolute', right: 0, bottom: 0, lineHeight: 0 }}>
        <VerifiedBadge decorative tone={pro ? 'pro' : 'buyer'} variant="shimmer" size={tick} />
      </span>
    </span>
  );
}
