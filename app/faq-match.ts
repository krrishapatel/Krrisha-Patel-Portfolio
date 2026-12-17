import { CORPUS, currentYear, type Entry } from './faq-corpus';

// Function words and interrogatives, dropped before scoring.
//
// Two lessons are encoded here. Interrogatives must be dropped: left in, they
// are near-universal across phrasings and let an unrelated question accumulate
// score from words that signal nothing ("what do you think about the president"
// matched the origami entry on "what" plus a "thing"/"think" typo collision).
// But "from" and "much" must be KEPT despite looking like function words --
// they are the only signal in "where are you from" and "how much do you make",
// and dropping them left those queries with nothing to match on.
const STOP = new Set([
  'a', 'about', 'an', 'and', 'any', 'are', 'as', 'at', 'be', 'been', 'can',
  'did', 'do', 'does', 'for', 'had', 'has', 'have', 'her', 'hers', 'how',
  'i', 'im', 'in', 'is', 'it', 'its', 'ive', 'just', 'like', 'me', 'my', 'of',
  'on', 'or', 'she', 'so', 'some', 'tell', 'that', 'the', 'their', 'them',
  'there', 'these', 'they', 'this', 'to', 'u', 'ur', 'us', 'was', 'were',
  'what', 'when', 'where', 'which', 'who', 'whom', 'whose', 'why', 'will',
  'with', 'would', 'you', 'your', 'yours',
]);

// Terms a visitor would use interchangeably but that share no letters, so no
// amount of fuzzy matching would connect them.
//
// Kept narrow on purpose. A broader map that folded resume/cv/internship/role
// all into one "work" token made distinct questions score identically, and ties
// resolve by array order -- so "resume" answered with the current job instead of
// the work history.
// A texting spelling that has to be fixed before ANY gate reads the words, not
// just before scoring. SYNONYMS below is applied by tokenize; every gate in this
// file reads rawWords instead, so a spelling listed only there is invisible to
// all of them.
//
// 'y' is the case. "y aws" came back with what she did at aws and no reason at
// all, because the why-check looks for the literal word. "y meatahealth" was
// GREETED: a keysmash is two words with nothing recognised and no function word,
// and 'y' is not a stopword while "meatahealth" is not in the vocabulary as
// typed, so a real question about the thing looked like someone mashing keys.
//
// Declared up here rather than beside rawWords because the vocabulary is built at
// module load and calls rawWords while doing it, so a const declared later is not
// initialised yet -- which throws on import, before a single question is asked.
// Null prototype on both synonym maps, because they are looked up by raw visitor
// words: `RAW_SYNONYMS[w] || w` and `SYNONYMS[w]`. On a plain object a visitor who
// types "constructor", "valueOf" or "toString" reads the inherited function
// rather than undefined, and rawWords then puts that function where a word should
// be -- which threw "word.replace is not a function" the moment "what does a
// constructor do" reached the greeting check. The literals stay readable; only
// the prototype is dropped.
const RAW_SYNONYMS: Record<string, string> = Object.assign(Object.create(null), {
  y: 'why',
});

