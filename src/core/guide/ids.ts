/** Every first-time guide. One id is shown by itself once per account ("?" in the header shows it again); an id stays the same for good, since it is what the server remembers. */
export const GUIDE_IDS = [
  // Luyện viết
  'library', 'mode', 'write', 'direction', 'chains', 'guided',
  // Phát triển ý, also the boxes of Thử thách
  'statements', 'drill', 'drill-note', 'drill-done',
  // Task 1
  'task1-library', 'task1-write', 'task1-chart',
  // Thử thách
  'challenge', 'challenge-go', 'challenge-next', 'challenge-write', 'challenge-share',
  // The rest
  'samples', 'copy', 'vocab', 'vocab-topic', 'docs', 'chat', 'history',
] as const;
export type GuideId = (typeof GUIDE_IDS)[number];
export const isGuideId = (x: unknown): x is GuideId => typeof x === 'string' && (GUIDE_IDS as readonly string[]).includes(x);
