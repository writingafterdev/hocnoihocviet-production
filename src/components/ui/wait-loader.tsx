/**
 * The app's loading screen: the hourglass illustration turning over and over, and "Chờ tôi chút thoaiiii".
 * `fill` centres it in the space it is given (a page or a workspace on its way).
 */
export function WaitLoader({ label = 'Đang mở trang', fill = true }: { label?: string; fill?: boolean }) {
  return (
    <div role="status" aria-label={label} className="co-skel-in"
      style={{ flex: fill ? 1 : undefined, minHeight: fill ? 360 : undefined, height: fill ? '100%' : undefined, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 14, padding: 24, boxSizing: 'border-box' }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/illustrations/woman-sliding-down-sand-in-hourglass.svg" alt="" aria-hidden="true" draggable={false} className="hnhv-hourglass"
        style={{ width: 96, height: 96, objectFit: 'contain', mixBlendMode: 'multiply' }} />
      <span style={{ fontFamily: 'var(--font-sans)', fontSize: 14, fontWeight: 500, color: '#525252' }}>Chờ tôi chút thoaiiii</span>
    </div>
  );
}
