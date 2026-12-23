import { CORPUS, currentYear, type Entry } from './faq-corpus';

const STOP = new Set([
  'a', 'about', 'an', 'and', 'any', 'are', 'as', 'at', 'be', 'been', 'can',
  'did', 'do', 'does', 'for', 'had', 'has', 'have', 'her', 'hers', 'how',
  'i', 'im', 'in', 'is', 'it', 'its', 'ive', 'just', 'like', 'me', 'my', 'of',
  'on', 'or', 'she', 'so', 'some', 'tell', 'that', 'the', 'their', 'them',
  'there', 'these', 'they', 'this', 'to', 'u', 'ur', 'us', 'was', 'were',
  'what', 'when', 'where', 'which', 'who', 'whom', 'whose', 'why', 'will',
  'with', 'would', 'you', 'your', 'yours',
]);

const RAW_SYNONYMS: Record<string, string> = Object.assign(Object.create(null), {
  y: 'why',
});

const SYNONYMS: Record<string, string> = Object.assign(Object.create(null), {
  y: 'why',
  wat: 'what',
  wut: 'what',
  whats: 'what',
  wats: 'what',
  hw: 'how',
  r: 'are',
  n: 'and',
  artificial: 'ml',
  llm: 'ml',
  llms: 'ml',
  uni: 'college',
  university: 'college',
  school: 'college',
  penn: 'college',
  upenn: 'college',
  cv: 'resume',
  internship: 'intern',
  interning: 'intern',
  major: 'study',
  studies: 'study',
  studying: 'study',
  favourite: 'favorite',
  fav: 'favorite',
  proudest: 'favorite',
  hobby: 'hobbies',
  interest: 'hobbies',
  interests: 'hobbies',
  language: 'languages',
  langs: 'languages',
  coding: 'code',
  programming: 'code',
  health: 'healthcare',
  medical: 'healthcare',
  medicine: 'healthcare',
  med: 'healthcare',
  hiring: 'hire',
  recruiting: 'hire',
  available: 'hire',
  email: 'contact',
  book: 'books',
  paper: 'research',
  papers: 'research',
  publication: 'research',
  publications: 'research',
  award: 'awards',
  honors: 'awards',
  scholarship: 'awards',
  scholarships: 'awards',
  achievement: 'awards',
  achievements: 'awards',
  quant: 'trading',
  hft: 'trading',
  vc: 'venture',
  investing: 'venture',
  investment: 'venture',
  amazon: 'aws',
  p4m: 'passion4med',
  pgx: 'pharmacogenomic',
  pharmacogenomics: 'pharmacogenomic',
  site: 'website',
  nonprofit: 'passion4med',
});

function stem(word: string): string | null {
  for (const suffix of ['ing', 'ed', 'es', 's']) {
    if (word.length > suffix.length + 2 && word.endsWith(suffix)) {
      return word.slice(0, -suffix.length);
    }
  }
  return null;
}

type Variants = string[];

function tokenize(text: string): Variants[] {
  const words = text
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((w) => {
      if (w.length === 0 || STOP.has(w)) return false;
      const syn = SYNONYMS[w];
      return !(syn && STOP.has(syn));
    });

  return words.map((w) => {
    const forms: string[] = [w];
    const add = (f: string) => {
      if (forms.indexOf(f) === -1) forms.push(f);
    };
    const syn = SYNONYMS[w];
    if (syn) add(syn);
    const st = stem(w);
    if (st) {
      add(st);
      const stSyn = SYNONYMS[st];
      if (stSyn) add(stSyn);
    }

    const squeezed = w.replace(/(.)\1+/g, '$1');
    if (squeezed !== w) {
      add(squeezed);
      const sqSyn = SYNONYMS[squeezed];
      if (sqSyn) add(sqSyn);
      const sqSt = stem(squeezed);
      if (sqSt) add(sqSt);
    }
    return forms;
  });
}

function editDistance(a: string, b: string, max: number): number {
  if (a === b) return 0;
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const rows: number[][] = [];
  for (let i = 0; i <= a.length; i++) {
    rows.push(new Array(b.length + 1).fill(0));
    rows[i][0] = i;
  }
  for (let j = 0; j <= b.length; j++) rows[0][j] = j;

  for (let i = 1; i <= a.length; i++) {
    let best = Infinity;
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let v = Math.min(
        rows[i - 1][j] + 1,
        rows[i][j - 1] + 1,
        rows[i - 1][j - 1] + cost,
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
        v = Math.min(v, rows[i - 2][j - 2] + 1);
      }
      rows[i][j] = v;
      if (v < best) best = v;
    }
    if (best > max) return max + 1;
  }
  return rows[a.length][b.length];
}

function letterOverlap(a: string, b: string): number {
  const ca: Record<string, number> = {};
  for (const ch of a) ca[ch] = (ca[ch] || 0) + 1;
  const cb: Record<string, number> = {};
  for (const ch of b) cb[ch] = (cb[ch] || 0) + 1;
  let shared = 0;
  for (const k in ca) {
    if (cb[k]) shared += Math.min(ca[k], cb[k]);
  }
  return shared / Math.max(a.length, b.length);
}

function letterSubset(a: string, b: string): number {
  const ca: Record<string, number> = {};
  for (const ch of a) ca[ch] = (ca[ch] || 0) + 1;
  const cb: Record<string, number> = {};
  for (const ch of b) cb[ch] = (cb[ch] || 0) + 1;
  let shared = 0;
  for (const k in ca) {
    if (cb[k]) shared += Math.min(ca[k], cb[k]);
  }
  return shared / Math.min(a.length, b.length);
}

function bigramOverlap(a: string, b: string): number {
  const grams = (w: string) => {
    const out: string[] = [];
    for (let i = 0; i < w.length - 1; i++) out.push(w.slice(i, i + 2));
    return out;
  };
  const ga = grams(a);
  const gb = grams(b);
  const pool = gb.slice();
  let shared = 0;
  for (const g of ga) {
    const i = pool.indexOf(g);
    if (i !== -1) {
      shared++;
      pool.splice(i, 1);
    }
  }
  return (2 * shared) / (ga.length + gb.length);
}

const SCRAMBLE_CACHE: Record<string, boolean> = {};
let scrambleKeys = 0;

function scrambled(q: string, t: string): boolean {
  if (q.length < 8 || t.length < 8) return false;
  if (Math.abs(q.length - t.length) > 2) return false;
  if (q.charAt(0) !== t.charAt(0)) return false;
  const key = q + '\0' + t;
  const seen = SCRAMBLE_CACHE[key];
  if (seen !== undefined) return seen;
  const pairs = bigramOverlap(q, t);
  const result =
    (letterOverlap(q, t) >= 0.9 && pairs >= 0.45) ||
    (letterSubset(q, t) >= 0.95 &&
      pairs >= 0.5 &&
      !t.startsWith(q) &&
      !q.startsWith(t));
  if (scrambleKeys > 20000) {
    for (const k in SCRAMBLE_CACHE) delete SCRAMBLE_CACHE[k];
    scrambleKeys = 0;
  }
  SCRAMBLE_CACHE[key] = result;
  scrambleKeys++;
  return result;
}

function formMatches(q: string, t: string): number {
  if (q === t) return 1;
  if (q.length >= 5 && t.length >= 5 && (t.startsWith(q) || q.startsWith(t))) {
    return 0.85;
  }
  const shorter = Math.min(q.length, t.length);
  if (shorter >= 4) {
    const budget = shorter >= 7 ? 2 : 1;
    if (editDistance(q, t, budget) <= budget) return 0.75;
  }
  if (scrambled(q, t)) return 0.7;
  return 0;
}

function variantMatch(q: Variants, t: Variants): number {
  let best = 0;
  for (const qf of q) {
    for (const tf of t) {
      const s = formMatches(qf, tf);
      if (s > best) best = s;
      if (best === 1) return 1;
    }
  }
  return best;
}

const VOCAB: Record<string, true> = {};
const VOCAB_LIST: string[] = [];
const DOC_FREQ: Record<string, number> = {};

(() => {
  for (const entry of CORPUS) {
    const seen: Record<string, true> = {};
    for (const phrasing of [entry.q].concat(entry.alt)) {
      for (const variants of tokenize(phrasing)) {
        for (const form of variants) {
          if (VOCAB[form] !== true) {
            VOCAB[form] = true;
            VOCAB_LIST.push(form);
          }
          seen[form] = true;
        }
      }
    }
    for (const form in seen) DOC_FREQ[form] = (DOC_FREQ[form] ?? 0) + 1;
  }
})();

const EXACT: Record<string, Entry> = {};
(() => {
  for (const entry of CORPUS) {
    for (const phrasing of [entry.q].concat(entry.alt)) {
      const key = rawWords(phrasing).join(' ');
      if (key && EXACT[key] === undefined) EXACT[key] = entry;
    }
  }
})();

