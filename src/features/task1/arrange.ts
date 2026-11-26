/**
 * ② Chia đoạn: the ways a Task 1 report divides its findings, with the same names on every prompt so students learn
 * to recognise them, the question that tells each one, and the "Lần sau" habit that carries over to the next chart.
 * Gợi ý picks one (the AI, or the rule below when it is busy); a plan the student made alone is named the same way.
 */
import type { T1Prompt } from '@/content/task1';
import { bigPicture, partOfRow, rowItems, type Row } from './engine';

export type ArrangeWay = 'chieu' | 'lonnho' | 'moc' | 'loaiso' | 'ngoaile' | 'bieudo';

export const WAYS: Record<ArrangeWay, { name: string; ask: string; next: string }> = {
  chieu: { name: 'Theo chiều', ask: 'Các mục có đi cùng một chiều không?', next: 'trước khi chia đoạn, hỏi "các mục có đi cùng một chiều không?". Có hai chiều thì mỗi chiều một đoạn.' },
  lonnho: { name: 'Theo lớn – nhỏ', ask: 'Có nhóm lớn hẳn và nhóm nhỏ hẳn không?', next: 'xếp các mục từ lớn tới nhỏ; nhóm lớn một đoạn, nhóm nhỏ một đoạn.' },
  moc: { name: 'Theo mốc thời gian', ask: 'Biểu đồ có đổi chiều ở một năm nào không?', next: 'tìm năm biểu đồ đổi chiều; trước mốc đó một đoạn, sau mốc đó một đoạn.' },
  loaiso: { name: 'Theo loại số', ask: 'Có hai loại số (số lượng và tỉ lệ, thu và chi) không?', next: 'thấy hai loại số thì mỗi loại một đoạn, đừng trộn.' },
  ngoaile: { name: 'Tách ngoại lệ', ask: 'Có mục nào làm ngược số đông không?', next: 'thấy một mục làm ngược số đông, cho nó một đoạn riêng.' },
  bieudo: { name: 'Theo từng biểu đồ', ask: 'Đề có hai biểu đồ hay bảng không?', next: 'đề có hai biểu đồ thì mỗi biểu đồ một đoạn, rồi nối chúng ở Tổng quan.' },
};
export const WAY_ORDER: ArrangeWay[] = ['chieu', 'lonnho', 'moc', 'loaiso', 'ngoaile', 'bieudo'];

/** A suggested plan: finding indexes for Tổng quan (copies, big picture only) and each body paragraph, with a reason each. */
export interface Arrangement { way: ArrangeWay; hint: string; overview: number[]; bodies: { key: string; idx: number[]; why: string }[] }

const tipsOf = (r: Row) => r.filter((e) => e.k === 'tip').map((e) => e.id).join(' ');
const UP = /(^| )(tăng|đạt đỉnh|cao nhất|cao hơn|lớn nhất|chiếm phần lớn)/;
const DOWN = /(^| )(giảm|thấp nhất|thấp hơn|nhỏ nhất)/;
const dirOf = (r: Row) => (UP.test(tipsOf(r)) && !DOWN.test(tipsOf(r)) ? 1 : DOWN.test(tipsOf(r)) && !UP.test(tipsOf(r)) ? -1 : 0);

/**
 * Makes a suggestion valid: every finding in at most one body, Tổng quan only big picture (and never empty when one
 * exists), Đoạn 1 and Đoạn 2 each with at least one finding; leftovers go to the body they share items with, else Đoạn 2.
 */
