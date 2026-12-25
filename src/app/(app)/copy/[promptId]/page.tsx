import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { findPrompt, PROMPTS } from '@/content/prompts';
import { loadSample } from '@/content/samples/load';
import { GuidedFlow } from '@/features/task2/sample-copy/GuidedFlow';

export async function generateMetadata({ params }: { params: Promise<{ promptId: string }> }): Promise<Metadata> {
  const p = findPrompt((await params).promptId);
  return { title: 'Chép sample · hocnoihocviet', ...(p && { description: `Chép bài mẫu IELTS Task 2 cho đề: ${p.text}`.slice(0, 160) }) };
}

export function generateStaticParams() {
  return PROMPTS.map((p) => ({ promptId: p.id }));
}

export default async function Page({ params }: { params: Promise<{ promptId: string }> }) {
  const { promptId } = await params;
  if (!findPrompt(promptId)) notFound();
  return <GuidedFlow sample={await loadSample(promptId)} />;
}
