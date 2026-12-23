import { FALLBACK, resolve, currentYear } from '../../faq-corpus';
import type { Result } from '../../faq-match';

export function localText(r: Result): string {
  switch (r.kind) {
    case 'answer':
      return resolve(r.entry.a);
    case 'pending':
      return FALLBACK;
    case 'clarify':
      return 'what abt it..?';
    case 'greeting':
      return 'hii, ask me anything!';
    case 'smalltalk':
      return "pretty good honestly. what's up?";
    case 'working':
      return 'yes, ask anything!';
    case 'bothjobs':
      return r.drop
        ? "that's too tough, they all helped me learn & grow!"
        : r.negative
          ? 'loved both experiences!'
          : "can't choose!";
    case 'refuse':
      return "can't disclose, srry!";
    case 'birthmonth':
      return 'in july!';
    case 'nsfw':
      return '\u{1F440} ask me smth else!';
    case 'referent':
      return 'mean by wat..?';
    case 'aboutwhat':
      return 'wat abt wat...?';
    case 'thisorthat':
      return 'ooh i love these, hit me!';
    case 'visitor':
      return 'idk, u tell me!';
    case 'farewell':
      return 'bye, see you later!';
    case 'compliment':
      return r.hedged ? 'thank you, i guess!' : 'aww, thank you!!';
    case 'dispute':
      return r.mode === 'affirm'
        ? 'very much true :)'
        : r.mode === 'alltrue'
          ? 'nope, all true!'
          : "i don't think so \u{1F440}";
    case 'praise':
      return r.hedged ? 'alr, anything else!' : 'yayy, anything else!';
    case 'wrongyear':
      return `${currentYear()} actually, but thanks!`;
    case 'mean':
      return "that's not very nice :(";
    case 'disagree':
      return 'i disagree :(';
    default:
      return r.unknown ? 'hii, ask me anything!' : FALLBACK;
  }
}

export type LocalSource = 'matcher' | 'canned' | 'miss';

export function localSource(kind: Result['kind']): LocalSource {
  if (kind === 'answer') return 'matcher';
  if (kind === 'pending' || kind === 'none') return 'miss';
  return 'canned';
}

