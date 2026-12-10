/** What a student can say they find hard in IELTS writing: asked once at onboarding, shown on the profile preview. */
export const HARD = [
  { id: 'idea', label: 'Không biết lên ý gì' },
  { id: 'dev', label: 'Có ý nhưng triển khai chưa tới' },
  { id: 'write', label: 'Có ý nhưng không viết ra được thành bài' },
  { id: 'vocab', label: 'Thiếu từ vựng' },
  { id: 'gram', label: 'Hay sai ngữ pháp' },
  { id: 'flow', label: 'Bài rời rạc, thiếu liên kết' },
  { id: 'task', label: 'Chưa chắc mình hiểu đúng đề' },
] as const;
export const HARD_IDS: string[] = HARD.map((h) => h.id);
