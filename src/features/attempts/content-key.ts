import type { Attempt } from '@/core/attempt/types';

/** What a student (or a paid AI answer) put into an attempt: it is saved whenever this changes. Leaving a field out means the header says "Đã lưu" and a reload loses it. The timer is left out on purpose. */
export const contentKey = (a: Attempt) => JSON.stringify([a.chains, a.checks, a.direction, a.stance, a.essay.bodies, a.essay.drafts, a.essay.review, a.essay.fixing, a.essay.fix, a.essay.guided, a.essay.mode, a.essay.notes, a.essay.better, a.essay.recap]);