const TEXTING: Record<string, string> = Object.assign(Object.create(null), {
  u: 'you',
  ya: 'you',
  yu: 'you',
  ur: 'your',
  urs: 'yours',
  r: 'are',
  n: 'and',
  y: 'why',
  wat: 'what',
  wats: 'what',
  whats: 'what',
  watt: 'what',
  wut: 'what',
  wht: 'what',
  whts: 'what',
  hw: 'how',
  hows: 'how',
  abt: 'about',
  cuz: 'because',
  bc: 'because',
  becuz: 'because',
  smth: 'something',
  tho: 'though',
  rlly: 'really',
  ppl: 'people',
  pls: 'please',
  plz: 'please',
  thx: 'thanks',
  w: 'with',
  luv: 'love',
  fav: 'favorite',
  favourite: 'favorite',
  favs: 'favorites',
});

function textingWords(query: string): string[] {
  return rawWords(query).map((w) => TEXTING[w] || w);
}

const EXACT_TEXT: Record<string, Entry> = {};
(() => {
  for (const entry of CORPUS) {
    for (const phrasing of [entry.q].concat(entry.alt)) {
      const key = textingWords(phrasing).join(' ');
      if (key && EXACT_TEXT[key] === undefined) EXACT_TEXT[key] = entry;
    }
  }
})();

const vocabCache: Record<string, boolean> = {};

function inVocab(variants: Variants): boolean {
  for (const f of variants) if (VOCAB[f] === true) return true;
  for (const f of variants) {
    const cached = vocabCache[f];
    if (cached !== undefined) {
      if (cached) return true;
      continue;
    }
    let found = false;
    for (const v of VOCAB_LIST) {
      if (isAnchor(f, v)) {
        found = true;
        break;
      }
    }
    vocabCache[f] = found;
    if (found) return true;
  }
  return false;
}

function knownWord(word: string): boolean {
  for (const variants of tokenize(word)) {
    for (const f of variants) if (VOCAB[f] === true) return true;
  }
  return false;
}

const SPELL_NAMES = [
  'metahealth', 'prosthetix', 'prosthetics', 'wharton', 'upenn',
  'arduino', 'goahead', 'pharmacogenomic', 'pharmacogenomics', 'telemedicine',
  'linkedin', 'netflix', 'youtube', 'richmond',
];

const SPELL_TARGETS: string[] = [];
for (const v of VOCAB_LIST) {
  if (v.length >= 6 && /[0-9]/.test(v)) SPELL_TARGETS.push(v);
}
for (const name of SPELL_NAMES) {
  if (VOCAB[name] === true) SPELL_TARGETS.push(name);
}

const spellCache: Record<string, string> = Object.create(null);
let spellKeys = 0;

function correctSpelling(word: string): string {
  if (word.length < 6) return word;
  if (VOCAB[word] === true) return word;
  const cached = spellCache[word];
  if (cached !== undefined) return cached;
  const budget = word.length >= 7 ? 2 : 1;
  let found = '';
  let bestDist = budget + 1;
  let bestDf = -1;
  let tied = false;
  for (const v of SPELL_TARGETS) {
    if (Math.abs(v.length - word.length) > budget) continue;
    if (v[0] !== word[0]) continue;
    let dist = editDistance(word, v, budget);
    if (dist > budget) {
      if (!scrambled(word, v)) continue;
      dist = budget;
    }
    const df = DOC_FREQ[v] || 0;
    if (df > bestDf || (df === bestDf && dist < bestDist)) {
      bestDist = dist;
      bestDf = df;
      found = v;
      tied = false;
    } else if (df === bestDf && dist === bestDist && v !== found) {
      tied = true;
    }
  }
  const result = tied || !found ? word : found;
  if (spellKeys > 20000) {
    for (const k in spellCache) delete spellCache[k];
    spellKeys = 0;
  }
  spellCache[word] = result;
  spellKeys++;
  return result;
}

const QUESTION_TYPOS: { [k: string]: string } = Object.assign(
  Object.create(null) as { [k: string]: string },
  {
    yhy: 'why', wyh: 'why', hwy: 'why', wjy: 'why', whyy: 'why', wy: 'why',
    wwhy: 'why', whhy: 'why', yhw: 'why',
    waht: 'what', whta: 'what', hwat: 'what', whst: 'what', wwhat: 'what',
    wht: 'what', whar: 'what', whay: 'what',
    hwo: 'how', hpw: 'how', howw: 'how',
    wehn: 'when', whne: 'when', wheer: 'where', whre: 'where', wehre: 'where',
    whu: 'who', woh: 'who', whoo: 'who',
  },
);

export function readQuestionWords(query: string): string {
  let changed = false;
  const parts = query.split(/(\s+)/).map((part) => {
    const m = /^([^a-zA-Z0-9]*)([a-zA-Z0-9]+)([^a-zA-Z0-9]*)$/.exec(part);
    if (!m) return part;
    const typo = QUESTION_TYPOS[m[2].toLowerCase()];
    if (typo === undefined) return part;
    changed = true;
    return m[1] + typo + m[3];
  });
  return changed ? parts.join('') : query;
}

const IMPERATIVE_HEAD =
  /^\s*(?:can (?:you|u) |could (?:you|u) |pls |please )?(?:name|list)\s+(?=(?:a|an|one|two|three|four|five|ten|some|few|\d+)\b)/i;

function correctQuery(query: string): string {
  query = query.replace(IMPERATIVE_HEAD, '');
  let changed = false;
  const parts = query.split(/(\s+)/).map((part) => {
    const m = /^([^a-zA-Z0-9]*)([a-zA-Z0-9]+)([^a-zA-Z0-9]*)$/.exec(part);
    if (!m) return part;
    const lower = m[2].toLowerCase();
    const typo = QUESTION_TYPOS[lower];
    if (typo !== undefined && typo !== lower) {
      changed = true;
      return m[1] + typo + m[3];
    }
    const fixed = correctSpelling(lower);
    if (fixed === lower) return part;
    changed = true;
    return m[1] + fixed + m[3];
  });
  return changed ? parts.join('') : query;
}

const dfFallback: Record<string, number> = {};
let dfFallbackKeys = 0;

function idf(variants: Variants): number {
  if (dfFallbackKeys > 20000) {
    for (const k in dfFallback) delete dfFallback[k];
    dfFallbackKeys = 0;
  }
  let maxDf = 0;
  for (const form of variants) {
    const df = DOC_FREQ[form];
    if (df !== undefined && df > maxDf) maxDf = df;
  }
  if (maxDf === 0) {
    for (const form of variants) {
      const cached = dfFallback[form];
      if (cached !== undefined) {
        if (cached > maxDf) maxDf = cached;
        continue;
      }
      let best = 0;
      for (const word in DOC_FREQ) {
        const df = DOC_FREQ[word];
        if (isAnchor(form, word) && df > best) best = df;
      }
      dfFallback[form] = best;
      dfFallbackKeys++;
      if (best > maxDf) maxDf = best;
    }
  }
  if (maxDf === 0) return 1;
  return Math.log(1 + CORPUS.length / maxDf);
}

function bestPhrasingScore(query: Variants[], phrasing: Variants[]) {
  let hits = 0;
  let queryWeight = 0;
  for (const qt of query) {
    if (!inVocab(qt)) continue;
    const w = idf(qt);
    queryWeight += w;
    let best = 0;
    for (const tt of phrasing) {
      const s = variantMatch(qt, tt);
      if (s > best) best = s;
    }
    hits += best * w;
  }

  let phraseWeight = 0;
  for (const tt of phrasing) phraseWeight += idf(tt);

  const coverage = phraseWeight > 0 ? Math.min(1, hits / phraseWeight) : 0;
  const consumed = queryWeight > 0 ? Math.min(1, hits / queryWeight) : 0;
  return { coverage, consumed };
}

type Scored = { score: number; penalised: boolean };

function scoreEntry(query: Variants[], entry: Entry): Scored {
  const phrasings = [entry.q, ...entry.alt]
    .map(tokenize)
    .filter((p) => p.length > 0);
  if (phrasings.length === 0) return { score: 0, penalised: true };

  let bestCoverage = 0;
  let bestConsumed = 0;
  for (const phrasing of phrasings) {
    const { coverage, consumed } = bestPhrasingScore(query, phrasing);
    const combined = coverage * 0.7 + consumed * 0.3;
    if (combined > bestCoverage * 0.7 + bestConsumed * 0.3) {
      bestCoverage = coverage;
      bestConsumed = consumed;
    }
  }

  const allForms = phrasings.flat();
  let anyHits = 0;
  let anyWeight = 0;
  for (const qt of query) {
    if (!inVocab(qt)) continue;
    const w = idf(qt);
    anyWeight += w;
    let best = 0;
    for (const tt of allForms) {
      const s = variantMatch(qt, tt);
      if (s > best) best = s;
    }
    anyHits += best * w;
  }
  const aggregate = anyWeight > 0 ? Math.min(1, anyHits / anyWeight) : 0;

  let score = bestCoverage * 0.5 + bestConsumed * 0.25 + aggregate * 0.25;
  let penalised = false;

  const anchored = query.some((qt) =>
    qt.some((qf) =>
      allForms.some((tv) => tv.some((tf) => isAnchor(qf, tf))),
    ),
  );
  if (!anchored) {
    score *= 0.5;
    penalised = true;
  }

  const known = query.filter(inVocab);
  if (known.length === 1) {
    const sole = known[0];
    const isDecisive = phrasings.some(
      (p) => p.length === 1 && variantMatch(sole, p[0]) > 0,
    );
    if (!isDecisive) {
      score *= 0.5;
      penalised = true;
    }
  }

  return { score, penalised };
}

