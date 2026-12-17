/**
 * Viết có hướng dẫn · ① Chọn hướng bài. Only a verdict question gets a choice: at most three directions (each side, and
 * Cân bằng), each built one or two ways. A way is the mạch ý it starts with (its moves) and where the essay lands: with the
 * other side mentioned, Công nhận → Phản bác → Lý do; Cân bằng, the good and the bad of each side when the prompt weighs two
 * options (`two`), or just where the one thing it puts forward works and where it doesn't. The student may then add, delete
 * and switch mạch ý (a paired job flips to its opposite). The routes are fixed
 * here; what each move says for a prompt, in its own words and without giving ideas, comes from the AI (lib/ai/direction).
 */
import type { Prompt } from '@/content/prompts';
import type { Chain, Question, Side, Tone } from '@/core/chain/types';
import { newId } from '@/core/ids';
import { givenEnd, newBody } from '@/core/essay/model';

/** Most body paragraphs an essay can have (the guided plan's limit): "Thêm mạch ý" stops there. */
export const MAX_BODIES = 8;

export type RouteId = 'left' | 'right' | 'balanced';
export type WayId = 'other' | 'own' | 'depends' | 'combine';
/** holds, fails and gap are no longer offered; kept so chains built with them still show their tag. */
export type MoveId = 'concede' | 'rebut' | 'reason' | 'reason2' | 'good' | 'bad' | 'strong' | 'weak' | 'more' | 'holds' | 'fails' | 'gap' | 'way';

export interface Direction { route: RouteId; way: WayId }

/** Each move: its tag, its dot and text colour, and the side of the prompt it argues. */
export const MOVE: Record<MoveId | 'end', { tag: string; dot: string; fg: string; soft: string }> = {
  concede: { tag: 'Công nhận', dot: '#A3A3A3', fg: '#525252', soft: '#F5F5F5' },
  rebut: { tag: 'Phản bác', dot: '#2F62C4', fg: '#2F62C4', soft: '#EEF3FC' },
  reason: { tag: 'Lý do', dot: '#2F62C4', fg: '#2F62C4', soft: '#EEF3FC' },
  reason2: { tag: 'Lý do nữa', dot: '#2F62C4', fg: '#2F62C4', soft: '#EEF3FC' },
  holds: { tag: 'Đúng khi', dot: '#2D881A', fg: '#2D6E1E', soft: '#EDF7EA' },
  fails: { tag: 'Không đúng khi', dot: '#D2401B', fg: '#B33A1A', soft: '#FFF0EB' },
  good: { tag: 'Mặt tốt', dot: '#2D881A', fg: '#2D6E1E', soft: '#EDF7EA' },
  bad: { tag: 'Mặt hạn chế', dot: '#D2401B', fg: '#B33A1A', soft: '#FFF0EB' },
  strong: { tag: 'Làm được', dot: '#2D881A', fg: '#2D6E1E', soft: '#EDF7EA' },
  weak: { tag: 'Không làm được', dot: '#D2401B', fg: '#B33A1A', soft: '#FFF0EB' },
  more: { tag: 'Ý thêm', dot: '#2F62C4', fg: '#2F62C4', soft: '#EEF3FC' },
  way: { tag: 'Hướng đi', dot: '#2F62C4', fg: '#2F62C4', soft: '#EEF3FC' },
  gap: { tag: 'Bù vào', dot: '#2F62C4', fg: '#2F62C4', soft: '#EEF3FC' },
  end: { tag: 'Kết luận', dot: '#B8862B', fg: '#8A5A00', soft: '#FFF7E0' },
};

/** Cân bằng with two options: <X> (what the prompt puts forward) first, then <Y> (the other option or view), each its good side then its bad. */
export const WAYS: Record<RouteId, { id: WayId; name: string; moves: MoveId[] }[]> = {
  left: [{ id: 'other', name: 'Có nhắc phe đối lập', moves: ['concede', 'rebut', 'reason'] }, { id: 'own', name: 'Chỉ phe mình', moves: ['reason', 'reason2'] }],
  right: [{ id: 'other', name: 'Có nhắc phe đối lập', moves: ['concede', 'rebut', 'reason'] }, { id: 'own', name: 'Chỉ phe mình', moves: ['reason', 'reason2'] }],
  balanced: [{ id: 'depends', name: 'Tuỳ trường hợp', moves: ['good', 'bad', 'good', 'bad'] }, { id: 'combine', name: 'Kết hợp cả hai', moves: ['strong', 'weak', 'strong', 'weak'] }],
};

