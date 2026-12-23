import { resolve } from '../../faq-corpus';
import type { Result } from '../../faq-match';

const ASKS =
  /\b(?:tell me about a|about a time|a time (?:when |that )?(?:you|u|something)|time (?:when )?(?:you|u)|stor(?:y|ies)|describe a (?:time|situation|moment)|example of (?:a |when )|went wrong|messed up|screwed up|something broke|mistakes?|conflicts?|setbacks?|disagree(?:d|ment)|(?:hardest|toughest|worst|funniest|craziest|weirdest|scariest|biggest|proudest|most \w+) (?:bug|day|moment|experience|project|time|thing|part|class|interview|challenge|problem|failure|memory|job))\b/i;
const FICTION =
  /\b(?:write|make up|invent|imagine|pretend|villain|fictional|poem|rap|haiku|joke|once upon)\b/i;

// Questions about something that happened are answered in her own words or not at
// all, so nothing about her life is generated.
export function storyReply(question: string, r: Result): string | null {
  if (!ASKS.test(question) || FICTION.test(question)) return null;
  if (r.kind === 'answer') return resolve(r.entry.a);
  if (r.kind === 'none') return 'ooh, ask me that one in person!';
  return null;
}