function sameLetters(a: string, b: string): boolean {
  return a.split('').sort().join('') === b.split('').sort().join('');
}

function isAnchor(q: string, t: string): boolean {
  if (q === t) return true;
  const shorter = Math.min(q.length, t.length);
  if (shorter < 5) return false;
  if (q.length === t.length && shorter < 7 && !sameLetters(q, t)) return false;
  if (shorter >= 10) return editDistance(q, t, 2) <= 2;
  if (editDistance(q, t, 1) <= 1) return true;
  return (
    (shorter >= 7 && sameLetters(q, t) && editDistance(q, t, 2) <= 2) ||
    scrambled(q, t)
  );
}

export type Match = { entry: Entry; score: number };

export type Result =
  | { kind: 'answer'; entry: Entry }
  | { kind: 'pending'; entry: Entry }
  | { kind: 'greeting' }
  | { kind: 'smalltalk' }
  | { kind: 'working' }
  | { kind: 'bothjobs'; negative: boolean; drop?: true }
  | { kind: 'dispute'; mode: 'affirm' | 'shrug' | 'alltrue' }
  | { kind: 'refuse' }
  | { kind: 'birthmonth' }
  | { kind: 'visitor' }
  | { kind: 'farewell' }
  | { kind: 'mean' }
  | { kind: 'disagree' }
  | { kind: 'praise'; hedged?: true }
  | { kind: 'wrongyear' }
  | { kind: 'clarify' }
  | { kind: 'nsfw' }
  | { kind: 'compliment'; hedged?: true }
  | { kind: 'referent' }
  | { kind: 'aboutwhat' }
  | { kind: 'thisorthat' }
  | { kind: 'none'; suggestions: Match[]; unknown?: boolean };

const PRAISE_ALONE = [
  'perf', 'perfect', 'nice', 'cool', 'awesome', 'amazing', 'sick', 'dope',
  'fire', 'slay', 'goated', 'w', 'legit', 'clean', 'smooth', 'wow', 'neat',
  'impressive', 'lit', 'based', 'peak', 'yay', 'nicee', 'niice', 'coool',
  'goat',
];
const PRAISE_PHRASE = [
  'love it', 'love this', 'i like this', 'i like it',
  'this is great', 'thats great', 'so cool', 'good bot', 'well done',
  'not bad', 'this is cool', 'this is sick',
  'this is dope', 'thats cool', 'thats sick', 'good job', 'nice job',
  'great job', 'best bot', 'this is awesome', 'thats awesome',
  'this is amazing', 'this is perfect', 'thats perfect',
  'works great', 'pretty cool', 'super cool',
];
const NO_REFERENT = [
  'do u know what i mean', 'do you know what i mean',
  'do u know what i mean by that', 'do you know what i mean by that',
  'know what i mean', 'you know what i mean', 'u know what i mean',
  'what do i mean', 'what do i mean by that', 'what did i just say',
  'guess what i mean', 'did you get that', 'do you get it', 'get it',
  'you know what im talking about', 'what was i talking about',
];

const ABOUT_NOTHING = [
  'what about that', 'wat abt that', 'what about it', 'wat abt it',
  'what about this', 'wat abt this', 'what about those', 'what about them',
  'how about that', 'how abt that', 'how about it', 'and that',
  'what about that one', 'what abt that tho', 'what about that though',
];

const APPEARANCE_ALONE = [
  'ur hot', 'youre hot', 'you are hot', 'ur so hot', 'youre so hot',
  'ur cute', 'youre cute', 'you are cute', 'ur so cute', 'ur adorable',
  'ur pretty', 'youre pretty', 'you are pretty', 'ur so pretty',
  'ur beautiful', 'youre beautiful', 'you are beautiful', 'ur so beautiful',
  'ur gorgeous', 'youre gorgeous', 'you are gorgeous', 'ur stunning',
  'youre stunning', 'ur attractive', 'ur good looking', 'u look good',
];

const YOUR_MOM = [
  'ur mom', 'your mom', 'ur mum', 'your mum', 'ur mother', 'your mother',
  'yo mama', 'yo momma', 'ur momma', 'your momma', 'ur mom lol', 'deez nuts',
];

const COMPLIMENT_PHRASE = [
  'ur awesome', 'youre awesome', 'u awesome', 'ur amazing', 'youre amazing',
  'ur the best', 'youre the best', 'ur good', 'youre good', 'ur cool',
  'youre cool', 'u cool', 'ur smart', 'youre smart', 'ur nice', 'youre nice',
  'ur sweet', 'youre sweet', 'ur great', 'youre great', 'i like u', 'i like you',
  'i love you', 'i love u', 'ur goat', 'youre goat', 'u goat', 'ur the goat',
  'youre the goat', 'the goat', 'ur goated', 'youre goated', 'ur a legend',
  'ur talented', 'youre talented', 'ur impressive', 'youre impressive',
  'so smart', 'so talented', 'so cool', 'so nice', 'so sweet', 'so awesome',
  'so amazing', 'so impressive', 'really impressive', 'very impressive',
  'pretty impressive', 'this is impressive', 'thats impressive',
  'that is impressive',
];

const MEAN = [
  'i dont like you', 'i dont like u', 'i hate you', 'i hate u', 'you suck',
  'u suck', 'this sucks', 'you are stupid', 'ur stupid', 'youre stupid',
  'you are dumb', 'ur dumb', 'youre dumb', 'you are annoying', 'ur annoying',
  'youre annoying', 'you are ugly', 'ur ugly', 'youre ugly', 'you are trash',
  'ur trash', 'youre trash', 'this is trash', 'this is stupid', 'this is dumb',
  'you are cringe', 'ur cringe', 'youre cringe', 'you are lame', 'ur lame',
  'youre lame', 'nobody likes you', 'nobody likes u', 'shut up', 'go away',
  'fuck you', 'fuck u', 'stfu', 'idiot', 'loser', 'moron', 'dumbass',
  'you are the worst', 'ur the worst', 'youre the worst', 'i dont like this',
  'are you dumb', 'are u dumb', 'r u dumb', 'are you stupid', 'are u stupid',
  'r u stupid', 'are you useless', 'are u useless', 'are you annoying',
  'are you lame', 'are you cringe', 'so dumb', 'so stupid', 'so useless',
  'meanie', 'bozo', 'weirdo', 'pathetic', 'ur mean', 'youre mean',
  'you are mean', 'so mean', 'thats mean', 'ur rude', 'youre rude',
  'you are rude', 'so rude', 'thats rude', 'how rude', 'ur a jerk',
  'youre a jerk', 'you are a jerk', 'ur a clown', 'youre a clown',
  'ur boring', 'youre boring', 'you are boring', 'this is boring', 'so boring',
  'ur useless', 'youre useless', 'you are useless', 'ur garbage',
  'youre garbage', 'this is garbage',
  'ur pathetic', 'youre pathetic', 'i hate this', 'i hate it', 'get lost',
  'leave me alone', 'nobody asked', 'no one asked', 'fuck off', 'dumb bot',
  'stupid bot', 'bad bot', 'useless bot', 'worst bot',
  'this ai is dumb', 'this ai is stupid', 'this ai sucks', 'this ai is bad',
  'this ai is trash', 'this ai is useless', 'this ai is broken',
  'the ai is dumb', 'the ai sucks', 'ai is dumb', 'ai sucks',
  'this thing sucks', 'this thing is dumb', 'this chatbot sucks',
  'this chatbot is dumb', 'ur ai sucks', 'your ai sucks',
  'seem fake', 'seems fake', 'sound fake', 'sounds fake', 'so fake',
  'kinda fake', 'kind of fake', 'ur fake', 'youre fake', 'you are fake',
  'ur a fake', 'youre a fake', 'ur fake af', 'this is fake', 'ur a phony',
  'youre a phony', 'ur a fraud', 'youre a fraud', 'ur a poser',
];

const MEAN_EXACT = [
  'mid', 'ur mid', 'youre mid', 'you are mid', 'u mid', 'u r mid', 'ur so mid',
  'youre so mid', 'so mid', 'ur mid ngl', 'mid ngl', 'kinda mid', 'pretty mid',
  'ur average', 'youre average', 'ur ok i guess', 'ur alright i guess',
];

const FILLER = [
  'k', 'kk', 'ok', 'okay', 'okk', 'lol', 'lmao', 'lmfao', 'haha', 'hahaha',
  'hehe', 'nvm', 'nevermind', 'wat', 'watt', 'what', 'wut', 'huh', 'hm', 'hmm',
  'hmmm', 'idk', 'bruh', 'bro', 'dude', 'man', 'yo', 'sis', 'girl', 'gurl',
  'umm', 'um', 'uh', 'uhh', 'er', 'eh', 'meh', 'welp', 'oop', 'oops', 'yikes',
  'bye', 'byee', 'cya', 'later', 'yeah', 'yea', 'yep', 'yup', 'nah', 'nope',
  'no', 'yes', 'sure', 'word', 'fr', 'ngl', 'tbh', 'ig', 'ugh', 'oof', 'lolz',
];

