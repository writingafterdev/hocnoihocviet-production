import { findStatement, plainSentence } from '@/content/statements';

/** What the recap needs from the student's 8 mạch ý (from /api/challenge → recap). */
export interface RecapItem { statementId: string; steps: string[]; errs: number; at?: number; notes?: { label: string; quote: string; fix: string }[] }
export interface RecapChain { start: string; end: string; steps: string[]; sentence: string; /** The note AI left on a link of the chain (index = the link before node `at`, counting start as 0), and the ones that could not be placed. */ marks: { at: number; label: string }[]; loose: string[] }
/** A fact worth a picture of its own: the big thing (a number or a time) and one plain line under it. */
export interface Fact { big: string; text: string; score: number }
export interface Recap { name: string; style: number; days: number; built: number; chain: RecapChain | null; facts: Fact[]; clean: number }

const SKIP = '(bỏ qua)';
const norm = (t: string) => t.toLowerCase().replace(/[^a-z0-9\u00c0-\u1ef9 ]/g, ' ').replace(/\s+/g, ' ').trim();
/** Puts each note on the link into the step its quote or fix talks about; notes that match no step are kept apart rather than guessed. */
function place(start: string, end: string, steps: string[], notes: { label: string; quote: string; fix: string }[]) {
  const nodes = [start, ...steps, end].map(norm), marks: { at: number; label: string }[] = [], loose: string[] = [];
  for (const n of notes) {
    const hit = [n.quote, n.fix].map(norm).filter((q) => q.length >= 8).map((q) => nodes.findIndex((t) => t && (t.includes(q) || q.includes(t)))).find((i) => i > 0);
    if (hit !== undefined && !marks.some((m) => m.at === hit)) marks.push({ at: hit, label: n.label }); else loose.push(n.label);
  }
  return { marks, loose };
}
const view = (it: RecapItem): RecapChain | null => {
  const s = findStatement(it.statementId);
  return s ? { start: s.start, end: s.end, steps: it.steps, sentence: plainSentence(s.sentence), ...place(s.start, s.end, it.steps, it.notes || []) } : null;
};
const LINKERS = ['because of this', 'as a result', 'which means', 'therefore', 'consequently', 'this leads to', 'this means', 'as a consequence', 'for this reason'];

/** First name of a Vietnamese full name is the last word. */
export const callName = (full: string) => (full.trim().split(/\s+/).pop() || '').slice(0, 14);

/** Everything the four pictures say, worked out from the student's own 8 chains. The look is picked by the run, so it stays the same on every visit. */
export function buildRecap(items: RecapItem[], name = '', startedAt = 0): Recap {
  const ok = items.map((i) => ({ ...i, steps: i.steps.filter((t) => t !== SKIP) })).filter((i) => i.steps.length > 0 && findStatement(i.statementId));
  const worked = [...ok].sort((a, b) => b.steps.length - a.steps.length || b.errs - a.errs)[0];
  const gaps = ok.reduce((n, i) => n + i.errs, 0);
  const longest = ok.reduce((n, i) => Math.max(n, i.steps.length), 0);
  const clean = ok.filter((i) => i.errs === 0).length;
  const ats = ok.map((i) => i.at || 0).filter(Boolean);
  const days = ats.length ? Math.max(1, Math.ceil((Math.max(...ats) - startedAt) / 86_400_000) || 1) : 1;
  const hours = new Map<number, number>();
  for (const t of ats) { const h = new Date(t + 7 * 3_600_000).getUTCHours(); hours.set(h, (hours.get(h) || 0) + 1); }
  const topHour = [...hours.entries()].sort((a, b) => b[1] - a[1])[0];
  const linkCount = ok.reduce((n, i) => n + i.steps.reduce((m, t) => m + LINKERS.filter((l) => t.toLowerCase().includes(l)).length, 0), 0);

  const facts: Fact[] = [];
  if (gaps > 0) facts.push({ big: String(gaps), text: 'chỗ "hở" đã "vá" :\')', score: 50 + gaps });
  if (topHour && topHour[1] >= 3) facts.push({ big: `${String(topHour[0]).padStart(2, '0')}:00`, text: topHour[0] >= 21 || topHour[0] < 4 ? 'giờ bạn học nhiều nhất. Cú đêm chính hiệu luôn!' : topHour[0] < 8 ? 'giờ bạn học nhiều nhất. Dậy sớm hơn cả gà luôn!' : 'giờ bạn học nhiều nhất', score: 40 + topHour[1] * 3 });
  if (linkCount >= 6) facts.push({ big: String(linkCount), text: 'lần dùng từ nối', score: 35 + linkCount });
  if (clean >= 2) facts.push({ big: String(clean), text: 'mạch ý không lỗi lúc nộp', score: 30 + clean * 2 });
  facts.push({ big: String(longest), text: 'bước, mạch dài nhất của bạn. Kinh khủng khiếp luôn!', score: 20 + longest });
  facts.push({ big: String(days), text: days <= 1 ? 'ngày là xong' : 'ngày để làm xong', score: days <= 3 ? 25 : 5 });
  facts.sort((a, b) => b.score - a.score);
  return { name: callName(name), style: Math.abs(startedAt) % 2, days: Math.min(days, 4), built: items.length, chain: worked ? view(worked) : null, facts: facts.slice(0, 3), clean };
}

