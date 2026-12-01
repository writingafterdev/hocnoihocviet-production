/**
 * Viết có hướng dẫn · ① Chọn hướng bài. Only a verdict question gets a choice: at most three directions (each side, and
 * Cân bằng), each built one of two ways. A way is the fewest mạch ý it needs (its moves) and where the essay lands: with the
 * other side mentioned, Công nhận → Phản bác → Lý do; Cân bằng, the good and the bad of each side. The student may add more
 * mạch ý ("Ý thêm") but not drop a fixed one. The routes are fixed
 * here; what each move says for a prompt, in its own words and without giving ideas, comes from the AI (lib/ai/direction).
 */
import type { Prompt } from '@/content/prompts';
import type { Chain, Question, Side, Tone } from '../chainlab/types';
import { newId } from '../attempts/store';
import { givenEnd, newBody } from './model';

/** Most body paragraphs an essay can have (the guided plan's limit): "Thêm mạch ý" stops there. */
export const MAX_BODIES = 8;

export type RouteId = 'left' | 'right' | 'balanced';
export type WayId = 'other' | 'own' | 'depends' | 'combine';
/** holds, fails and gap are no longer offered; kept so chains built with them still show their tag. */
export type MoveId = 'concede' | 'rebut' | 'reason' | 'reason2' | 'good' | 'bad' | 'strong' | 'weak' | 'more' | 'holds' | 'fails' | 'gap';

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
  gap: { tag: 'Bù vào', dot: '#2F62C4', fg: '#2F62C4', soft: '#EEF3FC' },
  end: { tag: 'Kết luận', dot: '#B8862B', fg: '#8A5A00', soft: '#FFF7E0' },
};

/** Cân bằng: <X> (what the prompt puts forward) first, then <Y> (the other option or view), each its good side then its bad. */
export const WAYS: Record<RouteId, { id: WayId; name: string; moves: MoveId[] }[]> = {
  left: [{ id: 'other', name: 'Có nhắc phe đối lập', moves: ['concede', 'rebut', 'reason'] }, { id: 'own', name: 'Chỉ phe mình', moves: ['reason', 'reason2'] }],
  right: [{ id: 'other', name: 'Có nhắc phe đối lập', moves: ['concede', 'rebut', 'reason'] }, { id: 'own', name: 'Chỉ phe mình', moves: ['reason', 'reason2'] }],
  balanced: [{ id: 'depends', name: 'Tuỳ trường hợp', moves: ['good', 'bad', 'good', 'bad'] }, { id: 'combine', name: 'Kết hợp cả hai', moves: ['strong', 'weak', 'strong', 'weak'] }],
};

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
export type MoveWording = { b: string[]; end: string; more: string };
export type DirectionWording = { left: { other: MoveWording; own: MoveWording }; right: { other: MoveWording; own: MoveWording }; balanced: { depends: MoveWording; combine: MoveWording } };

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
export function chainsFor(p: Prompt, d: Direction, w: MoveWording): Chain[] {
  const vq = directionQuestion(p)!;
  const way = WAYS[d.route].find((x) => x.id === d.way)!;
  const out: Chain[] = [];
  for (const q of p.questions) {
    if (q.n !== vq.n) { out.push(newBody(p, q, out)); continue; }
    way.moves.forEach((m, k) => {
      const side = sideOf(d, k);
      out.push({
        id: newId('b'), q: q.n, title: '', tone: toneOf(side), side, area: '', split: null, findings: [],
        steps: [givenEnd(p, q), ''], mine: 'end', built: false,
        role: { id: m, tag: MOVE[m].tag, text: w.b[k] || '' },
      });
    });
  }
  return out;
}

/** "Thêm mạch ý": one more for the verdict question, after its last one. It argues the chosen side; under Cân bằng, the
 * side with fewer mạch ý so far. `more` is what it does, from the wording. */
export function withExtra(p: Prompt, d: Direction, more: string, chains: Chain[]): Chain[] {
  const vq = directionQuestion(p)!;
  const mine = chains.filter((c) => (c.q || 1) === vq.n);
  const side: Exclude<Side, null> = d.route !== 'balanced' ? d.route
    : mine.filter((c) => c.side === 'right').length <= mine.filter((c) => c.side === 'left').length ? 'right' : 'left';
  const c: Chain = {
    id: newId('b'), q: vq.n, title: '', tone: toneOf(side), side, area: '', split: null, findings: [],
    steps: [givenEnd(p, vq), ''], mine: 'end', built: false, role: { id: 'more', tag: MOVE.more.tag, text: more },
  };
  const at = chains.lastIndexOf(mine[mine.length - 1]) + 1;
  return [...chains.slice(0, at), c, ...chains.slice(at)];
}

/** What the essay argues, for the reviewers and the guided writer: where it lands and how it gets there. */
export function stanceOf(p: Prompt, d: Direction, w: MoveWording): string {
  const q = directionQuestion(p);
  if (!q) return '';
  const way = WAYS[d.route].find((x) => x.id === d.way)!;
  return `${w.end} (hướng bài: ${routeNames(p, q)[d.route]} · ${way.name})`;
}