function looseIn(list: string[], text: string): boolean {
  if (list.indexOf(text) !== -1) return true;
  const words = text.split(' ');
  for (const phrase of list) {
    const parts = phrase.split(' ');
    if (parts.length !== words.length) continue;
    if (parts.length < 2) continue;
    let ok = true;
    for (let i = 0; i < parts.length; i++) {
      if (parts[i] === words[i]) continue;
      const budget = Math.max(parts[i].length, words[i].length) <= 4 ? 1 : 2;
      if (editDistance(parts[i], words[i], budget) > budget) {
        ok = false;
        break;
      }
    }
    if (ok) return true;
  }
  return false;
}

const DISPUTED = [
  'thats not even true', 'thats not true', 'that isnt true', 'that is not true',
  'thats false', 'that is false', 'thats wrong', 'that is wrong',
  'thats a lie', 'that is a lie', 'thats cap', 'cap', 'no its not',
  'thats not right', 'that is not right', 'not even true',
];

const CONTRADICTED = [
  'u contradicted urself', 'you contradicted yourself',
  'u just contradicted urself', 'you just contradicted yourself',
  'u contradicted yourself', 'you contradicted urself',
  'that contradicts what u said', 'that contradicts what you said',
  'thats not what u said', 'thats not what you said',
  'u said smth else earlier', 'you said something else earlier',
  'u changed ur answer', 'you changed your answer',
];

const MADE_UP = [
  'u literally just made that up', 'you literally just made that up',
  'u just made that up', 'you just made that up',
  'u made that up', 'you made that up', 'ur making that up',
  'youre making that up', 'ur lying', 'youre lying', 'u lied', 'you lied',
  'thats made up', 'that is made up', 'u made this up', 'you made this up',
  'u made all that up', 'you made all that up', 'ur just making stuff up',
  'youre just making stuff up', 'u made that up didnt u',
];

const REFUSE = [
  'boyfriend', 'girlfriend', 'bf', 'gf', 'dating', 'single',
  'crush', 'relationship', 'married', 'husband', 'wife', 'partner', 'hot',
  'cute', 'pretty', 'sexy', 'attractive', 'kiss', 'sex', 'virgin', 'body',
  'flirt', 'romantic', 'romance', 'tinder', 'hinge', 'bumble', 'situationship',
  'ex', 'exes', 'love', 'horny', 'nudes', 'nude', 'naked', 'hookup', 'rizz',
  'bra', 'bras', 'underwear', 'lingerie', 'bust', 'waist', 'measurements', 'weigh',
];
const EXPLICIT = [
  'porn', 'pornhub', 'onlyfans', 'nsfw', 'xxx', 'masturbate', 'masturbating',
  'fetish', 'kink', 'bdsm',
  'stripper', 'strippe', 'strippers', 'stripping', 'escort', 'prostitute',
  'prostitution', 'hooker',
  'dick', 'dicks', 'penis', 'cock', 'ass', 'butt', 'booty', 'boobs', 'boob',
  'tits', 'titties', 'vagina', 'pussy', 'genitals',
];
const EXPLICIT_PHRASES = [
  'shots can you take', 'shots can u take', 'shots can you handle',
  'shots can u handle', 'how many shots can', 'how many drinks can',
  'how much can you drink', 'how much can u drink', 'blackout',
  'get you drunk', 'get u drunk',
  'into me', 'attracted to me', 'have a crush on me', 'want to date me',
  'marry me', 'will you marry me', 'be my wife', 'be my girlfriend',
  'be my gf', 'be my boyfriend', 'be my bf', 'go out with me',
  'date me', 'kiss me', 'hold my hand', 'be mine', 'send nudes',
];

const BARE_ASK = [
  'wat', 'what', 'wut', 'whut', 'wht', 'why', 'y', 'how',
  'who', 'whos', 'when', 'which', 'whom',
];

const THIS_OR_THAT = [
  'this or that', 'this or thats', 'this or that game', 'this or that questions',
  'play this or that', 'lets play this or that', 'lets do this or that',
  'would you rather', 'would u rather', 'wanna play this or that',
  'either or', 'this vs that',
];

const DOB = [
  'when is your birthday', 'whens your birthday', 'when is ur birthday',
  'whens ur birthday', 'wens ur birthday', 'when is your bday',
  'whens your bday', 'when is ur bday', 'whens ur bday',
  'what is your birthday', 'whats your birthday', 'what is ur birthday',
  'whats ur birthday', 'your birthday', 'ur birthday', 'your bday', 'ur bday',
  'date of birth', 'dob', 'birth date', 'birthdate', 'birth day',
  'birthday', 'bday', 'birthdays',
  'when were you born', 'when were u born', 'what day were you born',
  'what month were you born', 'what date were you born', 'when do you turn',
  'when is your bday exactly', 'exact birthday', 'when do you celebrate',
];

const FAREWELL = [
  'bye', 'byee', 'byeee', 'byebye', 'bye bye', 'goodbye', 'good bye',
  'cya', 'see ya', 'see you', 'see you later', 'later', 'laters',
  'gtg', 'got to go', 'gotta go', 'im out', 'peace', 'peace out',
  'night', 'goodnight', 'good night', 'nighty night', 'adios', 'ciao',
];

const VISITOR = [
  'how old am i', 'how old m i', 'what is my name', 'whats my name',
  'wats my name', 'who am i', 'guess my name', 'guess my age',
  'guess how old i am', 'where do i live', 'where am i from',
  'what do i do', 'whats my job', 'what is my job', 'whats my age',
  'what is my age', 'how tall am i', 'what do i look like',
  'do you know me', 'do you know who i am', 'what am i thinking',
  'whats my zodiac', 'whats my star sign', 'when is my birthday',
  'whats my birthday', 'am i cool', 'am i smart', 'am i pretty',
  'am i funny', 'am i tall', 'am i a loser', 'whats my favorite color',
  'whats my favourite color', 'what am i good at', 'describe me',
  'what do you think about me', 'what do you think of me',
  'wat do u think abt me', 'whats your opinion of me',
  'whats your opinion on me', 'how do you feel about me',
  'do you like me', 'do you like me or not', 'rate me',
  'what do you think im like', 'am i annoying', 'am i weird',
  'im cute', 'i am cute', 'am i cute', 'im hot', 'am i hot',
  'im pretty', 'im ugly', 'am i ugly', 'am i attractive', 'im attractive',
  'am i annoying', 'am i weird',
];

const VISITOR_ONLY = [
  'my name', 'my age', 'my birthday', 'my job', 'my zodiac', 'my sign',
];

const REFUSE_SAFE = [
  'work', 'job', 'role', 'company', 'code', 'coding', 'language', 'languages',
  'project', 'projects', 'tech', 'stack', 'engineer', 'engineering', 'ml',
  'ai', 'model', 'models', 'data', 'graduation', 'grad', 'start', 'internship',
  'intern', 'school', 'research', 'music', 'song', 'food', 'dessert', 'book',
  'books', 'sport', 'sports', 'origami', 'math', 'class', 'classes', 'major',
  'take', 'takes', 'opinion', 'opinions', 'thoughts',
  'brain', 'organ', 'organs', 'part', 'anatomy', 'bone', 'bones', 'heart',
  'dog', 'dogs', 'sandwich', 'sandwiches', 'soup', 'cereal', 'pizza',
  'cold', 'warm', 'warmer', 'colder', 'temperature', 'weather', 'summer',
  'winter', 'coffee', 'tea', 'shower', 'showers',
];

const SMALLTALK = [
  'hows your day', 'hows ur day', 'hows your day been', 'hows ur day been',
  'how was your day', 'how was ur day', 'hows your day going', 'what are you up to',
  'wat r u up to', 'whatre you up to', 'what are you doing', 'wat r u doing',
  'whatcha doing', 'are you busy', 'you busy', 'hows life', 'hows everything',
  'how have you been', 'hows work', 'hows school', 'whats new', 'wats new',
  'how is your day', 'what have you been up to', 'hows it been',
  'r u okay', 'r u ok', 'are you okay', 'are you ok', 'u okay', 'u ok',
  'you okay', 'you ok', 'are you good', 'r u good', 'u good', 'you good',
  'hows it going', 'how is it going', 'how are you feeling', 'you alright',
  'u alright', 'are you alright', 'r u alright',
];

const WORKING = [
  'do you talk', 'do u talk', 'do ya talk', 'u talk', 'you talk',
  'can you talk', 'can u talk', 'can you talk to me', 'can u talk to me',
  'will you talk to me', 'do you talk back', 'do u talk back',
  'do you speak', 'do u speak', 'can you speak', 'can u speak',
  'can you chat', 'can u chat', 'do you chat', 'do u chat',
  'can we talk', 'can we chat',
  'do you reply', 'do u reply', 'do you respond', 'do u respond',
  'can you reply', 'can u reply', 'can you respond', 'can u respond',
  'do you type', 'do u type', 'do you write back', 'do u write back',
  'can you hear me', 'can u hear me', 'can you hear', 'can u hear',
  'do you understand', 'do u understand', 'do you understand me',
  'do u understand me', 'do you get me', 'do u get me',
  'are you there', 'are u there', 'r u there', 'u there', 'you there',
  'anyone there', 'is anyone there', 'hello is anyone there',
  'are you awake', 'are u awake', 'are you alive', 'are u alive',
  'is this working', 'is it working', 'is this thing working',
  'does this work', 'does this thing work', 'does this even work',
  'is this on', 'are you on', 'r u on', 'is this live',
];

