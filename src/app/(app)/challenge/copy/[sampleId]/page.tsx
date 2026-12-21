import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { loadSample } from '@/content/samples/load';
import { SAMPLE_IDS } from '@/content/samples';
import { ChallengeCopy } from '@/features/challenge/ChallengeCopy';

export const metadata: Metadata = { title: 'Chép sample · Thử thách · hocnoihocviet', robots: { index: false, follow: false } };

export function generateStaticParams() {
  return [...SAMPLE_IDS].map((sampleId) => ({ sampleId }));
}

export default async function Page({ params }: { params: Promise<{ sampleId: string }> }) {
  const { sampleId } = await params;
  const sample = await loadSample(sampleId);
  if (!sample) notFound();
  return <ChallengeCopy sample={sample} />;
}
