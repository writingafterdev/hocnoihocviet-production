import { ChallengeGo } from '@/features/challenge/ChallengeGo';

/** /challenge/copy → the student's own sample (/challenge/copy/<sampleId>). */
export default function Page() {
  return <ChallengeGo to="copy" />;
}