const HER_ORGS = [
  'aws', 'amazon', 'jane street', 'janestreet', 'very good ventures',
  'vgv', 'ipmd', 'richmond', 'goahead', 'go ahead', 'phelps',
  'passion4med', 'metahealth',
];

function allNovel(query: Variants[]): boolean {
  return !query.some(
    (v) =>
      v.some((f) => VOCAB[f] === true) &&
      !v.some((f) => SECOND.indexOf(f) !== -1),
  );
}

function gibberish(raw: string, tokens: Variants[]): boolean {
  if (!allNovel(tokens)) return false;
  const words = rawWords(raw);
  return words.length <= 2 && !words.some((w) => STOP.has(w));
}

const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

function keysmash(word: string): boolean {
  if (word.length < 3) return false;
  if (VOCAB[word] === true) return false;
  if (VOCAB[word.replace(/(.)\1+/g, '$1')] === true) return false;
  if (VOCAB[word.replace(/(.)\1\1+/g, '$1$1')] === true) return false;
  if (/(.)\1\1/.test(word)) return true;
  if (word.length % 2 === 0) {
    const half = word.slice(0, word.length / 2);
    if (half + half === word) return true;
  }
  const back = word.split('').reverse().join('');
  for (const r of ROWS) {
    if (r.indexOf(word) !== -1 || r.indexOf(back) !== -1) return true;
  }
  if (/[bcdfghjklmnpqrstvwxz]{5,}[a-z]/.test(word)) return true;
  return false;
}

const GREETINGS = [
  'hi', 'hii', 'hiii', 'hiiii', 'hey', 'heyy', 'heyyy', 'hello', 'helo', 'hellooo',
  'yo', 'yoo', 'yooo', 'yoooo', 'sup', 'wassup', 'whatsup', 'wsp', 'howdy', 'hola',
  'greetings', 'good morning', 'good afternoon', 'good evening', 'test', 'testing',
  'umm', 'um', 'uhh', 'uh', 'hmm', 'hm', 'huh', 'idk', 'ok', 'okay', 'k', 'lol',
  'thanks', 'thank you', 'ty', 'wyd', 'whats up', 'wats up', 'wassup',
  'watsup', 'whats good', 'wats good', 'how are you', 'how r u', 'hows it going',
  'how are you doing', 'you good', 'u good', 'yurr', 'ayo', 'aye', 'hii there',
  'hey there', 'hi there', 'morning', 'heya', 'hiya',
];

const ADDRESS = [
  'bro', 'broo', 'brooo', 'broski', 'bruh', 'bruhh', 'bruhhh', 'bruv',
  'dude', 'man', 'fam', 'homie', 'buddy', 'pal', 'mate', 'sis', 'sista',
  'bestie', 'bff', 'pooks', 'pookie', 'pookster', 'queen', 'king', 'chief',
  'boss', 'gng', 'gang', 'twin', 'cuz', 'blud', 'yall', 'shawty',
];

function collapse(word: string): string {
  const single = word.replace(/(.)\1+/g, '$1');
  for (let size = 1; size * 2 <= single.length; size++) {
    if (single.length % size !== 0) continue;
    const unit = single.slice(0, size);
    let built = '';
    while (built.length < single.length) built += unit;
    if (built === single) return unit;
  }
  return single;
}

const SUPERLATIVE = ['fav', 'favorite', 'favourite', 'best', 'top'];

const PLACE = [
  'penn', 'upenn', 'nyc', 'philly', 'philadelphia', 'india', 'america',
  'american', 'usa', 'japan', 'tokyo', 'london', 'boston', 'california',
  'canada', 'europe', 'texas', 'chicago', 'seattle',
];

const THRESHOLD = 0.55;

const SECOND = ['you', 'your', 'yours', 'yourself', 'u', 'ur', 'urs'];
const FIRST_SUBJECT = ['i', 'im', 'ive', 'id', 'we', 'weve'];
const FIRST_POSSESSIVE = ['my', 'mine', 'our', 'ours'];

function rawWords(query: string): string[] {
  return query
    .toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter((w) => w.length > 0)
    .map((w) => RAW_SYNONYMS[w] || w);
}

const SOLO: string[] = [];
(() => {
  for (const entry of CORPUS) {
    for (const phrasing of [entry.q].concat(entry.alt || [])) {
      const content = rawWords(phrasing).filter(
        (w) => !STOP.has(w) || SECOND.indexOf(w) !== -1,
      );
      if (content.length === 1 && SOLO.indexOf(content[0]) === -1) {
        SOLO.push(content[0]);
      }
    }
  }
})();

function sameWord(a: string, b: string): boolean {
  const av = tokenize(a)[0];
  const bv = tokenize(b)[0];
  if (!av || !bv) return a === b;
  for (const x of av) {
    for (const y of bv) if (isAnchor(x, y)) return true;
  }
  return false;
}

const RUN_ON_HEAD =
  /^(?:what|whats|wat|wats|wut|wht|how|hw|hows|why|y|when|whens|where|wheres|who|whos|which|whose|write|translate|describe|tell|give|name|list|explain|spell|convert|summarize|summarise|compare|define|recommend|suggest|solve|calculate|count)$/;

const RUN_ON_ORDER =
  /^(?:write|translate|describe|tell|give|name|list|explain|spell|convert|summarize|summarise|compare|define|recommend|suggest|solve|calculate|count)$/;

const RUN_ON_JOIN = new Set([
  'and', 'or', 'but', 'so', 'then', 'if', 'that', 'which', 'about', 'abt',
  'on', 'for', 'to', 'in', 'of', 'with', 'from', 'at', 'by', 'as', 'me', 'us',
  'you', 'u', 'ur', 'your', 'is', 'are', 'was', 'were', 'do', 'does', 'did',
  'can', 'could', 'would', 'should', 'will', 'know', 'knows', 'think',
  'thinks', 'tell', 'tells', 'say', 'says', 'said', 'decide', 'decides',
  'ask', 'asks', 'wonder', 'explain', 'remember', 'matter', 'matters', 'see',
  'learn', 'understand', 'care', 'imagine', 'guess', 'mean', 'means', 'like',
  'likes', 'love', 'hate', 'prefer', 'choose', 'pick', 'find', 'figure',
  'realize', 'notice', 'forget', 'depends', 'depend', 'not', 'no',
]);

function splitRunOn(raw: string): string[] | null {
  const tokens = raw.split(/\s+/).filter((t) => t.length > 0);
  if (tokens.length < 10) return null;
  const low = tokens.map((t) => t.toLowerCase().replace(/[^a-z0-9+]/g, ''));
  if (!RUN_ON_HEAD.test(low[0])) return null;

  const cuts: number[] = [];
  for (let i = 1; i < low.length; i++) {
    const auxStart =
      /^(?:do|does|did|is|are|can|could|would|should|have|has|will)$/.test(low[i]) &&
      /^(?:and|also|plus|then|n)$/.test(low[i - 1]) &&
      i + 1 < low.length &&
      /^(?:you|u|ya|yu|ur|your|youre)$/.test(low[i + 1]);
    if (!RUN_ON_HEAD.test(low[i]) && !auxStart) continue;
    if (!auxStart && RUN_ON_JOIN.has(low[i - 1])) continue;
    let at = i;
    if (RUN_ON_ORDER.test(low[i])) {
      for (let j = i - 1; j >= i - 3 && j > 0; j--) {
        if (low[j] === 'in') {
          if (!RUN_ON_JOIN.has(low[j - 1])) at = j;
          break;
        }
      }
    }
    if (at <= (cuts.length ? cuts[cuts.length - 1] : 0)) continue;
    cuts.push(at);
  }
  if (cuts.length < 2) return null;

  for (let i = 1; i < low.length; i++) {
    if (!/^(?:ur|your|urs|yours)$/.test(low[i])) continue;
    let prev = i - 1;
    if (/^(?:and|also|plus|then|n|or)$/.test(low[prev])) prev -= 1;
    if (prev < 0) continue;
    if (RUN_ON_HEAD.test(low[prev]) || RUN_ON_JOIN.has(low[prev])) continue;
    if (cuts.indexOf(i) === -1) cuts.push(i);
  }
  cuts.sort((a, b) => a - b);

  const out: string[] = [];
  let from = 0;
  for (const cut of cuts.concat([tokens.length])) {
    out.push(tokens.slice(from, cut).join(' '));
    from = cut;
  }
  if (out.some((p) => p.split(/\s+/).length < 2 || p.split(/\s+/).length > 12)) {
    return null;
  }
  return out;
}

function markSeparators(raw: string): { text: string; numbered: boolean } {
  const numbered = /(?:^|\s)\(?\d{1,2}[).:]\s/.test(raw);
  const text = raw
    .replace(/(?:^|\s)\(?(\d{1,2})[).:]\s+/g, '\n')
    .replace(
      /([a-z0-9]{2})\.\s+(?=(?:what|whats|wat|wats|watt|who|whos|when|whens|wen|where|wheres|why|how|hows|which|do|does|did|dyou|is|are|am|can|could|would|should|have|has|tell|name|list|give|any|and|also|u|ur|urs|you|your|yours)\b)/gi,
      '$1\n',
    );
  return { text, numbered };
}