/** Cân bằng when the prompt puts forward one thing only (take the course or not): where it works, where it doesn't, and the way the student finds for each case (what to do, not just "it depends"). */
const ONE: { id: WayId; name: string; moves: MoveId[] }[] = [{ id: 'depends', name: 'Tuỳ trường hợp', moves: ['holds', 'fails', 'way'] }];
/** The ways of a route; `two`: the prompt weighs two options or views. */
export const waysOf = (route: RouteId, two: boolean) => (route === 'balanced' && !two ? ONE : WAYS[route]);

/** The question that gets a direction: the prompt's verdict question, if it has one. */
export const directionQuestion = (p: Prompt): Question | null => p.questions.find((q) => q.shape === 'verdict') || null;

/** The card names: each side in the prompt's own labels, then Cân bằng. */
export function routeNames(p: Prompt, q: Question): Record<RouteId, string> {
  const [l, r] = q.sides || ['Phản đối', 'Đồng ý'];
  const left = p.claim === 'only' && l === 'Phản đối' ? 'Không phải cách duy nhất'
    : p.claim === 'best' && l === 'Phản đối' ? 'Không phải cách tốt nhất'
    : l === 'Nhược điểm' ? 'Nhược điểm lớn hơn' : l;
  const right = r === 'Ưu điểm' ? 'Ưu điểm lớn hơn' : r;
  return { left, right, balanced: 'Cân bằng' };
}

/** Per route and way: what each mạch ý does (one per move), where the essay lands, and what an added mạch ý does. */
export type MoveWording = { b: string[]; /** One question per body for its first step (same order as b). */ q?: string[]; end: string; more: string };
export type DirectionWording = { two: boolean; /** The fixed last line of a mạch ý: for (Vì vậy nên …) and against (Vì vậy không nên …) what the prompt asks. */ yes?: string; no?: string; /** What the Lợi ích / Tác hại boxes ask for this prompt. */ gain?: string; loss?: string; cost?: string; alt?: string; left: { other: MoveWording; own: MoveWording }; right: { other: MoveWording; own: MoveWording }; balanced: { depends: MoveWording; combine: MoveWording } };

export const wordingOf = (w: DirectionWording, d: Direction): MoveWording => (w[d.route] as Record<string, MoveWording>)[d.way];

/** Which side of the prompt a move argues: the chosen side (the other one for Công nhận), or (Cân bằng) <X>'s good side
 * and <Y>'s bad side argue for <X> (right), <X>'s bad side and <Y>'s good side against it (left). */
function sideOf(d: Direction, k: number): Exclude<Side, null> {
  if (d.route === 'balanced') return k === 0 || k === 3 ? 'right' : 'left';
  const other = d.route === 'left' ? 'right' : 'left';
  return d.way === 'other' && k === 0 ? other : d.route;
}
const toneOf = (s: Exclude<Side, null>): Tone => (s === 'right' ? 'benefit' : 'cost');

/** The key the chains were built for, so a changed direction can rebuild them. */
export const directionKey = (d: Direction) => d.route + ':' + d.way;

/**
 * The bodies for a direction, in the prompt's question order: the verdict question gets the way's two mạch ý (each with its
 * job as its role); every other question is placed automatically, one mạch ý each. Each verdict mạch ý starts from the prompt
 * and the student writes where it lands.
 */
export function chainsFor(p: Prompt, d: Direction, w: MoveWording, two: boolean, ask?: { gain?: string; loss?: string; cost?: string; alt?: string; yes?: string; no?: string }): Chain[] {
  const vq = directionQuestion(p)!;
  const way = waysOf(d.route, two).find((x) => x.id === d.way) || waysOf(d.route, two)[0];
  // Switchable pairs: Cân bằng's good/bad of the same option, and Công nhận ⇄ Lý do.
  const pairOf = (k: number) => (d.route === 'balanced' ? k ^ 1 : d.way === 'other' ? ({ 0: 2, 2: 0 } as Record<number, number>)[k] ?? -1 : -1);
  const out: Chain[] = [];
  for (const q of p.questions) {
    if (q.n !== vq.n) { out.push(newBody(p, q, out)); continue; }
    way.moves.forEach((m, k) => {
      const side: Side = m === 'way' ? null : sideOf(d, k);
      out.push({
        id: newId('b'), q: q.n, title: '', tone: side ? toneOf(side) : null, side, area: '', split: null, findings: [], ...(ask?.yes && ask?.no ? { ending: { yes: ask.yes, no: ask.no } } : {}),
        // Hướng đi: the student writes the way (start); its end, the problem it answers, comes from the first two bodies.
        steps: m === 'way' ? ['', ''] : [givenEnd(p, q), ''], mine: m === 'way' ? 'start' : 'end', built: false,
        role: { id: m, tag: MOVE[m].tag, text: w.b[k] || '', ...(w.q?.[k] ? { q: w.q[k] } : {}), ...(m === 'rebut' && ask?.cost ? { cq: ask.cost, aq: ask.alt } : {}), ...((side && ask?.[toneOf(side) === 'benefit' ? 'gain' : 'loss']) ? { ph: ask[toneOf(side) === 'benefit' ? 'gain' : 'loss'] } : {}), ...(way.moves[pairOf(k)] ? { alt: { id: way.moves[pairOf(k)], tag: MOVE[way.moves[pairOf(k)]].tag, text: w.b[pairOf(k)] || '' } } : {}) },
      });
    });
  }
  return out;
}

