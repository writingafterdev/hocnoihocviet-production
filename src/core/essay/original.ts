/** The first grading's text, cut back into the essay's sections (it was stored as "label\ntext" blocks). */
export function originalSections(original: string, sections: { id: string; label: string }[]): Record<string, string> {
  const out: Record<string, string> = {};
  const at = sections.map((s) => ({ s, i: -1 }));
  let pos = 0;
  for (const a of at) { const i = original.indexOf(a.s.label + '\n', pos); if (i >= 0) { a.i = i; pos = i + a.s.label.length + 1; } }
  at.forEach((a, k) => {
    if (a.i < 0) { out[a.s.id] = ''; return; }
    const from = a.i + a.s.label.length + 1;
    const next = at.slice(k + 1).find((x) => x.i >= 0);
    out[a.s.id] = original.slice(from, next ? next.i : undefined).replace(/\n\n$/, '').trim();
  });
  return out;
}
