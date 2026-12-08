'use client';

import { FrostCloud } from '@/components/brand/FrostCloud';
import { CLOUD_COLORS, isCloudColor } from '@/lib/cloud-colors';
import type { Look, LookPatch } from './look';
import './avatar.css';

/** The picture inside a round avatar: the photo they uploaded, else their Google photo, else the cloud in the colour they chose.
 *  Picking a cloud colour means "show the cloud", even when there is a Google photo. */
export function Avatar({ image, look }: { image?: string | null; look: Look }) {
  const pic = look.avatar || (look.cloud ? null : image);
  // eslint-disable-next-line @next/next/no-img-element
  if (pic) return <img src={pic} alt="" referrerPolicy="no-referrer" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />;
  return <FrostCloud crop background followPointer={false} color={isCloudColor(look.cloud) ? look.cloud : 'brand'} label="" />;
}

/** The ways to change the avatar: a colour for the cloud, or a photo of their own. */
export function AvatarPicker({ look, image, save, onUpload }: { look: Look; image?: string | null; save: (p: LookPatch) => void; onUpload: () => void }) {
  const cloudOn = !look.avatar && (look.cloud || !image);
  const now = isCloudColor(look.cloud) ? look.cloud : 'brand';
  return (
    <div className="av-pick">
      <div className="av-sw" role="group" aria-label="Màu của đám mây">
        {CLOUD_COLORS.map((c) => (
          <button key={c.id} type="button" title={c.label} aria-label={c.label} aria-pressed={!!cloudOn && now === c.id} onClick={() => save({ cloud: c.id, avatar: null })} style={{ background: c.swatch }} />
        ))}
      </div>
      <div className="av-acts">
        <button type="button" className="av-btn" onClick={onUpload}>Tải ảnh lên</button>
        {look.avatar && <button type="button" className="av-btn" onClick={() => save({ avatar: null })}>{image ? 'Dùng ảnh Google' : 'Dùng đám mây'}</button>}
      </div>
    </div>
  );
}
