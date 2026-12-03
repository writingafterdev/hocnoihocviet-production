import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { isVocabSkill, vocabCrumbs, vocabTopicLabel } from '@/features/vocab/nav';
import { VocabPage } from '@/features/vocab/VocabPage';

type Props = { params: Promise<{ path?: string[] }> };

const valid = (path: string[]) => {
  const [skill, topic, ...rest] = path;
  if (!path.length) return true;
  if (!isVocabSkill(skill) || rest.length) return false;
  return !topic || !!vocabTopicLabel(skill, topic);
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const path = (await params).path || [];
  const crumbs = vocabCrumbs('/vocab/' + path.join('/'));
  return { title: [...crumbs].reverse().map((c) => c.label).join(' · ') + ' · hocnoihocviet' };
}

/** Từ vựng's pages: /vocab, /vocab/task2 (its topics), /vocab/task2/education (a topic). An unknown path goes back to Từ vựng. */
export default async function Page({ params }: Props) {
  const path = (await params).path || [];
  if (!valid(path)) redirect('/vocab');
  const [skill, topic] = path;
  return <VocabPage skill={isVocabSkill(skill) ? skill : null} topic={topic || null} />;
}
