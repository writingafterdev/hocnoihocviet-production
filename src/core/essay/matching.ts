/** Word matching for Chép sample: how much of the target sentence the student has typed correctly. */

import RANK_LIST from './word-rank.json';

export const norm = (w: string) => w.toLowerCase().replace(/[’']/g, "'").replace(/[^a-z0-9'/-]/g, '');
export const words = (t: string) => t.split(/\s+/).filter(Boolean);

/**
 * British and American spellings are both right: a word is brought to its American form so "behaviour" and "behavior" match
 * (organise / organize, centre / center, travelled / traveled, defence / defense, analyse / analyze…). Only for comparing; nothing shown changes.
 */
const OUR = 'behavi|col|fav|hon|hum|lab|neighb|rum|harb|flav|vap|endeav|od|parl|sav|arm|tum|rig|vig|val|splend|clam|cand|ferv|sav|demean|ard';
const OUR_RE = new RegExp('^(' + OUR + ')our(s|ed|ing|ite|ites|able|ful|less|hood|hoods|ist|ists|ful|ably)?$');
const ISE = 'organ|recogn|real|emphas|summar|critic|minim|maxim|special|global|util|priorit|modern|industrial|fertil|standard|character|familiar|author|social|personal|symbol|visual|final|general|apolog|categor|central|civil|colon|commercial|custom|digit|equal|fantas|hospital|immun|individual|legal|memor|normal|optim|patron|polar|popular|public|rational|stabil|sympath|tranquil|urban|vandal|capital|computer|crystal|mobil|natural|neutral|pressur|sanit|sensit|subsid|synthes|terror|theor|trivial|verbal|western|harmon|hypothes|idol|item|jeopard|legitim|liberal|local|magnet|material|monopol|nuclear|ostrac|pasteur|plagiar|revolution|scrutin|spiritual|stigmat|tantal|union|vocal|vapor|national';
const ISE_RE = new RegExp('^(' + ISE + ')is(e|es|ed|ing|ation|ations|er|ers)$');
const UK: Record<string, string> = {
  analyse: 'analyze', analysed: 'analyzed', analyses: 'analyzes', analysing: 'analyzing', paralyse: 'paralyze', paralysed: 'paralyzed',
  centre: 'center', centres: 'centers', centred: 'centered', theatre: 'theater', theatres: 'theaters', metre: 'meter', metres: 'meters', litre: 'liter', litres: 'liters', fibre: 'fiber', fibres: 'fibers', sombre: 'somber', calibre: 'caliber',
  defence: 'defense', defences: 'defenses', offence: 'offense', offences: 'offenses', pretence: 'pretense', licence: 'license', licences: 'licenses',
  catalogue: 'catalog', catalogues: 'catalogs', dialogue: 'dialog', dialogues: 'dialogs', analogue: 'analog',
  jewellery: 'jewelry', counsellor: 'counselor', counsellors: 'counselors', skilful: 'skillful', skilfully: 'skillfully', fulfil: 'fulfill', fulfilment: 'fulfillment', enrol: 'enroll', enrolment: 'enrollment', instil: 'instill', instalment: 'installment',
  paediatric: 'pediatric', paediatrics: 'pediatrics', paediatrician: 'pediatrician', encyclopaedia: 'encyclopedia', anaemia: 'anemia', leukaemia: 'leukemia', oestrogen: 'estrogen', foetus: 'fetus', manoeuvre: 'maneuver', manoeuvres: 'maneuvers', diarrhoea: 'diarrhea', oesophagus: 'esophagus', mediaeval: 'medieval',
  ageing: 'aging', grey: 'gray', tyre: 'tire', tyres: 'tires', kerb: 'curb', plough: 'plow', programme: 'program', programmes: 'programs', cheque: 'check', cheques: 'checks', mould: 'mold', sceptic: 'skeptic', sceptical: 'skeptical', scepticism: 'skepticism',
  judgement: 'judgment', judgements: 'judgments', acknowledgement: 'acknowledgment', artefact: 'artifact', artefacts: 'artifacts', storey: 'story', storeys: 'stories', pyjamas: 'pajamas', practise: 'practice', practised: 'practiced', practising: 'practicing',
  whilst: 'while', amongst: 'among', learnt: 'learned', burnt: 'burned', dreamt: 'dreamed', spelt: 'spelled', spoilt: 'spoiled', towards: 'toward', afterwards: 'afterward', sulphur: 'sulfur', aluminium: 'aluminum', cosy: 'cozy', draught: 'draft', gaol: 'jail', maths: 'math',
};
const LL_RE = /^(travel|cancel|label|model|level|fuel|signal|total|channel|counsel|marvel|quarrel|panel|duel|rival|equal|tunnel|shovel|swivel|dial|enamel)l(ed|ing|er|ers|or|ors)$/;
export const spell = (w: string): string => {
  const hit = UK[w];
  if (hit) return hit;
  let m = OUR_RE.exec(w);
  if (m) return m[1] + 'or' + (m[2] || '');
  m = ISE_RE.exec(w);
  if (m) return m[1] + 'iz' + m[2];
  m = LL_RE.exec(w);
  if (m) return m[1] + m[2];
  return w;
};

/** First letter only: "equip," → "e****,". */
export const mask = (w: string) => {
  const m = w.match(/^([^A-Za-z0-9]*)([A-Za-z0-9])([A-Za-z0-9'’/-]*)([^A-Za-z0-9]*)$/);
  return m ? m[1] + m[2] + '*'.repeat(m[3].length) + m[4] : w;
};

/** Reveal the first `n` letters of a word that is right so far. */
export const partial = (w: string, n: number) => { let k = 0; return w.replace(/[A-Za-z0-9'’/-]/g, (c) => (k++ < Math.max(1, n) ? c : '*')); };

export type WordState = { s: 'ok' | 'part' | 'bad' | null; n: number };

/**
 * Per-word state while typing: 'ok' (whole word right), 'part' (right so far), 'bad' (wrong, shown red),
 * or null (not reached yet). A skipped word does not throw off the rest.
 */
export function wordStates(target: string, typed: string): WordState[] {
  const T = words(target).map(norm), U = words(typed).map(norm).filter(Boolean);
  const open = typed.length && !/\s$/.test(typed);
  const st: WordState[] = T.map(() => ({ s: null, n: 0 }));
  let i = 0, j = 0;
  while (i < T.length && j < U.length) {
    const u = U[j], last = open && j === U.length - 1;
    if (u === T[i] || spell(u) === spell(T[i])) { st[i] = { s: 'ok', n: 0 }; i++; j++; }
    else if (last && (T[i].startsWith(u) || spell(T[i]).startsWith(spell(u)))) { st[i] = { s: 'part', n: u.length }; i++; j++; }
    else if (!last && T[i + 1] !== undefined && spell(T[i + 1]) === spell(u)) { i++; } // a word was left out: leave it hidden and line up with the next one
    else { st[i] = { s: 'bad', n: 0 }; i++; j++; }
  }
  return st;
}

/** The target typed out whole: every word right (British or American spelling), none left out, none added. */
export const typedOut = (target: string, typed: string) => wordStates(target, typed + ' ').every((x) => x.s === 'ok') && words(typed).map(norm).filter(Boolean).length === words(target).map(norm).filter(Boolean).length;

/**
 * How many letters to show for a word that is still hidden: one for everyday words, two for less common ones, three for rare ones,
 * so a rare word does not stop the student mid-sentence. Rank comes from a spoken-English frequency list (the 12,000 most common words);
 * anything outside it that is long enough counts as rare.
 */
const RANK = new Map<string, number>((RANK_LIST as string[]).map((w, i) => [w, i]));
export function hintLetters(word: string): number {
  const w = norm(word).replace(/[^a-z]/g, '');
  if (w.length < 5) return 1;
  const r = RANK.get(w);
  if (r !== undefined && r < 5000) return 1;
  if (r !== undefined) return 2;
  return w.length >= 6 ? 3 : 2;
}

/** The hint for a hidden word, with more letters for rarer words. */
export const hint = (w: string) => partial(w, hintLetters(w));

/**
 * Where each chunk's English sits in the target, as [first, last] word indexes (Viết có hướng dẫn: the Vietnamese meaning
 * split into chunks, each faded once its English words are typed). Null when a chunk can't be found, or two overlap.
 */
export function chunkSpans(target: string, chunks: { en: string }[]): [number, number][] | null {
  const T = words(target).map(norm);
  const used = new Array<boolean>(T.length).fill(false);
  const spans: [number, number][] = [];
  for (const c of chunks) {
    const C = words(c.en).map(norm).filter(Boolean);
    if (!C.length) return null;
    let at = -1;
    for (let i = 0; i + C.length <= T.length && at < 0; i++) if (C.every((w, k) => T[i + k] === w && !used[i + k])) at = i;
    if (at < 0) return null;
    for (let k = 0; k < C.length; k++) used[at + k] = true;
    spans.push([at, at + C.length - 1]);
  }
  return spans;
}