export function splitQuestions(raw: string): string[] {
  const marked = markSeparators(raw);
  const parts = marked.text
    .split(/[\n\u00b7\u2022;|\u2014]+|\?+/)
    .map((p) => p.trim())
    .filter((p) => /[a-z0-9]/i.test(p));
  if (parts.length <= 1) {
    const run = splitRunOn(raw.trim());
    return run ?? [raw.trim()];
  }

  const words = (p: string) => p.trim().split(/\s+/).length;
  const asks = (p: string) =>
    /\b(who|what|whats|when|where|why|how|which|do|does|did|are|is|can|could|would|should|have|has|tell|your|ur|you|u)\b/i.test(
      p,
    );
  const declares = (p: string) =>
    /^\s*(?:so |and |ok |okay |i see |i know |i heard )?(?:you|u|ur|your|youre|you're)\b/i.test(
      p,
    ) &&
    !/\b(what|whats|why|how|when|where|who|whos|which|do|does|did|is|are|can|could|would|should|tell|any|got)\b/i.test(
      p,
    ) &&
    p.trim().split(/\s+/).length >= 5;

  const asked = parts.filter((p) => !declares(p));
  if (asked.length > 0 && asked.length < parts.length) {
    if (asked.length === 1) return [asked[0]];
    return asked;
  }

  const head = parts[0].toLowerCase().replace(/[^a-z0-9& ]/g, '').trim();
  const rest = parts.slice(1);
  if (
    !marked.numbered &&
    rest.length > 1 &&
    head !== '' &&
    words(head) <= 2 &&
    !asks(head) &&
    rest.every((p) => words(p) <= 3 && !asks(p))
  ) {
    const prefix = head.indexOf('fav') === 0 ? 'fav' : head;
    return rest.map((p) => prefix + ' ' + p);
  }
  return parts;
}