/* ---------- drawing: every slide is 360 × 640 in the design, drawn at 3× (1080 × 1920) ---------- */
const S = 3, W = 360, H = 640;
const F = (w: number, px: number) => `${w} ${px}px Inter, system-ui, sans-serif`;
type Ctx = CanvasRenderingContext2D;
type Img = HTMLImageElement | null;
const load = (src: string) => new Promise<Img>((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });

function lines(c: Ctx, text: string, maxW: number): string[] {
  const out: string[] = []; let cur = '';
  for (const w of text.split(/\s+/)) { const t = cur ? cur + ' ' + w : w; if (c.measureText(t).width > maxW && cur) { out.push(cur); cur = w; } else cur = t; }
  if (cur) out.push(cur);
  return out;
}
/** Draws wrapped text from (x, y) (y = top of the first line) and returns the y below it. */
function text(c: Ctx, t: string, x: number, y: number, maxW: number, lh: number, max = 6): number {
  let ls = lines(c, t, maxW);
  if (ls.length > max) { ls = ls.slice(0, max); ls[max - 1] = ls[max - 1].replace(/\s*\S*$/, '…'); }
  c.textBaseline = 'top'; ls.forEach((l, i) => c.fillText(l, x, y + i * lh));
  return y + ls.length * lh;
}
const measure = (c: Ctx, t: string, maxW: number, lh: number, max = 6) => Math.min(max, lines(c, t, maxW).length) * lh;
function rr(c: Ctx, x: number, y: number, w: number, h: number, r: number, fill: string, stroke?: string, lw = 1) {
  c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill();
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = lw; c.stroke(); }
}
const bg = (c: Ctx, color: string) => { c.fillStyle = color; c.fillRect(0, 0, W, H); };
function logo(c: Ctx, mark: Img) {
  rr(c, 28, 28, 124, 44, 10, '#fff');
  if (mark) c.drawImage(mark, 38, 36, 28, 28);
  c.fillStyle = '#171717'; c.font = F(800, 13); c.textBaseline = 'middle'; c.fillText('hocnoihocviet', 72, 50);
}
const foot = (c: Ctx, col: string, y = 604) => { c.fillStyle = col; c.font = F(700, 12); c.textBaseline = 'top'; c.fillText('Thử thách 4 ngày, 8 mạch ý', 28, y); };
const dots = (c: Ctx, n: number) => { for (let i = 0; i < 5; i++) { c.fillStyle = i === n ? '#171717' : 'rgba(0,0,0,.18)'; c.beginPath(); c.arc(W - 28 - (4 - i) * 12, 614, 3.5, 0, 7); c.fill(); } };

