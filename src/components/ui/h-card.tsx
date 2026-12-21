import Link from 'next/link';

const INK = 'var(--ink-900)', INK2 = 'var(--ink-700)', INK3 = 'var(--ink-500)', SANS = 'var(--font-sans)';

/**
 * A card laid out like the prompt cards of Luyện viết and Chép sample: the drawing on the left, the text beside it.
 * No hover motion. A `href` makes it a link (usable from a server page); `onClick` makes it a button.
 */
export function HCard({ drawing, tint, title, desc, meta, onClick, href, photo }: { drawing: string; tint: string; title: string; desc?: string; meta: string; onClick?: () => void; href?: string; /** A photo (a path under /) in place of the drawing, filling the tile. */ photo?: string }) {
  const style: React.CSSProperties = { display: 'flex', alignItems: 'center', gap: 14, padding: 10, width: '100%', textAlign: 'left', font: 'inherit', color: INK, cursor: 'pointer', border: 'none', borderRadius: 12, background: '#fff', boxShadow: '0 0 0 1px rgba(0,0,0,0.1), 0 1px 2px rgba(0,0,0,0.05)', textDecoration: 'none' };
  const inner = (
    <>
      <div style={{ width: 84, height: 84, borderRadius: 8, background: tint, flexShrink: 0, display: 'grid', placeItems: 'center' }}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {photo ? <img src={photo} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 8 }} /> : <img src={'/illustrations/' + drawing + '.svg'} alt="" style={{ width: 70, height: 70, objectFit: 'contain', mixBlendMode: 'multiply' }} />}
      </div>
      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 4 }}>
        <span style={{ fontFamily: SANS, fontSize: 15, fontWeight: 600, letterSpacing: '-0.01em', lineHeight: 1.35 }}>{title}</span>
        {desc && <span style={{ fontFamily: SANS, fontSize: 13.5, lineHeight: 1.5, color: INK2, display: '-webkit-box', WebkitLineClamp: 2, WebkitBoxOrient: 'vertical', overflow: 'hidden' }}>{desc}</span>}
        <span style={{ fontFamily: SANS, fontSize: 13, color: INK3 }}>{meta}</span>
      </div>
    </>
  );
  return href
    ? <Link href={href} className="pl-card" style={style}>{inner}</Link>
    : <button type="button" onClick={onClick} className="pl-card" style={style}>{inner}</button>;
}