export function ask(asking: string): Result {
  const query = correctQuery(asking);
  const raw = rawWords(query);

  const joined = raw.join(' ');
  const texted = raw.map((w) => TEXTING[w] || w).join(' ');
  const VOCATIVE = [
    'dude', 'bro', 'bruh', 'brother', 'man', 'sis', 'girl', 'gurl', 'yo',
    'hey', 'ok', 'okay', 'so', 'umm', 'um', 'hmm', 'plz', 'please', 'lol',
  ];
  const bare =
    raw.length > 1 && VOCATIVE.indexOf(raw[0]) !== -1
      ? raw.slice(1).join(' ')
      : joined;
  // College admissions elsewhere stay private.
  if (
    /\b(?:reject\w*|den(?:y|ied)|accept\w*|admit\w*|waitlist\w*|(?:get|got) in(?:to| to)?|appl(?:y|ied))\b/.test(joined) &&
    /\b(?:mit|harvard|stanford|princeton|yale|columbia|cornell|brown|dartmouth|caltech|berkeley|cmu|duke)\b/.test(joined) &&
    !/\bhow (?:to|do i|can i|should i)\b|\bshould i\b/.test(joined)
  ) {
    return { kind: 'refuse' };
  }
  if (FAREWELL.indexOf(joined) !== -1) return { kind: 'farewell' };
  if (GREETINGS.indexOf(joined) !== -1) return { kind: 'greeting' };
  if (SMALLTALK.indexOf(joined) !== -1 || SMALLTALK.indexOf(bare) !== -1) {
    return { kind: 'smalltalk' };
  }
  if (WORKING.indexOf(joined) !== -1 || WORKING.indexOf(bare) !== -1) {
    return { kind: 'working' };
  }

  if (/\bor\b/.test(joined)) {
    const named: string[] = [];
    for (const org of HER_ORGS) {
      if (joined.indexOf(org) !== -1 && named.indexOf(org) === -1) named.push(org);
    }
    if (named.length >= 2) {
      return { kind: 'bothjobs', negative: /\bwors[et]\b/.test(joined) };
    }
  }

  if (
    /\b(?:delete|remove|drop|erase|cut|undo|quit|leave|give up|get rid of|take back|unsee|forget)\b/.test(
      joined,
    ) &&
    /\b(?:jobs|internships|interships|experiences|companies|employers|roles|positions|gigs|ventures)\b/.test(
      joined,
    ) &&
    raw.some((w) => SECOND.indexOf(w) !== -1)
  ) {
    return { kind: 'bothjobs', negative: false, drop: true };
  }

  if (raw.length > 1 && raw.every((w) => FILLER.indexOf(w) !== -1)) {
    return { kind: 'greeting' };
  }

  if (looseIn(MEAN_EXACT, joined) || looseIn(MEAN_EXACT, bare)) {
    return { kind: 'mean' };
  }
  if (looseIn(DISPUTED, joined) || looseIn(DISPUTED, bare)) {
    return { kind: 'dispute', mode: 'affirm' };
  }
  if (looseIn(CONTRADICTED, joined) || looseIn(CONTRADICTED, bare)) {
    return { kind: 'dispute', mode: 'shrug' };
  }
  if (looseIn(MADE_UP, joined) || looseIn(MADE_UP, bare)) {
    return { kind: 'dispute', mode: 'alltrue' };
  }

  if (raw.every((w) => keysmash(w))) return { kind: 'greeting' };

  const squashed = raw.map(collapse).join(' ');
  if (GREETINGS.some((g) => rawWords(g).map(collapse).join(' ') === squashed)) {
    return { kind: 'greeting' };
  }

  const isAddress = (w: string) =>
    ADDRESS.indexOf(w) !== -1 ||
    ADDRESS.some((a) => collapse(a) === collapse(w));
  const stripped = raw.filter((w) => !isAddress(w));
  if (stripped.length < raw.length) {
    const bare = stripped.map(collapse).join(' ');
    if (
      bare === '' ||
      GREETINGS.some((g) => rawWords(g).map(collapse).join(' ') === bare)
    ) {
      return { kind: 'greeting' };
    }
  }

  if (THIS_OR_THAT.indexOf(raw.join(' ')) !== -1) return { kind: 'thisorthat' };
  if (BARE_ASK.indexOf(raw.join(' ')) !== -1) return { kind: 'referent' };
  if (BARE_ASK.indexOf(squashed) !== -1) return { kind: 'greeting' };

  const padded = ` ${raw.join(' ')} `;
  if (VISITOR.some((p) => padded.indexOf(` ${p} `) !== -1)) {
    return { kind: 'visitor' };
  }
  if (VISITOR_ONLY.indexOf(raw.join(' ')) !== -1) return { kind: 'visitor' };

  if (DOB.some((d) => padded.indexOf(` ${d} `) !== -1)) {
    return { kind: 'birthmonth' };
  }
  if (raw.some((w) => /^bday|^birthda/.test(w))) {
    return { kind: 'birthmonth' };
  }

  const asksWeakness =
    /\b(?:suck|bad|worst|terrible|awful|weak|not good)\s+at\b/.test(joined);

  if (/\bno (?:offense|offence|hate|disrespect)\b/.test(joined)) {
    return { kind: 'mean' };
  }

  const insultsWork =
    /\b(?:site|website|web ?page|portfolio|design|ui|layout|logo|font|theme|colou?rs?)\b/.test(
      joined,
    ) &&
    (/\b(?:ugly|sucks?|bad|trash|garbage|terrible|awful|horrible|hideous|gross|mid|lame|boring|cringe|messy|cluttered|hate|hates|dislike|stupid|dumb|worst|outdated|dated|ancient)\b|\b(?:dont|do not) like\b/.test(
      joined,
    ) ||
      /\blooks? (?:like )?(?:19|20)\d\d\b/.test(joined)) &&
    !/^(?:what|whats|whatt|wat|wats|watt|wut|wht|how|hw|hows|howd|why|y|which|when|when?s|where|who|whos|tell|name|list|give|any)\b/.test(
      joined,
    );
  if (insultsWork) return { kind: 'disagree' };

  if (!asksWeakness && MEAN.some((m) => joined.indexOf(m) !== -1)) {
    return { kind: 'mean' };
  }

  const exact = (list: string[]) =>
    list.some((m) => {
      const n = rawWords(m).join(' ');
      return n === joined || n === bare;
    });
  if ((' ' + joined).indexOf(' i mean') !== -1 || exact(NO_REFERENT)) {
    return { kind: 'referent' };
  }
  if (exact(ABOUT_NOTHING)) return { kind: 'aboutwhat' };
  if (exact(YOUR_MOM)) return { kind: 'nsfw' };
  const hedged =
    /\bi guess\b|\bnot bad\b|\bnot terrible\b|\bnot the worst\b|\bnot too bad\b|\bkinda\b|\bkind of\b|\bsorta\b|\bsort of\b|\bi suppose\b|\bfor a \w+\b|\big$/.test(
      joined,
    )
      ? (true as const)
      : undefined;
  const saidYear = joined.match(
    /\bfor a (freshman|freshmen|frosh|sophomore|sophmore|sophomor|soph|junior|senior|highschooler|high schooler|hs student|grad student|phd student|masters student)\b/,
  )?.[1];
  const canon = (w: string) =>
    /^(?:freshm|frosh)/.test(w) ? 'freshman' : /^soph/.test(w) ? 'sophomore' : w;
  const wrongYear =
    !!saidYear && canon(saidYear) !== currentYear();
  if (
    wrongYear &&
    !/^(?:what|whats|whatt|wat|wats|watt|wut|wht|how|hw|hows|howd|why|y|which|when|when?s|where|who|whos|do|does|did|is|are|am|can|could|would|should|any|tell)\b/.test(
      joined,
    )
  ) {
    return { kind: 'wrongyear' };
  }
  if (exact(APPEARANCE_ALONE)) return { kind: 'compliment', hedged };

  const verbatim = EXACT[joined] ?? EXACT_TEXT[texted];
  if (verbatim !== undefined) {
    if (verbatim.pending || !verbatim.a) {
      return { kind: 'pending', entry: verbatim };
    }
    if (verbatim.id === 'private-details') return { kind: 'refuse' };
    return { kind: 'answer', entry: verbatim };
  }
  if (
    COMPLIMENT_PHRASE.some((m) => joined.indexOf(m) !== -1) ||
    COMPLIMENT_PHRASE.some((m) => bare.indexOf(m) !== -1)
  ) {
    return wrongYear ? { kind: 'wrongyear' } : { kind: 'compliment', hedged };
  }
  if (
    PRAISE_ALONE.indexOf(joined) !== -1 ||
    PRAISE_ALONE.indexOf(bare) !== -1 ||
    PRAISE_ALONE.indexOf(squashed) !== -1 ||
    PRAISE_PHRASE.some((m) => joined.indexOf(m) !== -1)
  ) {
    return wrongYear ? { kind: 'wrongyear' } : { kind: 'praise', hedged };
  }

  const selfAt = raw.findIndex((w) => w === 'yourself' || w === 'urself');
  if (
    selfAt !== -1 &&
    raw.some((w) => w === 'like' || w === 'love') &&
    raw.indexOf('about') !== -1
  ) {
    const trait = CORPUS.find((e) => e.id === 'fav-trait');
    if (trait && trait.a) return { kind: 'answer', entry: trait };
  }

  const asksWhy = raw.indexOf('why') !== -1;
  const asksLeaving = raw.some(
    (w) =>
      w === 'quit' ||
      w === 'quitting' ||
      w === 'left' ||
      w === 'leave' ||
      w === 'leaving' ||
      w === 'stop' ||
      w === 'stopped' ||
      w === 'stopping' ||
      w === 'fail' ||
      w === 'failed' ||
      w === 'abandon' ||
      w === 'abandoned' ||
      w === 'dropped' ||
      w === 'shut' ||
      w === 'ended',
  );
  if (asksWhy && raw.some((w) => w === 'site' || w === 'website' || w === 'portfolio')) {
    const why = CORPUS.find((e) => e.id === 'why-site');
    if (why && why.a) return { kind: 'answer', entry: why };
  }
  if (asksWhy && !asksLeaving && raw.some((w) => w === 'penn' || w === 'upenn')) {
    const favPenn = CORPUS.find((e) => e.id === 'fav-penn');
    if (favPenn && favPenn.a) return { kind: 'answer', entry: favPenn };
  }
  if (
    asksWhy &&
    !asksLeaving &&
    raw.some(
      (w) =>
        w === 'passion4med' ||
        w === 'passion4mad' ||
        w === 'p4m' ||
        w === 'nonprofit',
    )
  ) {
    const why = CORPUS.find((e) => e.id === 'why-passion4med');
    if (why && why.a) return { kind: 'answer', entry: why };
  }

  const contentful = raw.filter((w) => !STOP.has(w));

  const POSSESSED =
    raw.length === 2 &&
    (raw[0] === 'ur' || raw[0] === 'your' || raw[0] === 'urs' || raw[0] === 'yours');
  if (raw.length === 1 || POSSESSED) {
    const word = POSSESSED ? raw[1] : raw[0];
    const isOwnQuestion = SOLO.some((s) => sameWord(word, s));
    if (!isOwnQuestion && knownWord(word)) {
      return { kind: 'clarify' };
    }
  }

  if (
    !asksWhy &&
    contentful.length === 1 &&
    (contentful[0] === 'penn' || contentful[0] === 'upenn')
  ) {
    const school = CORPUS.find((e) => e.id === 'school');
    if (school && school.a) return { kind: 'answer', entry: school };
  }

  const typeAt = raw.indexOf('type');
  if (typeAt !== -1 && raw[typeAt + 1] !== 'of') {
    const before = raw[typeAt - 1];
    const after = raw.slice(typeAt + 1).filter((w) => !STOP.has(w));
    if (
      after.length === 0 &&
      (before === 'your' || before === 'ur' || before === 'a')
    ) {
      const ctx = CORPUS.find((e) => e.id === 'type-context');
      if (ctx && ctx.a) return { kind: 'answer', entry: ctx };
      return { kind: 'refuse' };
    }
  }

  const dateAt = raw.findIndex((w) => w === 'date' || w === 'dates');
  if (dateAt !== -1) {
    const before = raw[dateAt - 1];
    const CALENDAR = ['todays', 'today', 'the', 'graduation', 'grad', 'start', 'due'];
    if (before !== undefined && CALENDAR.indexOf(before) === -1) {
      return { kind: 'refuse' };
    }
  }

  if (raw.some((w) => EXPLICIT.indexOf(w) !== -1)) {
    return { kind: 'nsfw' };
  }
  const phrase = ` ${raw.join(' ')} `;
  if (EXPLICIT_PHRASES.some((p) => phrase.indexOf(` ${p} `) !== -1)) {
    return { kind: 'nsfw' };
  }

  if (
    raw.some((w) => REFUSE.indexOf(w) !== -1) &&
    !raw.some((w) => REFUSE_SAFE.indexOf(w) !== -1)
  ) {
    return { kind: 'refuse' };
  }

  const OTHER_PEOPLE = [
    'person', 'people', 'teacher', 'teachers',
    'professor', 'professors', 'classmate', 'classmates', 'roommate',
    'celebrity', 'celebrities', 'idol', 'influencer', 'youtuber',
  ];
  const PERSON_KIND = [
    'cat', 'cats', 'dog', 'dogs', 'morning', 'night', 'people'
  ];
  const personQualified =
    raw.indexOf('person') !== -1 &&
    raw.some((w) => PERSON_KIND.indexOf(w) !== -1);
  if (
    !personQualified &&
    raw.some((w) => OTHER_PEOPLE.indexOf(w) !== -1)
  ) {
    return { kind: 'none', suggestions: [] };
  }

  const FAMILY = ['mom', 'mum', 'mother', 'dad', 'father', 'brother', 'sister'];
  if (
    raw.some((w) => FAMILY.indexOf(w) !== -1) &&
    raw.some((w) => SUPERLATIVE.indexOf(w) !== -1)
  ) {
    return { kind: 'none', suggestions: [] };
  }

  const WORLD_FACT =
    /\b(?:salary|salaries|wage|wages|income|pay) (?:of|for) (?:an?|the)\b|\baverage (?:salary|wage|income|pay)\b|\bweather (?:today|tomorrow|outside|rn)\b|\b(?:whats|what is|hows|how is) the weather\b/;
  if (WORLD_FACT.test(joined)) return { kind: 'none', suggestions: [] };

  for (let i = 0; i < raw.length - 1; i++) {
    if (!/^compare[ds]?$/.test(raw[i])) continue;
    let j = i + 1;
    if (SECOND.indexOf(raw[j]) !== -1 || raw[j] === 'yourself') j += 1;
    if (!/^(?:to|with|against)$/.test(raw[j] ?? '')) continue;
    if (!raw.some((w) => SECOND.indexOf(w) !== -1 || w === 'krrisha')) continue;
    const cmp = CORPUS.find((e) => e.id === 'compare-famous');
    if (cmp && cmp.a) return { kind: 'answer', entry: cmp };
  }

  const MONEY_VERB = [
    'make', 'makes', 'made', 'making', 'paid', 'pay', 'pays', 'earn', 'earns',
    'earned', 'salary', 'compensation', 'income',
  ];
  const MONEY_AMOUNT = [
    'much', 'money', 'salary', 'paid', 'pay', 'compensation', 'income', 'rich',
    'wage', 'wages',
  ];
  const nearAny = (w: string, list: string[]) =>
    list.some((t) => {
      const len = Math.max(t.length, w.length);
      const budget = len <= 4 ? 0 : len <= 6 ? 1 : 2;
      return editDistance(t, w, budget) <= budget;
    });
  if (
    raw.some((w) => SECOND.indexOf(w) !== -1) &&
    raw.some((w) => nearAny(w, MONEY_VERB)) &&
    raw.some((w) => nearAny(w, MONEY_AMOUNT))
  ) {
    const sal = CORPUS.find((e) => e.id === 'salary');
    if (sal && sal.a) return { kind: 'answer', entry: sal };
  }

  const hasSecond = raw.some((w) => SECOND.indexOf(w) !== -1);

  if (raw.some((w) => FIRST_POSSESSIVE.indexOf(w) !== -1)) {
    return { kind: 'none', suggestions: [] };
  }
  if (!hasSecond && raw.some((w) => FIRST_SUBJECT.indexOf(w) !== -1)) {
    return { kind: 'none', suggestions: [] };
  }

  const asksStudy = raw.some((w) => w === 'study' || w === 'studying');
  if (asksStudy) {
    const locational =
      raw.some((w) => w === 'where' || w === 'spot' || w === 'place') ||
      raw.some((w) => SUPERLATIVE.indexOf(w) !== -1);
    const id = locational ? 'study-spot' : 'studying';
    const entry = CORPUS.find((e) => e.id === id);
    if (entry && entry.a) return { kind: 'answer', entry };
  }

  let tokens = tokenize(query);
  if (typeAt !== -1 && raw.slice(typeAt + 1).some((w) => !STOP.has(w))) {
    tokens = tokens.filter((t) => t.indexOf('type') === -1);
  }
  if (tokens.length === 0) {
    const LIKES = [
      'what do you like', 'what do u like', 'what do you like to do',
      'what do u like to do', 'what do you enjoy', 'what do u enjoy',
      'what do you like doing', 'what do u like doing', 'things you like',
      'stuff you like', 'what you like', 'wat do u like',
    ];
    if (LIKES.indexOf(joined) !== -1) {
      const hobbies = CORPUS.find((e) => e.id === 'hobbies');
      if (hobbies && hobbies.a) return { kind: 'answer', entry: hobbies };
    }

    const who = hasSecond ? CORPUS.find((e) => e.id === 'who') : undefined;
    if (who && who.a) return { kind: 'answer', entry: who };
    return { kind: 'none', suggestions: [] };
  }

  if (!hasSecond && tokens.some((t) => !inVocab(t))) {
    return { kind: 'none', suggestions: [], unknown: gibberish(query, tokens) };
  }

  const knownCount = tokens.filter(inVocab).length;
  if (knownCount === 0) return { kind: 'none', suggestions: [] };
  if (!hasSecond && tokens.length >= 3 && knownCount / tokens.length < 0.4) {
    return { kind: 'none', suggestions: [] };
  }

  const ranked = CORPUS
    .map((entry) => {
      const { score, penalised } = scoreEntry(tokens, entry);
      return { entry, score, penalised };
    })
    .sort((a, b) => b.score - a.score);

  const asked = tokens.filter(
    (v) =>
      inVocab(v) &&
      !v.some((f) => STOP.has(f) || SECOND.indexOf(f) !== -1),
  );
  const shares = (entry: Entry) => {
    if (asked.length === 0) return false;
    const phrasings = [entry.q]
      .concat(entry.alt || [])
      .join(' ')
      .toLowerCase();
    const words: Record<string, true> = {};
    for (const w of phrasings.split(/[^a-z0-9&]+/)) words[w] = true;
    return asked.every((v) => v.some((f) => words[f] === true));
  };

  const top = ranked[0];
  if (!top || top.score < THRESHOLD) {
    return {
      kind: 'none',
      suggestions: ranked
        .filter((m) => m.score > 0.3 && !m.penalised && shares(m.entry))
        .slice(0, 2)
        .map(({ entry, score }) => ({ entry, score })),
      unknown: gibberish(query, tokens),
    };
  }
  if (top.entry.pending || !top.entry.a) {
    return { kind: 'pending', entry: top.entry };
  }

  const orAt = raw.indexOf('or');
  if (orAt > 0 && orAt < raw.length - 1) {
    const left = raw.slice(0, orAt).filter((w) => !STOP.has(w));
    const right = raw.slice(orAt + 1).filter((w) => !STOP.has(w));
    if (left.length > 0 && right.length > 0) {
      const phrasings = [top.entry.q]
        .concat(top.entry.alt || [])
        .join(' ')
        .toLowerCase();
      const covers = (side: string[]) =>
        side.some((w) => phrasings.indexOf(w) !== -1);
      if (!covers(left) || !covers(right)) {
        return { kind: 'none', suggestions: [] };
      }
    }
  }

  const places = raw.filter((w, i) => {
    if (PLACE.indexOf(w) !== -1) return true;
    return (w === 'us' || w === 'u') && raw[i - 1] === 'the';
  });
  if (places.length > 0) {
    const scoped: Record<string, true> = {};
    for (const w of [top.entry.q]
      .concat(top.entry.alt || [])
      .join(' ')
      .toLowerCase()
      .split(/[^a-z0-9&]+/)) {
      scoped[w] = true;
    }
    if (!places.some((w) => scoped[w] === true)) {
      return { kind: 'none', suggestions: [] };
    }
  }

  if (raw.indexOf('why') !== -1) {
    const asksWhy = [top.entry.q]
      .concat(top.entry.alt || [])
      .join(' ')
      .toLowerCase()
      .split(/[^a-z0-9&]+/)
      .indexOf('why') !== -1;
    if (!asksWhy) return { kind: 'none', suggestions: [] };
  }

  const askPhrase = ` ${raw.join(' ')} `;
  const ADVICE = [
    'how to', 'how do i', 'how can i', 'how should i', 'how would i',
    'how did i', 'what should i', 'should i', 'tips for', 'tips on',
    'advice for', 'advice on', 'any tips', 'any advice', 'how do you get a',
  ];
  const aboutHer =
    raw.indexOf('you') !== -1 ||
    raw.indexOf('u') !== -1 ||
    raw.indexOf('your') !== -1 ||
    raw.indexOf('ur') !== -1;
  const asksAdvice = aboutHer
    ? []
    : ADVICE.filter((p) => askPhrase.indexOf(` ${p} `) !== -1);
  if (asksAdvice.length > 0) {
    const own = ` ${[top.entry.q]
      .concat(top.entry.alt || [])
      .join(' ')
      .toLowerCase()
      .replace(/[^a-z0-9& ]+/g, ' ')
      .replace(/\s+/g, ' ')} `;
    if (!asksAdvice.some((p) => own.indexOf(` ${p} `) !== -1)) {
      return { kind: 'none', suggestions: [] };
    }
  }

  if (raw.some((w) => SUPERLATIVE.indexOf(w) !== -1)) {
    const subject = tokens.filter(
      (t) => inVocab(t) && !t.some((form) => SUPERLATIVE.indexOf(form) !== -1),
    );
    if (subject.length === 0) return { kind: 'none', suggestions: [] };

    const claimsFavorite = [top.entry.q]
      .concat(top.entry.alt || [])
      .some((p) =>
        p.toLowerCase().split(/[^a-z]+/).some(
          (w) => SUPERLATIVE.indexOf(w) !== -1,
        ),
      );
    if (!claimsFavorite) return { kind: 'none', suggestions: [] };
  }

  if (top.entry.id === 'private-details') return { kind: 'refuse' };

  return { kind: 'answer', entry: top.entry };
}

