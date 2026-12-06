/**
 * The words in an essay question that decide what it really asks: limits (all, only, mostly, regularly), comparisons
 * (more… than, outweigh, rather than) and what kind of action it is (entitled to, compulsory). Missing one means the
 * whole essay argues a slightly different question, so they are marked in the question box, each with a short note.
 * A prompt's own note ('Chữ "all fathers": …' in its reqs) wins over the general one.
 */
export interface KeyTerm { from: number; to: number; note: string }

const GENERAL: [RegExp, string][] = [
  [/\bentitled to\b/gi, 'Quyền được làm, không phải bắt buộc phải làm.'],
  [/\b(compulsory|mandatory)\b/gi, 'Bắt buộc với mọi người, khác với để mỗi người tự chọn.'],
  [/\b(all|every|everyone|everybody)\b/gi, 'Mọi người, không phải đa số: chỉ cần vài trường hợp ngoại lệ có thật là bạn đã có lý do để chỉ đồng ý một phần.'],
  [/(?<!not )\b(the only|only)\b/gi, 'Chỉ cần một cách hay lý do khác có thật là đủ để phản bác; chỉ bàn điều đề nêu là chưa trả lời.'],
  [/\b(the best|the most important|most important|the main)\b/gi, 'Phải so với các lựa chọn khác, không chỉ kể lợi ích của điều đề nêu.'],
  [/\b(mostly|mainly|largely|primarily)\b/gi, 'Chuyện tỉ lệ: không cần phủ nhận hẳn bên kia, chỉ cần xét điều này có chiếm phần lớn không.'],
  [/\b(always|never)\b/gi, 'Tuyệt đối: một trường hợp ngược lại là đủ để không đồng ý hoàn toàn.'],
  [/\b(more|less|better|worse)\b(?:\s+[\w-]+){0,3}?\s+than\b/gi, 'Đề so sánh hai bên: nói rõ bên nào hơn, và xét cả hai bên trên cùng một thước đo.'],
  [/\boutweighs?\b/gi, 'Đặt hai bên lên cân: nói vì sao bên này nặng hơn, không kể hai danh sách song song.'],
  [/\b(rather than|instead of)\b/gi, 'Đề đặt hai lựa chọn: xét cả hai, không chỉ bàn một bên.'],
  [/\b(regularly|too much|too many)\b/gi, 'Chữ chỉ mức độ: bài phải trả lời đúng mức đó, không phải chủ đề chung.'],
];

export function keyTerms(text: string, reqs: string[] = []): KeyTerm[] {
  const found: KeyTerm[] = [];
  const add = (from: number, to: number, note: string) => {
    if (!found.some((t) => from < t.to && t.from < to)) found.push({ from, to, note });
  };
  const lower = text.toLowerCase();
  // The prompt's own notes first: 'Chữ "the best way": cần so với các cách khác…'.
  for (const r of reqs) {
    const m = /^Chữ "([^"]+)":\s*(.+)$/.exec(r.trim());
    if (!m) continue;
    const at = lower.indexOf(m[1].toLowerCase());
    if (at >= 0) add(at, at + m[1].length, m[2].charAt(0).toUpperCase() + m[2].slice(1));
  }
  for (const [re, note] of GENERAL) {
    re.lastIndex = 0;
    for (let m = re.exec(text); m; m = re.exec(text)) add(m.index, m.index + m[0].length, note);
  }
  return found.sort((a, b) => a.from - b.from);
}