/** One chain node (white box, small text); returns its bottom. */
function node(c: Ctx, t: string, x: number, y: number, w: number, col = '#171717'): number {
  c.font = F(600, 12); const h = measure(c, t, w - 20, 16, 3) + 14;
  rr(c, x, y, w, h, 8, '#fff', 'rgba(0,0,0,.12)'); c.fillStyle = col; c.font = F(600, 12); text(c, t, x + 10, y + 7, w - 20, 16, 3); return y + h;
}
function link(c: Ctx, x: number, y: number): number { c.fillStyle = '#2D881A'; c.fillRect(x + 18, y, 2, 10); return y + 10; }
function jump(c: Ctx, x: number, y: number): number {
  c.strokeStyle = '#D2401B'; c.lineWidth = 2; c.setLineDash([4, 3]); c.beginPath(); c.moveTo(x + 19, y); c.lineTo(x + 19, y + 26); c.stroke(); c.setLineDash([]);
  c.fillStyle = '#D2401B'; c.font = F(700, 11); c.textBaseline = 'middle'; c.fillText('nhảy cóc', x + 29, y + 13); return y + 26;
}
/** A chain with steps that may be many: shrinks to what fits above `limit`, keeping both ends and folding the middle into "+ n bước nữa". Links in `marks` are red with the note beside them, the others green. */
function chainFit(c: Ctx, start: string, steps: string[], end: string, x: number, y: number, w: number, limit: number, marks: { at: number; label: string }[] = []): number {
  const run = (keep: number, draw: boolean): number => {
    const shown = steps.slice(0, keep), more = steps.length - keep;
    let yy = y, idx = 0;
    const sep = (): number => {
      idx++;
      const m = marks.find((k) => k.at === idx || (idx === shown.length + 1 + (more > 0 ? 1 : 0) && k.at === steps.length + 1));
      if (m) { c.save(); c.strokeStyle = '#D2401B'; c.lineWidth = 2; c.setLineDash([3, 3]); c.beginPath(); c.moveTo(x + 19, yy); c.lineTo(x + 19, yy + 24); c.stroke(); c.restore(); c.fillStyle = '#D2401B'; c.font = F(700, 11); c.textBaseline = 'middle'; c.fillText(m.label.length > 38 ? m.label.slice(0, 37) + '…' : m.label, x + 30, yy + 12); yy += 24; return yy; }
      c.fillStyle = '#2D881A'; c.fillRect(x + 18, yy, 2, 10); yy += 10; return yy;
    };
    c.save(); if (!draw) c.globalAlpha = 0;
    yy = node(c, start, x, yy, w);
    for (const t of shown) { sep(); yy = node(c, t, x, yy, w); }
    if (more > 0) { sep(); c.font = F(700, 12); c.fillStyle = '#737373'; c.textBaseline = 'top'; c.fillText(`+ ${more} bước nữa`, x + 30, yy + 2); yy += 22; }
    sep(); yy = node(c, end, x, yy, w, '#B33A1A'); c.restore(); return yy;
  };
  let keep = steps.length; while (keep > 0 && run(keep, false) > limit) keep--;
  return run(keep, true);
}
/** The "before" picture: the chain's links red where AI left a note, green elsewhere; notes it could not place are listed under it. Returns y below. */
function beforeNote(c: Ctx, ch: RecapChain, y: number): number {
  c.textBaseline = 'top';
  c.fillStyle = '#D2401B'; c.fillRect(28, y + 4, 14, 3); c.fillStyle = '#525252'; c.font = F(600, 11); c.fillText('nhảy cóc', 48, y);
  c.fillStyle = '#2D881A'; c.fillRect(112, y + 4, 14, 3); c.fillStyle = '#525252'; c.fillText('nối được', 132, y); y += 22;
  const end = chainFit(c, ch.start, ch.steps, ch.end, 28, y, 304, ch.loose.length ? 500 : 560, ch.marks);
  ch.loose.slice(0, 3).forEach((l, i) => { c.fillStyle = '#D2401B'; c.font = F(700, 11); c.fillText('• ' + (l.length > 44 ? l.slice(0, 43) + '…' : l), 28, end + 12 + i * 16); });
  return end;
}
/** Height a drawing takes, found by drawing it off-screen first. */
const heightOf = (c: Ctx, fn: (x: number, y: number, w: number) => number) => { c.save(); c.globalAlpha = 0; const e = fn(0, 0, 268); c.restore(); return e; };

function pic(c: Ctx, img: Img, cx: number, cy: number, h: number) { if (img) c.drawImage(img, cx - (img.width / img.height) * h / 2, cy - h / 2, (img.width / img.height) * h, h); }
function picBox(c: Ctx, img: Img, x: number, y: number, w: number, h: number, fill = '#fff') { rr(c, x, y, w, h, 12, fill); pic(c, img, x + w / 2, y + h / 2, h - 28); }

const TAG = 'Nhớ tag @hocnoihocviet khi đăng Threads nhéeee (๑˃ᴗ˂)ﻭ';
interface Assets { mark: Img; star: Img; box: Img }

