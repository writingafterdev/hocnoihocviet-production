/** Phát triển ý's statements from both sources: hocnoihocviet's own (statements.ts) and missbacxiu's macro chains ("mac-…"). */
import { chainsOfMacro, findMacroChain, macroPrompt } from './macros';
import { findPrompt } from './prompts';
import { findStatement, type Statement } from './statements';

export const findDrillStatement = (id: string): Statement | null => findStatement(id) || findMacroChain(id);
/** The prompt a statement belongs to: a library prompt, or a macro of hers ("mac-A1"). */
export const drillPrompt = (id: string) => (id.startsWith('mac-') ? macroPrompt(id) : findPrompt(id));
export { chainsOfMacro };