export function cleanArrangement(pr: T1Prompt, rows: Row[], a: Omit<Arrangement, 'hint'> & { hint?: string }): Arrangement | null {
  const n = rows.length, seen = new Set<number>();
  const ok = (i: unknown): i is number => Number.isInteger(i) && (i as number) >= 0 && (i as number) < n;
  const bodies = ['b1', 'b2', 'b3'].map((key) => {
    const b = a.bodies.find((x) => x.key === key);
    const idx = (b?.idx || []).filter(ok).filter((i) => (seen.has(i) ? false : (seen.add(i), true)));
    return { key, idx, why: String(b?.why || '').trim().slice(0, 120) };
  });
  // Tổng quan says one or two of the biggest things.
  let overview = [...new Set(a.overview.filter(ok).filter((i) => bigPicture(rows[i])))].slice(0, 2);
  if (!overview.length) { const big = rows.findIndex((r) => bigPicture(r)); if (big >= 0) overview = [big]; }
  // Findings in no body: with the body that shares its items, else Đoạn 2 (Tổng quan copies still need a body only if not big picture).
  rows.forEach((r, i) => {
    if (seen.has(i) || (overview.includes(i) && bigPicture(r))) return;
    const items = rowItems(pr, r);
    const home = bodies.find((b) => b.idx.some((j) => rowItems(pr, rows[j]).some((x) => items.includes(x)))) || bodies[1];
    home.idx.push(i); seen.add(i);
  });
  if (!bodies[0].idx.length && bodies[1].idx.length > 1) bodies[0].idx.push(bodies[1].idx.pop()!);
  if (!bodies[1].idx.length && bodies[0].idx.length > 1) bodies[1].idx.push(bodies[0].idx.pop()!);
  if (!bodies[0].idx.length || !bodies[1].idx.length || !overview.length) return null;
  // Mixed prompts: a paragraph keeps to one chart or table (the paragraph check flags one that mixes them).
  if (pr.parts.length > 1 && bodies.some((b) => new Set(b.idx.map((i) => partOfRow(rows[i]))).size > 1)) return null;
  return { way: a.way, hint: a.hint || '', overview, bodies: bodies.filter((b) => b.idx.length) };
}

/** Without the AI: by chart for mixed prompts, by direction when findings go both ways, else by size (top items first). */
export function ruleArrangement(pr: T1Prompt, rows: Row[]): Arrangement | null {
  const overview = rows.map((r, i) => (bigPicture(r) ? i : -1)).filter((i) => i >= 0);
  // The bodies take the specific findings; big-picture ones only when there are too few specific ones to fill two paragraphs.
  const specific = rows.map((_, i) => i).filter((i) => !bigPicture(rows[i]));
  const body = specific.length >= 2 ? specific : [...specific, ...overview.slice(1)];
  const parts = [...new Set(body.map((i) => partOfRow(rows[i])))];
  if (pr.parts.length > 1 && parts.length > 1) {
    const [p1, p2] = parts;
    return cleanArrangement(pr, rows, { way: 'bieudo', hint: 'Mỗi biểu đồ một đoạn, để người đọc không phải nhảy qua lại giữa hai biểu đồ.', overview,
      bodies: [{ key: 'b1', idx: body.filter((i) => partOfRow(rows[i]) === p1), why: 'Biểu đồ thứ nhất' }, { key: 'b2', idx: body.filter((i) => partOfRow(rows[i]) !== p1 && partOfRow(rows[i]) === p2), why: 'Biểu đồ thứ hai' }] });
  }
  const up = body.filter((i) => dirOf(rows[i]) > 0), down = body.filter((i) => dirOf(rows[i]) < 0);
  if (up.length && down.length) {
    const rest = body.filter((i) => !up.includes(i) && !down.includes(i));
    return cleanArrangement(pr, rows, { way: 'chieu', hint: 'Các điểm của bạn đi theo hai chiều: một nhóm lên hoặc cao, một nhóm xuống hoặc thấp. Mỗi chiều một đoạn thì người đọc theo dễ hơn.', overview,
      bodies: [{ key: 'b1', idx: [...up, ...rest], why: 'Những gì tăng hoặc cao' }, { key: 'b2', idx: down, why: 'Những gì giảm hoặc thấp' }] });
  }
  const half = Math.ceil(body.length / 2);
  return cleanArrangement(pr, rows, { way: 'lonnho', hint: 'Bắt đầu với những mục lớn nhất, rồi tới những mục nhỏ hơn: người đọc thấy điều quan trọng trước.', overview,
    bodies: [{ key: 'b1', idx: body.slice(0, half), why: 'Những mục lớn nhất' }, { key: 'b2', idx: body.slice(half), why: 'Những mục còn lại' }] });
}

/** A plan the student finished alone, named when it clearly follows one way (by chart, or by direction); null otherwise. */
export function wayOfPlan(pr: T1Prompt, rows: Row[], b1: number[], b2: number[]): ArrangeWay | null {
  if (!b1.length || !b2.length) return null;
  const pa = new Set(b1.map((i) => partOfRow(rows[i]))), pb = new Set(b2.map((i) => partOfRow(rows[i])));
  if (pr.parts.length > 1 && pa.size === 1 && pb.size === 1 && [...pa][0] !== [...pb][0]) return 'bieudo';
  const d1 = b1.map((i) => dirOf(rows[i])), d2 = b2.map((i) => dirOf(rows[i]));
  if ((d1.every((d) => d > 0) && d2.every((d) => d < 0)) || (d1.every((d) => d < 0) && d2.every((d) => d > 0))) return 'chieu';
  return null;
}