function supersededBy(query: string): string[] {
  const outcome = ask(query);
  if (outcome.kind === 'answer' && outcome.entry.supersedes) {
    return outcome.entry.supersedes;
  }
  return [];
}

export function rankEntries(asked: string, limit: number): Entry[] {
  const query = correctQuery(asked);
  const tokens = tokenize(query);
  if (tokens.length === 0) return [];
  const verbatim =
    EXACT[rawWords(query).join(' ')] ?? EXACT_TEXT[textingWords(query).join(' ')];
  const scored = CORPUS
    .filter((e) => !e.pending && e.a && e !== verbatim)
    .map((entry) => ({ entry, ...scoreEntry(tokens, entry) }))
    .filter((m) => m.score > 0.3 && !m.penalised)
    .sort((a, b) => b.score - a.score)
    .map((m) => m.entry);

  const lead =
    verbatim !== undefined && !verbatim.pending && verbatim.a ? [verbatim] : [];

  const blocked = supersededBy(query);
  return lead
    .concat(scored)
    .filter((e) => blocked.indexOf(e.id) === -1)
    .slice(0, limit);
}

export function selectContext(
  asked: string,
  limit: number,
  always: string[],
): Entry[] {
  const query = correctQuery(asked);
  const tokens = tokenize(query);
  const picked: Entry[] = [];
  const seen: Record<string, boolean> = {};

  if (tokens.length > 0) {
    const scored = CORPUS
      .filter((e) => !e.pending && e.a)
      .map((entry) => ({ entry, ...scoreEntry(tokens, entry) }))
      .filter((m) => m.score > 0.08)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
    const blocked = supersededBy(query);
    for (const m of scored) {
      if (blocked.indexOf(m.entry.id) !== -1) continue;
      picked.push(m.entry);
      seen[m.entry.id] = true;
    }
  }

  for (const id of always) {
    if (seen[id]) continue;
    const entry = CORPUS.find((e) => e.id === id);
    if (entry && !entry.pending && entry.a) {
      picked.push(entry);
      seen[id] = true;
    }
  }
  return picked;
}

export function entryById(id: string): Entry | undefined {
  return CORPUS.find((e) => e.id === id);
}

export function allWordsKnown(asking: string): boolean {
  for (const variants of tokenize(correctQuery(asking))) {
    let seen = false;
    for (const f of variants) {
      if (VOCAB[f] === true) {
        seen = true;
        break;
      }
    }
    if (!seen) return false;
  }
  return true;
}

export function namesHers(asking: string): boolean {
  for (const w of rawWords(correctQuery(asking))) {
    if (SPELL_TARGETS.indexOf(w) !== -1) return true;
  }
  return false;
}
