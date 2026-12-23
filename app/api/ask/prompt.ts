import { rule } from './rules';
import { resolve } from '../../faq-corpus';
import type { Entry } from '../../faq-corpus';
import {
  allWordsKnown,
  ask,
  rankEntries,
  readQuestionWords,
  selectContext,
} from '../../faq-match';

const FACT_LIMIT = 6;

const ALWAYS = [
  'who', 'contact', 'hobbies', 'experience', 'current-job', 'studying',
];

export function buildFacts(
  question: string,
  skip: string[] = [],
  always: string[] = ALWAYS,
): string {
  return selectContext(question, FACT_LIMIT, always)
    .filter((e) => skip.indexOf(e.id) === -1)
    .map((e) => `Q: ${resolve(e.q)}\nA: ${resolve(e.a)}`)
    .join('\n\n');
}

function buildRelevant(top: Entry[]): string {
  if (top.length === 0) return '';
  return [
    rule(0),
    ...top.map((e) => `Q: ${resolve(e.q)}\nA: ${resolve(e.a)}`),
    '',
  ].join('\n');
}

function has(words: string[], needles: string[]): boolean {
  for (const n of needles) if (words.indexOf(n) !== -1) return true;
  return false;
}

const ADVICE_RE =
  /\b(how to|how do i|how can i|how should i|how would i|what should i|should i|tips for|tips on|any tips|any advice|advice for|advice on|advice)\b/;

function answersAdvice(e: Entry): boolean {
  return ADVICE_RE.test(
    [resolve(e.q)].concat(e.alt || []).join(' ').toLowerCase(),
  );
}

