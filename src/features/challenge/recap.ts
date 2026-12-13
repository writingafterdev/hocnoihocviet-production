import { findStatement, plainSentence } from '@/content/statements';

/** What the recap needs from the student's 8 mạch ý (from /api/challenge → recap). */
export interface RecapItem { statementId: string; steps: string[]; errs: number }
export interface Recap { name: string; before: { start: string; end: string; steps: string[]; sentence: string } | null; best: { start: string; end: string; steps: string[]; sentence: string } | null; built: number }

const view = (it: RecapItem) => {
  const s = findStatement(it.statementId);
  return s ? { start: s.start, end: s.end, steps: it.steps, sentence: plainSentence(s.sentence) } : null;
};

/** Before–After: the chain they worked hardest on (most steps, then most mistakes found on the way). Tightest: fewest mistakes, then most steps. */
export function buildRecap(items: RecapItem[]): Recap {
  const ok = items.filter((i) => i.steps.length > 0 && findStatement(i.statementId));
  const worked = [...ok].sort((a, b) => b.steps.length - a.steps.length || b.errs - a.errs)[0];
  const tight = [...ok].sort((a, b) => a.errs - b.errs || b.steps.length - a.steps.length)[0];
  return { name: '', before: worked ? view(worked) : null, best: tight ? view(tight) : null, built: items.length };
}

const W = 1080, H = 1350, INK = '#171717', BLUE = '#2F62C4';
const font = (w: number, px: number) => `${w} ${px}px Inter, system-ui, sans-serif`;

function wrap(c: CanvasRenderingContext2D, text: string, x: number, y: number, maxW: number, lh: number, maxLines = 4): number {
  const words = text.split(/\s+/), lines: string[] = [];
  let cur = '';
  for (const w of words) {
    const t = cur ? cur + ' ' + w : w;
    if (c.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; } else cur = t;
  }
  if (cur) lines.push(cur);
  const shown = lines.slice(0, maxLines);
  if (lines.length > maxLines) shown[maxLines - 1] = shown[maxLines - 1].replace(/\s*\S*$/, '…');
  shown.forEach((l, i) => c.fillText(l, x, y + i * lh));
  return y + shown.length * lh;
}
function round(c: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number, fill: string, stroke?: string) {
  c.beginPath(); c.roundRect(x, y, w, h, r); c.fillStyle = fill; c.fill();
  if (stroke) { c.strokeStyle = stroke; c.lineWidth = 2; c.stroke(); }
}
function base(c: CanvasRenderingContext2D) {
  c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);
  const g = (x: number, y: number, col: string) => { const r = c.createRadialGradient(x, y, 0, x, y, 700); r.addColorStop(0, col); r.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = r; c.fillRect(0, 0, W, H); };
  g(80, 120, 'rgba(207,224,250,.8)'); g(1000, 200, 'rgba(255,217,201,.6)'); g(940, 1280, 'rgba(255,227,238,.7)'); g(120, 1300, 'rgba(214,238,201,.7)');
  c.fillStyle = INK; c.font = font(800, 30); c.textAlign = 'left'; c.fillText('hocnoihocviet', 72, 1270);
  c.fillStyle = '#737373'; c.font = font(500, 26); c.fillText('Thử thách 4 ngày, 8 mạch ý', 72, 1308);
}
const title = (c: CanvasRenderingContext2D, t: string) => { c.fillStyle = INK; c.font = font(900, 64); wrap(c, t, 72, 150, W - 144, 74, 2); };

/** A chain as a thread: dots joined by a line, the steps the student wrote in between. */
function chain(c: CanvasRenderingContext2D, x: number, y: number, w: number, start: string, steps: string[], end: string, gap: boolean): number {
  const rows: { t: string; col: string; bold?: boolean }[] = [{ t: start, col: '#2D881A', bold: true }, ...(gap ? [] : steps.map((t) => ({ t, col: '#A3A3A3' }))), { t: end, col: '#D2401B', bold: true }];
  let cy = y;
  c.font = font(600, 28);
  const top = cy;
  rows.forEach((r, i) => {
    if (gap && i === rows.length - 1) {
      c.fillStyle = '#FFF1EC'; c.font = font(800, 26);
      round(c, x + 44, cy - 6, 168, 46, 10, '#FFF1EC'); c.fillStyle = '#D2401B'; c.fillText('nhảy cóc', x + 62, cy + 28); cy += 70;
    }
    c.fillStyle = r.col; c.beginPath(); c.arc(x + 12, cy + 12, 11, 0, Math.PI * 2); c.fill();
    c.fillStyle = INK; c.font = font(r.bold ? 700 : 500, 28);
    cy = wrap(c, r.t, x + 44, cy + 20, w - 44, 36, 2) + 14;
  });
  c.strokeStyle = '#DCE7F7'; c.lineWidth = 3; c.beginPath(); c.moveTo(x + 12, top + 24); c.lineTo(x + 12, cy - 30); c.stroke();
  return cy;
}