/* ---- 4 · Hóa đơn ---- */
function dash(c: Ctx, y: number) { c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 2; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(28, y); c.lineTo(W - 28, y); c.stroke(); c.setLineDash([]); return y + 14; }
function row(c: Ctx, a: string, b: string, y: number, bold = false, col = '#171717'): number { c.fillStyle = col; c.font = F(bold ? 800 : 600, 15); c.textBaseline = 'top'; c.fillText(a, 28, y); c.textAlign = 'right'; c.fillText(b, W - 28, y); c.textAlign = 'left'; return y + 24; }
function barcode(c: Ctx, y: number) { c.fillStyle = '#171717'; let x = 28, i = 0; while (x < W - 28) { const w = [2, 4, 1, 3, 2, 5, 1, 3][i % 8]; c.fillRect(x, y, w, 44); x += w + [2, 2, 3, 2, 4, 2, 2, 3][i % 8]; i++; } }
function style4(r: Recap, a: Assets, slide: number, c: Ctx) {
  bg(c, '#FBF7EC'); logo(c, a.mark); c.fillStyle = '#171717'; c.textBaseline = 'top'; let y = 96;
  const head = (t: string) => { c.fillStyle = '#171717'; c.font = F(800, 13); c.fillText(t, 28, y); y += 24; y = dash(c, y); };
  if (slide === 0) { head('HÓA ĐƠN 4 NGÀY'); y = row(c, 'Khách hàng', r.name || 'Bạn', y, true); y = row(c, 'Số ngày', String(r.days), y); y = dash(c, y + 2); y = row(c, 'Mạch ý đã nối', '8 ✓', y); y = row(c, 'Chép mẫu', '1 ✓', y); y = row(c, 'Viết một đoạn', '1 ✓', y); y = dash(c, y + 2); c.fillStyle = '#171717'; c.font = F(900, 18); c.fillText('TỔNG', 28, y + 14); c.fillStyle = '#D2401B'; c.font = F(900, 40); c.textAlign = 'right'; c.fillText('8/8', W - 28, y); c.textAlign = 'left'; y = dash(c, y + 56); c.fillStyle = '#171717'; c.font = F(700, 15); text(c, `Cảm ơn ${r.name || 'bạn'} nha, giỏi quá chừng (๑˃ᴗ˂)ﻭ`, 28, y + 4, 304, 21, 3); barcode(c, 540); foot(c, '#737373', 596); }
  else if (slide === 1 && r.chain) { head('ĐỔI HÀNG: BÀI NỘP ĐẦU'); c.fillStyle = '#D2401B'; c.font = F(900, 15); c.fillText('Trước (trả lại) (｡•́︿•̀｡)', 28, y); y += 24; y = beforeNote(c, r.chain, y); }
  else if (slide === 2 && r.chain) { head('ĐỔI HÀNG: BÀI NỘP CUỐI'); c.fillStyle = '#2D881A'; c.font = F(900, 15); c.fillText('Sau (nhận hàng) (๑˃ᴗ˂)ﻭ', 28, y); y += 24; chainFit(c, r.chain.start, r.chain.steps, r.chain.end, 28, y, 304, 560); }
  else if (slide === 3) { head('CHI TIẾT'); r.facts.forEach((f) => { y = row(c, f.text.split(/[.,]/)[0], f.big, y, false); }); y = dash(c, y + 2); c.fillStyle = '#171717'; c.font = F(700, 15); text(c, 'Số liệu lấy từ chính các mạch ý bạn đã nối.', 28, y + 4, 304, 21, 3); barcode(c, 540); }
  else if (slide === 4) { head('QUÀ TẶNG KÈM'); picBox(c, a.star, 28, y, 304, 170, '#fff'); y += 186; c.fillStyle = '#171717'; c.font = F(900, 38); y = text(c, 'Hộp quà Pro đang chờ bạn', 28, y, 304, 42, 3) + 8; c.font = F(600, 15); text(c, TAG, 28, y, 304, 21, 3); c.font = F(800, 15); c.fillText('hocnoihocviet.com', 28, 596); }
}

