import { CORPUS } from './faq-corpus.mjs';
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
const SYNONYMS = {
    // Texting spellings of interrogatives. These are stopwords once normalised,
    // so the point is to let them be DROPPED rather than survive as junk tokens
    // that fuzzy-match a real word.
    wat: 'what',
    wut: 'what',
    whats: 'what',
    wats: 'what',
    hw: 'how',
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
};
// Crude but sufficient: folds the inflections that actually show up in
// questions ("worked"/"working" -> "work") without pulling in a stemmer.
function stem(word) {
    for (const suffix of ['ing', 'ed', 'es', 's']) {
        if (word.length > suffix.length + 2 && word.endsWith(suffix)) {
            return word.slice(0, -suffix.length);
        }
    }
    return null;
}
function tokenize(text) {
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
        if (w.length === 0 || STOP.has(w))
            return false;
        const syn = SYNONYMS[w];
        return !(syn && STOP.has(syn));
    });
    return words.map((w) => {
        // A plain array with an add-if-absent rather than a Set: the project
        // compiles to es5, where spreading or iterating a Set is a type error, and
        // these lists are never more than four items.
        const forms = [w];
        const add = (f) => {
            if (forms.indexOf(f) === -1)
                forms.push(f);
        };
        const syn = SYNONYMS[w];
        if (syn)
            add(syn);
        const st = stem(w);
        if (st) {
            add(st);
            const stSyn = SYNONYMS[st];
            if (stSyn)
                add(stSyn);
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
            if (sqSyn)
                add(sqSyn);
            const sqSt = stem(squeezed);
            if (sqSt)
                add(sqSt);
        }
        return forms;
    });
}
// Damerau-Levenshtein, capped. Transposition counts as one edit because it is
// the single most common typo -- plain Levenshtein scores "emial"/"email" as 2
// and would reject it.
function editDistance(a, b, max) {
    if (a === b)
        return 0;
    if (Math.abs(a.length - b.length) > max)
        return max + 1;
    const rows = [];
    for (let i = 0; i <= a.length; i++) {
        rows.push(new Array(b.length + 1).fill(0));
        rows[i][0] = i;
    }
    for (let j = 0; j <= b.length; j++)
        rows[0][j] = j;
    for (let i = 1; i <= a.length; i++) {
        let best = Infinity;
        for (let j = 1; j <= b.length; j++) {
            const cost = a[i - 1] === b[j - 1] ? 0 : 1;
            let v = Math.min(rows[i - 1][j] + 1, rows[i][j - 1] + 1, rows[i - 1][j - 1] + cost);
            if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) {
                v = Math.min(v, rows[i - 2][j - 2] + 1);
            }
            rows[i][j] = v;
            if (v < best)
                best = v;
        }
        if (best > max)
            return max + 1;
    }
    return rows[a.length][b.length];
}
// Only tolerate typos in words long enough that an edit is plausibly a slip
// rather than a different word: "ml" and "me" are one edit apart.
function formMatches(q, t) {
    if (q === t)
        return 1;
    if (q.length >= 5 && t.length >= 5 && (t.startsWith(q) || q.startsWith(t))) {
        return 0.85;
    }
    const shorter = Math.min(q.length, t.length);
    if (shorter >= 4) {
        const budget = shorter >= 7 ? 2 : 1;
        if (editDistance(q, t, budget) <= budget)
            return 0.75;
    }
    return 0;
}
function variantMatch(q, t) {
    let best = 0;
    for (const qf of q) {
        for (const tf of t) {
            const s = formMatches(qf, tf);
            if (s > best)
                best = s;
            if (best === 1)
                return 1;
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
const VOCAB = {};
const VOCAB_LIST = [];
const DOC_FREQ = {};
(() => {
    for (const entry of CORPUS) {
        const seen = {};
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
        for (const form in seen)
            DOC_FREQ[form] = (DOC_FREQ[form] ?? 0) + 1;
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
const EXACT = {};
(() => {
    for (const entry of CORPUS) {
        for (const phrasing of [entry.q].concat(entry.alt)) {
            const key = rawWords(phrasing).join(' ');
            // First writer keeps it, so a phrasing that ends up on two entries stays
            // with the earlier one rather than flipping to whichever was appended
            // last.
            if (key && EXACT[key] === undefined)
                EXACT[key] = entry;
        }
    }
})();
// Is this token something the corpus knows about, allowing for typos?
//
// Must be typo-tolerant, because out-of-vocabulary tokens are skipped when
// scoring. A strict check discarded the misspelling itself -- "studing" is not
// in the vocabulary, so the only meaningful word in "what are you studing" was
// thrown away and the query matched nothing at all.
const vocabCache = {};
function inVocab(variants) {
    for (const f of variants)
        if (VOCAB[f] === true)
            return true;
    for (const f of variants) {
        const cached = vocabCache[f];
        if (cached !== undefined) {
            if (cached)
                return true;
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
        if (found)
            return true;
    }
    return false;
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
function idf(variants) {
    let maxDf = 0;
    for (const form of variants) {
        const df = DOC_FREQ[form];
        if (df !== undefined && df > maxDf)
            maxDf = df;
    }
    if (maxDf === 0) {
        // A misspelling has no frequency of its own, and returning a neutral 1.0
        // understated it badly -- "emial" would weigh less than the word it is
        // obviously a typo of. Inherit the frequency of the closest real word.
        for (const form of variants) {
            for (const word in DOC_FREQ) {
                const df = DOC_FREQ[word];
                if (isAnchor(form, word) && df > maxDf)
                    maxDf = df;
            }
        }
    }
    if (maxDf === 0)
        return 1;
    return Math.log(1 + CORPUS.length / maxDf);
}
function bestPhrasingScore(query, phrasing) {
    // Both sides are weighted by IDF, so matching a distinctive word counts for
    // far more than matching a word half the corpus shares.
    let hits = 0;
    let queryWeight = 0;
    for (const qt of query) {
        // Words the corpus has never heard of are excluded entirely rather than
        // counted as misses. Dividing by every query word let one unrecognised
        // word sink a clean match: "summarize your experience" fell below the
        // threshold despite matching "experience" exactly.
        if (!inVocab(qt))
            continue;
        const w = idf(qt);
        queryWeight += w;
        let best = 0;
        for (const tt of phrasing) {
            const s = variantMatch(qt, tt);
            if (s > best)
                best = s;
        }
        hits += best * w;
    }
    let phraseWeight = 0;
    for (const tt of phrasing)
        phraseWeight += idf(tt);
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
function scoreEntry(query, entry) {
    const phrasings = [entry.q, ...entry.alt]
        .map(tokenize)
        .filter((p) => p.length > 0);
    if (phrasings.length === 0)
        return { score: 0, penalised: true };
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
        if (!inVocab(qt))
            continue;
        const w = idf(qt);
        anyWeight += w;
        let best = 0;
        for (const tt of allForms) {
            const s = variantMatch(qt, tt);
            if (s > best)
                best = s;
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
    const anchored = query.some((qt) => qt.some((qf) => allForms.some((tv) => tv.some((tf) => isAnchor(qf, tf)))));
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
        const isDecisive = phrasings.some((p) => p.length === 1 && variantMatch(sole, p[0]) > 0);
        if (!isDecisive) {
            score *= 0.5;
            penalised = true;
        }
    }
    return { score, penalised };
}
// Are these the same letters in a different order? Distinguishes a transposed
// typo from a substituted one -- see isAnchor.
function sameLetters(a, b) {
    return a.split('').sort().join('') === b.split('').sort().join('');
}
function isAnchor(q, t) {
    if (q === t)
        return true;
    const shorter = Math.min(q.length, t.length);
    if (shorter < 5)
        return false;
    // A short equal-length pair must be a reordering, not a substitution. A
    // dropped or doubled letter changes the length ("amazn"/"amazon",
    // "buit"/"built") and a transposition keeps the same letters
    // ("emial"/"email") -- both are almost always slips. Swapping one letter for
    // another at equal length is usually just a different word: at five letters
    // "react" and "teach" each sit one substitution from "reach", which was
    // enough to answer "do you know react" and "any teaching experience" with
    // her contact details.
    if (q.length === t.length && shorter < 7 && !sameLetters(q, t))
        return false;
    // Two edits only for words long enough that two slips are still more likely
    // than a different word. At a 7-character threshold, "capital"/"portfolio"
    // and "president"/"proudest" both qualified as typos of each other, which was
    // enough to answer two unrelated questions.
    const budget = shorter >= 10 ? 2 : 1;
    return editDistance(q, t, budget) <= budget;
}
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
    // Deliberately NOT here, all substring hazards: bare 'rude' ("is it rude to
    // be late"), bare 'boring' ("is your job boring"), bare 'jerk' ("jerk
    // chicken"), and above all bare 'ew', which is inside "new", "few" and
    // "jewelry". 'u mean' is left out too -- it is the opening of "wat do u mean
    // by that", which is a different reply entirely.
    //
    // 'ur bad' was in here and had to come out: it answered "ur bad habits" with
    // "that's not very nice :(", and that is a real question about her.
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
// A question word with nothing attached. Compared against the COLLAPSED whole
// input, so "watt" and "whyyy" land without the list carrying every spelling.
// 'where' is deliberately absent: it already routes to clarify.
const BARE_ASK = [
    'wat', 'what', 'wut', 'whut', 'wht', 'huh', 'why', 'y', 'how',
    'who', 'whos', 'when', 'which', 'whom',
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
function allNovel(query) {
    return !query.some((v) => v.some((f) => VOCAB[f] === true) &&
        !v.some((f) => SECOND.indexOf(f) !== -1));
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
function gibberish(raw, tokens) {
    if (!allNovel(tokens))
        return false;
    const words = rawWords(raw);
    return words.length <= 2 && !words.some((w) => STOP.has(w));
}
const ROWS = ['qwertyuiop', 'asdfghjkl', 'zxcvbnm'];
function keysmash(word) {
    if (word.length < 3)
        return false;
    if (VOCAB[word] === true)
        return false;
    // "favvv dogggg" became a greeting: a letter held down is emphasis, not a
    // keysmash, and it is how half the questions here are typed. Collapse the run
    // and the word underneath is one the corpus knows.
    if (VOCAB[word.replace(/(.)\1+/g, '$1')] === true)
        return false;
    if (VOCAB[word.replace(/(.)\1\1+/g, '$1$1')] === true)
        return false;
    if (/(.)\1\1/.test(word))
        return true;
    if (word.length % 2 === 0) {
        const half = word.slice(0, word.length / 2);
        if (half + half === word)
            return true;
    }
    const back = word.split('').reverse().join('');
    for (const r of ROWS) {
        if (r.indexOf(word) !== -1 || r.indexOf(back) !== -1)
            return true;
    }
    return false;
}
const GREETINGS = [
    'hi', 'hii', 'hiii', 'hiiii', 'hey', 'heyy', 'heyyy', 'hello', 'helo', 'hellooo',
    'yo', 'yoo', 'yooo', 'yoooo', 'sup', 'wassup', 'whatsup', 'wsp', 'howdy', 'hola',
    'greetings', 'good morning', 'good afternoon', 'good evening', 'test', 'testing',
    // No 'nice' or 'cool': those are compliments, not greetings, and they belong
    // to PRAISE. Greeting someone who just told you the thing works reads as a
    // non sequitur.
    'umm', 'um', 'uhh', 'uh', 'hmm', 'hm', 'idk', 'ok', 'okay', 'k', 'lol',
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
function collapse(word) {
    const single = word.replace(/(.)\1+/g, '$1');
    for (let size = 1; size * 2 <= single.length; size++) {
        if (single.length % size !== 0)
            continue;
        const unit = single.slice(0, size);
        let built = '';
        while (built.length < single.length)
            built += unit;
        if (built === single)
            return unit;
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
function rawWords(query) {
    return query
        .toLowerCase()
        .replace(/[’']/g, '')
        .replace(/[^a-z0-9]+/g, ' ')
        .trim()
        .split(/\s+/)
        .filter((w) => w.length > 0);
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
export function splitQuestions(raw) {
    const parts = raw
        .split(/[\n\u00b7\u2022;|\u2014]+|\?+/)
        .map((p) => p.trim())
        .filter((p) => /[a-z0-9]/i.test(p));
    if (parts.length <= 1)
        return [raw.trim()];
    const words = (p) => p.trim().split(/\s+/).length;
    // Anything with a question word in it is already a question and must be left
    // exactly as typed. This is what keeps "basics -- who are you . what do you do"
    // working: those items ask for themselves and prefixing them would produce
    // "basics who are you".
    const asks = (p) => /\b(who|what|whats|when|where|why|how|which|do|does|did|are|is|can|could|would|should|have|has|tell|your|ur|you|u)\b/i.test(p);
    const head = parts[0].toLowerCase().replace(/[^a-z0-9& ]/g, '').trim();
    const rest = parts.slice(1);
    if (rest.length > 1 &&
        head !== '' &&
        words(head) <= 2 &&
        !asks(head) &&
        rest.every((p) => words(p) <= 3 && !asks(p))) {
        // Her own phrasings say "fav", so "favourites" and "favorites" both have to
        // arrive as "fav colour" to match one. Any other header is passed through as
        // written rather than guessed at.
        const prefix = head.indexOf('fav') === 0 ? 'fav' : head;
        return rest.map((p) => prefix + ' ' + p);
    }
    return parts;
}
export function ask(query) {
    const raw = rawWords(query);
    const joined = raw.join(' ');
    // "dude r u okay" is "r u okay" with a name attached, and the vocative was
    // enough to miss every list below -- it reached the model, which invented a
    // present-tense state ("yeah, i'm good, just coding"). Stripped only when
    // something is left, so "bro" on its own is still a greeting.
    const VOCATIVE = [
        'dude', 'bro', 'bruh', 'brother', 'man', 'sis', 'girl', 'gurl', 'yo',
        'hey', 'ok', 'okay', 'so', 'umm', 'um', 'hmm', 'plz', 'please', 'lol',
    ];
    const bare = raw.length > 1 && VOCATIVE.indexOf(raw[0]) !== -1
        ? raw.slice(1).join(' ')
        : joined;
    if (GREETINGS.indexOf(joined) !== -1)
        return { kind: 'greeting' };
    if (SMALLTALK.indexOf(joined) !== -1 || SMALLTALK.indexOf(bare) !== -1) {
        return { kind: 'smalltalk' };
    }
    // Checked after the greeting and smalltalk lists, so "hiii" and "yooo" stay
    // greetings on their own terms rather than being read as tripled letters.
    if (raw.every((w) => keysmash(w)))
        return { kind: 'greeting' };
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
    const isAddress = (w) => ADDRESS.indexOf(w) !== -1 ||
        ADDRESS.some((a) => collapse(a) === collapse(w));
    const stripped = raw.filter((w) => !isAddress(w));
    if (stripped.length < raw.length) {
        const bare = stripped.map(collapse).join(' ');
        if (bare === '' ||
            GREETINGS.some((g) => rawWords(g).map(collapse).join(' ') === bare)) {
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
    if (BARE_ASK.indexOf(squashed) !== -1)
        return { kind: 'referent' };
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
    if (VISITOR_ONLY.indexOf(raw.join(' ')) !== -1)
        return { kind: 'visitor' };
    // Substring, not equality: an insult is usually padded with something else.
    // Checked before the refusal list so "ur ugly" gets the hurt reply rather than
    // the privacy one -- "that one's staying private" makes no sense as a response
    // to an insult.
    if (MEAN.some((m) => joined.indexOf(m) !== -1))
        return { kind: 'mean' };
    // Praise. Checked after MEAN so "not bad" cannot be outranked by anything, and
    // before scoring so a compliment never reaches the corpus looking for a fact.
    // Single words must be the whole input; phrases may sit anywhere.
    const exact = (list) => list.some((m) => {
        const n = rawWords(m).join(' ');
        return n === joined || n === bare;
    });
    // The phrase list cannot absorb a typo, and the report that prompted this was
    // "do u know waht i mean by that". "i mean" is the shape itself: someone
    // referring to their own earlier words, of which there are none.
    if ((' ' + joined).indexOf(' i mean') !== -1 || exact(NO_REFERENT)) {
        return { kind: 'referent' };
    }
    if (exact(YOUR_MOM))
        return { kind: 'nsfw' };
    if (exact(APPEARANCE_ALONE))
        return { kind: 'compliment' };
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
    const verbatim = EXACT[joined];
    if (verbatim !== undefined) {
        if (verbatim.pending || !verbatim.a) {
            return { kind: 'pending', entry: verbatim };
        }
        if (verbatim.id === 'private-details')
            return { kind: 'refuse' };
        return { kind: 'answer', entry: verbatim };
    }
    if (COMPLIMENT_PHRASE.some((m) => joined.indexOf(m) !== -1) ||
        COMPLIMENT_PHRASE.some((m) => bare.indexOf(m) !== -1)) {
        return { kind: 'compliment' };
    }
    if (PRAISE_ALONE.indexOf(joined) !== -1 ||
        PRAISE_ALONE.indexOf(bare) !== -1 ||
        PRAISE_ALONE.indexOf(squashed) !== -1 ||
        PRAISE_PHRASE.some((m) => joined.indexOf(m) !== -1)) {
        return { kind: 'praise' };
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
    if (selfAt !== -1 &&
        raw.some((w) => w === 'like' || w === 'love') &&
        raw.indexOf('about') !== -1) {
        const trait = CORPUS.find((e) => e.id === 'fav-trait');
        if (trait && trait.a)
            return { kind: 'answer', entry: trait };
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
    if (asksWhy && raw.some((w) => w === 'site' || w === 'website' || w === 'portfolio')) {
        const why = CORPUS.find((e) => e.id === 'why-site');
        if (why && why.a)
            return { kind: 'answer', entry: why };
    }
    // "why penn" ties with the school name on the one token either side has, and
    // school sits earlier in CORPUS. Asking why she is somewhere is not asking
    // where she is.
    if (asksWhy && raw.some((w) => w === 'penn' || w === 'upenn')) {
        const favPenn = CORPUS.find((e) => e.id === 'fav-penn');
        if (favPenn && favPenn.a)
            return { kind: 'answer', entry: favPenn };
    }
    const contentful = raw.filter((w) => !STOP.has(w));
    // A bare word is a topic, not a question. Typing "black" returned "like 68%
    // black" -- half of the white-or-black answer, because a one-word query covers
    // itself completely against any phrasing containing that word, however long.
    //
    // It only counts as a real question when some entry lists that word alone as a
    // whole phrasing, which is how the corpus records "this single word is a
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
    const POSSESSED = raw.length === 2 &&
        (raw[0] === 'ur' || raw[0] === 'your' || raw[0] === 'urs' || raw[0] === 'yours');
    if (raw.length === 1 || POSSESSED) {
        const word = POSSESSED ? raw[1] : raw[0];
        // Only the bare noun counts, not "your X". Accepting the possessive form let
        // "ur mom" through to the salon story, because 'your mom' is a phrasing there
        // -- and that entry is about how she started coding, not about her mom.
        const isOwnQuestion = CORPUS.some((e) => [e.q].concat(e.alt || []).some((p) => {
            const bare = p.toLowerCase().replace(/[^a-z0-9&]/g, '');
            return bare === word;
        }));
        // A word the corpus has never seen at all is a genuine miss, and the miss
        // path offers suggestions -- more useful than handing it back.
        if (!isOwnQuestion && inVocab([word])) {
            return { kind: 'clarify' };
        }
    }
    if (!asksWhy &&
        contentful.length === 1 &&
        (contentful[0] === 'penn' || contentful[0] === 'upenn')) {
        const school = CORPUS.find((e) => e.id === 'school');
        if (school && school.a)
            return { kind: 'answer', entry: school };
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
        if (after.length === 0 &&
            (before === 'your' || before === 'ur' || before === 'a')) {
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
    if (raw.some((w) => REFUSE.indexOf(w) !== -1) &&
        !raw.some((w) => REFUSE_SAFE.indexOf(w) !== -1)) {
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
    const personQualified = raw.indexOf('person') !== -1 &&
        raw.some((w) => PERSON_KIND.indexOf(w) !== -1);
    if (!personQualified &&
        raw.some((w) => OTHER_PEOPLE.indexOf(w) !== -1)) {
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
    if (raw.some((w) => FAMILY.indexOf(w) !== -1) &&
        raw.some((w) => SUPERLATIVE.indexOf(w) !== -1)) {
        return { kind: 'none', suggestions: [] };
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
        const locational = raw.some((w) => w === 'where' || w === 'spot' || w === 'place') ||
            raw.some((w) => SUPERLATIVE.indexOf(w) !== -1);
        const id = locational ? 'study-spot' : 'studying';
        const entry = CORPUS.find((e) => e.id === id);
        if (entry && entry.a)
            return { kind: 'answer', entry };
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
            if (hobbies && hobbies.a)
                return { kind: 'answer', entry: hobbies };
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
        if (who && who.a)
            return { kind: 'answer', entry: who };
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
    if (knownCount === 0)
        return { kind: 'none', suggestions: [] };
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
    const asked = tokens.filter((v) => inVocab(v) &&
        !v.some((f) => STOP.has(f) || SECOND.indexOf(f) !== -1));
    const shares = (entry) => {
        if (asked.length === 0)
            return false;
        const phrasings = [entry.q]
            .concat(entry.alt || [])
            .join(' ')
            .toLowerCase();
        // Whole words. Substring matching offered "what useless skill do you have"
        // for "how many nights do u party", because 'u' is inside "useless".
        const words = {};
        for (const w of phrasings.split(/[^a-z0-9&]+/))
            words[w] = true;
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
            const covers = (side) => side.some((w) => phrasings.indexOf(w) !== -1);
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
        if (PLACE.indexOf(w) !== -1)
            return true;
        return (w === 'us' || w === 'u') && raw[i - 1] === 'the';
    });
    if (places.length > 0) {
        // Whole words, not substrings. "fav thing abt the u.s." normalises to a bare
        // 'u', and every phrasing in the corpus contains a 'u' inside "you" or
        // "favourite", so a substring test passed and fav-penn won anyway.
        const scoped = {};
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
        if (!asksWhy)
            return { kind: 'none', suggestions: [] };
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
    const aboutHer = raw.indexOf('you') !== -1 ||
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
        const subject = tokens.filter((t) => inVocab(t) && !t.some((form) => SUPERLATIVE.indexOf(form) !== -1));
        if (subject.length === 0)
            return { kind: 'none', suggestions: [] };
        const claimsFavorite = [top.entry.q]
            .concat(top.entry.alt || [])
            .some((p) => p.toLowerCase().split(/[^a-z]+/).some((w) => SUPERLATIVE.indexOf(w) !== -1));
        if (!claimsFavorite)
            return { kind: 'none', suggestions: [] };
    }
    // The matcher already routed "ur address" here, but `answer` still goes to the
    // model, and the model answered with her email -- it had the contact fact in
    // front of it and read "address" as the email kind. `refuse` renders this
    // entry's own line, "can't disclose, srry!", and never leaves the browser, so
    // there is nothing left for the model to override.
    if (top.entry.id === 'private-details')
        return { kind: 'refuse' };
    return { kind: 'answer', entry: top.entry };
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
export function rankEntries(query, limit) {
    const tokens = tokenize(query);
    if (tokens.length === 0)
        return [];
    // Led by the verbatim match for the same reason `ask` returns it outright: the
    // fact she wrote for this exact question belongs at the top of the prompt, not
    // wherever overlap scoring happens to place it.
    const verbatim = EXACT[rawWords(query).join(' ')];
    const scored = CORPUS
        .filter((e) => !e.pending && e.a && e !== verbatim)
        .map((entry) => ({ entry, ...scoreEntry(tokens, entry) }))
        .filter((m) => m.score > 0.3 && !m.penalised)
        .sort((a, b) => b.score - a.score)
        .map((m) => m.entry);
    const lead = verbatim !== undefined && !verbatim.pending && verbatim.a ? [verbatim] : [];
    return lead.concat(scored).slice(0, limit);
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
export function selectContext(query, limit, always) {
    const tokens = tokenize(query);
    const picked = [];
    const seen = {};
    if (tokens.length > 0) {
        const scored = CORPUS
            .filter((e) => !e.pending && e.a)
            .map((entry) => ({ entry, ...scoreEntry(tokens, entry) }))
            .filter((m) => m.score > 0.08)
            .sort((a, b) => b.score - a.score)
            .slice(0, limit);
        for (const m of scored) {
            picked.push(m.entry);
            seen[m.entry.id] = true;
        }
    }
    for (const id of always) {
        if (seen[id])
            continue;
        const entry = CORPUS.find((e) => e.id === id);
        if (entry && !entry.pending && entry.a) {
            picked.push(entry);
            seen[id] = true;
        }
    }
    return picked;
}
export function entryById(id) {
    return CORPUS.find((e) => e.id === id);
}
