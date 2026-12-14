'use client';

import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { Button } from '@/components/ui/button';

/** The pictures of a message: one large, or a grid of squares. A click opens it big. */
export function Pictures({ ids, onOpen }: { ids: string[]; onOpen: (id: string) => void }) {
  return (
    <div className={'ch-pics n' + Math.min(ids.length, 4)}>
      {ids.map((id) => (
        <button key={id} type="button" className="ch-pic" aria-label="Xem ảnh lớn" onClick={() => onOpen(id)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`/api/chat/image/${id}`} alt="Ảnh trong tin nhắn" loading="lazy" />
        </button>
      ))}
    </div>
  );
}

/** One picture over the whole page; Esc, a click outside or the button close it. */
export function useZoom() {
  const [id, setId] = useState<string | null>(null);
  useEffect(() => {
    if (!id) return;
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setId(null); };
    document.addEventListener('keydown', esc);
    return () => document.removeEventListener('keydown', esc);
  }, [id]);
  const view = id && (
    <div className="ch-zoom" role="dialog" aria-label="Ảnh" onClick={() => setId(null)}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={`/api/chat/image/${id}`} alt="Ảnh trong tin nhắn" onClick={(e) => e.stopPropagation()} />
      <Button type="button" variant="outline" size="icon-sm" className="ch-zoom-x" aria-label="Đóng" onClick={() => setId(null)}><X /></Button>
    </div>
  );
  return [view, setId] as const;
}
