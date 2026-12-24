import { Fragment } from 'react';

/** A guide's sentence: **bold**, line breaks, and {name} taken from the screen. */
export function Words({ children, vars }: { children: string; vars?: Record<string, string> }) {
  const text = children.replace(/\{(\w+)\}/g, (_, k: string) => vars?.[k] || '');
  return <>{text.split('\n').map((line, i) => <Fragment key={i}>{i > 0 && <br />}{line.split('**').map((x, k) => (k % 2 ? <b key={k} className="font-semibold">{x}</b> : x))}</Fragment>)}</>;
}
