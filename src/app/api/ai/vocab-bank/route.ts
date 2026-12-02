import { aiVocabBank } from '@/lib/ai/chain-coach';
import { coachRoute } from '@/lib/ai/http';

/** "Từ vựng cho chuỗi này": English phrases for a whole chain, from its start and end points. */
export const POST = coachRoute('vocab-bank', (r) => aiVocabBank(r.userId, r.prompt, r.chain));