/* ---- 5 · Vé tàu ---- */
function notch(c: Ctx, y: number) { c.fillStyle = '#EFEAE0'; c.beginPath(); c.arc(0, y, 12, 0, 7); c.arc(W, y, 12, 0, 7); c.fill(); c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 2; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(18, y); c.lineTo(W - 18, y); c.stroke(); c.setLineDash([]); return y + 16; }
function style5(r: Recap, a: Assets, slide: number, c: Ctx) {
  bg(c, '#FFF3D6'); logo(c, a.mark); c.fillStyle = '#B33A1A'; c.font = F(800, 12); c.textBaseline = 'top'; let y = 96;
  if (slide === 0) { c.fillText('VÉ HỌC 4 NGÀY', 28, y); y += 32; c.fillStyle = '#2B2100'; c.font = F(700, 12); c.fillText('TỪ', 28, y); c.textAlign = 'right'; c.fillText('ĐẾN', W - 28, y); c.textAlign = 'left'; y += 16; c.font = F(900, 40); c.fillText('Mạch 1', 28, y); c.textAlign = 'right'; c.fillText('Mạch 8', W - 28, y); c.textAlign = 'left'; y = notch(c, y + 72) + 4; y = row(c, 'Hành khách', r.name || 'Bạn', y, true); y = row(c, 'Số ngày', String(r.days), y); y = row(c, 'Chặng đã đi', '8 / 8', y, true, '#2D881A'); y = row(c, 'Chép mẫu, viết đoạn', 'xong', y); picBox(c, a.box, 28, y + 14, 304, 110); barcode(c, 540); }
  else if (slide === 1 && r.chain) { c.fillText('CHẶNG ĐẦU, BỊ HỦY (｡•́︿•̀｡)', 28, y); y += 26; c.fillStyle = '#D2401B'; c.font = F(900, 15); c.fillText('Bài nộp đầu tiên', 28, y); y += 24; y = beforeNote(c, r.chain, y); }
  else if (slide === 2 && r.chain) { c.fillText('CHẶNG SAU, ĐÃ OKE (๑˃ᴗ˂)ﻭ', 28, y); y += 26; c.fillStyle = '#2D881A'; c.font = F(900, 15); c.fillText('Bài nộp cuối', 28, y); y += 24; chainFit(c, r.chain.start, r.chain.steps, r.chain.end, 28, y, 304, 560); }
  else if (slide === 3) { c.fillText('NHẬT KÝ HÀNH TRÌNH', 28, y); y += 36; r.facts.forEach((f) => { c.fillStyle = '#2B2100'; c.font = F(900, f.big.length > 4 ? 40 : 56); c.fillText(f.big, 28, y); c.font = F(700, 16); text(c, f.text, f.big.length > 4 ? 170 : 140, y + (f.big.length > 4 ? 6 : 14), 160, 22, 3); y += 82; c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = 2; c.setLineDash([5, 4]); c.beginPath(); c.moveTo(28, y - 10); c.lineTo(W - 28, y - 10); c.stroke(); c.setLineDash([]); y += 14; }); barcode(c, 540); }
  else if (slide === 4) { c.fillText('QUÀ ĐẾN NƠI', 28, y); y += 28; picBox(c, a.star, 28, y, 304, 180); y += 200; c.fillStyle = '#2B2100'; c.font = F(900, 42); y = text(c, 'Hộp quà Pro đang chờ bạn', 28, y, 304, 44, 3) + 8; c.font = F(700, 16); text(c, TAG, 28, y, 304, 22, 3); c.font = F(800, 15); c.fillText('hocnoihocviet.com', 28, 596); }
}

const STYLES = [style4, style5];
export const RECAP_W = W * S, RECAP_H = H * S;

/** The four recap slides as PNG data URLs (1080×1920), five of them: cover, first attempt, last attempt, highlights, gift, drawn on a canvas so the student can download exactly what they see. */
export async function renderRecap(r: Recap): Promise<string[]> {
  try { await document.fonts.load('800 13px Inter'); await document.fonts.load('600 12px Inter'); await document.fonts.load('900 40px Inter'); } catch { /* use the fallback */ }
  const [mark, star, box] = await Promise.all([load('/assets/brand/logo-mark-64.png'), load('/illustrations/person-in-a-star-costume-running-happily-success-outstanding-employee-reward.svg'), load('/illustrations/person-typing-essay-on-laptop-digital-writing-or-blogging.svg')]);
  const assets: Assets = { mark, star, box };
  const draw = STYLES[r.style % STYLES.length];
  return [0, 1, 2, 3, 4].map((i) => {
    const cv = document.createElement('canvas'); cv.width = RECAP_W; cv.height = RECAP_H;
    const c = cv.getContext('2d')!; c.scale(S, S); draw(r, assets, i, c); dots(c, i);
    return cv.toDataURL('image/png');
  });
}
