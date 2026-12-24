'use client';

import { askGuide, useGuideState } from './store';

/** "?" in the header, on screens that have a guide: shows it again. */
export function HelpButton() {
  const { help } = useGuideState();
  if (!help) return null;
  return (
    <button type="button" onClick={askGuide} data-tour="help" aria-label="Xem lại hướng dẫn" title="Xem lại hướng dẫn"
      className="flex size-[34px] shrink-0 cursor-pointer items-center justify-center rounded-[9px] border border-solid border-[rgba(0,0,0,.12)] bg-white p-0 font-sans text-[15px] font-semibold text-[#525252]">?</button>
  );
}