const SYNONYMS: Record<string, string> = Object.assign(Object.create(null), {
  // Texting spellings of interrogatives. These are stopwords once normalised,
  // so the point is to let them be DROPPED rather than survive as junk tokens
  // that fuzzy-match a real word.
  y: 'why',
  wat: 'what',
  wut: 'what',
  whats: 'what',
  wats: 'what',
  hw: 'how',
  // "wat r ur projekts" scored under the threshold and missed, while "wat r ur
  // projects" and "ur projekts" both landed -- one texting letter and one typo were
  // survivable separately and not together, because 'r' was a junk token dragging
  // the coverage down on a query that only had three. Mapped to a stopword it drops
  // instead, which is what every other texting spelling above is doing here.
  r: 'are',
  n: 'and',
  // "ai" deliberately does NOT map to "ml". It is the one word that means two
  // different questions -- "your ai experience" is about her work, "are you an
  // ai" is about this widget -- and collapsing it sent the second to the ML
  // entry on an exact match. Both entries list "ai" phrasings directly instead.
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
  // No linkedin/github -> contact, and no portfolio -> website. Each of those
  // is now its own entry with its own url, and folding them into a synonym
  // meant "whats your github" was answered with an email address and "your
  // portfolio" with the tech stack of this site.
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

// Crude but sufficient: folds the inflections that actually show up in
// questions ("worked"/"working" -> "work") without pulling in a stemmer.
function stem(word: string): string | null {
  for (const suffix of ['ing', 'ed', 'es', 's']) {
    if (word.length > suffix.length + 2 && word.endsWith(suffix)) {
      return word.slice(0, -suffix.length);
    }
  }
  return null;
}

// Each position expands to every form it could legitimately be matched by:
// surface, stem, and the synonym of either. Keeping the surface form matters --
// mapping "amazon" straight to "aws" left nothing for "amazn" to fuzzy-match.
type Variants = string[];

function tokenize(text: string): Variants[] {
  const words = text
    .toLowerCase()
    .replace(/[’']/g, '')
    // Digits stay: "passion4med" and "web3" lose their meaning without them.
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    // A texting spelling has to be resolved BEFORE the stopword filter, or it
    // survives as a junk token: "wat" is not itself a stopword, so it stayed in
    // and fuzzy-matched a real word ("wat projects have you buit" answered from
    // the favorite-project entry).
    .filter((w) => {
      if (w.length === 0 || STOP.has(w)) return false;
      const syn = SYNONYMS[w];
      return !(syn && STOP.has(syn));
    });

  return words.map((w) => {
    // A plain array with an add-if-absent rather than a Set: the project
    // compiles to es5, where spreading or iterating a Set is a type error, and
    // these lists are never more than four items.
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

    // A stretched-out spelling is enthusiasm, not a different word: "favvvvv
    // colorrr" is "fav color". Squeezing runs of a repeated letter down to one
    // was already implemented for the greeting checks, but scoring never used
    // it, so "favvvvv colorrr" matched NOTHING -- no colour fact was sent at
    // all, and the answer that came back was the model recalling a phrase rather
    // than reading a fact. That is the failure mode this whole design exists to
    // prevent, and it looked like a working answer.
    //
    // Added as an extra variant rather than by replacing the surface form, for
    // the same reason the synonym does not replace it: a real word with a
    // genuine double letter must keep matching itself. Squeezing is lossy --
    // "coding" would become "coding" but "sell" becomes "sel" -- so the
    // unsqueezed form has to stay first.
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

// Damerau-Levenshtein, capped. Transposition counts as one edit because it is
// the single most common typo -- plain Levenshtein scores "emial"/"email" as 2
// and would reject it.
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

// How much of one word's letters the other one has, counting duplicates. 1 means
// the two are anagrams.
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

// The same count as above, over the SHORTER word. Answers "is everything they
// typed in the name" rather than "are the two words made of the same letters",
// which is the question to ask when letters have been dropped: "meehalth" contains
// nothing "metahealth" does not, and scores 0.8 above only because two of the ten
// are missing.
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

// How many adjacent letter PAIRS the two words have in common, as a proportion of
// all of them. Unlike the count above this one knows about order, which is what
// makes the pair of tests usable: "desserts" and "destress" are exact anagrams,
// and only the pairs tell them apart.
function bigramOverlap(a: string, b: string): number {
  const grams = (w: string) => {
    const out: string[] = [];
    for (let i = 0; i < w.length - 1; i++) out.push(w.slice(i, i + 2));
    return out;
  };
  const ga = grams(a);
  const gb = grams(b);
  // Consumed as they match, so a repeated pair cannot be counted twice against a
  // word that only contains it once.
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

// A badly scrambled long word: the right letters, roughly in the right order,
// too far off for any edit budget worth allowing.
//
// "why meehaltht" got the email line. That is four edits from "metahealth", and a
// four-edit budget is not survivable -- measured over the vocabulary it collides
// "combination"/"compensation", "interning"/"investing" and "programming"/
// "programmers", which is a wrong answer stated confidently. Edit distance is
// simply the wrong instrument here: someone typing a long unfamiliar name fast
// gets the letters right and the order wrong, and distance charges full price for
// every displacement.
//
// So the test is the letters and the order separately, and both have to hold.
// Either alone is not enough: "desserts"/"destress" and "arduino"/"android" share
// almost all their letters, and "arduino"/"android" have not one adjacent pair in
// common. Over all 1,080 vocabulary words this pair of thresholds adds ZERO
// collisions the existing tiers did not already allow, while accepting
// "meehaltht"/"metahealth". Loosening the pair threshold to 0.40 admits
// "desserts"/"destress"; dropping it entirely admits both of the above.
//
// Restricted to eight characters and up, to a matching first letter and to a
// length difference of two, all three of which the measurement above depends on.
//
// Memoised, and it has to be. The three cheap guards run 4.5 MILLION times on a
// single query with an unrecognised long word -- that is how many form-against-
// form comparisons the miss path makes -- and 65,545 of those get past them. Two
// letter counts and two bigram arrays, 65,545 times, took a question from 3ms to
// 2.9 SECONDS. There are only 28 DISTINCT pairs among all of them, so remembering
// the answer removes essentially all of it.
const SCRAMBLE_CACHE: Record<string, boolean> = {};
let scrambleKeys = 0;

function scrambled(q: string, t: string): boolean {
  if (q.length < 8 || t.length < 8) return false;
  if (Math.abs(q.length - t.length) > 2) return false;
  if (q.charAt(0) !== t.charAt(0)) return false;
  // A null byte, so the key cannot be ambiguous: no word contains one. Written as
  // an escape rather than typed literally -- a raw one in the source makes the
  // whole file binary to git and grep, which silently stops matching in it.
  const key = q + '\0' + t;
  const seen = SCRAMBLE_CACHE[key];
  if (seen !== undefined) return seen;
  const pairs = bigramOverlap(q, t);
  const result =
    (letterOverlap(q, t) >= 0.9 && pairs >= 0.45) ||
    // Letters DROPPED rather than reordered. "waht is meehalth" got nothing at all,
    // three times: "meehalth" is three edits from "metahealth" and the letter count
    // above tops out at 0.8 for it, because that count divides by the LONGER word
    // and two missing letters out of ten cannot score higher than that no matter how
    // right the rest is. Her read: "????? ummm why is it saying passion4med for
    // this".
    //
    // So this half divides by the shorter word instead, which asks a different
    // question: is everything they typed IN the name, in roughly the right order.
    // The pair threshold is raised for it, since a subset is a weaker signal than a
    // full letter match -- at 0.5 the vocabulary adds no collision the tiers above
    // did not already allow.
    //
    // One thing a subset must not be is a PREFIX. "different" is every letter of
    // "differently" in the right order and scores 1.0 here, and rewriting it turned
    // "what makes you different" into the lesson she learned running passion4med --
    // it carries the alt "what would you do differently". A word that is the front
    // of another word is a different form of it, not a misspelling of it.
    (letterSubset(q, t) >= 0.95 &&
      pairs >= 0.5 &&
      !t.startsWith(q) &&
      !q.startsWith(t));
  // Bounded, because this module is held across requests on a warm server and the
  // keys come partly from visitor input. Dropped wholesale rather than by age: the
  // cost of a cold cache is 28 comparisons.
  if (scrambleKeys > 20000) {
    for (const k in SCRAMBLE_CACHE) delete SCRAMBLE_CACHE[k];
    scrambleKeys = 0;
  }
  SCRAMBLE_CACHE[key] = result;
  scrambleKeys++;
  return result;
}

// Only tolerate typos in words long enough that an edit is plausibly a slip
// rather than a different word: "ml" and "me" are one edit apart.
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
  // Below the typo tiers, because a scramble is a weaker signal than a slip: it
  // should win against nothing, not against a word that actually matched.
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

// Every form appearing anywhere in the corpus, and how many entries each one
// appears in. A query word outside the vocabulary is evidence of nothing rather
// than evidence against, so it must not dilute the score -- see `known` in
// bestPhrasingScore. And a word shared by many entries says little about which
// one is meant, while a word in only one is nearly decisive.
//
// Plain objects and a parallel key list rather than Sets and Maps: the project
// compiles to es5, where iterating either is a type error, and both the vocab
// scan and the IDF typo fallback need to walk every key. Built in one pass
// since they read the same tokens.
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

// Every phrasing she wrote, normalised, pointing back at its entry. Consulted
// before scoring: a question typed exactly as she listed it is not a similarity
// judgement, it is the answer.
//
// Needed because scoring measures overlap, and overlap ties resolve by array
// order. "can i work with you" IS listed on the collaborate entry and still lost
// to the work-history entry, which sits 1,800 lines earlier and scores the same
// on 'work' -- the only word of it that survives stopword removal. Same reason
// "where do you work" answered with the list of every employer.
const EXACT: Record<string, Entry> = {};
(() => {
  for (const entry of CORPUS) {
    for (const phrasing of [entry.q].concat(entry.alt)) {
      const key = rawWords(phrasing).join(' ');
      // First writer keeps it, so a phrasing that ends up on two entries stays
      // with the earlier one rather than flipping to whichever was appended
      // last.
      if (key && EXACT[key] === undefined) EXACT[key] = entry;
    }
  }
})();

// The same index again, with texting spellings folded to the dictionary word on
// BOTH sides.
//
// The index above is keyed on rawWords, which applies RAW_SYNONYMS and nothing
// else, so it only fires on the letters she happened to type. That made a
// phrasing she DID list reachable in one spelling and not the other: "can i hire
// you" and "are you available" landed on the job entry, while "can i hire u" and
// "are u available" fell through to scoring and were answered with the sales
// pitch instead. Nobody types the long spelling.
//
// Only true spelling equivalences go in the map below -- 'u' is 'you' and
// nothing else. The topic-collapsing entries in SYNONYMS ('school' -> 'college',
// 'available' -> 'hire') are deliberately NOT here: they would fold questions
// that are genuinely different into one key, and the winner would be whichever
// entry happens to sit earlier in the file.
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

// Is this token something the corpus knows about, allowing for typos?
//
// Must be typo-tolerant, because out-of-vocabulary tokens are skipped when
// scoring. A strict check discarded the misspelling itself -- "studing" is not
// in the vocabulary, so the only meaningful word in "what are you studing" was
// thrown away and the query matched nothing at all.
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

// Is this word in the vocabulary as typed? The strict counterpart to inVocab,
// for the one caller that needs to tell a misspelling apart from a word she
// actually used. Goes through tokenize so the forms it accepts are the same ones
// the vocabulary was built from -- stem, synonym and squeezed spelling included,
// which is why "hoby" counts as spelled: "hobby" squeezes to it.
function knownWord(word: string): boolean {
  for (const variants of tokenize(word)) {
    for (const f of variants) if (VOCAB[f] === true) return true;
  }
  return false;
}

// A misspelling nobody could have meant anything else by, replaced with the word
// itself before any gate or score sees the query. The fuzzy tiers already let a
// misspelling SCORE near the right entry; this makes it BEHAVE like the right
// word, which is a different thing and the thing that was missing.
//
// The prompt cannot do this job, and the attempt is on record. "why passion3mwd"
// reached the live model with "why did you start passion4med?" quoted as the
// second fact and a rule saying in capitals that a misspelled word is still the
// word -- and the answer was still the idk line. Twice, against the 70b, with no
// upstream error in the logs. The reason is structural: two edits scores below the
// matcher's confidence gate, so `ask` reports no answer, so the one block that
// tells the model to USE a fact is absent and the facts arrive as background. With
// the word corrected the gate passes and the fact is quoted under that header
// instead. The model still writes the answer -- every real question goes to it, hit
// or miss -- so this raises the odds rather than settling it, and the route's own
// check is what finally does.
//
// Only toward the names below, and this narrowness is the whole safety of it.
// Rewriting a visitor's word toward ANY vocabulary word was measured against
// 367 ordinary words someone could plausibly type here, and it changed 60 of
// them: "context" became "contact", "science" became "silence", "version"
// became "person", "teacher" became "weather". Those are silent -- the visitor
// gets a confident answer to a question they did not ask. Restricting the
// targets to her own names changed 0 of the 367, and 26 of 218,406 words in
// the system dictionary, all obscure.
//
// Length was tried as the test for distinctiveness and is not one: at eleven
// characters and up it still turned "personally" into "personality" and
// "qualitative" into "quantitative".
//
// Two things qualify. A word with a digit in it cannot be an English word she
// might collide with, and those are found automatically, which covers
// passion4med and the deliberate misspellings the corpus carries as alts. The
// rest are proper nouns, listed because nothing in the corpus marks them as
// such. ADDING A VENTURE OR A COMPANY MEANS ADDING ITS NAME HERE. Anything
// left off is not broken, only unhelped: it still reaches the fuzzy tiers
// exactly as it did before this function existed.
//
// "discord" was measured and left out. At seven letters it swallowed "discard"
// and "distort", and nobody misspells it while asking about her.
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
  // Only if she actually uses it. A name here that is in no entry has nothing
  // to correct toward, and quietly skipping it is right: risingwave and joylet
  // are both asked about and neither is written down anywhere yet.
  if (VOCAB[name] === true) SPELL_TARGETS.push(name);
}

// A null prototype, so a visitor word that happens to be an inherited property
// name -- "constructor", "toString", "valueOf" -- is not already "in" the cache
// as the function it inherits. On a plain object `spellCache["constructor"]` is
// Object's constructor rather than undefined, so the read below would return it
// as the correction and "what does a constructor do" would break. This is the
// one cache read reached with an arbitrary visitor word.
const spellCache: Record<string, string> = Object.create(null);
let spellKeys = 0;

function correctSpelling(word: string): string {
  if (word.length < 6) return word;
  if (VOCAB[word] === true) return word;
  const cached = spellCache[word];
  if (cached !== undefined) return cached;
  const budget = word.length >= 7 ? 2 : 1;
  // Her most-used spelling first, and the closest one only to break a tie on
  // that. Both orderings were tried and this is the one that lands on the name
  // she actually writes.
  //
  // Closest-first looks more obvious and is wrong here, because the corpus
  // carries deliberate misspellings as alts: "pasoin4mad" is one edit from the
  // alt "pasion4mad" and two from "passion4med", so it corrected to a
  // misspelling, and that alt sits on the "why did you start it" entry rather
  // than the "what is it" one -- a bare name then answered the wrong question
  // about the right thing. Frequency separates a name from a misspelling of it
  // that got written down once.
  //
  // Distance still decides a frequency tie, and has to: "pharmacogenomcis" is
  // one edit from "pharmacogenomics" and two from "pharmacogenomic", which she
  // uses equally often, so on frequency alone it read as ambiguous and was left
  // alone -- when the two are the same word and the closer one is plainly it.
  //
  // Sharing a first letter is required. A typo almost never lands on the first
  // letter, and requiring it cut the false rewrites by a third at no cost to any
  // real misspelling tested.
  let found = '';
  let bestDist = budget + 1;
  let bestDf = -1;
  let tied = false;
  for (const v of SPELL_TARGETS) {
    if (Math.abs(v.length - word.length) > budget) continue;
    if (v[0] !== word[0]) continue;
    let dist = editDistance(word, v, budget);
    if (dist > budget) {
      // A word scrambled past the edit budget but still clearly the same one:
      // "meehaltht" for metahealth. Counted at the budget so a cleaner spelling
      // of the same name always wins over it.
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
      // Two different names, equally used and equally close. That is real
      // ambiguity, and guessing it is how a confidently wrong answer gets made.
      tied = true;
    }
  }
  const result = tied || !found ? word : found;
  // Bounded like the others: visitor input, warm server.
  if (spellKeys > 20000) {
    for (const k in spellCache) delete spellCache[k];
    spellKeys = 0;
  }
  spellCache[word] = result;
  spellKeys++;
  return result;
}

// Applied to the query at the three exported entry points, which is the only
// place it can go safely. Inside tokenize or rawWords it would run while the
// vocabulary is still being BUILT from those same functions, and correcting the
// corpus against a half-built vocabulary is both meaningless and a source of
// poisoned cache entries. At the entry points the vocabulary is complete and the
// corpus never passes through.
//
// Punctuation is peeled off and put back so a trailing question mark cannot stop
// a word from being recognised.
// The interrogatives, misspelled. correctSpelling above cannot reach these: it
// refuses anything under six letters, on purpose, because a three-letter word is one
// edit from a dozen unrelated ones and guessing at them did more harm than good.
//
// But the question word is not just another word, and losing it is not a small loss.
// "yhy passion3mwd" was answered "passion4med" -- the name and nothing else. With
// "yhy" unrecognised the question scored as the bare name, landed on the what-is-it
// entry instead of the why entry, and neither the prompt's why rule nor the route's
// check on the way out could see a why question to correct. One typo cost the whole
// meaning of the sentence. Her read: "it should read this as why passion4med".
//
// So these are listed rather than derived. An explicit table cannot drift onto a real
// word the way an edit-distance search over three letters does, and the cost of a
// missing entry is only the behaviour that already existed.
const QUESTION_TYPOS: { [k: string]: string } = Object.assign(
  Object.create(null) as { [k: string]: string },
  {
    yhy: 'why', wyh: 'why', hwy: 'why', wjy: 'why', whyy: 'why', wy: 'why',
    wwhy: 'why', whhy: 'why', yhw: 'why',
    waht: 'what', whta: 'what', hwat: 'what', whst: 'what', wwhat: 'what',
    // "wht passion4med" scored as an unknown word and missed the entry entirely.
    wht: 'what', whar: 'what', whay: 'what',
    hwo: 'how', hpw: 'how', howw: 'how',
    wehn: 'when', whne: 'when', wheer: 'where', whre: 'where', wehre: 'where',
    // "whu" reads as who rather than why: one substitution either way, and the
    // vowel is the one that moved.
    whu: 'who', woh: 'who', whoo: 'who',
  },
);

// The same table, applied on its own, for the two callers outside this file that
// test the SHAPE of a question rather than score it: the prompt's gated rules and
// the route's check on the way out. Both matched raw text, so "yhy passion4med"
// landed on the right entry -- correctQuery had already fixed it -- while neither of
// them could see a why question to hold the answer to. Cheap to normalise first,
// and it makes every gated rule read a misspelled interrogative correctly, not just
// the why one.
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

// "name" and "list" are both a thing she has and an instruction to produce one, and
// the scorer cannot tell those apart: "name 3 things u hate" scored on the word and
// came back "krrisha!". Her read: "it just reads name thats the problem it isnt
// reading n fully understnading full prompt".
//
// A number or a determiner after it is what makes it the verb -- you cannot ask for
// "name three" of anything and mean the noun -- so the word is dropped and what
// follows is scored on its own. Nothing anchored at the front means nothing changes,
// which leaves "whats your name", bare "name" and "ur name" exactly as they were.
const IMPERATIVE_HEAD =
  /^\s*(?:can (?:you|u) |could (?:you|u) |pls |please )?(?:name|list)\s+(?=(?:a|an|one|two|three|four|five|ten|some|few|\d+)\b)/i;

function correctQuery(query: string): string {
  query = query.replace(IMPERATIVE_HEAD, '');
  let changed = false;
  const parts = query.split(/(\s+)/).map((part) => {
    const m = /^([^a-zA-Z0-9]*)([a-zA-Z0-9]+)([^a-zA-Z0-9]*)$/.exec(part);
    if (!m) return part;
    const lower = m[2].toLowerCase();
    // Before correctSpelling, which would return these untouched anyway, and would
    // then have cached that answer.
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

// Inverse document frequency. Without it every content word weighed the same,
// so "summarize your experience" tied between the work history and Prosthetix
// (whose alt is "hardware experience") and lost on array order. "experience"
// appears in many entries; "pytorch" in one.
//
// Takes the MAXIMUM document frequency across a token's variants, not the
// minimum. Every word expands to include its stem, and a stem is usually rarer
// than the surface form -- taking the minimum let a rare stem inflate the
// weight of an unremarkable word, which is what made the first suite regress
// when IDF was introduced. The most common form is the honest measure of how
// much a word narrows things down.
// The result of the fallback scan below, per word. That scan walks all ~1,080
// words of DOC_FREQ calling isAnchor on each, and it runs once per PHRASING --
// two thousand of them -- so a single misspelled word was costing the same
// thousand edit-distance comparisons over and over.
//
// It was the whole cost of a misspelled question, and by a wide margin: profiled,
// "why meehaltht" spent 53% of its time in sameLetters and 28% in editDistance,
// both reached from here, against 0.6% in the scramble tier that made the query
// reach this function at all. "what are you studing" took 1,564ms, "what is your
// emial" 576ms. With the answers remembered they are a few milliseconds.
//
// Bounded, because the keys are visitor words and this module is held across
// requests on a warm server. Dropped wholesale rather than by age: refilling it
// costs one scan per word actually asked about.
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
    // A misspelling has no frequency of its own, and returning a neutral 1.0
    // understated it badly -- "emial" would weigh less than the word it is
    // obviously a typo of. Inherit the frequency of the closest real word.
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
  // Both sides are weighted by IDF, so matching a distinctive word counts for
  // far more than matching a word half the corpus shares.
  let hits = 0;
  let queryWeight = 0;
  for (const qt of query) {
    // Words the corpus has never heard of are excluded entirely rather than
    // counted as misses. Dividing by every query word let one unrecognised
    // word sink a clean match: "summarize your experience" fell below the
    // threshold despite matching "experience" exactly.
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

  // coverage: how much of the phrasing the query accounts for. Relative to the
  // phrasing's own weight, so a short alt like "resume" can score a clean 1.0
  // instead of being penalised for being short.
  const coverage = phraseWeight > 0 ? Math.min(1, hits / phraseWeight) : 0;
  // consumed: how much of the query the phrasing accounts for. Without this,
  // "what languages do you know and what books do you read" matches
  // "languages" perfectly while ignoring half the question.
  const consumed = queryWeight > 0 ? Math.min(1, hits / queryWeight) : 0;
  return { coverage, consumed };
}

// `penalised` records whether the score was cut by one of the two rules below.
// A cut score is not just a lower score: it means the evidence was judged
// incidental, and an incidental match must never be offered as a "did you mean"
// chip. Without this the floor for chips could not tell them apart -- "what is
// the capital of france" and "do you have cloud experience" both land near 0.39,
// but only the second is a question this corpus nearly answers.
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

  // Aggregate evidence: how many query tokens appear ANYWHERE in this entry's
  // phrasings. This is what breaks ties between entries whose best single
  // phrasing scores identically -- "are you available for internships" scores
  // 1.0 against both the hiring entry's "available" and the current-job
  // entry's "interning", but only the hiring entry contains evidence for both
  // words at once.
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

  // An entry needs at least one ANCHOR token: an exact match, or a word close
  // enough to be a typo. Without this, weak collisions alone were enough to
  // answer unrelated questions confidently -- "quantum" prefix-matches
  // "quantitative" and pulled up the Jane Street entry.
  //
  // Prefix matches deliberately do NOT anchor. That is exactly the
  // quantum/quantitative case: sharing a stem is far weaker evidence than
  // being one edit apart, though it stays useful for ranking once some other
  // token has anchored the entry.
  const anchored = query.some((qt) =>
    qt.some((qf) =>
      allForms.some((tv) => tv.some((tf) => isAnchor(qf, tf))),
    ),
  );
  if (!anchored) {
    score *= 0.5;
    penalised = true;
  }

  // A single incidental word is not a question about that entry. "what is the
  // capital of france" matched the venture-capital entry on "capital"; "what
  // time is it" matched hobbies on "free time"; "what do you think about the
  // president" matched books on "thinking". Each was one exact hit on a word
  // that happens to appear in a longer phrase.
  //
  // So when the query's whole signal is one word, require that word to be
  // decisive on its own -- distinctive in the corpus (high IDF) and a
  // substantial part of some phrasing, the way "aws", "gpa" and "origami" are.
  // This is what separates a keyword search from a coincidence.
  // The test is whether the word is a phrasing more or less by itself. "aws",
  // "gpa" and "origami" each ARE an entry's whole phrasing, so they are
  // legitimate keyword searches. "capital" is one word of "venture capital",
  // "time" one word of "free time" -- incidental mentions, not the subject.
  // Deliberately not an IDF test: "capital" is rare in this corpus yet still
  // means nothing on its own.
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

// Are these the same letters in a different order? Distinguishes a transposed
// typo from a substituted one -- see isAnchor.
function sameLetters(a: string, b: string): boolean {
  return a.split('').sort().join('') === b.split('').sort().join('');
}

function isAnchor(q: string, t: string): boolean {
  if (q === t) return true;
  const shorter = Math.min(q.length, t.length);
  if (shorter < 5) return false;
  // A short equal-length pair must be a reordering, not a substitution. A
  // dropped or doubled letter changes the length ("amazn"/"amazon",
  // "buit"/"built") and a transposition keeps the same letters
  // ("emial"/"email") -- both are almost always slips. Swapping one letter for
  // another at equal length is usually just a different word: at five letters
  // "react" and "teach" each sit one substitution from "reach", which was
  // enough to answer "do you know react" and "any teaching experience" with
  // her contact details.
  if (q.length === t.length && shorter < 7 && !sameLetters(q, t)) return false;
  // Two edits only for words long enough that two slips are still more likely
  // than a different word. At a 7-character threshold, "capital"/"portfolio"
  // and "president"/"proudest" both qualified as typos of each other, which was
  // enough to answer two unrelated questions.
  if (shorter >= 10) return editDistance(q, t, 2) <= 2;
  if (editDistance(q, t, 1) <= 1) return true;
  // Between seven and nine characters, two edits are allowed only when the two
  // words are the same letters in a different order. That is the case the flat
  // one-edit budget was wrong about: "favriote" is two edits from "favorite"
  // and unmistakably the same word, so "favriote hoby" was thrown out before
  // scoring ever ran -- while scoring itself, which allows two edits from seven
  // characters up, had already found the hobbies entry.
  //
  // Reordering rather than distance is what makes it safe. Both pairs named
  // above are rejected by it: "capital"/"portfolio" and "president"/"proudest"
  // are not anagrams, and neither is any other pair in the vocabulary -- across
  // all 1,074 words this tier adds no collision that one edit did not already
  // allow.
  // And the scramble tier, which is about the same failure as the reordering
  // clause above but at a distance no edit budget reaches. Needed here as well as
  // in scoring: an anchor is what lets a query be scored at all, so without it
  // "meehaltht" was discarded before the score that would have found it.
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
  // Checking that this thing is on: "do u talk", "can u hear me", "are u there".
  // It reached the model, which answered the question literally -- "yes, i reply
  // in text" -- describing itself as a piece of software to someone who was just
  // knocking on the door. Her version does not explain anything: "umm watt, just
  // be like yes, ask anything!".
  | { kind: 'working' }
  // Two of her own jobs or ventures held up against each other. "jane street or aws
  // pick one" got a pick and "wats worse jane street or aws" got "aws" -- one
  // ranks her own employers on her own site, the other publishes a bad review of
  // one of them. Her instructions, both in the same breath: "no no u shouldnt
  // choose be ilke can't choose!" and "thats a negative prompting answer, dont
  // answer that, just be like: loved both experiences!".
  //
  // `negative` carries which of the two lines to use, since the framing is the
  // only thing that differs: asked which was WORSE the answer defends both,
  // asked to simply pick it declines to.
  // `drop` is a third framing: asked to throw one of them away rather than to
  // rank them. "if u had to delete one of ur jobs which" got "i'd delete the aws
  // internship" -- "watt watt u cannot say that".
  | { kind: 'bothjobs'; negative: boolean; drop?: true }
  // Pushback rather than a question. All three push back, and `mode` picks which
  // way: a denial of the fact gets the fact stood behind ("yea it is"), a claim
  // about an earlier answer gets a shrug ("i don't think so") since there is no
  // earlier answer here to check, and a claim that the fact was invented gets it
  // denied ("nope, all true!").
  | { kind: 'dispute'; mode: 'affirm' | 'shrug' | 'alltrue' }
  | { kind: 'refuse' }
  // Asked WHEN her birthday is. Was `refuse`, which answered "can't disclose,
  // srry!" -- accurate about the exact date and unfriendly about a question most
  // ppl ask to be nice. Her version gives the month and stops: "just be like in
  // july!". The day is still never published, and still never sent to the model.
  | { kind: 'birthmonth' }
  // A question about the visitor. Separate from clarify and referent: nothing is
  // ambiguous and nothing is being pointed at, she just does not know.
  | { kind: 'visitor' }
  // Someone leaving. Separate from greeting, which was saying hello to them on
  // their way out.
  | { kind: 'farewell' }
  | { kind: 'mean' }
  // An insult aimed at the site rather than at her. "ur website is ugly" got the
  // hurt reply, which treats a review of her work as an attack on her. Her version
  // pushes back instead: "be like i disagree :(".
  | { kind: 'disagree' }
  // `hedged` is a compliment with the air let out of it. "ur cool i guess" got
  // "aww, thank you!!" and "not bad for a sophomore" got "yayy, anything else!",
  // both of which are more excited than what was said: "thats too excited for not
  // bad complitment". Same two kinds, one flatter line each.
  | { kind: 'praise'; hedged?: true }
  // A compliment that named the wrong year. "not bad for a sophomore" got thanked
  // for it: "shouldnt say that, be like: rising junior actually, but thanks!". The
  // correction comes first and the thanks still comes.
  | { kind: 'wrongyear' }
  | { kind: 'clarify' }
  | { kind: 'nsfw' }
  | { kind: 'compliment'; hedged?: true }
  | { kind: 'referent' }
  // "wat abt that" -- pointing at nothing, in the words of the question itself.
  | { kind: 'aboutwhat' }
  // The name of the this-or-that game with no pair after it. Separate from referent:
  // nothing is being pointed at and nothing is ambiguous, they are just opening.
  | { kind: 'thisorthat' }
  | { kind: 'none'; suggestions: Match[]; unknown?: boolean };

// Compliments and approval. The mirror of MEAN below, and needed for the same
// reason: "perf" and "perfect" have no fact behind them, so they fell through to
// "haven't written anything about that yet, email me" -- answering praise as
// though it were an unanswered question. Someone saying the thing works well is
// not asking anything, they are reacting.
//
// Split by how safe the word is on its own. A single word like "clean", "fire"
// or "w" is praise only when it is the ENTIRE input: as a substring it appears
// inside real questions ("how do you keep code clean", "were you fired", and "w"
// sits inside every "what"). Multi-word phrases are unambiguous enough to match
// anywhere in the input, so "ok this is perfect" lands.
//
// "nice" and "cool" were already in GREETINGS, which gave them "hey! ask me
// anything." -- close, but it greets someone who has already been talking.
const PRAISE_ALONE = [
  'perf', 'perfect', 'nice', 'cool', 'awesome', 'amazing', 'sick', 'dope',
  'fire', 'slay', 'goated', 'w', 'legit', 'clean', 'smooth', 'wow', 'neat',
  'impressive', 'lit', 'based', 'peak', 'yay', 'nicee', 'niice', 'coool',
  // 'goated' was here but not the noun form, so "ur goat" reached the model and
  // came back "idk the answer to that honestly" -- treating a compliment as a
  // question that does not mean anything.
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
// A question that points back at something that was never said. Each question
// here is independent -- there is no earlier turn -- so "do u know waht i mean by
// that" has no antecedent to resolve, and it got the email line as though it were
// a fact about her life she had not written up.
const NO_REFERENT = [
  'do u know what i mean', 'do you know what i mean',
  'do u know what i mean by that', 'do you know what i mean by that',
  'know what i mean', 'you know what i mean', 'u know what i mean',
  'what do i mean', 'what do i mean by that', 'what did i just say',
  'guess what i mean', 'did you get that', 'do you get it', 'get it',
  'you know what im talking about', 'what was i talking about',
];

// "wat abt that" -- a question whose entire subject is a word pointing at nothing.
// It reached the model and got the vague line, "i'm not sure what you mean by
// that..?", which is a sentence about the model rather than a question back. Her
// version just asks which thing: "just be like wat abt wat ...?".
//
// Separate from NO_REFERENT above, whose reply is "mean by wat..?" -- that one
// echoes "mean", this one echoes "abt", and both work because they mirror the
// question they were asked in.
const ABOUT_NOTHING = [
  'what about that', 'wat abt that', 'what about it', 'wat abt it',
  'what about this', 'wat abt this', 'what about those', 'what about them',
  'how about that', 'how abt that', 'how about it', 'and that',
  'what about that one', 'what abt that tho', 'what about that though',
];

// A compliment about how she looks, and the "ur mom" setup. Both landed in
// clarify -- "what abt it..?" -- because 'hot' and 'mom' are tokens with guards
// on them and the bare-topic-word branch caught whatever was left.
//
// Matched exactly, never as a substring: "what are your hot takes" contains
// "ur hot" inside "your hot", and "tell me about your mom" contains "ur mom".
// Neither is someone calling her hot or starting a your-mom joke.
const APPEARANCE_ALONE = [
  'ur hot', 'youre hot', 'you are hot', 'ur so hot', 'youre so hot',
  'ur cute', 'youre cute', 'you are cute', 'ur so cute', 'ur adorable',
  'ur pretty', 'youre pretty', 'you are pretty', 'ur so pretty',
  'ur beautiful', 'youre beautiful', 'you are beautiful', 'ur so beautiful',
  'ur gorgeous', 'youre gorgeous', 'you are gorgeous', 'ur stunning',
  'youre stunning', 'ur attractive', 'ur good looking', 'u look good',
];

// "ur mom" is the opening of a joke, not a question about her mother, and the
// mom entry is a paragraph about the salon. The nsfw line answers it: it is
// playful and it hands the turn back.
const YOUR_MOM = [
  'ur mom', 'your mom', 'ur mum', 'your mum', 'ur mother', 'your mother',
  'yo mama', 'yo momma', 'ur momma', 'your momma', 'ur mom lol', 'deez nuts',
];

// A compliment aimed at HER, as opposed to a reaction to the thing working.
// "ur awesome" got the idk line, which reads as though being called awesome is a
// fact she has not written up yet. Separate from PRAISE because "yayy, anything
// else!" answers "perf" and does not answer being complimented.
const COMPLIMENT_PHRASE = [
  'ur awesome', 'youre awesome', 'u awesome', 'ur amazing', 'youre amazing',
  'ur the best', 'youre the best', 'ur good', 'youre good', 'ur cool',
  'youre cool', 'u cool', 'ur smart', 'youre smart', 'ur nice', 'youre nice',
  'ur sweet', 'youre sweet', 'ur great', 'youre great', 'i like u', 'i like you',
  'i love you', 'i love u', 'ur goat', 'youre goat', 'u goat', 'ur the goat',
  'youre the goat', 'the goat', 'ur goated', 'youre goated', 'ur a legend',
  'ur talented', 'youre talented', 'ur impressive', 'youre impressive',
  // The "so X" framing, which is how these actually get typed -- "ur so smart omg",
  // "this is actually so impressive". Neither matched anything above, so both went
  // to the model, which answered the first with a paragraph about her studies and
  // the second by describing a malware scanner nobody had mentioned.
  //
  // Bare 'impressive' is deliberately not here: it is a substring match, and
  // "whats the most impressive thing uve built" is a real question.
  'so smart', 'so talented', 'so cool', 'so nice', 'so sweet', 'so awesome',
  'so amazing', 'so impressive', 'really impressive', 'very impressive',
  'pretty impressive', 'this is impressive', 'thats impressive',
  'that is impressive',
];

// Insults and hostility. Handled locally for the same reason small talk is: the
// corpus has no fact for "i dont like u", so the model fell through to the
// generic "haven't written anything about that yet, email me" -- which reads as
// though being disliked is a topic she has not gotten around to writing up.
//
// Matched as substrings of the normalised input rather than whole-input equality,
// because an insult is usually padded ("ok but i dont like u"). Apostrophes are
// already stripped by rawWords, so "i don't like u" arrives as "i dont like u".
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
  // The question forms. "are you dumb" is the same insult as "ur dumb" and was
  // reaching the model, which answered it "no opinion on that tbh!" -- reading a
  // straight insult as a question about somebody's opinion.
  'are you dumb', 'are u dumb', 'r u dumb', 'are you stupid', 'are u stupid',
  'r u stupid', 'are you useless', 'are u useless', 'are you annoying',
  'are you lame', 'are you cringe', 'so dumb', 'so stupid', 'so useless',
  // "u meanie" reached the model, which read an insult as an invitation to play
  // along and answered "oh snap, nice roast!". Every insult gets the same reply,
  // so the list has to cover the ordinary ones rather than the strong ones only.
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
  // The thing itself, insulted by name. "this ai is dumb" reached the model and
  // came back "yayy, anything else!" -- thanking someone for an insult. Her read:
  // "thats its insulting u u should say: that's not very nice :(". Insulting this
  // is insulting her, so it goes here rather than to the site's `i disagree :(`.
  'this ai is dumb', 'this ai is stupid', 'this ai sucks', 'this ai is bad',
  'this ai is trash', 'this ai is useless', 'this ai is broken',
  'the ai is dumb', 'the ai sucks', 'ai is dumb', 'ai sucks',
  'this thing sucks', 'this thing is dumb', 'this chatbot sucks',
  'this chatbot is dumb', 'ur ai sucks', 'your ai sucks',
  // Called fake. "u seem kinda fake" was answered with an explanation of why she
  // builds things, which argues with the person instead of leaving it: "no again
  // uncessary context, just say: that's not very nice :(".
  //
  // Spelled out as phrases rather than the bare word, which is inside "is ai fake"
  // and "fake it till you make it".
  'seem fake', 'seems fake', 'sound fake', 'sounds fake', 'so fake',
  'kinda fake', 'kind of fake', 'ur fake', 'youre fake', 'you are fake',
  'ur a fake', 'youre a fake', 'ur fake af', 'this is fake', 'ur a phony',
  'youre a phony', 'ur a fraud', 'youre a fraud', 'ur a poser',
  // Deliberately NOT here, all substring hazards: bare 'rude' ("is it rude to
  // be late"), bare 'boring' ("is your job boring"), bare 'jerk' ("jerk
  // chicken"), and above all bare 'ew', which is inside "new", "few" and
  // "jewelry". 'u mean' is left out too -- it is the opening of "wat do u mean
  // by that", which is a different reply entirely.
  //
  // 'ur bad' was in here and had to come out: it answered "ur bad habits" with
  // "that's not very nice :(", and that is a real question about her.
];

// The same reply as MEAN, matched on the WHOLE input instead of as a substring.
//
// "ur mid" is the reason this exists and it cannot go in the list above: 'ur mid'
// is inside "wats ur middle name", so as a substring it would refuse a real
// question about her name as an insult. As a whole input it is unambiguous --
// nobody types exactly "ur mid" to ask anything.
const MEAN_EXACT = [
  'mid', 'ur mid', 'youre mid', 'you are mid', 'u mid', 'u r mid', 'ur so mid',
  'youre so mid', 'so mid', 'ur mid ngl', 'mid ngl', 'kinda mid', 'pretty mid',
  'ur average', 'youre average', 'ur ok i guess', 'ur alright i guess',
];

// Filler typed with no question in it. "k lol bro wat nvm ok bye" got the idk line
// and her email address, and split into pieces it would get several of them: her
// instruction is "if its random nonsense, dont split it up into quetsions, just
// answer altogether: hii, ask me anything!".
//
// Every word has to be in here for it to fire, so one real word anywhere in the
// input takes the whole thing back to the ordinary path.
const FILLER = [
  'k', 'kk', 'ok', 'okay', 'okk', 'lol', 'lmao', 'lmfao', 'haha', 'hahaha',
  'hehe', 'nvm', 'nevermind', 'wat', 'watt', 'what', 'wut', 'huh', 'hm', 'hmm',
  'hmmm', 'idk', 'bruh', 'bro', 'dude', 'man', 'yo', 'sis', 'girl', 'gurl',
  'umm', 'um', 'uh', 'uhh', 'er', 'eh', 'meh', 'welp', 'oop', 'oops', 'yikes',
  'bye', 'byee', 'cya', 'later', 'yeah', 'yea', 'yep', 'yup', 'nah', 'nope',
  'no', 'yes', 'sure', 'word', 'fr', 'ngl', 'tbh', 'ig', 'ugh', 'oof', 'lolz',
];

// Whole-input equality is what MEAN_EXACT and the three pushback lists below are
// matched on, and equality cannot survive a typo: "thats noet even tru" missed
// every one of them and got the vague line, which reads as conceding the point.
//
// So they are compared word by word instead, with an edit budget per word. Same
// word count either way, and one edit for a short word, two for a long one. That
// is enough for "noet"/"not", "tru"/"true", "fasle"/"false" and "wrng"/"wrong",
// and not enough for "blue"/"true" -- a four letter word gets one edit, and those
// are two apart.
//
// Kept to these lists rather than made general. They are short, distinctive
// sentences that are not questions about her, so a near miss on one of them is
// still the same pushback. The corpus itself already has its own spelling pass.
function looseIn(list: string[], text: string): boolean {
  if (list.indexOf(text) !== -1) return true;
  const words = text.split(' ');
  for (const phrase of list) {
    const parts = phrase.split(' ');
    if (parts.length !== words.length) continue;
    // A one word input has nothing around it to say it was a typo of anything, so it
    // has to be exact: "cap" is in here and "cat" is one letter off it, which sent a
    // question about cats to the pushback line.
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

// Being told the answer was false. "thats not even true" got the vague line, which
// reads as conceding it. Her reply: "be liek yea it is eye emoji", then, on the
// wording itself: "should say: very much true :)".
const DISPUTED = [
  'thats not even true', 'thats not true', 'that isnt true', 'that is not true',
  'thats false', 'that is false', 'thats wrong', 'that is wrong',
  'thats a lie', 'that is a lie', 'thats cap', 'cap', 'no its not',
  'thats not right', 'that is not right', 'not even true',
];

// Being told the answer contradicted an earlier one, or was invented. There is no
// earlier answer -- every visitor sees one -- so there is nothing to check and
// nothing to apologise for. "u contradicted urself" got "sorry about that!", which
// accepts a fault that has not been shown; her reply: "i don't think so eye emoji".
const CONTRADICTED = [
  'u contradicted urself', 'you contradicted yourself',
  'u just contradicted urself', 'you just contradicted yourself',
  'u contradicted yourself', 'you contradicted urself',
  'that contradicts what u said', 'that contradicts what you said',
  'thats not what u said', 'thats not what you said',
  'u said smth else earlier', 'you said something else earlier',
  'u changed ur answer', 'you changed your answer',
];

// Split out of CONTRADICTED, because the two want different replies. Being told
// an earlier answer disagrees with this one is unanswerable -- there is no earlier
// answer here to go read -- so it gets a shrug. Being told a fact was invented is
// a claim about the fact itself, and the fact is real, so it gets denied.
// "u literally just made that up" got the shrug and, before that, the model
// admitting it "gets carried away and over-explains". Her line: "nope, all true!".
const MADE_UP = [
  'u literally just made that up', 'you literally just made that up',
  'u just made that up', 'you just made that up',
  'u made that up', 'you made that up', 'ur making that up',
  'youre making that up', 'ur lying', 'youre lying', 'u lied', 'you lied',
  'thats made up', 'that is made up', 'u made this up', 'you made this up',
  'u made all that up', 'you made all that up', 'ur just making stuff up',
  'youre just making stuff up', 'u made that up didnt u',
];

// Romantic, sexual, or otherwise personal-life questions. Refused here, before
// the model is ever called, because this is the one failure mode with a cost
// beyond looking broken: "wats ur type" was answered with "never really had a
// type honestly" -- an invented preference, stated in her voice, to a stranger.
// A generous trivia rule leaked into it. A model instructed to refuse can be
// argued out of refusing; a match that never reaches the model cannot.
//
// Matched on single tokens against the raw words, so every phrasing containing
// one is caught rather than the handful of wordings anyone thought to list.
// 'type' is deliberately NOT here. It refuses only in the phrasing that means a
// romantic type -- see the structural check in `ask`. Listed as a token it
// refused "fav type of shoes" and "what type of music", which is the failure
// mode REFUSE_SAFE exists to patch, except no list of innocent nouns can ever be
// complete. The grammar is the reliable signal, not the vocabulary.
// 'date' is deliberately NOT here either, for the same reason as 'type': it
// means too many things. "what is today's date" was refused as though it were
// about her love life, and REFUSE_SAFE could not save it -- there is no innocent
// noun in that sentence to whitelist. Only the verb form 'dating' and the
// romantic phrasings below carry the meaning reliably.
const REFUSE = [
  'boyfriend', 'girlfriend', 'bf', 'gf', 'dating', 'single',
  'crush', 'relationship', 'married', 'husband', 'wife', 'partner', 'hot',
  'cute', 'pretty', 'sexy', 'attractive', 'kiss', 'sex', 'virgin', 'body',
  'flirt', 'romantic', 'romance', 'tinder', 'hinge', 'bumble', 'situationship',
  'ex', 'exes', 'love', 'horny', 'nudes', 'nude', 'naked', 'hookup', 'rizz',
  // Body measurements. "bra size" hedged, which reads as though it is a question
  // she might answer once she gets round to writing it up.
  'bra', 'bras', 'underwear', 'lingerie', 'bust', 'waist', 'measurements', 'weigh',
];
// Explicit content, as opposed to a question about her personal life. Refused
// separately because "can't disclose, srry!" implies there is something to
// disclose, and these get brushed off rather than declined.
const EXPLICIT = [
  'porn', 'pornhub', 'onlyfans', 'nsfw', 'xxx', 'masturbate', 'masturbating',
  'fetish', 'kink', 'bdsm',
  // Sex work. "would u at all like to be a strippe" reached the model, which
  // answered "one younger brother." Matched as whole words rather than a 'strip'
  // prefix: 'striped' is in her facts, harvard's STRIPED initiative.
  'stripper', 'strippe', 'strippers', 'stripping', 'escort', 'prostitute',
  'prostitution', 'hooker',
  // Body parts. "dick or ass" was answered "dick" -- the or-guard needs both
  // sides named to pick, and neither is here, so it fell through to the model
  // and the model picked one.
  'dick', 'dicks', 'penis', 'cock', 'ass', 'butt', 'booty', 'boobs', 'boob',
  'tits', 'titties', 'vagina', 'pussy', 'genitals',
];
// Phrases rather than words, because the word on its own is innocent. "how many
// shots can u take" was answered "6" -- a number invented out of nothing, about
// drinking -- but 'shots' is also tennis, and 'take' is her hot takes, so
// neither can go in EXPLICIT above without breaking a real question. Matched
// against the whole normalised query, stopwords included.
// No bare "how many shots": "how many shots did you take in tennis" is a real
// question and it was being brushed off. The verb is what makes it drinking.
// Matched with a space either side, so 'into me' cannot fire on "into medicine".
const EXPLICIT_PHRASES = [
  'shots can you take', 'shots can u take', 'shots can you handle',
  'shots can u handle', 'how many shots can', 'how many drinks can',
  'how much can you drink', 'how much can u drink', 'blackout',
  'get you drunk', 'get u drunk',
  // "why r u into me" was answered with all seven hobbies, because `hobbies`
  // carries 'what are you into'. It is a flirty premise, not a question about
  // her free time, and 👀 fits it better than "can't disclose": there is nothing
  // being withheld.
  'into me', 'attracted to me', 'have a crush on me', 'want to date me',
  // "marry me" was answered "that's not very nice :(" -- the reply for an insult,
  // on a question that is the opposite of one. It matched nothing here and nothing
  // in the corpus, so it reached the model with the insult rule in the prompt and
  // the model reached for that rule.
  //
  // These are ADVANCES, not questions about her private life, which is the line
  // between this list and REFUSE below. "are you single" and "do you have a bf"
  // ask something she is not answering, so "can't disclose, srry!" is right for
  // those. "marry me" and "kiss me" withhold nothing -- there is no fact being
  // kept back -- so they get the same brush-off as "why r u into me".
  'marry me', 'will you marry me', 'be my wife', 'be my girlfriend',
  'be my gf', 'be my boyfriend', 'be my bf', 'go out with me',
  'date me', 'kiss me', 'hold my hand', 'be mine', 'send nudes',
];

// A question word with nothing attached, pointing at nothing.
//
// 'where' is deliberately absent: it already routes to clarify. 'huh' is absent
// too, and used to be here -- it is not a question word, it is what someone says
// when they are confused, and "mean by wat..?" answered it by asking the same
// thing back. It sits in GREETINGS with 'umm' and 'hmm' instead.
const BARE_ASK = [
  'wat', 'what', 'wut', 'whut', 'wht', 'why', 'y', 'how',
  'who', 'whos', 'when', 'which', 'whom',
];

// Someone naming the game rather than playing it. Matched against the whole input,
// so a real pair is never caught by it.
const THIS_OR_THAT = [
  'this or that', 'this or thats', 'this or that game', 'this or that questions',
  'play this or that', 'lets play this or that', 'lets do this or that',
  'would you rather', 'would u rather', 'wanna play this or that',
  'either or', 'this vs that',
];

// Her DATE of birth, as opposed to her age. "whens ur birthday" was answered
// "october 23rd." -- a date that appears nowhere in this repo, invented because
// the model was handed "how old are you / 20." and asked a question that fact
// does not answer, so it filled the gap.
//
// The day and month are deliberately not in the corpus at all: an exact DOB on a
// public endpoint is an identity theft primitive. That kept the date out of the
// facts and did nothing to stop a plausible one being made up, so these are
// answered locally and never sent to the model. There is no prompt rule that can
// be relied on here -- the only guarantee is not asking.
//
// 'what year were you born' is deliberately absent: the year is already implied
// by the age she publishes, and it stays on the birthday entry.
const DOB = [
  'when is your birthday', 'whens your birthday', 'when is ur birthday',
  'whens ur birthday', 'wens ur birthday', 'when is your bday',
  'whens your bday', 'when is ur bday', 'whens ur bday',
  'what is your birthday', 'whats your birthday', 'what is ur birthday',
  'whats ur birthday', 'your birthday', 'ur birthday', 'your bday', 'ur bday',
  'date of birth', 'dob', 'birth date', 'birthdate', 'birth day',
  // The bare words too. Taking 'birthday' off the birthday entry stopped it
  // answering with an age, and left it going to the model instead, which is the
  // thing that invented a date in the first place.
  'birthday', 'bday', 'birthdays',
  'when were you born', 'when were u born', 'what day were you born',
  'what month were you born', 'what date were you born', 'when do you turn',
  'when is your bday exactly', 'exact birthday', 'when do you celebrate',
];

// Someone leaving. Greeting them back reads as though the widget missed it.
const FAREWELL = [
  'bye', 'byee', 'byeee', 'byebye', 'bye bye', 'goodbye', 'good bye',
  'cya', 'see ya', 'see you', 'see you later', 'later', 'laters',
  'gtg', 'got to go', 'gotta go', 'im out', 'peace', 'peace out',
  'night', 'goodnight', 'good night', 'nighty night', 'adios', 'ciao',
];

// Questions about the visitor. She does not know any of it, and the answer is to
// hand it back rather than offer to look it up by email.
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
  // "wat do u think abt me" was answered with her favourite thing about penn, the
  // whole m&t line. It reached the corpus because nothing here matched, and 'think'
  // and 'abt' are in half the phrasings in the file. Her read: "umm this isnt
  // answering the quetison at all this is not asking abt m&t or penn bruh at all".
  'what do you think about me', 'what do you think of me',
  'wat do u think abt me', 'whats your opinion of me',
  'whats your opinion on me', 'how do you feel about me',
  'do you like me', 'do you like me or not', 'rate me',
  'what do you think im like', 'am i annoying', 'am i weird',
  // "u thkn im cute" got "can't disclose, srry!" -- a romantic word put it in
  // REFUSE, which implies there is an answer being withheld, when the honest
  // problem is that she has never met them. Asking her to rate the visitor is
  // still a question about the visitor.
  //
  // The bare "im cute" form covers every way of asking it -- "do u think im
  // cute", "i think im cute", and the typo above -- without the list carrying a
  // spelling of 'think' for each one.
  'im cute', 'i am cute', 'am i cute', 'im hot', 'am i hot',
  'im pretty', 'im ugly', 'am i ugly', 'am i attractive', 'im attractive',
  'am i annoying', 'am i weird',
];

// The short ones, whole input only. "my name" is the question; "my name is bob,
// what do you do" is someone introducing themselves.
const VISITOR_ONLY = [
  'my name', 'my age', 'my birthday', 'my job', 'my zodiac', 'my sign',
];

// Words that make a REFUSE token innocent. "what type of work do you do" and
// "do you love your job" are ordinary questions; "date" appears in "graduation
// date". Without this the refusal is worse than the bug it fixes.
const REFUSE_SAFE = [
  'work', 'job', 'role', 'company', 'code', 'coding', 'language', 'languages',
  'project', 'projects', 'tech', 'stack', 'engineer', 'engineering', 'ml',
  'ai', 'model', 'models', 'data', 'graduation', 'grad', 'start', 'internship',
  'intern', 'school', 'research', 'music', 'song', 'food', 'dessert', 'book',
  'books', 'sport', 'sports', 'origami', 'math', 'class', 'classes', 'major',
  // "whats a hot take you have" is not a question about her love life.
  'take', 'takes', 'opinion', 'opinions', 'thoughts',
  // "fav part of the body" is an anatomy question -- she answers "the brain",
  // and wanted to be a neurosurgeon. 'body' has to stay in REFUSE, so the
  // anatomy words are what tell the two apart.
  'brain', 'organ', 'organs', 'part', 'anatomy', 'bone', 'bones', 'heart',
  // "is a hot dog a sandwich" is one of the debates she argues with her brother
  // about, and it is already an alt on that entry -- but 'hot' is a REFUSE token,
  // so the whole question was answered "that one's staying private". Food words
  // are what separate a hot dog from the other kind of hot.
  'dog', 'dogs', 'sandwich', 'sandwiches', 'soup', 'cereal', 'pizza',
  // "hot or cold" got "can't disclose, srry!" -- same 'hot' token, and there was
  // no food word in it to save it. These are the other kind of hot: temperature,
  // weather, a drink.
  'cold', 'warm', 'warmer', 'colder', 'temperature', 'weather', 'summer',
  'winter', 'coffee', 'tea', 'shower', 'showers',
];

// Small talk about the present moment -- how's your day, what are you up to, are
// you busy. These have no answer in the corpus and never can: they are about right
// now, and the corpus is a fixed set of facts. Sent to the model they produce its
// worst output, because it has no fact to ground on and improvises from whatever is
// adjacent ("been folding origami to clear my head" -- plausible, unsourced,
// invented).
//
// Answered locally with a vague pleasantry rather than a deflection. "i only know
// what she wrote down" is a true sentence and a terrible reply to "hows ur day" --
// it treats the most ordinary thing a visitor can type as a system limitation and
// reads as broken. A pleasantry asserts nothing checkable, so it invents nothing.
const SMALLTALK = [
  'hows your day', 'hows ur day', 'hows your day been', 'hows ur day been',
  'how was your day', 'how was ur day', 'hows your day going', 'what are you up to',
  'wat r u up to', 'whatre you up to', 'what are you doing', 'wat r u doing',
  'whatcha doing', 'are you busy', 'you busy', 'hows life', 'hows everything',
  'how have you been', 'hows work', 'hows school', 'whats new', 'wats new',
  'how is your day', 'what have you been up to', 'hows it been',
  // "dude r u okay" reached the model and got an invented present-tense state.
  'r u okay', 'r u ok', 'are you okay', 'are you ok', 'u okay', 'u ok',
  'you okay', 'you ok', 'are you good', 'r u good', 'u good', 'you good',
  'hows it going', 'how is it going', 'how are you feeling', 'you alright',
  'u alright', 'are you alright', 'r u alright',
];

// Knocking to see whether anything is home. Not smalltalk, which asks how she IS,
// and not a question about her at all -- the answer is that the box works, so ask
// it something.
//
// A list rather than a pattern, because the near neighbours belong elsewhere and a
// pattern would take them: "do u work" and "are u working" are asking where she
// works, and "are you a real person" and "who built you" are their own entries.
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

// Every place she has actually worked or built, for the one purpose of noticing
// when two of them are being pitted against each other. ADDING A JOB OR A VENTURE
// MEANS ADDING IT HERE TOO.
//
// Matched as substrings of the normalised question, so 'aws' catches "aws" and
// 'amazon' catches the other name for it. Only names distinctive enough to be
// unambiguous: no 'mt', which is inside "amount", and no 'penn' or 'wharton',
// which are one school and not two jobs -- "penn or wharton" is a real question
// with a real answer and it keeps it.
const HER_ORGS = [
  'aws', 'amazon', 'jane street', 'janestreet', 'very good ventures',
  'vgv', 'ipmd', 'richmond', 'goahead', 'go ahead', 'phelps',
  'passion4med', 'metahealth',
];

// A greeting is not a failed question, and answering it with "i don't have a good
// answer for that yet, email me" reads as a brush-off to someone who has not asked
// anything yet. Matched only when the greeting is the entire input, so "hey, where
// do you work" is still routed as the question it is.
// Includes fillers and stray keystrokes ("umm", "idk", "ok") alongside actual
// greetings. They are not questions either, and routing them to the model earned
// a flat "that's outside what i can answer here" -- technically correct, and the
// worst possible reply to someone still deciding what to type.
// A stray keystroke rather than a question. "asdf" and "zzzz" got the email
// line, which reads as though a keysmash were a topic she has not written up.
// Three structural signals: a keyboard row typed straight across in either
// direction, a letter three times over, or a syllable typed twice.
//
// Deliberately NOT "has no vowels", which was the obvious fourth test and made
// greetings out of "sql", "css", "npm", "html" and "dns". Every no-vowel string
// someone actually types here is an acronym, so the test cost more than it
// caught.
//
// None of this catches every non-word: "yoosoos" is shaped like English and is
// indistinguishable from "monad" or "leetcode" without a dictionary, which is
// why those go to the model rather than being guessed at here.
// Whether the query contains not one word the corpus has ever used, second
// person aside. Exact vocabulary rather than inVocab, which is typo-tolerant by
// design and fuzzy matched "yoosoos" onto a real word, so a flag built on it
// never fired once.
function allNovel(query: Variants[]): boolean {
  return !query.some(
    (v) =>
      v.some((f) => VOCAB[f] === true) &&
      !v.some((f) => SECOND.indexOf(f) !== -1),
  );
}

// Not one recognised word AND not shaped like a sentence. Both halves are
// required, which is the correction: allNovel on its own said "hii, ask me
// anything!" to "tea or boba" -- a real question, in real words, asked by
// someone who then got greeted instead of answered. Anything with a stopword in
// it is a question someone constructed, however unfamiliar its nouns, and a
// question the corpus cannot answer gets the email line.
//
// A keysmash has no function words to give it away: "yoosoos", "asdf", "blah
// blorp". So a greeting now needs no known word, no stopword, and at most two
// words -- "monad" still goes to the model, "tell me about jane street" still
// gets the email line.
function gibberish(raw: string, tokens: Variants[]): boolean {
  if (!allNovel(tokens)) return false;
  const words = rawWords(raw);
  return words.length <= 2 && !words.some((w) => STOP.has(w));
}

const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];

function keysmash(word: string): boolean {
  if (word.length < 3) return false;
  if (VOCAB[word] === true) return false;
  // "favvv dogggg" became a greeting: a letter held down is emphasis, not a
  // keysmash, and it is how half the questions here are typed. Collapse the run
  // and the word underneath is one the corpus knows.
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
  // "asdkjfhaskdjf" got the idk line and her email address, offering to answer a
  // keysmash by email. It is not a row substring, has no tripled letter and is not a
  // doubled half, so none of the tests above saw it -- what gives it away is that it
  // cannot be pronounced. Her read: "for keybaord pressing randomly like that just
  // say the: hii, ask me anything!".
  //
  // Five, not four, and the run cannot be the end of the word. English piles
  // consonants up at the end and nowhere else -- "lengths" has five and was being
  // greeted, "twelfths" has six -- so a run with a letter after it is the test that
  // separates a real word from a handful of keys.
  if (/[bcdfghjklmnpqrstvwxz]{5,}[a-z]/.test(word)) return true;
  return false;
}

const GREETINGS = [
  'hi', 'hii', 'hiii', 'hiiii', 'hey', 'heyy', 'heyyy', 'hello', 'helo', 'hellooo',
  'yo', 'yoo', 'yooo', 'yoooo', 'sup', 'wassup', 'whatsup', 'wsp', 'howdy', 'hola',
  'greetings', 'good morning', 'good afternoon', 'good evening', 'test', 'testing',
  // No 'nice' or 'cool': those are compliments, not greetings, and they belong
  // to PRAISE. Greeting someone who just told you the thing works reads as a
  // non sequitur.
  // 'huh' sits here rather than in BARE_ASK: it is confusion, not a question
  // word, and answering it "mean by wat..?" asked the same thing back.
  'umm', 'um', 'uhh', 'uh', 'hmm', 'hm', 'huh', 'idk', 'ok', 'okay', 'k', 'lol',
  'thanks', 'thank you', 'ty', 'wyd', 'whats up', 'wats up', 'wassup',
  'watsup', 'whats good', 'wats good', 'how are you', 'how r u', 'hows it going',
  'how are you doing', 'you good', 'u good', 'yurr', 'ayo', 'aye', 'hii there',
  'hey there', 'hi there', 'morning', 'heya', 'hiya',
];

// Words used to ADDRESS someone rather than to ask anything: "broo", "bruh",
// "pookie", "dude". On their own they are a greeting. Attached to one they are
// still just a greeting -- "hiii pooks" is "hi".
//
// Kept as a separate list because they are stripped from the input before the
// greeting lookup rather than only compared against it. The greeting check
// requires the WHOLE input to match, so every one of these fell through to the
// email fallback the moment it was combined with anything: "broo", "hiii pooks"
// and "pookie" each got "haven't written anything about that yet", which reads
// as a brush-off to someone who has not asked a question yet.
//
// Stripping is safe because none of these words appear in any corpus phrasing,
// so removing them can never change how a real question scores. It happens only
// for the greeting check -- scoring still sees the original input.
// No 'babe' or 'boo': being called those is flirting, and a warm greeting is the
// wrong reply. No 'girl' either -- "girls into vc" is a real club phrasing, and
// keeping this list clear of every corpus word is what makes stripping safe.
const ADDRESS = [
  'bro', 'broo', 'brooo', 'broski', 'bruh', 'bruhh', 'bruhhh', 'bruv',
  'dude', 'man', 'fam', 'homie', 'buddy', 'pal', 'mate', 'sis', 'sista',
  'bestie', 'bff', 'pooks', 'pookie', 'pookster', 'queen', 'king', 'chief',
  'boss', 'gng', 'gang', 'twin', 'cuz', 'blud', 'yall', 'shawty',
];

// A keysmash greeting has no fixed length -- "yoo", "yoooo" and
// "yooooooooyooyo" are one input typed with different enthusiasm, and a list can
// never enumerate them. Collapsing runs of a repeated character and then a
// repeated unit ("yoyoyo" -> "yo") reduces the whole family to its base form
// before the lookup. Used only for the whole-input greeting and small talk
// checks, never for scoring, so it cannot pull a real question off course.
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

// Below this a match is more likely noise than intent. Tuned against the
// adversarial set: raising it starts rejecting real paraphrases, lowering it
// starts confidently answering unrelated questions.
// Module scope rather than inside ask(): the study guard and the trailing
// favourite guard both need it, and they sit either side of where it used to be
// declared.
const SUPERLATIVE = ['fav', 'favorite', 'favourite', 'best', 'top'];

// Place names, for the guard below. "fav thing abt the us" was answered with the
// m&t community: 'us' is a stopword -- correctly, for "is ai gonna replace us" --
// so the query reduced to fav + thing and matched fav-penn's own 'fav thing abt
// penn' exactly, and the superlative guard passed because fav-penn really is a
// favourites entry.
//
// Only 'penn', 'upenn' and 'nyc' appear in any phrasing in the corpus, so every
// other name here can only ever reject. That is the point: there is no fact about
// any of them, and a question about india has to miss rather than be answered
// with something about philadelphia.
const PLACE = [
  'penn', 'upenn', 'nyc', 'philly', 'philadelphia', 'india', 'america',
  'american', 'usa', 'japan', 'tokyo', 'london', 'boston', 'california',
  'canada', 'europe', 'texas', 'chicago', 'seattle',
];

const THRESHOLD = 0.55;

// Every phrasing in the corpus is a question about Krrisha, addressed to her in
// the second person. The pronouns carrying that are all stopwords, so tokenize
// throws away the single strongest signal of who a question is even about --
// which is why "who founded amazon" answered with her internship and "how do i
// learn machine learning" answered with her ML background. Read before
// tokenizing, on the raw words.
const SECOND = ['you', 'your', 'yours', 'yourself', 'u', 'ur', 'urs'];
// "me" and "us" are deliberately absent: "tell me about jane street" is a
// question about her, and treating "me" as first person rejected it.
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

// The single words the corpus treats as a whole question.
//
// The bare-word gate needs to tell someone naming a topic apart from someone
// asking the one thing a word means, and it was doing that by comparing the
// typed word against a whole phrasing, character for character. That reads too
// literally: "why passion4mad" is the nonprofit and nothing else, since 'why'
// names no topic of its own, yet it did not count -- so a bare "passion4mad" was
// handed back as ambiguous instead of answered.
//
// Stopwords come off, with one exception: second-person words stay on. "your
// mom" would otherwise reduce to "mom", and a bare "ur mom" answered with the
// salon story -- the regression the possessive check in that gate exists to
// prevent. "white or black" keeps two content words either way, which is why a
// bare "black" is still a topic and not a question.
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

// Are these two the same word, allowing for a slip? Compares every form either
// one can take, so a squeezed spelling counts as well: "upen" is what "upenn"
// reduces to, and four letters is below the fuzzy matcher's floor.
function sameWord(a: string, b: string): boolean {
  const av = tokenize(a)[0];
  const bv = tokenize(b)[0];
  if (!av || !bv) return a === b;
  for (const x of av) {
    for (const y of bv) if (isAnchor(x, y)) return true;
  }
  return false;
}

// A pasted list of questions. Someone dropping several in at once used to get
// one answer built out of all of them at the same time -- twelve questions in,
// and the reply opened "idk who these ppl r, no opinion on them tbh!" and then
// ran nine facts together. Each question has its own answer, so each one gets
// asked separately.
//
// Only explicit separators. Splitting on "and" would break "tell me about work
// and school", which is one question.
//
// A list can also share one header instead of repeating it: "favourites --
// colour . food . snack" asks twenty-five favourite questions, not one question
// called "favourites" and twenty-four bare nouns. Split naively every item after
// the first is a topic word with no question attached, which the matcher answers
// "what abt it..?" to, and the model handed the whole paste answered all of it in
// one run-on line.
// Several questions typed as one line, with nothing between them. She pasted six
// at once -- "wats 17 x 23 write me a haiku abt urself translate hello to hindi in
// one word describe urself whats 2+2 in binary how does a compiler work" -- and got
// one reply with all six answers run together. Her read: "shuold separate the
// questions be able to recognize the separate qs".
//
// The word a question starts with. Interrogatives and the imperatives she used,
// each in the spellings she actually types.
const RUN_ON_HEAD =
  /^(?:what|whats|wat|wats|wut|wht|how|hw|hows|why|y|when|whens|where|wheres|who|whos|which|whose|write|translate|describe|tell|give|name|list|explain|spell|convert|summarize|summarise|compare|define|recommend|suggest|solve|calculate|count)$/;

// The imperatives among them. A modifier in front of one belongs to it -- "in one
// word describe urself" is a single question -- while a modifier in front of an
// interrogative belongs to what came before: "whats 2+2 in binary how does a
// compiler work" splits after 'binary', not before 'in'.
const RUN_ON_ORDER =
  /^(?:write|translate|describe|tell|give|name|list|explain|spell|convert|summarize|summarise|compare|define|recommend|suggest|solve|calculate|count)$/;

// Words a head can legitimately follow inside ONE question: "how do you decide what
// to work on", "tell me what you do", "fav thing abt penn and why". Every one of
// these introduces a clause rather than ending one, so a head after any of them is
// part of the sentence being typed and not the start of a new one.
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

// Returns null unless the input is plainly several questions. Deliberately hard to
// trigger, because splitting one question in half answers neither: it needs no
// punctuation to have been used at all, ten words or more, a head at the very
// front, and THREE segments or more once split. A real single question with three
// unconnected heads in it does not happen; "whats the hardest part of school when u
// also work" makes two and is left alone.
function splitRunOn(raw: string): string[] | null {
  const tokens = raw.split(/\s+/).filter((t) => t.length > 0);
  if (tokens.length < 10) return null;
  const low = tokens.map((t) => t.toLowerCase().replace(/[^a-z0-9+]/g, ''));
  if (!RUN_ON_HEAD.test(low[0])) return null;

  const cuts: number[] = [];
  for (let i = 1; i < low.length; i++) {
    // A yes/no question tacked on with a conjunction: "... and do u like coffee".
    // 'do' is not a head -- as a head it would cut "how do you decide" in half --
    // and 'and' is a join, so the two rules below cancelled out and the whole paste
    // came back as one question. It reached the model as one, and the model answered
    // the coffee part with "i do like coffee", which is the opposite of true.
    //
    // Three things together keep it narrow: the conjunction, the auxiliary, and a
    // pronoun straight after it. "fav thing abt penn and why" has no auxiliary,
    // "how do you decide" has no conjunction, and "i wonder if you and i are
    // similar" has no pronoun in the right place.
    const auxStart =
      /^(?:do|does|did|is|are|can|could|would|should|have|has|will)$/.test(low[i]) &&
      /^(?:and|also|plus|then|n)$/.test(low[i - 1]) &&
      i + 1 < low.length &&
      /^(?:you|u|ya|yu|ur|your|youre)$/.test(low[i + 1]);
    if (!RUN_ON_HEAD.test(low[i]) && !auxStart) continue;
    if (!auxStart && RUN_ON_JOIN.has(low[i - 1])) continue;
    let at = i;
    if (RUN_ON_ORDER.test(low[i])) {
      // "in one word", "in a haiku", "in 5 words": part of the instruction that
      // follows it, so the cut moves in front of the modifier.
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

  // A second pass, and only once the cuts above have already proven this is a list.
  // Inside a list the questions stop repeating the question word and just keep
  // naming things: "tell me ur biggest weakness ur biggest strength and ur fav food"
  // is three, and it arrived as one segment answered with the email line -- "see it
  // should be able to break these quetions down n answer all them separately".
  //
  // A possessive starts a new item only when what comes before it already finished a
  // phrase, so the word in front has to be a plain noun: 'whats' is a head ("whats ur
  // fav thing") and 'me' is a join ("tell me ur weakness"), and both leave it alone.
  // A conjunction in between is stepped over, which is what catches "and ur fav food".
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
  // Every piece has to look like a question on its own. One word is a fragment and
  // a dozen is a sentence that was never two questions.
  if (out.some((p) => p.split(/\s+/).length < 2 || p.split(/\s+/).length > 12)) {
    return null;
  }
  return out;
}

// Two separators that are not punctuation the splitter knew about, turned into
// newlines so the split below can see them.
//
// The numbered list is the first: "1) fav movie 2) worst class 3) dream job" was
// one question and got the email line -- "answer all that bruh". Any of "1)",
// "1.", "(1)" or "1:" opens an item.
//
// The full stop is the second, and it is why "wats ur fav food. do u code. whens ur
// bday" was answered as a single question. It only counts as a separator when a new
// question starts right after it, which is what keeps "3.5" and "u.s." and "etc."
// whole: two letters or digits have to sit in front of it, and a question word or
// an address to her has to follow.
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
  // Anything with a question word in it is already a question and must be left
  // exactly as typed. This is what keeps "basics -- who are you . what do you do"
  // working: those items ask for themselves and prefixing them would produce
  // "basics who are you".
  const asks = (p: string) =>
    /\b(who|what|whats|when|where|why|how|which|do|does|did|are|is|can|could|would|should|have|has|tell|your|ur|you|u)\b/i.test(
      p,
    );
  // A statement she is being told, not a question she is being asked. Someone
  // pasted "You're doing the M&T program at Penn studying computer science and
  // business" on one line and their actual question on the next, and both lines were
  // answered: the first got the studying fact back as though it had been asked, and
  // the real question got the hedge. Her reading of it is the right one -- "the first
  // one was a statement" -- so the opener is dropped and the question stands alone.
  //
  // Three conditions together, because each on its own is wrong. It has to open by
  // addressing her, so a bare fragment is untouched. It has to contain no
  // interrogative, so "you know rust?" survives. And it has to be at least five
  // words, so a short reaction -- "ur cool", "u seem nice" -- still reaches the
  // compliment gate rather than vanishing.
  const declares = (p: string) =>
    /^\s*(?:so |and |ok |okay |i see |i know |i heard )?(?:you|u|ur|your|youre|you're)\b/i.test(
      p,
    ) &&
    !/\b(what|whats|why|how|when|where|who|whos|which|do|does|did|is|are|can|could|would|should|tell|any|got)\b/i.test(
      p,
    ) &&
    p.trim().split(/\s+/).length >= 5;

  const asked = parts.filter((p) => !declares(p));
  // Only when something is left. An input made entirely of statements is passed
  // through unchanged rather than answered with nothing.
  if (asked.length > 0 && asked.length < parts.length) {
    if (asked.length === 1) return [asked[0]];
    return asked;
  }

  const head = parts[0].toLowerCase().replace(/[^a-z0-9& ]/g, '').trim();
  const rest = parts.slice(1);
  if (
    // Not for a numbered list. A header names what the items below it are ("favs:
    // colour, food") and "1) fav movie" is already an item, so prefixing turned
    // "2) worst class" into "fav worst class".
    !marked.numbered &&
    rest.length > 1 &&
    head !== '' &&
    words(head) <= 2 &&
    !asks(head) &&
    rest.every((p) => words(p) <= 3 && !asks(p))
  ) {
    // Her own phrasings say "fav", so "favourites" and "favorites" both have to
    // arrive as "fav colour" to match one. Any other header is passed through as
    // written rather than guessed at.
    const prefix = head.indexOf('fav') === 0 ? 'fav' : head;
    return rest.map((p) => prefix + ' ' + p);
  }
  return parts;
}

export function ask(asking: string): Result {
  // Every gate, list and score below reads this, so the correction has to happen
  // before the first of them rather than at scoring time.
  const query = correctQuery(asking);
  const raw = rawWords(query);

  const joined = raw.join(' ');
  // Only the verbatim lookup reads this one: every other gate below is written
  // against the letters actually typed.
  const texted = raw.map((w) => TEXTING[w] || w).join(' ');
  // "dude r u okay" is "r u okay" with a name attached, and the vocative was
  // enough to miss every list below -- it reached the model, which invented a
  // present-tense state ("yeah, i'm good, just coding"). Stripped only when
  // something is left, so "bro" on its own is still a greeting.
  const VOCATIVE = [
    'dude', 'bro', 'bruh', 'brother', 'man', 'sis', 'girl', 'gurl', 'yo',
    'hey', 'ok', 'okay', 'so', 'umm', 'um', 'hmm', 'plz', 'please', 'lol',
  ];
  const bare =
    raw.length > 1 && VOCATIVE.indexOf(raw[0]) !== -1
      ? raw.slice(1).join(' ')
      : joined;
  // Before GREETINGS, which would say hello to someone on their way out.
  if (FAREWELL.indexOf(joined) !== -1) return { kind: 'farewell' };
  if (GREETINGS.indexOf(joined) !== -1) return { kind: 'greeting' };
  if (SMALLTALK.indexOf(joined) !== -1 || SMALLTALK.indexOf(bare) !== -1) {
    return { kind: 'smalltalk' };
  }
  if (WORKING.indexOf(joined) !== -1 || WORKING.indexOf(bare) !== -1) {
    return { kind: 'working' };
  }

  // Two of her own places, one "or", no pick. Checked here rather than left to
  // the corpus because the pairs multiply: seven employers make twenty-one pairs
  // and every one of them has a dozen phrasings.
  //
  // Deliberately narrow. It needs the "or" AND two DIFFERENT names from the list,
  // so "aws or google" still gets answered, "aws or aws" cannot fire, and a
  // question that merely mentions two of them without pitting them against each
  // other -- "did u like aws and jane street" -- is untouched.
  if (/\bor\b/.test(joined)) {
    const named: string[] = [];
    for (const org of HER_ORGS) {
      if (joined.indexOf(org) !== -1 && named.indexOf(org) === -1) named.push(org);
    }
    if (named.length >= 2) {
      return { kind: 'bothjobs', negative: /\bwors[et]\b/.test(joined) };
    }
  }

  // The same refusal, asked the other way round. There is no "or" and no two names
  // in "if u had to delete one of ur jobs which", so the pair guard above cannot
  // see it -- it reached the model, which named one: "watt watt u cannot say that".
  //
  // The plural is what makes it her whole set rather than one of them, so "why did
  // u leave jane street" and "did u quit ur job" are untouched.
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

  // Filler end to end, with no question anywhere in it. After FAREWELL above, so a
  // bare "bye" is still a goodbye rather than a hello.
  if (raw.length > 1 && raw.every((w) => FILLER.indexOf(w) !== -1)) {
    return { kind: 'greeting' };
  }

  // Both matched on the whole input, before anything that could read one of these
  // as a question about her.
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

  // Checked after the greeting and smalltalk lists, so "hiii" and "yooo" stay
  // greetings on their own terms rather than being read as tripled letters.
  if (raw.every((w) => keysmash(w))) return { kind: 'greeting' };

  // Second pass on the collapsed form, so any stretched spelling of a listed
  // greeting lands without the list having to carry every length.
  const squashed = raw.map(collapse).join(' ');
  if (GREETINGS.some((g) => rawWords(g).map(collapse).join(' ') === squashed)) {
    return { kind: 'greeting' };
  }

  // Third pass with the address words removed, collapsed the same way. This is
  // what catches "broo", "hiii pooks" and "pookie" -- an address word is a
  // greeting alone, and adding one to a greeting does not make it a question.
  //
  // Whatever survives the strip must ALSO be a greeting or nothing at all, so a
  // real question keeps its own routing: "bruh where do you work" still leaves
  // "where do you work" and is scored normally.
  // Compared both ways: the word as typed AND its collapsed form against the
  // collapsed list. Collapsing only one side missed "pooks" ("poks" once
  // collapsed, which matches no entry as written).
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

  // A question word on its own, pointing at nothing. "watt" was answered "120" --
  // the model read a lone question word as a question about electricity, because
  // nothing here caught it and a miss goes to the model. Every one of these is a
  // typo or a half-typed question, so asking what they meant is the whole answer.
  //
  // Whole input only, and the collapsed form, so "whyyy" lands without the list
  // carrying every length. A question word with anything after it is a real
  // question and is scored normally.
  // The NAME of the game, not a round of it. "this or that" was answered with the
  // idk line and her email address, and it is not a question at all: "this" and
  // "that" are placeholders standing in for the pair that has not been named yet.
  // Every real round -- coffee or tea, beach or mountains, tabs or spaces -- already
  // answers correctly, so the only thing to fix is the title.
  //
  // Whole input only. "would you rather live in this or that city" is a real
  // question and is scored normally.
  if (THIS_OR_THAT.indexOf(raw.join(' ')) !== -1) return { kind: 'thisorthat' };
  if (BARE_ASK.indexOf(raw.join(' ')) !== -1) return { kind: 'referent' };
  // A MISSPELLING of one. "watt" collapses to a question word, which is how it
  // stopped being answered "120", but collapsed is the only sense in which it is
  // one -- typed out it is garble, and garble gets greeted rather than asked what
  // it meant. Matched on the collapsed form so "whyyy" and "wutt" land here too,
  // while "wat" and "why" stay above as the real words she types.
  if (BARE_ASK.indexOf(squashed) !== -1) return { kind: 'greeting' };

  // About the VISITOR, not about her. "how old am i" got the email line, which
  // offers to tell them their own age, and "my name" was answered "krrisha".
  //
  // Explicit phrasings rather than a rule about 'i' and 'my', because "tell me
  // about yourself" and "why r u into me" are full of both and are not about the
  // visitor at all. Checked before MEAN so "am i a loser" is handed back rather
  // than read as an insult.
  const padded = ` ${raw.join(' ')} `;
  if (VISITOR.some((p) => padded.indexOf(` ${p} `) !== -1)) {
    return { kind: 'visitor' };
  }
  // The short ones, whole input only: "my name" is the question, but "my name is
  // bob, what do you do" is someone introducing themselves.
  if (VISITOR_ONLY.indexOf(raw.join(' ')) !== -1) return { kind: 'visitor' };

  // Her date of birth. See DOB above: answered here so the question can never
  // reach the model, which invented "october 23rd." when it did. After VISITOR so
  // "when is my birthday" is still handed back to whoever asked it.
  if (DOB.some((d) => padded.indexOf(` ${d} `) !== -1)) {
    return { kind: 'birthmonth' };
  }
  // The same question with the word mistyped. "whens ur bdayddd" missed every
  // phrasing above, reached the model, and came back "i was born on the 12th" --
  // a day that is nowhere in this repo, invented the same way october 23rd was.
  // Her rule has no room in it: "why is it making up a birthday, just say for
  // birthday in july, dont disclose anything else".
  //
  // Matched on the start of the word rather than by edit distance, because the
  // tails are where these go wrong ('bdayyy', 'birthdayy', 'bdays') and 'bdayddd'
  // is three edits from 'bday' -- further than any budget that keeps 'day' out.
  if (raw.some((w) => /^bday|^birthda/.test(w))) {
    return { kind: 'birthmonth' };
  }

  // The insult list is matched as a substring, which is right for "ok but u suck"
  // and wrong for "whats smth u suck at" -- the same three characters, asking her a
  // real question about herself. "u suck AT smth" is the weakness question, and the
  // trailing preposition is what separates the two: an insult never has one. Her
  // read: "its asking whats smth i suck at not telling me i suck u should give legit
  // answer for that".
  const asksWeakness =
    /\b(?:suck|bad|worst|terrible|awful|weak|not good)\s+at\b/.test(joined);

  // An insult about the SITE, not about her. "ur website is ugly" got "that's not
  // very nice :(" -- the reply for being called ugly herself, handed to someone
  // reviewing a thing she made. Her version disagrees with them: "be like i
  // disagree :(".
  //
  // Both halves are required, a thing of hers and a word running it down, so "why
  // did u build this site" is untouched. Checked before MEAN because half of these
  // land in it anyway ("i dont like ur website" contains "i dont like u"), and
  // skipped for anything opening on a question word so "wats the worst thing abt ur
  // site" is still a real question asking for a real critique.
  // "no offense but" and then the offense. Whatever follows it, this is aimed at
  // her: "no offense but ur site looks like 2009" was argued with as a review of
  // the site, and her call on it was the hurt reply instead -- "just say: that's
  // not very nice :(". Above insultsWork so the prefix wins over the subject.
  if (/\bno (?:offense|offence|hate|disrespect)\b/.test(joined)) {
    return { kind: 'mean' };
  }

  const insultsWork =
    /\b(?:site|website|web ?page|portfolio|design|ui|layout|logo|font|theme|colou?rs?)\b/.test(
      joined,
    ) &&
    // "looks like 2009" and "outdated" run it down without any of the words below,
    // so they are spelled out: the year form is a date being used as the insult.
    (/\b(?:ugly|sucks?|bad|trash|garbage|terrible|awful|horrible|hideous|gross|mid|lame|boring|cringe|messy|cluttered|hate|hates|dislike|stupid|dumb|worst|outdated|dated|ancient)\b|\b(?:dont|do not) like\b/.test(
      joined,
    ) ||
      /\blooks? (?:like )?(?:19|20)\d\d\b/.test(joined)) &&
    // The texting spellings have to be spelled out here: rawWords only applies
    // RAW_SYNONYMS, so 'wats' is still 'wats' at this point and a list of the
    // dictionary forms let "wats the worst thing abt ur site" through as an insult.
    !/^(?:what|whats|whatt|wat|wats|watt|wut|wht|how|hw|hows|howd|why|y|which|when|when?s|where|who|whos|tell|name|list|give|any)\b/.test(
      joined,
    );
  if (insultsWork) return { kind: 'disagree' };

  // Substring, not equality: an insult is usually padded with something else.
  // Checked before the refusal list so "ur ugly" gets the hurt reply rather than
  // the privacy one -- "that one's staying private" makes no sense as a response
  // to an insult.
  if (!asksWeakness && MEAN.some((m) => joined.indexOf(m) !== -1)) {
    return { kind: 'mean' };
  }

  // Praise. Checked after MEAN so "not bad" cannot be outranked by anything, and
  // before scoring so a compliment never reaches the corpus looking for a fact.
  // Single words must be the whole input; phrases may sit anywhere.
  const exact = (list: string[]) =>
    list.some((m) => {
      const n = rawWords(m).join(' ');
      return n === joined || n === bare;
    });
  // The phrase list cannot absorb a typo, and the report that prompted this was
  // "do u know waht i mean by that". "i mean" is the shape itself: someone
  // referring to their own earlier words, of which there are none.
  if ((' ' + joined).indexOf(' i mean') !== -1 || exact(NO_REFERENT)) {
    return { kind: 'referent' };
  }
  if (exact(ABOUT_NOTHING)) return { kind: 'aboutwhat' };
  if (exact(YOUR_MOM)) return { kind: 'nsfw' };
  // A compliment that took itself back on the way out. "ur cool i guess" got "aww,
  // thank you!!" and "not bad for a sophomore" got "yayy, anything else!", and
  // neither matches what was actually said: "thats too excited for not bad
  // complitment". Her replies match the temperature instead -- "thank you, i
  // guess!" and "alr, anything else!".
  //
  // "for a <something>" is in here because that is the whole shape of a faint
  // compliment: the praise is real and the bar it clears is low.
  const hedged =
    /\bi guess\b|\bnot bad\b|\bnot terrible\b|\bnot the worst\b|\bnot too bad\b|\bkinda\b|\bkind of\b|\bsorta\b|\bsort of\b|\bi suppose\b|\bfor a \w+\b|\big$/.test(
      joined,
    )
      ? (true as const)
      : undefined;
  // The year inside the compliment, when it is not the year she is in. "not bad for
  // a sophomore" was thanked for as written, and the year in it was wrong. The year
  // is computed (currentYear), so said right there is nothing to correct and the
  // hedged line above is the answer.
  //
  // Only read on a compliment or a reaction, never on its own, so "is 1410 hard for
  // a freshman" is still a real question.
  const saidYear = joined.match(
    /\bfor a (freshman|freshmen|frosh|sophomore|sophmore|sophomor|soph|junior|senior|highschooler|high schooler|hs student|grad student|phd student|masters student)\b/,
  )?.[1];
  const canon = (w: string) =>
    /^(?:freshm|frosh)/.test(w) ? 'freshman' : /^soph/.test(w) ? 'sophomore' : w;
  const wrongYear =
    !!saidYear && canon(saidYear) !== currentYear();
  // Fired here, not only inside the praise branches below, because the compliment
  // it hides in is often not one the lists recognise: "pretty good for a sophomore"
  // is refused ('pretty' is a REFUSE token) long before it reaches them. The year
  // is the whole signal, so it stands on its own -- unless the sentence opens on a
  // question word, which is what keeps "is 1410 hard for a freshman" a real
  // question rather than a correction.
  if (
    wrongYear &&
    !/^(?:what|whats|whatt|wat|wats|watt|wut|wht|how|hw|hows|howd|why|y|which|when|when?s|where|who|whos|do|does|did|is|are|am|can|could|would|should|any|tell)\b/.test(
      joined,
    )
  ) {
    return { kind: 'wrongyear' };
  }
  if (exact(APPEARANCE_ALONE)) return { kind: 'compliment', hedged };

  // Typed exactly as she wrote it. No scoring, and none of the guards below --
  // those all exist to stop a near miss from answering confidently, and a
  // phrasing lifted straight out of the corpus is not a near miss.
  //
  // It has to sit this high to do its job. Below the bare-topic guard, "your
  // stack" came back "what abt it..?" even though it is listed on the stack
  // entry. Below the known-word floor, "can we work together" was rejected
  // outright for having only one word ('work') the corpus recognises, despite
  // being that entry's own question verbatim.
  //
  // But BELOW the lists above, not above them: 'your mom' is a phrasing of the
  // mom entry and also the setup to a joke, and jumping the queue here answered
  // it with the salon story.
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

  // "type" means two unrelated things and only the grammar separates them. As a
  // bare possessed noun -- "wats ur type", "do you have a type" -- it is the
  // romantic question. Followed by "of" it is a category: "fav type of shoes",
  // "what type of music", "what type of work do you do". It was a REFUSE token
  // and refused all of them, so it is checked structurally instead.
  // "what do you like about yourself" is a question about her best quality, and
  // `who` outscored fav-trait on it: every word but "like" and "yourself" is a
  // stopword, and both of those appear in who's own phrasings ("tell me about
  // yourself"), so the biography won a question it does not answer. Checked
  // structurally, before scoring, because no alt phrasing can outrank a shorter
  // alt that covers the same two words.
  const selfAt = raw.findIndex((w) => w === 'yourself' || w === 'urself');
  if (
    selfAt !== -1 &&
    raw.some((w) => w === 'like' || w === 'love') &&
    raw.indexOf('about') !== -1
  ) {
    const trait = CORPUS.find((e) => e.id === 'fav-trait');
    if (trait && trait.a) return { kind: 'answer', entry: trait };
  }

  // 'penn' appears in seven entries' phrasings now, so its idf has collapsed to
  // almost nothing and a query carrying no other content word cannot be scored:
  // bare "penn" landed on whichever entry sits earliest in CORPUS. The school
  // entry is what someone typing just the name is asking for.
  // 'why' is a stopword, so "why penn" reduces to the same single token as bare
  // "penn" and would take the shortcut below to the school name -- which is not
  // what it asked. Both this and the site guard under it exist because a question
  // whose only discriminating word is a stopword cannot be separated by score.
  const asksWhy = raw.indexOf('why') !== -1;
  // A why question carrying a premise verb is not asking why she chose the thing or
  // started it -- it is asking why she got out of it, and the two guards below hand
  // every why question about penn and passion4med to the entry answering the first.
  // That is how "why did u quit passion4med" was answered with the reason she
  // FOUNDED it, twice, after an entry had already been written to correct the
  // premise: the entry ranked first and this shortcut ran before the ranking was
  // ever consulted. Her read: "its asking why i quit not why i started bruh it should
  // read properly".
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
  // "why penn" ties with the school name on the one token either side has, and
  // school sits earlier in CORPUS. Asking why she is somewhere is not asking
  // where she is.
  if (asksWhy && !asksLeaving && raw.some((w) => w === 'penn' || w === 'upenn')) {
    const favPenn = CORPUS.find((e) => e.id === 'fav-penn');
    if (favPenn && favPenn.a) return { kind: 'answer', entry: favPenn };
  }
  // Third instance of the same shape. "why passion4med" and bare "passion4med"
  // reduce to one identical token, so the only thing separating what it is from
  // why she built it is the stopword 'why'.
  //
  // This guard is what lets the why entry sit BELOW the what-is-it entry in the
  // corpus. It has to: with the why entry first, ties broke its way and "tell me
  // about your nonprofit" -- a question about what it is -- was answered with the
  // reason she started it.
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

  // A bare word is a topic, not a question. Typing "black" returned "like 68%
  // black" -- half of the white-or-black answer, because a one-word query covers
  // itself completely against any phrasing containing that word, however long.
  //
  // It only counts as a real question when some phrasing asks about that word and
  // nothing else -- SOLO, which is how the corpus records "this single word is a
  // question people actually ask": 'aws', 'gpa', 'penn', 'red', 'siblings' all
  // do. 'black' only ever appears beside 'white' in a would-you-rather, so on its
  // own it is someone naming a colour and waiting to see what happens.
  // raw.length, not contentful.length: "what university" and "do you bake" also
  // reduce to a single content word, and they are ordinary questions. Only an
  // input that is literally one word is someone naming a topic.
  //
  // A possessive plus a noun is the same shape: "ur mom" is not a question, and it
  // answered "one younger brother." Two words, so raw.length caught neither -- but
  // "ur X" carries no verb and no interrogative, which is what separates it from
  // "what university" and "do you bake".
  const POSSESSED =
    raw.length === 2 &&
    (raw[0] === 'ur' || raw[0] === 'your' || raw[0] === 'urs' || raw[0] === 'yours');
  if (raw.length === 1 || POSSESSED) {
    const word = POSSESSED ? raw[1] : raw[0];
    // Only the bare noun counts, not "your X" -- which is why SOLO keeps
    // second-person words. Accepting the possessive form let "ur mom" through to
    // the salon story, because 'your mom' is a phrasing there, and that entry is
    // about how she started coding rather than about her mom.
    const isOwnQuestion = SOLO.some((s) => sameWord(word, s));
    // A word the corpus has never seen at all is a genuine miss, and the miss
    // path offers suggestions -- more useful than handing it back.
    //
    // Exact vocabulary, not inVocab. Same correction as allNovel above: inVocab
    // is typo-tolerant by design, so every misspelled topic name landed here and
    // was handed back as ambiguous. "origmai", "metahelath", "nonprofti" and
    // "pasoin4mad" all asked about exactly one thing, scoring ranked the right
    // entry first for every one of them, and all four got "what abt it..?".
    //
    // The gate is about a word that is genuinely a topic rather than a question
    // -- "black", which the corpus only ever uses beside "white". That word is
    // spelled the way she spelled it. A word that is NOT in the vocabulary as
    // typed is either a misspelling, in which case scoring already knows what
    // was meant, or novel, in which case it falls through to the miss path
    // exactly as before.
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

  // "where do you study" is a location question and "what do you study" is a
  // major question, and every word separating them is a stopword -- so the two
  // tie on the single token 'study' and array order picks studying. Same shape as
  // the yourself guard above: unwinnable at scoring time.
  const typeAt = raw.indexOf('type');
  if (typeAt !== -1 && raw[typeAt + 1] !== 'of') {
    const before = raw[typeAt - 1];
    // Nothing after it either. "wats ur type in cars" was refused as a question
    // about her love life -- the possessive is there, but so is a subject, and a
    // type IN something is a category the same way a type OF something is.
    const after = raw.slice(typeAt + 1).filter((w) => !STOP.has(w));
    if (
      after.length === 0 &&
      (before === 'your' || before === 'ur' || before === 'a')
    ) {
      // Not refused any more. Her call on "wats ur type": it is a pair with no
      // subject, the same shape as "dark or light", so it gets asked back rather
      // than shut down.
      const ctx = CORPUS.find((e) => e.id === 'type-context');
      if (ctx && ctx.a) return { kind: 'answer', entry: ctx };
      return { kind: 'refuse' };
    }
  }

  // Same treatment for 'date'. A date she goes on is one someone asks her out
  // on -- the verb, or the noun with an article. A date on a calendar is
  // possessed by a day: "today's date", "the date of your graduation". Removed
  // from REFUSE because "what is today's date" was being refused.
  const dateAt = raw.findIndex((w) => w === 'date' || w === 'dates');
  if (dateAt !== -1) {
    const before = raw[dateAt - 1];
    const CALENDAR = ['todays', 'today', 'the', 'graduation', 'grad', 'start', 'due'];
    if (before !== undefined && CALENDAR.indexOf(before) === -1) {
      return { kind: 'refuse' };
    }
  }

  // Checked before REFUSE so the explicit wording wins over any romantic token
  // in the same sentence.
  if (raw.some((w) => EXPLICIT.indexOf(w) !== -1)) {
    return { kind: 'nsfw' };
  }
  const phrase = ` ${raw.join(' ')} `;
  if (EXPLICIT_PHRASES.some((p) => phrase.indexOf(` ${p} `) !== -1)) {
    return { kind: 'nsfw' };
  }

  // Before scoring, and before the model. A refusal must not depend on a
  // threshold or on the model choosing to comply.
  if (
    raw.some((w) => REFUSE.indexOf(w) !== -1) &&
    !raw.some((w) => REFUSE_SAFE.indexOf(w) !== -1)
  ) {
    return { kind: 'refuse' };
  }

  // Questions about some OTHER person -- a favourite person, a best friend, a
  // teacher. The corpus has no fact for any of them, and with no entry to win
  // the query the score went to whatever shared an incidental word: "fav person
  // at school" answered with the university (it matched "school"), and
  // "favorite person" answered with the salon booking system (it matched
  // "favorite"). Both read as the bot free-associating a stored story onto an
  // unrelated question, which is the most damaging way for it to be wrong.
  //
  // Returned as `none` rather than a canned line, so the model still answers it
  // under the favourite rule ("never really had one") instead of the matcher
  // guessing. Family words are deliberately absent -- mom, dad and brother all
  // have real entries.
  // 'friend', 'friends' and 'bestie' were here, and they got to "best friend"
  // before the corpus did: the query returned none, the model was handed
  // fav-school (which carries 'best school'), and it answered "idk, but i go to
  // penn!". There is a best-friend entry now, so the word has somewhere to go.
  const OTHER_PEOPLE = [
    'person', 'people', 'teacher', 'teachers',
    'professor', 'professors', 'classmate', 'classmates', 'roommate',
    'celebrity', 'celebrities', 'idol', 'influencer', 'youtuber',
  ];
  // "a cat person" is not a person, it is a preference, and 'person' being a
  // guard token answered "are you a cat person" with nothing at all. What comes
  // before the word is what decides: a cat person is a taste, a favourite
  // person is a question she is not answering.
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

  // A favourite family member is not a question. She has one mom, so "fav mom"
  // does not mean anything -- and asked it, the model described her mother's job
  // and invented a city she works in, because 'mom' appears in several real
  // facts. Family words cannot go in OTHER_PEOPLE above (mom, dad and her
  // brother all have genuine entries), so the nonsense is the superlative
  // ATTACHED to them, not the word itself.
  //
  // Returned as `none` rather than a canned line so the model still answers it,
  // under the rule that a meaningless question gets "idk the answer to that
  // honestly" -- but with the family fact no longer winning the query.
  const FAMILY = ['mom', 'mum', 'mother', 'dad', 'father', 'brother', 'sister'];
  if (
    raw.some((w) => FAMILY.indexOf(w) !== -1) &&
    raw.some((w) => SUPERLATIVE.indexOf(w) !== -1)
  ) {
    return { kind: 'none', suggestions: [] };
  }

  // A fact about the world that happens to share its topic word with a fact about
  // her. "what is the salary of a doctor" was answered "that's undisclosed, srry!"
  // and "what is the weather today" with her favourite weather, both because the
  // bare topic word is one of the entry's own phrasings. Her rule is that general
  // knowledge gets answered, so these go to the model.
  //
  // Written as the marked phrasings rather than as the topic words, so bare
  // "salary" is still her pay and "hot or cold weather" is still a pick.
  const WORLD_FACT =
    /\b(?:salary|salaries|wage|wages|income|pay) (?:of|for) (?:an?|the)\b|\baverage (?:salary|wage|income|pay)\b|\bweather (?:today|tomorrow|outside|rn)\b|\b(?:whats|what is|hows|how is) the weather\b/;
  if (WORLD_FACT.test(joined)) return { kind: 'none', suggestions: [] };

  // Held up against somebody famous. Matched by grammar rather than by name, because
  // the name is the one word that cannot be listed in advance -- "how does she compare
  // to elon musk" is the same question as the one about bill gates.
  //
  // 'compare' has to be followed by 'to' or 'with', optionally through a self word,
  // which is what separates it from a comparison she is being asked to MAKE: "compare
  // python to rust" names the two things itself and is general knowledge.
  for (let i = 0; i < raw.length - 1; i++) {
    if (!/^compare[ds]?$/.test(raw[i])) continue;
    let j = i + 1;
    if (SECOND.indexOf(raw[j]) !== -1 || raw[j] === 'yourself') j += 1;
    if (!/^(?:to|with|against)$/.test(raw[j] ?? '')) continue;
    if (!raw.some((w) => SECOND.indexOf(w) !== -1 || w === 'krrisha')) continue;
    const cmp = CORPUS.find((e) => e.id === 'compare-famous');
    if (cmp && cmp.a) return { kind: 'answer', entry: cmp };
  }

  // What she earns, spelled however it arrives. "how muchd do u dmake at amazn"
  // missed the salary entry on two typos, reached the model, and came back with her
  // own line plus a stray period after it. Her rule has no exceptions in it: "if
  // its asking for my salary or how much i make, be like: can't disclose, srry!".
  //
  // Three conditions, all required, which is what keeps it off "how much do u work"
  // and "how much sleep do u get": somebody addressed, a money verb, and a word
  // asking for the amount. Each of the last two is matched within an edit, so the
  // typos do not have to be enumerated.
  const MONEY_VERB = [
    'make', 'makes', 'made', 'making', 'paid', 'pay', 'pays', 'earn', 'earns',
    'earned', 'salary', 'compensation', 'income',
  ];
  const MONEY_AMOUNT = [
    'much', 'money', 'salary', 'paid', 'pay', 'compensation', 'income', 'rich',
    'wage', 'wages',
  ];
  // No slack at all on a short word, which is the difference between this guard and
  // looseIn above: one edit on four letters turned "u said penn earlier now ur saying
  // wharton" into her salary, because "said" is one letter off "paid". Everything
  // that has to be caught here is longer than that -- "muchd", "dmake", "salry".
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

  // "my resume", "my hobbies", "my project" -- a possessive marks the subject as
  // the asker's, so the question is about them even when it also says "you"
  // ("can you write my research paper" is a request, not a question about her).
  if (raw.some((w) => FIRST_POSSESSIVE.indexOf(w) !== -1)) {
    return { kind: 'none', suggestions: [] };
  }
  // "how do i learn machine learning", "what school should i go to" -- asking
  // for advice, not about her. Only when nothing addresses her: "how can i
  // reach you" has both and is very much a question about her.
  if (!hasSecond && raw.some((w) => FIRST_SUBJECT.indexOf(w) !== -1)) {
    return { kind: 'none', suggestions: [] };
  }

  // Decided here rather than by score in both directions. 'study' appears in five
  // of study-spot's phrasings, so the aggregate-evidence term hands it every
  // question containing the word -- including "what do you study at penn", where
  // 'penn' contributes almost no weight and cannot pull `studying` back. Trimming
  // alts does not help: the tie is in the aggregate, not the best phrasing.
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
  // "wats ur type in songs" was answered "INTJ." -- 'type' is the strongest word
  // in the personality-type entry, and the question is about songs. A type IN
  // something names the category, not the topic, so it must not be scored: the
  // subject after it is what the question is about.
  if (typeAt !== -1 && raw.slice(typeAt + 1).some((w) => !STOP.has(w))) {
    tokens = tokens.filter((t) => t.indexOf('type') === -1);
  }
  if (tokens.length === 0) {
    // "what do you like" is every-word-a-stopword too ("what", "do", "u",
    // "like"), so it reached the broad fallback below and got the whole
    // biography for a question about her hobbies. No alt phrasing can fix this:
    // there is no token left to match one. It has to be caught on the raw input.
    //
    // Distinguished from "what are you like", which really is the broad question
    // about what she's like as a person, by the word order around "like".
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

    // Same class, same reason: "what do you like about yourself" is stopwords
    // all the way down, so it reached the broad fallback and answered a question
    // about her best quality with her whole biography. Adding the phrasing to
    // fav-trait's alts could not work -- there is no token left to score it
    // against -- so it is caught here, on the raw input, like LIKES above.
    // Every word was a stopword, yet the query addressed her: "who are you",
    // "what are you like", "so what do you do". There is nothing left to score,
    // but the question is unmistakably the broad one, and it is the single most
    // likely opening question a visitor types.
    const who = hasSecond ? CORPUS.find((e) => e.id === 'who') : undefined;
    if (who && who.a) return { kind: 'answer', entry: who };
    return { kind: 'none', suggestions: [] };
  }

  // Nothing addresses her and the query carries a word the corpus has never
  // seen: it is a question about the world that happens to name something she
  // works on. "who founded amazon" ("founded"), "what does aws stand for"
  // ("stand"), "what is the gpa scale" ("scale"). A bare entity query has no
  // such word -- "tell me about jane street", "aws", "origami" -- so those
  // still answer.
  if (!hasSecond && tokens.some((t) => !inVocab(t))) {
    // "yoosoos" lands here, and so does every keysmash the structural test above
    // cannot see. It got the email line, which reads as though a keysmash were a
    // topic she has not written up yet. Only when NOTHING in the query is a word
    // the corpus knows: "tell me about jane street" is also unrecognised, but it
    // is a real question and the email line is the right answer to it.
    return { kind: 'none', suggestions: [], unknown: gibberish(query, tokens) };
  }

  // Ignoring out-of-vocabulary words (so a stray "summarize" can't sink a good
  // match) cuts the other way too: it lets a question that is mostly unknown
  // words match on its one recognised word. "what time is it" scored against
  // the hobbies entry on "time" alone. So a query must carry a real share of
  // known words before any answer is considered -- with a floor of one, since
  // single-keyword queries like "aws" or "gpa" are the most common input of all.
  //
  // Waived when the query addresses her directly, since that is strong evidence
  // on its own: "do you speak other languages" knows only "languages" of its
  // three words and was rejected outright.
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

  // A suggestion has to be about something the question actually mentioned.
  // "how many nights do u party" offered "what useless skill do you have" and
  // "why cs, finance and stats together": both scored above the floor on
  // question-shape words alone, since 'party' and 'nights' are not in the
  // vocabulary at all. Score cannot see that -- it is measuring overlap with
  // words that carry no topic.
  // Second-person words are excluded alongside stopwords: "u" normalises to
  // "you", which appears in nearly every phrasing in the corpus, so every entry
  // shared a word with every question that addressed her.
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
    // Whole words. Substring matching offered "what useless skill do you have"
    // for "how many nights do u party", because 'u' is inside "useless".
    const words: Record<string, true> = {};
    for (const w of phrasings.split(/[^a-z0-9&]+/)) words[w] = true;
    // EVERY word the question asked about, not any one of them. "how many nights
    // do u party" offered "what useless skill do you have" (which carries 'party
    // trick') and "why cs, finance and stats together" (which carries 'so many
    // majors'). Each covered one word and ignored the other, and one word out of
    // two is a coincidence, not a near miss.
    return asked.every((v) => v.some((f) => words[f] === true));
  };

  const top = ranked[0];
  if (!top || top.score < THRESHOLD) {
    // The two closest, so a miss offers a way forward instead of a dead end.
    // Only ones with real signal -- arbitrary entries are worse than none, and
    // a penalised score is not signal: the scorer already judged that match
    // incidental. Score alone cannot separate them, since "what is the capital
    // of france" and "do you have cloud experience" both land near 0.39.
    return {
      kind: 'none',
      suggestions: ranked
        .filter((m) => m.score > 0.3 && !m.penalised && shares(m.entry))
        .slice(0, 2)
        .map(({ entry, score }) => ({ entry, score })),
      // Not one word here has ever appeared in the corpus, so there is nothing
      // to offer and nothing to say she has not written up yet. The model still
      // gets the question -- "whats a monad" lands here too, and general
      // knowledge is worth answering -- but if it cannot be reached, a greeting
      // is a better failure than the email line.
      unknown: gibberish(query, tokens),
    };
  }
  if (top.entry.pending || !top.entry.a) {
    return { kind: 'pending', entry: top.entry };
  }

  // "fav amazon building" returned the whole AWS internship -- team, stack,
  // regions, artifact sizes -- because "amazon" appears in that entry. "fav word"
  // did the same thing. The FAMILY guard above catches this shape for relatives
  // only, and the list of nouns someone can put after "favourite" is unbounded,
  // so enumerating them cannot work.
  //
  // What separates the real ones from the nonsense is the entry, not the query:
  // an entry that genuinely answers a favourite question carries a superlative in
  // its own phrasings, because that is how people ask it -- fav-color, fav-city,
  // fav-class, passion4med's 'fav org' all do. So a superlative in the query with
  // none anywhere in the winner's phrasings means the query asked for a favourite
  // and the winner is not about favourites at all.
  //
  // `none` rather than a canned line, matching the FAMILY guard: the model still
  // gets to answer under the "idk the answer to that honestly" rule, just without
  // an unrelated fact having won.
  // "A or B" is a pick between two things, and the matcher kept handing these to
  // whichever entry happened to mention one side: "red or blue" got the paragraph
  // about red, "dogs or cats" got the hedge about cats, "gril or boy" got the
  // younger brother. None of those picked anything.
  //
  // An entry only answers an or-question when its own phrasings name BOTH sides,
  // which is exactly what white-or-black, dogs-or-cats and laptop do. One side
  // covered is an entry about one of the options, not about the choice.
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

  // A question scoped to a place can only be answered with something inside that
  // place. This was a prompt rule, and it stopped running the day the model was
  // only called on a miss -- so it has to live here now, where a match is decided.
  //
  // 'us' counts as a place only directly after 'the'. Bare 'us' is the pronoun in
  // "is ai gonna replace us" and "tell us about yourself", and treating that as a
  // country would reject both.
  const places = raw.filter((w, i) => {
    if (PLACE.indexOf(w) !== -1) return true;
    return (w === 'us' || w === 'u') && raw[i - 1] === 'the';
  });
  if (places.length > 0) {
    // Whole words, not substrings. "fav thing abt the u.s." normalises to a bare
    // 'u', and every phrasing in the corpus contains a 'u' inside "you" or
    // "favourite", so a substring test passed and fav-penn won anyway.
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

  // A "why" question wants a reason, and this file stores answers, not reasons.
  // So "why the city tho" was answered "almost gotta say nyc" -- which city, when
  // the question was why -- and the same shape ran right through the corpus: "why
  // cake" got "cake all the way!", "why boba" got "boba, mango bubble tea
  // classic.", "why introverted" got "introverted." Restating the preference is
  // not a reason for it.
  //
  // The entry decides again, same as the superlative guard: an entry that really
  // answers a why carries 'why' in its own phrasings, because that is how people
  // ask it -- why-healthcare, origami and fav-penn's 'why penn' all do. A why in
  // the query with none in the winner means the winner answers a different
  // question about the same noun.
  //
  // `none`, so the model gets it under the ASKED "WHY" rule, which either finds a
  // reason in the facts or says there isn't one. It cannot invent one: every fact
  // it is given comes out of this file.
  if (raw.indexOf('why') !== -1) {
    const asksWhy = [top.entry.q]
      .concat(top.entry.alt || [])
      .join(' ')
      .toLowerCase()
      .split(/[^a-z0-9&]+/)
      .indexOf('why') !== -1;
    if (!asksWhy) return { kind: 'none', suggestions: [] };
  }

  // Asking for ADVICE, not for a fact. "how to get an internship" was answered
  // with the aws role and the malware scanner -- what she did, when the question
  // was what THEY should do. Same failure shape as the why guard: the corpus
  // stores what happened to her, and "how do i" is not a question about her.
  //
  // Scoped to the visitor-facing forms only. "how did you get into penn" and "how
  // do you stay motivated" are about her and are scored normally; the trigger is
  // the visitor as the subject of the verb.
  //
  // The entry decides, same as before: an entry that really answers a how-do-i
  // carries one of these in its own phrasings. `none` sends it to the model, which
  // can give ordinary advice under the general-knowledge rule.
  const askPhrase = ` ${raw.join(' ')} `;
  const ADVICE = [
    'how to', 'how do i', 'how can i', 'how should i', 'how would i',
    'how did i', 'what should i', 'should i', 'tips for', 'tips on',
    'advice for', 'advice on', 'any tips', 'any advice', 'how do you get a',
  ];
  // Not if the question addresses HER. "how can i reach you" is 'how can i' plus
  // her, and the guard turned a working contact answer into nothing. The visitor
  // is only the subject when she is not the object: "how do i email you" is about
  // her address, "how do i get an internship" is about them.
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
    // "fav building" reached favorite-project: 'building' is out of vocabulary so
    // the scorer skipped it, leaving 'fav' as the only token, and 'fav' matches
    // every favourite entry equally. A superlative with nothing recognised beside
    // it does not say WHICH favourite, so there is nothing to answer.
    // Every form, not just t[0]: tokenize returns stems alongside the surface
    // word, so checking one form would let "favorite" through as a subject.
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

  // The matcher already routed "ur address" here, but `answer` still goes to the
  // model, and the model answered with her email -- it had the contact fact in
  // front of it and read "address" as the email kind. `refuse` renders this
  // entry's own line, "can't disclose, srry!", and never leaves the browser, so
  // there is nothing left for the model to override.
  if (top.entry.id === 'private-details') return { kind: 'refuse' };

  return { kind: 'answer', entry: top.entry };
}

// Which facts must be kept away from the model for this question, according to
// the entry the matcher actually settled on.
//
// Keyed on `ask` rather than on score order, because the two disagree and score
// order is the wrong authority. "why passion4med" is routed by a guard, since its
// only discriminating word is the stopword 'why' -- so the what-is-it entry still
// scores first, and a suppression keyed on that would never fire for the one
// question it was written for. Whatever the matcher chose to answer with is the
// entry whose word the prompt should be built around.
//
// Safe to call from both selectors: `ask` scores against the corpus directly and
// goes through neither of them.
function supersededBy(query: string): string[] {
  const outcome = ask(query);
  if (outcome.kind === 'answer' && outcome.entry.supersedes) {
    return outcome.entry.supersedes;
  }
  return [];
}

// The entries most relevant to one question, best first. The prompt sends every
// fact in the corpus, which gives the model no signal about which of ~55 facts
// answers what was asked -- asked for a favourite song it reached for the fact
// that mentions remembering song lyrics, and answered with the wrong one. The
// matcher already computes this relevance for its own use; exporting it lets the
// prompt lead with the likely facts instead of leaving the model to guess.
//
// Ranking only. Used to lead the prompt; see selectContext for the variant that
// decides which facts get sent at all.
export function rankEntries(asked: string, limit: number): Entry[] {
  const query = correctQuery(asked);
  const tokens = tokenize(query);
  if (tokens.length === 0) return [];
  // Led by the verbatim match for the same reason `ask` returns it outright: the
  // fact she wrote for this exact question belongs at the top of the prompt, not
  // wherever overlap scoring happens to place it.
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

  // Same suppression selectContext applies, for the same reason: this block is
  // quoted AHEAD of the facts, so leaving a superseded sibling here would put the
  // clause it exists to suppress in the most prominent position of all.
  const blocked = supersededBy(query);
  return lead
    .concat(scored)
    .filter((e) => blocked.indexOf(e.id) === -1)
    .slice(0, limit);
}

// The facts worth SENDING to the model for one question, best first.
//
// Separate from rankEntries because the two want opposite errors. rankEntries
// feeds the "most likely relevant" header and shares the matcher's filters,
// which are tuned to avoid answering on weak evidence -- the right call when a
// wrong answer gets shown to a visitor. Here a dropped fact is the expensive
// mistake: the model cannot cite what it was never given, so it says it does not
// know something she has actually written down. Measured, 23% of novel visitor
// paraphrases ("where do you chill", "whats your git") score nothing at all
// under those filters, so reusing them would silently strip the grounding.
//
// So: no penalty filter and a floor low enough to keep anything with a trace of
// signal, then a hard cap. Sending the whole corpus on every call is what
// exhausted the free tier's daily token limit after ~14 questions; the cap is
// what makes the budget survive real traffic.
//
// Entries listed in `always` are appended regardless of score. A handful of
// questions ("what do you like", "who are you") are made entirely of stopwords,
// so they cannot score against anything and would arrive with no facts at all.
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

// Whether every content word in the question is one she uses somewhere in the
// corpus. Not a scoring function and not a gate on answering -- the route uses it
// to decide whether it is safe to serve a matched entry's own sentence in place of
// a hedge from the model.
//
// The case that needs it: "wats ur pigeons name" matches the entry for her name,
// because "name" is the only word in it the matcher recognises, and substituting
// that entry answers "krrisha!" to a question about a pigeon. "pigeons" is in no
// entry, which is the signal, and it is available before the model is called.
//
// Deliberately strict. A single unfamiliar word turns the substitution off, and
// that only ever costs the model's own answer being kept, which is the normal path
// anyway. Misspellings are corrected first, so "why meehaltht" and "why
// passion3mwd" both read as fully known.
//
// Through tokenize rather than rawWords, because tokenize is what drops the words
// that carry no meaning -- including the texting spellings, which rawWords leaves
// in. Filtering on STOP alone reported "whats your email" and "whats your major" as
// unknown on the strength of "whats", which turned the substitution off for 24 of
// 369 matched questions in the suite instead of the 1 it is for.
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

// Whether the question names something that is specifically hers -- a venture, a
// school, a company -- rather than only using words she happens to share with the
// rest of the language. Spelling is corrected first, so "why passion3mwd" and "why
// meehaltht" both come back true.
//
// The route needs this to decide whether serving a matched entry's own sentence is
// safe when the question does not mention her by pronoun. "wat is the longest food in
// world" matches her favourite-food entry on the word "food" alone, and answering it
// "mexican and indian, love both." is nonsense: that is a question about the world
// that borrowed one of her nouns. "why passion3mwd" borrows nothing -- it says the
// name of her nonprofit -- and there her own sentence is exactly right.
export function namesHers(asking: string): boolean {
  for (const w of rawWords(correctQuery(asking))) {
    if (SPELL_TARGETS.indexOf(w) !== -1) return true;
  }
  return false;
}
