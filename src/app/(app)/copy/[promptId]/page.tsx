import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { findPrompt, PROMPTS } from '@/content/prompts';
import { loadSample } from '@/content/samples/load';
import { GuidedFlow } from '@/features/task2/sample-copy/GuidedFlow';

export const metadata: Metadata = { title: 'Chép sample · hocnoihocviet' };

export function generateStaticParams() {
  return PROMPTS.map((p) => ({ promptId: p.id }));
}

export default async function Page({ params }: { params: Promise<{ promptId: string }> }) {
  const { promptId } = await params;
  if (!findPrompt(promptId)) notFound();
  return <GuidedFlow sample={await loadSample(promptId)} />;
}