type Img = HTMLImageElement | null;
const load = (src: string) => new Promise<Img>((res) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => res(null); i.src = src; });

/** The four recap slides as PNG data URLs (1080×1350), drawn on a canvas so the student can download exactly what they see. */
export async function renderRecap(r: Recap): Promise<string[]> {
  try { await document.fonts.load('800 30px Inter'); await document.fonts.load('500 28px Inter'); } catch { /* use the fallback */ }
  const star = await load('/illustrations/person-in-a-star-costume-running-happily-success-outstanding-employee-reward.svg');
  const out: string[] = [];
  const make = (draw: (c: CanvasRenderingContext2D) => void) => {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H;
    const c = cv.getContext('2d')!; base(c); draw(c); out.push(cv.toDataURL('image/png'));
  };
  make((c) => {
    title(c, 'Hồi đầu bạn nhảy cóc quá chừng nè');
    if (!r.before) return;
    const b = r.before;
    c.fillStyle = '#737373'; c.font = font(700, 26); c.fillText('TRƯỚC', 72, 330);
    round(c, 72, 350, W - 144, 250, 22, '#fff', '#E5E5E5');
    chain(c, 110, 392, W - 220, b.start, [], b.end, true);
    c.fillStyle = BLUE; c.font = font(700, 26); c.fillText('SAU', 72, 660);
    round(c, 72, 680, W - 144, 400, 22, '#fff', '#C9D8F1');
    chain(c, 110, 722, W - 220, b.start, b.steps.slice(0, 4), b.end, false);
    c.fillStyle = INK; c.font = font(800, 40); c.fillText('Giờ nối liền hết rồi nha :D', 72, 1180);
  });
  make((c) => {
    title(c, '4 ngày, 8 mạch ý nối liền');
    const items = [`Nối xong ${r.built} mạch ý`, 'Chép 1 bài mẫu', 'Viết 1 đoạn văn'];
    items.forEach((t, i) => {
      const y = 340 + i * 150;
      round(c, 72, y, W - 144, 118, 20, '#fff', '#E5E5E5');
      c.fillStyle = '#2D881A'; c.beginPath(); c.arc(140, y + 59, 28, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#fff'; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(127, y + 59); c.lineTo(137, y + 70); c.lineTo(155, y + 47); c.stroke();
      c.fillStyle = INK; c.font = font(700, 38); c.fillText(t, 200, y + 72);
    });
    c.fillStyle = BLUE; c.font = font(800, 44); c.fillText('Làm được rồi nè (ﾉ◕ヮ◕)ﾉ*:･ﾟ✧', 72, 900);
  });
  make((c) => {
    title(c, 'Mạch ý bạn nối chặt nhất');
    if (r.best) {
      round(c, 72, 300, W - 144, 640, 22, '#fff', '#C9D8F1');
      chain(c, 110, 346, W - 220, r.best.start, r.best.steps.slice(0, 5), r.best.end, false);
    }
    c.fillStyle = INK; c.font = font(800, 44); c.fillText('Không nhảy cóc nữa luôn (๑˃ᴗ˂)ﻭ', 72, 1040);
  });
  make((c) => {
    if (star) c.drawImage(star, W / 2 - 260, 150, 520, 520);
    c.textAlign = 'center'; c.fillStyle = INK; c.font = font(900, 64); c.fillText('Cảm ơn bạn đã đi cùng nha', W / 2, 800);
    c.fillStyle = '#525252'; c.font = font(500, 34); wrap(c, 'Nhớ tag @hocnoihocviet khi đăng Threads nhé.', W / 2, 880, W - 220, 46, 2);
    c.textAlign = 'left';
  });
  return out;
}