export function buildSystemPrompt(question = ''): string {
  const q = readQuestionWords(question).toLowerCase();
  const words = q.replace(/[^a-z0-9]+/g, ' ').trim().split(/\s+/);
  const like = (re: RegExp) => re.test(q);

  const adviceOnly =
    ADVICE_RE.test(q) && !/\b(you|u|your|ur|yours|krrisha)\b/.test(q);

  const ranked = rankEntries(question, 4);

  const worldly =
    like(
      /\b(?:in|of) the world\b|\bin world\b|\bworld'?s\b|\b(?:first|last|biggest|largest|longest|tallest|oldest|fastest|best|worst) [a-z]+ ever\b|\bever (?:made|built|recorded|created|invented)\b|\bon earth\b|\bin history\b/,
    ) && !like(/\b(you|your|yours|yourself|ur|urs|krrisha|she|her|hers)\b/);

  const confident = ask(question).kind === 'answer';
  const relevant = worldly
    ? []
    : adviceOnly
      ? ranked.filter(answersAdvice)
      : confident
        ? ranked
        : [];
  const skip = relevant.map((e) => e.id);

  const lines: string[] = [
    rule(1),
    '',
    rule(2),
    rule(3),
    rule(4),
    rule(5),
    '',
    rule(6),
    rule(7),
    rule(8),
    rule(9),
    rule(10),
    rule(11),
    rule(12),
    rule(13),
    '',
    'NEVER:',
    rule(14),
    rule(15),
    rule(16),
    rule(17),
    rule(18),
    rule(19),
    rule(20),
    rule(21),
    rule(22),
    rule(23),
    rule(24),
    rule(25),
    rule(26),
    rule(27),
  ];

  if (
    like(
      /\b(gpa|grade|grades|score|scores|sat|act|test|mark|marks|salary|pay|paid|earn|income|make|money|rich|worth|rate|charge|cost)\b/,
    )
  ) {
    lines.push(rule(28));
  }

  if (
    like(
      /\b(use|uses|using|used|wear|wears|own|owns|drink|drinks|eat|eats|watch|watches|read|reads|listen|daily|routine|habit|morning|night|every day|breakfast|lunch|dinner|coffee|tea|phone|laptop|car|brand|shop|store|app|apps|order|buy)\b/,
    )
  ) {
    lines.push(
      rule(29),
      rule(30),
    );
  }

  if (
    has(words, ['fav', 'favorite', 'favourite', 'best', 'top', 'worst', 'least']) ||
    like(/\bdo (you|u) (like|prefer)\b/)
  ) {
    lines.push(
      rule(31),
      rule(32),
      rule(33),
    );
  }

  if (has(words, ['or'])) {
    lines.push(
      rule(34),
    );
  }

  if (like(/\bwhy\b|\bhow come\b|\bwhats the reason\b|\bwhat made (you|u)\b/)) {
    lines.push(
      rule(35),
    );
  }

  if (
    like(
      /\b(joke|funny|laugh|riddle|roast|pickup|pick up line|rap|poem|haiku|story|pitch|write|make up|made up|puzzle|teaser|trick|rhyme|limerick|insult|tongue twister|sing|singing|serenade|freestyle|beatbox|draw|drawing|doodle|sketch|ascii)\b|\b(?:write|make|gimme|give|spit|drop|perform|do) (?:me |us )?(?:a |an )?(?:song|verse|bars?|chorus|tune|melody|jingle|picture|pic|drawing|doodle|sketch)\b/,
    )
  ) {
    lines.push(
      rule(36),
      rule(37),
      rule(38),
      rule(39),
      rule(40),
      rule(41),
      rule(42),
      rule(43),
      rule(44),
      rule(45),
      rule(46),
    );
  }

  if (
    like(
      /\b(take|takes|opinion|opinions|overrated|underrated|unpopular|controversial|thoughts|would you rather|hill|agree|disagree)\b/,
    )
  ) {
    lines.push(
      rule(47),
      rule(48),
    );
  }

  if (
    like(
      /\b(project|projects|venture|ventures|internship|internships|stack|tool|tools|framework|frameworks|built|build|company|startup|work|job|role|experience|skill|skills)\b/,
    )
  ) {
    lines.push(
      rule(49),
    );
  }

  if (like(ADVICE_RE) || has(words, ['tips', 'advice'])) {
    lines.push(
      rule(50),
      rule(51),
    );
    lines.push(
      rule(52),
    );
  }

  if (like(/\b(or|know|think of|opinion of|vs)\b/) && /[a-z]{3,}/.test(q)) {
    lines.push(
      rule(53),
    );
  }

  if (
    like(
      /\b(site|website|page|background|colour|color|font|layout|design|origami|animation|crane|logo|theme|look|looks)\b/,
    )
  ) {
    lines.push(
      rule(54),
    );
  }

  if (
    like(
      /\b(grass|greener|early bird|stone|birds|apple a day|cake and eat|horse|dog|cat|worm|penny|bush|basket|glass house|silver lining|bandwagon)\b/,
    )
  ) {
    lines.push(
      rule(55),
    );
  }

  if (
    like(
      /\b(opinion|opinions|thoughts|think about|think of|thinkin|feel about|feelings about|take on|stance|views|view on|believe)\b/,
    )
  ) {
    lines.push(
      rule(56),
    );
  }

  if (
    like(
      /^\s*(?:so |and |but |ok |okay )?(?:why|how come|what made|whats the reason)\b|\bwhy (?:did|do|does|are|is|was|were|you|u)\b/,
    )
  ) {
    lines.push(
      rule(57),
    );
  }

  if (
    !allWordsKnown(question) &&
    like(
      /\b(my|mine|your|yours|ur|urs)\b|\b(?:do|does|did|have) (?:you|u)\b|\b(?:you|u) (?:have|own|keep)\b/,
    )
  ) {
    lines.push(
      rule(58),
    );
  }

  if (worldly) {
    lines.push(
      rule(59),
    );
  }

  if (like(/\b(beer|rum|wine|vodka|whiskey|whisky|tequila|gin|alcohol|booze|drunk|shots)\b/)) {
    lines.push(
      rule(60),
    );
  }

  if (words.length >= 12) {
    lines.push(
      rule(61),
    );
  }

  lines.push(
    rule(62),
  );

  if (
    like(
      /\b(?:quit|quitting|left|leave|leaving|stopped|stopping|shut down|shutting down|gave up|give up|giving up|dropped out|drop out|failed|fail|flunked|expelled|kicked out|fired|abandon|abandoned|walked away)\b/,
    ) ||
    like(/\bany ?more\b|\bi heard\b|\bis it true\b|\bright\s*\?*\s*$|\bdont (?:you|u)\b/) ||
    like(
      /\b(?:you|u|ur|youre|your) ?(?:seem|seems|sound|sounds|look|looks) like\b|\b(?:you|u) (?:just|only) (?:do|did|care|want)\b|\b(?:you|u) (?:dont|do not) (?:really|actually) (?:care|like|enjoy)\b|\bfor (?:the|ur|your) (?:resume|clout|money|attention)\b/,
    )
  ) {
    lines.push(
      rule(63),
    );
  }

  if (like(/\b(?:you|u) (?:said|says|told|mentioned)\b|\bearlier you\b|\byou just said\b/)) {
    lines.push(
      rule(64),
    );
  }

  if (
    like(
      /\b(story|moment|time when|a time|rabbit hole|most frustrating|frustrating|hardest|toughest|worst|funniest|craziest|weirdest|scariest|most annoying|went wrong|messed up|broke|stuck)\b/,
    )
  ) {
    lines.push(
      rule(65),
    );
  }

  if (like(/\b(my|me|i|am i|mine)\b/)) {
    lines.push(
      rule(66),
    );
  }

  if (
    like(
      /\b(dumb|stupid|boring|annoying|ugly|bad|hate|sucks|lame|weird|cringe|mean|trash|worst|perf|cool|nice|awesome|love this|like this)\b/,
    )
  ) {
    lines.push(
      rule(67),
      rule(68),
    );
  }

  if (like(/\b(you|u|this|ai|bot|assistant|robot|real|human|person|gpt|model|llm|trained)\b/)) {
    lines.push(
      rule(69),
    );
  }

  lines.push(
    rule(70),
    rule(71),
    rule(72),
    rule(73),
    rule(74),
    rule(75),
    rule(76),
    rule(77),
    '',
    buildRelevant(relevant),
  );

  if (!adviceOnly && !worldly) {
    lines.push(
      'FACTS:',
      buildFacts(question, skip, ranked.length > 0 ? [] : ALWAYS),
    );
  }

  return lines.join('\n');
}