/** Switches a mạch ý to its opposite job (and side). */
export function flipped(c: Chain): Chain {
  if (!c.role?.alt) return c;
  const { alt, ...cur } = c.role;
  const side: Side = c.side === 'right' ? 'left' : c.side === 'left' ? 'right' : null;
  return { ...c, side, tone: side ? toneOf(side) : c.tone, role: { ...alt, ...(cur.extra ? { extra: true } : {}), alt: cur } };
}

/** The moves that argue for what the prompt puts forward, of each switchable pair. */
const FOR: MoveId[] = ['good', 'strong', 'holds'];

/** "Thêm mạch ý": one more for the verdict question, after its last one. It argues the chosen side; under Cân bằng, the
 * side with fewer mạch ý so far, with the same switch as the others. `more` is what it does, from the wording. */
export function withExtra(p: Prompt, d: Direction, more: string, chains: Chain[]): Chain[] {
  const vq = directionQuestion(p)!;
  const mine = chains.filter((c) => (c.q || 1) === vq.n);
  const side: Exclude<Side, null> = d.route !== 'balanced' ? d.route
    : mine.filter((c) => c.side === 'right').length <= mine.filter((c) => c.side === 'left').length ? 'right' : 'left';
  const paired = d.route === 'balanced' ? mine.find((c) => c.role?.alt) : undefined;
  let role: NonNullable<Chain['role']> = { id: 'more', tag: MOVE.more.tag, text: more, extra: true };
  if (paired) {
    const a = paired.role!, b = paired.role!.alt!;
    const [yes, no] = FOR.includes(a.id as MoveId) ? [a.id, b.id] : [b.id, a.id];
    const [m, o] = (side === 'right' ? [yes, no] : [no, yes]) as MoveId[];
    role = { id: m, tag: MOVE[m].tag, text: more, extra: true, alt: { id: o, tag: MOVE[o].tag, text: more } };
  }
  const c: Chain = {
    id: newId('b'), q: vq.n, title: '', tone: toneOf(side), side, area: '', split: null, findings: [],
    steps: [givenEnd(p, vq), ''], mine: 'end', built: false, role,
  };
  const at = chains.lastIndexOf(mine[mine.length - 1]) + 1;
  return [...chains.slice(0, at), c, ...chains.slice(at)];
}

/** What the essay argues, for the reviewers and the guided writer: where it lands and how it gets there. */
export function stanceOf(p: Prompt, d: Direction, w: MoveWording): string {
  const q = directionQuestion(p);
  if (!q) return '';
  const way = WAYS[d.route].find((x) => x.id === d.way)!; // the names are the same either way
  return `${w.end} (hướng bài: ${routeNames(p, q)[d.route]} · ${way.name})`;
}

/** "Phản bác" shows how the other side's point can be wrong, never what is wrong with it in this prompt: the student finds that. */
export const REBUT_HOW = [
  { name: 'Chỉ đúng với một số người', ph: 'Điều đó chỉ đến với ai, còn ai bị bỏ lại?' },
  { name: 'Chưa giải quyết được gốc vấn đề', ph: 'Gốc của vấn đề là gì mà cách này chưa đụng tới?' },
  { name: 'Kéo theo hệ quả khác', ph: 'Việc đó kéo theo điều gì không mong muốn?' },
  { name: 'Có cách tốt hơn', better: true, ph: 'Cách nào đạt được điều đó mà ít cái giá hơn?' },
];
