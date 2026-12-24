import type { Metadata } from 'next';
import { mbxPrompts } from '@/content/missbacxiu';
import { DrillHistory, type IdeaRef } from '@/features/drill/DrillHistory';

export const metadata: Metadata = { title: 'Mạch ý đã chứng minh · hocnoihocviet' };

/** Nghĩ ý's prompts go along as text and macro only, so mạch ý done there show beside Phát triển ý's. /drills?s=<id> opens that card. */
export default async function Page({ searchParams }: { searchParams: Promise<{ s?: string | string[] }> }) {
  const { s } = await searchParams;
  const ideas: Record<string, IdeaRef> = Object.fromEntries(mbxPrompts().map((p) => [p.id, { text: p.text, macro: p.macro }]));
  return <DrillHistory ideas={ideas} openId={typeof s === 'string' ? s : undefined} />;
}
