import { useEffect, useRef, useState } from 'react';
import { setSfxEnabled, sfx, sfxEnabled } from '@/lib/sfx';

/** The drill's sounds: on by default, muted with the speaker button (remembered). A pop for each new step, a tick for a hint. */
export function useDrillSounds(stepCount: number, hint: unknown) {
  const [sound, setSound] = useState(true);
  useEffect(() => { setSound(sfxEnabled()); }, []);
  const toggleSound = () => { const on = !sound; setSound(on); setSfxEnabled(on); if (on) sfx.pop(); };
  const prevSteps = useRef(stepCount);
  useEffect(() => { if (stepCount > prevSteps.current) sfx.pop(); prevSteps.current = stepCount; }, [stepCount]);
  const shownHint = useRef(false);
  useEffect(() => { if (hint && !shownHint.current) sfx.tick(); shownHint.current = !!hint; }, [hint]);
  return { sound, toggleSound };
}
