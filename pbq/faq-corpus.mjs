// Same wording as the model's own hedge, so the two paths cannot read as two
// different voices. "and i'll actually reply" is gone: it promised something on
// her behalf and made the line longer than the answers around it.
export const FALLBACK = 'idk the answer to that honestly, you can email me at krrishapatel26@gmail.com to find out!';
// Derived, never hardcoded. An age and a school year are the two facts on this
// site guaranteed to go stale, and a bot confidently stating last year's answer
// is worse than one that says nothing. Computed at request time from fixed dates
// so they are right every year without anyone remembering to edit them.
//
// Birth date lives here as month and day only. The exact date of birth is one of
// the most useful fields there is for identity theft and account recovery, so the
// public answer is an age; the day never leaves this file.
const BIRTH_YEAR = 2006;
const BIRTH_MONTH = 7;
const BIRTH_DAY = 26;
// Penn graduation: May 2028.
const GRAD_YEAR = 2028;
const GRAD_MONTH = 5;
export function currentAge(now = new Date()) {
    let age = now.getFullYear() - BIRTH_YEAR;
    const month = now.getMonth() + 1;
    if (month < BIRTH_MONTH || (month === BIRTH_MONTH && now.getDate() < BIRTH_DAY)) {
        age -= 1;
    }
    return age;
}
// "rising junior" over the summer, "junior" during term. Counted back from the
// graduation date rather than forward from matriculation, since that is the date
// that actually fixes the year.
export function schoolYear(now = new Date()) {
    const month = now.getMonth() + 1;
    // The academic year that is current (or about to start) as of this month.
    const academicYear = month >= GRAD_MONTH ? now.getFullYear() + 1 : now.getFullYear();
    const yearsOut = GRAD_YEAR - academicYear;
    const names = ['senior', 'junior', 'sophomore', 'freshman'];
    const name = names[yearsOut];
    if (!name)
        return yearsOut < 0 ? 'graduated' : 'at penn';
    // Between the end of one academic year and the start of the next.
    const rising = month >= GRAD_MONTH && month < 9;
    return rising ? `rising ${name}` : name;
}
// Answers are written with {age} and {year} placeholders rather than literal
// values, and resolved on read. Substituting at module load would freeze whatever
// the values were when the server booted, which for a long-lived process is the
// same staleness problem as hardcoding them.
// The aws internship ends 31 august 2026. Written as a fixed sentence the site
// would still be saying "currently" in october, so the tense is resolved at read
// time the same way her age is.
function awsTense(now) {
    return now < new Date(2026, 8, 1) ? 'currently an' : 'was an';
}
export function resolve(text, now = new Date()) {
    return text
        .replace(/\{age\}/g, String(currentAge(now)))
        .replace(/\{year\}/g, schoolYear(now))
        .replace(/\{aws\}/g, awsTense(now));
}
export const CORPUS = [
    {
        id: 'studying',
        category: 'background',
        q: 'what are you studying?',
        // School phrasings moved to `school`. Asked what school she goes to, this
        // entry answered with three majors, a program name and a focus area -- the
        // whole academic profile for a one-word question. Same split as
        // fav-class/fav-subject: naming the place is not naming the subject.
        alt: [
            "what's your major", 'what do you study',
            'what do you major in', 'what are you studying',
        ],
        a: 'cs, finance & stats at penn, m&t program. focused on ai, ml, and healthcare tech.',
    },
    {
        // Placed before `school` so it wins the superlative form outright. "fav
        // school" got the bare school name, which answers a different question:
        // nothing says any school is her favourite, but she does go to one.
        id: 'fav-school',
        category: 'background',
        q: "what's your favorite school?",
        alt: [
            'fav school', 'favorite school', 'favourite school', 'best school',
            'favorite college', 'fav college', 'best university',
        ],
        a: 'idk, but i go to penn!',
    },
    {
        id: 'school',
        category: 'background',
        q: 'what school do you go to?',
        alt: [
            'what school do you go to', 'where do you go to school', 'what school',
            'where do you go to college', 'what university', 'what college',
            // "are you in college" lives here rather than on `studying`: 'university'
            // is a synonym of 'college', so while studying carried this phrasing
            // "what university" tied with it and lost on array order.
            'are you in college', 'do you go to penn', 'penn', 'upenn',
        ],
        a: 'penn.',
    },
    {
        id: 'why-three',
        category: 'background',
        q: 'why cs, finance and stats together?',
        alt: [
            'why three majors', "isn't that indecisive", 'why not just cs',
            'why finance and cs', 'why so many majors', 'why that combination',
        ],
        a: "they keep answering each other's questions. stats tells you if the thing you built actually works or you just got lucky on one dataset, finance taught me latency is a number someone pays for, cs is how any of it gets built.",
    },
    {
        id: 'current-job',
        category: 'work',
        q: 'where do you work now?',
        alt: [
            'current job', 'what are you doing now', 'where are you interning',
            'most recent role', 'current role', 'where do you intern',
            'what are you up to', 'current internship',
            // Explicit, because where-now's phrasings are short enough to cover most
            // of this query on the words "currently"/"now" alone. Where she is
            // interning is a job question even when it is phrased as a where.
            'where are you interning right now', 'where are you working right now',
            // These three lost to the work-history entry, which answered "where do you
            // work" with all ten employers. Asked where she works, singular, present
            // tense, the answer is the one job.
            'where do you work', 'where do u work', 'whats your job',
            'what is your job', 'do you have a job', 'what do you do for work',
            // "ur real job" was answered with the explanation of what this widget is.
            // what-are-you carries 'are you real', which reduces to the single token
            // 'real' -- it has to, because "are you real" reduces to that too -- so any
            // question pairing 'real' with a noun scored onto it. The noun has to be
            // carried explicitly on this side to outweigh it. Same fix as real-name.
            'ur real job', 'your real job', 'real job', 'whats your real job',
            'ur actual job', 'your actual job', 'actual job',
        ],
        a: '{aws} sde intern at aws. built a malware scanner that sits in the procurement path for data centers across 12 regions, so hardware gets checked before it ships. got the deploy artifact from 287MB to 159MB with a lambda/fargate split.',
    },
    {
        id: 'aws',
        category: 'work',
        q: 'what did you do at aws?',
        alt: [
            'aws', 'amazon internship', 'aws project', 'tell me about amazon',
            'amazon web services', 'what was the aws work', 'aws internship',
        ],
        a: 'supply chain management team. java/typescript malware scanner for data center procurement, secured supplier document intake across 12 global regions. lambda and sqs on the upload path, fargate for the bulk pipeline, cdk for the infra. the interesting constraint was artifact size: 287MB down to 159MB.',
    },
    {
        id: 'experience',
        category: 'work',
        q: "what's your work experience?",
        alt: [
            // 'resume' and 'cv' moved to the resume entry: asked for the resume she
            // wants the document, not the list of employers read out.
            'where have you worked', 'internships', 'job history',
            'walk me through your background', 'past roles', 'career',
            'work history', 'what companies', 'summarize your experience',
            'overview of your work',
        ],
        a: 'aws (sde intern, 2026), very good ventures (swe intern, 2025), richmond quantitative advisors (ml intern), infosys (swe intern, 2024), advanced health academy (swe intern, 2024), ipmd (ai/ml dev intern, 2021–2024), jane street (academy of math and programming, 2024), prosthetix (lead researcher, 2023–2024). finance side: goahead ventures (vc analyst, 2024), phelps forward (scholar, 2025–present).',
    },
    {
        // "wat else do i needa know abt u besides stuff on resume" had no entry, so it
        // got the email line, and once the model was reached it built a personality
        // claim out of the nearest unrelated fact: "i'm a pretty casual person, so you
        // can probably guess that i'm a fan of cake all the way." Sits above `resume`
        // so it also wins on array order, since these phrasings contain the word.
        id: 'beyond-resume',
        category: 'personal',
        q: 'what else should i know about you?',
        alt: [
            'what else should i know about you', 'wat else do i needa know abt u',
            'what else do i need to know about you', 'anything else i should know',
            'what else should i know', 'whats not on your resume',
            'what isnt on your resume', 'besides your resume', 'besides ur resume',
            'tell me smth not on this site', 'something the site doesnt say',
            'anything the site doesnt say', 'tell me something about you',
            'what wont i find on your resume',
        ],
        a: 'i was super serious abt going down the physician path, even applied and got into bs/md programs in high school, then made the call not to go that route. not smth a resume shows.',
    },
    {
        // Asking for the resume is asking for a file, and there is no file to serve.
        id: 'resume',
        category: 'work',
        q: 'can i see your resume?',
        alt: [
            'resume', 'ur resume', 'your resume', 'cv', 'can i see your resume',
            'send me your resume', 'do you have a resume', 'link to your resume',
            'wheres your resume', 'can i see ur resume',
        ],
        a: 'email me at krrishapatel26@gmail.com for it!',
    },
    {
        id: 'vgv',
        category: 'work',
        q: 'tell me about very good ventures',
        alt: ['vgv', 'nascar project', 'race strategy', 'nascar'],
        a: 'built a race strategy assistant for nascar analysts, an llm reads live race state and suggests calls, cut decision time 30%. the pipeline handled about 1.2M real-time events and i got roughly 30% off the latency. also automated a tax firm workflow there that saved them $100K+ a year.',
    },
    {
        id: 'richmond',
        category: 'work',
        q: 'tell me about richmond quantitative advisors',
        alt: [
            'richmond', 'rqa', 'richmond quantitative', 'reinforcement learning work',
            'rl trading', 'multi asset trading',
        ],
        a: 'reinforcement learning for multi-asset trading. the thing i actually took away: the model was only ever as good as the data feeding it, and most of the work was on the data, not the model.',
    },
    {
        id: 'jane-street',
        category: 'work',
        q: 'tell me about jane street',
        alt: [
            'quant', 'trading internship', 'did you do quant', 'jane street',
            'quantitative trading', 'hft', 'high frequency trading',
        ],
        a: 'academy of math and programming, game theory and graph problems pointed at trading decisions, then the electronic trading challenge. six hours, 80+ people. i scrapped my strategy halfway through because it was clearly not working, rebuilt on the spot, finished top 10 by pnl with $9M+ profit.',
    },
    {
        id: 'prosthetix',
        category: 'work',
        q: 'tell me about prosthetix',
        alt: [
            'prosthetics', 'hardware project', 'arduino project', 'prosthetix',
            'embedded', 'hardware experience',
        ],
        a: 'myoelectric prosthetics on arduino and raspberry pi pico, built around one constraint: under $500 when the commercial versions run $50,000. about 30% better grip precision, 20% better mobility in clinical simulations.',
    },
    {
        id: 'ipmd',
        category: 'work',
        q: 'tell me about ipmd',
        alt: [
            'facial recognition', 'emotion recognition', 'computer vision work',
            'ipmd', 'telemedicine', 'cv work',
            // The bias finding is the part of this entry worth telling, and it was
            // the only way in that the phrasings did not cover.
            'model bias', 'bias', 'demographic bias', 'biased model',
            'fairness issues', 'training data bias',
        ],
        a: 'facial and emotion recognition for a telemedicine platform, so a doctor on a video call gets some signal about how the patient is actually doing. the part worth telling: the model was reading pain and distress differently across patient demographics, because it had been trained mostly on western expression data. rebuilt the training set and retrained, 88% to 96% across all populations.',
    },
    {
        id: 'aha',
        category: 'work',
        q: 'tell me about advanced health academy',
        alt: [
            'aha', 'blood report', 'lab report llm', 'advanced health academy',
        ],
        a: 'an llm that reads a blood report and explains what it means, at 98.4% accuracy. the node.js and lambda api behind it takes 40% more load than what it replaced.',
    },
    {
        id: 'infosys',
        category: 'work',
        q: 'tell me about infosys',
        alt: ['infosys', 'customer analytics', 'bedrock project'],
        a: "a customer analytics platform on aws bedrock and azure openai. sharper segmentation, up 25%, surfaced $5M+ in revenue the client wasn't targeting, and the rpa work sped their rollout up by 30%.",
    },
    {
        id: 'vc',
        category: 'work',
        q: 'have you done venture capital?',
        alt: [
            'vc experience', 'investing', 'goahead', 'venture capital',
            'finance experience', 'have you done finance',
        ],
        a: 'goahead ventures, sourcing for a $180M fund. 50+ startups evaluated, 300+ founder conversations, outreach that brought applications up 20%. diligence on 15+ companies across a $175M portfolio.',
    },
    {
        id: 'clubs',
        category: 'work',
        q: 'what clubs are you in?',
        alt: [
            // No bare 'leadership': "what is leadership to you" is a question about
            // how she thinks, not a list of clubs. That belongs to leadership-view.
            'extracurriculars', 'campus involvement', 'activities at penn',
            'clubs', 'organizations', 'girls into vc',
            'wharton clubs', 'product space', 'are you in any clubs',
        ],
        a: "co-founded girls into vc's penn chapter, first one here. also on wharton healthcare club's incubator team, wharton entrepreneurship club's pitch team, and product space @ penn's product team.",
    },
    {
        // Asked her favourite club she got the full list, which answers "what clubs
        // are you in". A superlative wants one, and the phrasing matters: the point
        // is the community, not that she founded a chapter.
        id: 'fav-club',
        category: 'work',
        q: "what's your favorite club?",
        alt: [
            'fav club', 'favorite club', 'favourite club', 'best club',
            'favorite organization', 'favorite extracurricular',
            'which club do you like most', 'favorite club at penn',
        ],
        a: 'girls into vc, easily. love that community, and i actually got to start the chapter here.',
    },
    {
        id: 'passion4med',
        category: 'ventures',
        q: 'what is passion4med?',
        alt: [
            'passion for med', 'your nonprofit', 'your community',
            "biggest thing you've built", 'passion4med', 'p4m', 'nonprofit',
            // "fav org u founded" got the email fallback. Nothing here contained the
            // word for the thing itself, so the entry could not be found by anyone
            // who did not already know its name.
            // No "founded" phrasing: adding that word to the vocabulary made "who
            // founded amazon" answerable, and a general-knowledge question about a
            // company is not a question about her.
            'org', 'fav org', 'favorite org', 'your org', 'orgs',
            'what have you started', 'what did you start', 'thing you started',
        ],
        a: "a global community connecting students interested in healthcare with professionals and mentorship most of them have no way to reach. started it at 14, six people on a zoom call, because my high school was small and nobody there was into medicine. the information exists but it moves through people, if you know a doctor you know what a competitive application looks like, and if you don't you're guessing. ran 2019 to 2024 and grew to 4,500+ members across five continents, 1,000+ resources, eight student-run departments, 85+ interns, and a podcast on spotify.",
    },
    {
        id: 'p4m-lesson',
        category: 'ventures',
        q: 'what did you learn running passion4med?',
        alt: [
            'biggest lesson', 'what would you do differently',
            'hardest part of the nonprofit', 'lessons learned',
        ],
        a: 'reach is the easiest metric to grow and the easiest one to overvalue. nothing we shipped worked unless a student asked for it first, and the fifty in one-on-one mentorship got more out of it than the other 4,450 combined. also learned a volunteer team falls apart quietly when nobody feels ownership of anything.',
    },
    {
        id: 'metahealth',
        category: 'ventures',
        q: 'what is metahealth?',
        alt: [
            'meta health', 'nutrition workshops', 'cooking workshops', 'metahealth',
        ],
        a: "cooking and nutrition workshops built to rebuild people's relationship with food, without restriction or calorie counting. 2022 to 2024, 20+ workshops, 60+ users, 5,000+ followers, plus work with harvard's striped initiative on diet pill legislation.",
    },
    {
        id: 'mentorship-match',
        category: 'ventures',
        q: 'what surprised you about running mentorship?',
        alt: [
            'mentorship pairs', 'mentorship matching', 'how did mentorship work',
            'best mentorship match', 'cultural match',
        ],
        a: "matching on specialty was the obvious way to pair people and it was not the thing that made a pair work. the pairs that stuck were the ones where the student saw someone with their background doing the job, that mattered more than whether the mentor was in the right field.",
    },
    {
        id: 'seasoning-debate',
        category: 'ventures',
        q: 'whats the funniest thing that happened in a workshop?',
        alt: [
            'seasoning debate', 'funniest workshop moment', 'workshop story',
            'funny story from metahealth',
        ],
        a: "a nutrition workshop turned into a twenty minute argument about how much seasoning is too much seasoning. nobody was there for the nutrition content by that point and it was the best session we ran.",
    },
    {
        id: 'pgx',
        category: 'projects',
        q: 'what is the pharmacogenomic record project?',
        alt: [
            'pgx', 'drug gene', 'pharmacogenomics', 'cpic',
            'pharmacogenomic', 'drug interaction checker',
        ],
        a: 'a drug-gene interaction checker built on cpic guidelines that refuses to guess. core rule: never let "no known interaction" and "cannot assess this gene" collapse into the same answer, because absence of data is not absence of risk. 452 tests.',
    },
    {
        id: 'runtime-optimizer',
        category: 'projects',
        q: 'what is the llm-aware runtime optimizer?',
        alt: [
            'runtime optimizer', 'cuda project', 'tensorrt', 'kernel optimization',
            'inference optimization', 'gpu work', 'cuda',
        ],
        a: 'cuda and tensorrt work to make llm inference faster at the kernel level instead of touching the model. 48% off latency, sub-100ms on edge hardware.',
    },
    {
        id: 'forecaster',
        category: 'projects',
        q: 'what is the equity price forecaster?',
        alt: [
            'equity forecaster', 'stock prediction', 'price forecaster',
            'stock forecasting project', 'equity price',
        ],
        a: 'predicts direction on 30-day windows, around 92% directional accuracy.',
    },
    {
        id: 'projects',
        category: 'projects',
        q: 'what projects have you built?',
        alt: [
            'side projects', 'what have you made', 'portfolio of work',
            'show me your projects', 'projects', 'what have you built',
        ],
        a: 'pharmacogenomic record, exchange simulator, excel workbook diff, doc-to-api, llm-aware runtime optimizer, real-time ai trading simulator, distributed inference pipeline for medical llms, equity price forecaster, algorithmic trading bot, healthcare analytics platform. plus open source contributions.',
    },
    {
        // Split off `this-site`, which is the stack and owned every phrasing with
        // 'site' in it. "who made this site" came back "next.js, react, typescript,
        // tailwind" plus the whole origami paragraph -- a list of tools answering a
        // question about a person. Sits above it so it also wins on array order.
        id: 'who-made-site',
        category: 'projects',
        q: 'who made this site?',
        alt: [
            'who made this site', 'who made this', 'who built this site',
            'who built this', 'who made this website', 'who built this website',
            'who designed this site', 'who designed this', 'who made the site',
            'did you make this site', 'did you build this site', 'did you make this',
            'who coded this', 'who wrote this site',
            // "who built you" landed on the projects entry, which carries 'built', and
            // answered a question about who made this thing with a list of ten projects.
            // Asked who built the assistant or the site, the answer is the same person.
            'who built you', 'who built u', 'who made you', 'who made u',
            'who created you', 'who coded you', 'who wrote you', 'who trained you',
            'who developed this', 'who is behind this',
        ],
        a: 'me, all of it!',
    },
    {
        id: 'this-site',
        category: 'projects',
        q: 'what did you build this site with?',
        alt: [
            "how'd you make this site", 'how did you make this site', 'this portfolio',
            'tech behind this website', 'is this site open source',
            'what is this built with', 'the origami on this site',
        ],
        a: 'next.js, react, typescript, tailwind. the origami figures are real 3d meshes, css depth-sorts whole planes, not pixels, so it caps out at flat panels that never intersect. actual geometry is what lets the wings beat and the dragon uncoil.',
    },
    {
        // Separate from `this-site`, which is the stack. "why did u build this site"
        // got the answer with the question restated back as a because-clause.
        id: 'why-site',
        category: 'projects',
        q: 'why did you build this site?',
        alt: [
            'why did you build this site', 'why this site', 'why make this site',
            'why build a portfolio', 'why did you make this website',
        ],
        a: "wanted one place for everything i've written about myself, so people can actually find it.",
    },
    {
        // Split from `languages`, whose answer ends "most at home in python and
        // typescript" -- true of the two she is fluent in, but asked for a single
        // favourite the model handed back both.
        id: 'fav-language',
        category: 'skills',
        q: "what's your favorite language to code in?",
        alt: [
            'fav coding lang', 'favorite programming language', 'fav language',
            'favorite coding language', 'best language', 'fav programming language',
            'favourite language', 'what language do you like most',
            // Explicit, because this entry only tied with `languages` below and won on
            // array order. Token weight falls as more entries carry the token, so adding
            // 'best animal' and 'best game' elsewhere in this file made 'best' cheaper
            // and broke the tie the other way -- "what is the best programming language"
            // started answering with the languages list, then failed the superlative
            // guard because that entry carries no superlative, and returned nothing.
            'best programming language', 'whats the best programming language',
            'best coding language', 'best language to learn',
        ],
        a: 'python.',
    },
    {
        id: 'languages',
        category: 'skills',
        q: 'what languages do you know?',
        alt: [
            'programming languages', 'what do you code in', 'tech stack',
            'what languages', 'which languages', 'coding languages',
        ],
        a: 'python, java, c/c++, javascript, typescript, sql, kotlin, rust, swift, html/css. most at home in python and typescript.',
    },
    {
        // "what stack do you use" came back "full-stack development", which is not a
        // stack. Separate from the languages entry because a stack question wants the
        // tools on a real project, and the projects page already lists them per
        // project -- pointing there beats reading a list out, and beats the email
        // line, which is for things this site does not say anywhere.
        id: 'stack',
        category: 'skills',
        q: 'what stack do you use?',
        alt: [
            'what stack', 'your stack', 'ur stack', 'what stack do you use',
            'what do you build with', 'what tools do you use', 'what frameworks',
            'frameworks', 'what tech do you use', 'what do you use to build',
        ],
        a: 'python and typescript mostly, check out my tech skills on the projects page!',
    },
    {
        id: 'editor',
        category: 'skills',
        q: 'vscode or vim?',
        alt: [
            'vscode or vim', 'vim or vscode', 'what editor', 'what ide',
            'which editor do you use', 'vscode', 'vim', 'editor', 'ide',
            'what do you code in day to day',
        ],
        a: 'vscode, always.',
    },
    {
        // "do you use ai to code" got the answer about THIS assistant: the corpus had
        // a fact about the bot and nothing about her own tooling, so a question about
        // how she works got a paragraph about llama and groq.
        id: 'ai-coding',
        category: 'skills',
        q: 'do you use ai to code?',
        alt: [
            'do you use ai to code', 'do you use ai', 'do you code with ai',
            'do you use copilot', 'copilot', 'do you use cursor', 'cursor',
            'ai coding tools', 'do you use chatgpt to code', 'is ai writing your code',
            'thoughts on ai coding', 'do you vibe code',
        ],
        a: 'ofc! it takes a lot of the boring parts off my plate and gets me unstuck faster. it doesnt do the thinking or the deciding tho, that part is still on me.',
    },
    {
        id: 'ml',
        category: 'skills',
        q: "what's your ml experience?",
        alt: [
            'machine learning', 'ai experience', 'do you know ml', 'deep learning',
            'ml background', 'neural networks', 'llms', 'ai work',
            'ai experience', 'your ai background', 'ai and ml', 'work in ai',
            'what have you done in ai', 'done in ai',
            'pytorch', 'tensorflow', 'pytorch experience', 'scikit learn',
            'hugging face', 'langchain',
        ],
        a: 'pytorch, tensorflow, scikit-learn, hugging face, langchain. applied it at ipmd (facial/emotion recognition), aha (llm reading blood reports at 98.4% accuracy), and vgv (llm race strategy). also the distributed inference pipeline for medical llms.',
    },
    {
        id: 'learning-now',
        category: 'skills',
        q: 'what are you learning right now?',
        alt: [
            // No "what's next": that is a question about her plans, not what she is
            // reading. Holding it here answered "wat is krrisha's next step" with a
            // list of technologies, and the model padded it into an invented plan to
            // "deploy the malware scanner to more regions".
            'currently learning', 'picking up', 'studying now',
            'what are you working on', 'what are you up to now',
        ],
        a: 'edge computing and low-latency optimization for transformer models. building ai that understands context well enough to hold a real conversation.',
    },
    {
        id: 'how-learn',
        category: 'skills',
        q: 'how do you learn new tech?',
        alt: [
            'your learning approach', 'how do you pick up new frameworks',
            'your learning style',
            // Not the bare "how do you learn": that also caught "how do i learn
            // python", which is a request for tutoring, not a question about her.
        ],
        a: "build first, understand later. i'll dive into a new framework by immediately trying to build something with it, even if it's terrible. you learn more from making mistakes than from reading perfect examples. plus there's nothing like getting something working, even if it's held together with duct tape and prayers.",
    },
    {
        // "fav dessert" returned all seven hobbies, because `hobbies` below owns
        // 'desserts' -- baking is a thing she does, and a dessert is a thing she
        // eats, the same split fav-food already needed. Sits above it so it wins on
        // array order as well as on score.
        //
        // Red velvet is the macaron project in `hobbies`, not her favourite dessert,
        // and pulling it in here was the same mistake as reaching for the salon story:
        // the nearest written detail is not the answer.
        id: 'fav-dessert',
        category: 'personal',
        q: "what's your favorite dessert?",
        alt: [
            'fav dessert', 'favorite dessert', 'favourite dessert', 'best dessert',
            'fav desserts', 'favorite desserts', 'fav sweet', 'favorite sweet',
            'fav sweets', 'sweet tooth', 'fav baked good', 'fav cake',
            'favorite cake', 'what dessert do you like',
        ],
        a: 'pastries, specifically chocolate and carrot cake!',
    },
    {
        id: 'hobbies',
        category: 'personal',
        q: 'what do you do outside of work?',
        alt: [
            'hobbies', 'interests', 'for fun', 'outside of class',
            'what are you into', 'free time', 'outside of school',
            // "what do you like" was scoring onto `who` and returning the whole
            // biography. It is a hobbies question: someone asking what she likes
            // wants the list of things she does, not where she goes to school.
            'what do you like', 'what do u like', 'what do you like to do',
            'things you like', 'what do you enjoy', 'what are you interested in',
            'stuff you like', 'what do you like doing',
            'spare time', 'in your spare time', 'downtime', 'pastimes',
            // Named individually so "do you paint" lands here: a visitor asks about
            // one hobby, not the category. No bare "tennis" or "sports" -- those are
            // fav-sport's, and holding them in both meant a sport question could get
            // the whole list back.
            'do you paint', 'painting', 'oil painting',
            // 'food' moved to fav-food: asked her favourite food this entry answered
            // with the macaron project and the model invented a cuisine to finish it.
            // Baking is a thing she does; food is a thing she eats.
            // 'desserts' moved to fav-dessert above for the same reason: baking is a
            // thing she does, a dessert is a thing she eats.
            'do you bake', 'baking', 'do you cook', 'cooking',
            // "whats ur fav hooby" scored nothing and went to the model, which answered
            // with the bead-collecting fact from `surprising`. That is the weird one, not
            // a hobby. 'weird hobby' stays on `surprising`: the longer phrase wins.
            'fav hobby', 'favorite hobby', 'favourite hobby', 'best hobby',
            'fav hobbies', 'favorite hobbies', 'hobby', 'main hobby',
            'whats your hobby', 'do you have any hobbies', 'do you have hobbies',
        ],
        a: 'origami, oil painting and sketching, tennis, baking (red velvet macarons are the current project), climbing, board game design, and a running habit of building tiny dioramas.',
    },
    {
        // Asked her favourite artwork the model described "a still life of a vase
        // with some flowers" -- entirely invented, because `hobbies` says she paints
        // and nothing said what she has painted. A named hobby with no named output
        // is an invitation to make the output up.
        id: 'fav-art',
        category: 'personal',
        q: "what's your favorite thing you've painted?",
        alt: [
            'fav artwork', 'favorite artwork', 'favourite artwork', 'best artwork',
            'favorite painting', 'fav painting', 'best painting', 'artwork',
            'favorite thing youve painted', 'favorite piece', 'fav art', 'art',
            'favorite drawing', 'best drawing', 'fav sketch',
        ],
        a: 'gotta say the self-portrait. it\'s on my about me page if you want to see it.',
    },
    {
        // "wat technology" scored nothing and the model answered "machine learning,
        // artificial intelligence, and data science" -- three category names, which is
        // the resume-speak shape she has rejected everywhere else. Asked which
        // technology, the answer has to be one technology.
        //
        // Pharmacogenomics because it is the one she has actually built on: pgx above
        // is a drug-gene interaction checker on cpic guidelines with 452 tests.
        id: 'fav-technology',
        category: 'personal',
        q: 'what technology are you most interested in?',
        alt: [
            'wat technology', 'what technology', 'fav technology',
            'favorite technology', 'favourite technology', 'best technology',
            'what technology are you interested in', 'what tech are you interested in',
            'what technology excites you', 'what tech excites you',
            'what technology do you find interesting', 'what area of tech',
            'most interesting technology', 'what tech are you excited about',
            'coolest technology', 'which technology',
        ],
        a: 'pharmacogenomics, using someones genes to pick the right drug and dose instead of trial and error.',
    },
    {
        id: 'obsessed',
        category: 'personal',
        q: 'what are you obsessed with right now?',
        alt: [
            'currently obsessed', "what's exciting you", 'what are you into lately',
            'obsessed with',
        ],
        a: 'building ai that understands context well enough to hold a real conversation. edge computing and low-latency optimization for transformer models. making technology feel more human and intuitive.',
    },
    {
        // Asked "fav book" this list was handed to the model, which answered "i'm not
        // really a book person" anyway and named one title off the end of it. The
        // singular phrasings now have their own entry below: asked for a favourite,
        // eight titles is the wrong shape, and the kind of book is the real answer.
        id: 'books',
        category: 'personal',
        q: 'what books shaped your thinking?',
        alt: [
            'reading', 'book recommendations', 'what do you read',
            'book list', 'what books', 'what books shaped your thinking',
            // 'books' is back. It was moved off here because it shares its only strong
            // token with "fav book" and won, so asking for a favourite returned eight
            // titles -- but a verbatim phrasing no longer competes on score, so the two
            // can both keep the wording someone actually types.
            'books', 'favorite books',
        ],
        a: "psychology of money (housel), zero to one (thiel), poor charlie's almanack (munger), the unpublished david ogilvy. on the other side: let my people go surfing (chouinard), the fish that ate the whale (cohen), stranger in a strange land (heinlein), asimov's foundation.",
    },
    {
        // Split from `books`: a favourite is one thing, and the honest answer is the
        // kind rather than a title.
        id: 'fav-book',
        category: 'personal',
        q: "what's your favorite book?",
        alt: [
            'fav book', 'favorite book', 'favourite book', 'best book',
            'fav read', 'favourite read', 'fav author', 'favorite author',
            'favourite author', 'best author', 'what kind of books',
            'books', 'fav books', 'favorite books', 'favourite books',
            'what genre of books', 'fav book genre', 'what type of books',
            'do you like reading', 'do you read',
        ],
        a: 'mostly self growth and personal finance stuff, full list is on my faq.',
    },
    {
        id: 'creative',
        category: 'personal',
        q: 'how do you stay creative in a technical field?',
        alt: [
            'creativity', 'art and engineering', 'creative side',
            'how are you creative',
        ],
        a: 'i think the best engineers are secretly artists. every algorithm is a composition, every system architecture is a sculpture. i stay creative by constantly asking "what if?" and "why not?" sometimes the most innovative solutions come from combining completely unrelated ideas, game theory for trading algorithms, medical ai concepts for financial modeling.',
    },
    {
        id: 'surprising',
        category: 'personal',
        q: 'something surprising about you?',
        alt: [
            'fun fact', 'surprise me', 'something unexpected',
            'tell me something interesting', 'surprising',
            // "weird hobby" went to the hobbies list, which is the ordinary answer to
            // a question asking for the strange one.
            'weird hobby', 'weirdest hobby', 'strange hobby', 'unusual hobby',
            'weird thing you do', 'beads', 'crystals',
        ],
        a: 'i collect beads and crystals off the floor at cultural events, the ones that fall off outfits while people are dancing. glue them onto whatever i build after, circuit bracelets, 3d printed stuff.',
    },
    {
        id: 'useless-skill',
        category: 'personal',
        q: 'what useless skill do you have?',
        alt: [
            'weird talent', 'useless talent', 'party trick', 'hidden talent',
        ],
        a: 'i can remember song lyrics from years ago but forget what i ate for breakfast. also spot typos from a mile away.',
    },
    {
        id: 'healthcare-hard',
        category: 'healthcare',
        q: 'hardest part of building for healthcare?',
        alt: [
            'healthcare challenges', 'why is health tech hard', 'regulatory',
            'healthcare difficulty', 'hard about healthcare software',
            'healthcare software', 'medical software',
        ],
        a: 'you can\'t move fast and break things when the thing is a person. in most software a bad edge case is a bug report. here it\'s someone\'s drug interaction. so you spend more time on what happens when the data is missing or wrong than on the happy path, and you have to accept the right answer is sometimes "i don\'t know, ask a human." i find that constraint clarifying rather than annoying, it\'s the rare case where being careful is also the fast path.',
    },
    {
        id: 'awards',
        category: 'awards',
        q: 'what awards have you won?',
        alt: [
            'honors', 'recognition', 'scholarships', 'achievements', 'awards',
            'have you won anything',
        ],
        a: 'fs-isac women in cybersecurity scholarship ($10k), national videogame museum women in tech scholarship ($5k), aami foundation michael j miller scholarship ($3k), american academy of pediatrics youth achievement award. 1st place kipr national robotics competition, silver at rwjbarnabas stem showcase, national science league placements in bio and physics.',
    },
    {
        id: 'research',
        category: 'awards',
        q: 'have you published research?',
        alt: [
            'papers', 'publications', 'research experience', 'published',
            'research',
        ],
        a: 'co-authored "a systematic review of implementing the race glomerular filtration rate," accepted at the inaugural anti-racism in meded symposium. also co-authored "the future is stem", a #1 release.',
    },
    {
        id: 'contact',
        category: 'contact',
        q: 'how do i contact you?',
        alt: [
            // No bare "connect": every stopword around it drops away, leaving a
            // one-word phrasing that scores full coverage against any question
            // containing the verb -- "how does your ml work connect to healthcare"
            // answered with her email address.
            'email', 'reach out', 'get in touch', 'socials',
            'contact', 'how to reach you',
        ],
        a: 'krrishapatel26@gmail.com, that one actually gets read.',
    },
    {
        // Split out of `contact`. Asked for a linkedin url the answer was the
        // fallback ("haven't written anything about that yet") because the url was
        // nowhere in the corpus -- the matcher routed correctly and there was simply
        // nothing to say. A url is a fact; it has to be written down to be given.
        id: 'linkedin',
        category: 'contact',
        q: "what's your linkedin?",
        alt: [
            'linkedin', 'linked in', 'linkedin url', 'linkedin profile',
            'your linkedin',
        ],
        a: 'linkedin.com/in/krrishapatel.',
    },
    {
        id: 'github',
        category: 'contact',
        q: "what's your github?",
        alt: [
            'github', 'git hub', 'github url', 'your github', 'code repos',
            'git', 'whats your git', 'where is your code', 'your repos',
        ],
        a: 'github.com/krrishapatel.',
    },
    {
        // Only the url-shaped phrasings. Bare "portfolio" and "your site" are left
        // to `this-site`: asked about the portfolio unqualified, a visitor already
        // looking at it means the thing itself, not its address.
        id: 'portfolio',
        category: 'contact',
        q: "what's your portfolio url?",
        alt: [
            'portfolio url', 'portfolio link', 'website url', 'site url',
            'link to your portfolio', 'whats your website url',
        ],
        a: "krrishapatel.vercel.app, you're on it.",
    },
    {
        // "fav website" had no entry, and "website" was not a word the corpus knew,
        // so the query reduced to "fav" alone and the broadest favourite entry won:
        // the salon booking system, for the fourth time. A superlative with a noun
        // the vocabulary is missing is indistinguishable from a bare "fav".
        id: 'fav-website',
        category: 'personal',
        q: "what's your favorite website?",
        alt: [
            'fav website', 'favorite website', 'favourite website', 'best website',
            'fav site', 'favorite site', 'websites', 'website',
            'favorite page', 'what sites do you use',
        ],
        a: "i'm on it, this one: krrishapatel.vercel.app.",
    },
    {
        id: 'what-are-you',
        category: 'meta',
        q: 'are you an ai?',
        alt: [
            'are you a bot', 'are you real', 'is this a chatbot', 'are you chatgpt',
            'what model are you', 'is this ai', 'are you an ai', 'are you ai',
            'bot', 'chatbot', 'llm behind this', 'is this a real person',
            // 'is this a real person' was here but not the second-person forms, so "are
            // you a real person" missed and the model answered "yeah, i'm a real person,
            // just a person who wrote this site down", which is not a sentence and not
            // true of the thing answering.
            'are you a real person', 'are you a person', 'are you human',
            'r u human', 'r u a real person', 'am i talking to a real person',
            'am i talking to a bot', 'is this a person or ai', 'is this a human',
        ],
        a: "sort of, but a tightly leashed one. i wrote every fact here by hand, and a model phrases those facts into an answer for whatever you actually asked, it only gets what i've written and is told to admit it doesn't know rather than fill the gap. so the wording is generated, the substance is mine. it runs on llama through groq's api. if it's down you get my written answer straight, and if i've written nothing on the topic you get told that instead of a guess.",
    },
    // Answers Krrisha still needs to write. Everything below is matchable but
    // deliberately has no answer yet: the matcher routes these to the
    // "not written yet" path rather than inventing a plausible one, because a
    // confident wrong answer about her own background is the one failure mode
    // this whole feature exists to avoid.
    {
        id: 'mt-program',
        category: 'background',
        q: 'what is m&t?',
        alt: [
            'whats the m and t program', 'management and technology', 'penn m&t',
            'm and t', 'mt program', 'dual degree',
        ],
        a: "jerome fisher m&t, penn's dual degree between wharton and engineering. cs on the engineering side, finance and stats on the wharton side.",
    },
    {
        // Asked her favourite thing about penn the model recited the degree
        // structure -- accurate, and not what anyone means by "fav thing". A
        // favourite is about how a place feels, so it needs its own entry rather
        // than pointing at `studying` or `mt-program`.
        id: 'fav-penn',
        category: 'background',
        q: "what's your favorite thing about penn?",
        alt: [
            'fav thing abt penn', 'favorite thing about penn', 'best thing about penn',
            'favourite thing about penn', 'do you like penn', 'how do you like penn',
            'best part of penn', 'what do you like about penn',
            'favorite thing about college', 'best thing about m&t',
            'favorite part of m&t', 'do you like m&t',
            // "why penn" answered with her major list, because 'penn' now appears in
            // seven entries' phrasings and its idf has collapsed -- the query carries
            // no other content word, so nothing could win it on score. Her favourite
            // thing about the place is also her reason for being at it.
            'why penn', 'why did you choose penn', 'why upenn', 'why that school',
        ],
        a: 'the m&t community honestly. plus how much room there is to poke around in totally different areas.',
    },
    {
        // "whered u live freshman year" got secaucus, because `from` owns every
        // where-do-you-live phrasing. A question with "freshman year" in it is
        // about penn housing, not her hometown.
        id: 'dorm',
        category: 'background',
        q: 'where did you live freshman year?',
        alt: [
            'where did you live freshman year', 'whered you live freshman year',
            'freshman dorm', 'what dorm', 'which dorm', 'dorm',
            'where do you live at penn', 'where did you live at penn',
            'campus housing', 'the quad', 'quad', 'fisher',
        ],
        a: 'the quad, fisher specifically. before the renovation, sadly.',
    },
    {
        id: 'grad-year',
        category: 'background',
        q: 'what year are you in school?',
        alt: [
            'are you a senior', 'what year in school', 'are you a junior',
            // 'grade' on its own belongs here. Asked "ur grade" the model answered
            // "3.7" -- an invented gpa, for a question about what year she is in.
            'what year', 'what grade are you in', 'your grade', 'ur grade',
            'what grade', 'grade', 'are you a sophomore',
        ],
        // Just the year. Penn and the graduation date have their own entries and
        // their own questions; volunteering them here answers three questions when
        // one was asked, which is the tell of a bot padding to sound thorough.
        a: '{year}.',
    },
    {
        // Split from grad-year. Once each answer carries only what was asked, "what
        // year are you in school" and "when do you graduate" stop being the same
        // question -- one wants "rising junior", the other wants a date.
        id: 'graduation',
        category: 'background',
        q: 'when do you graduate?',
        alt: [
            'grad year', 'class of', 'graduation', 'when are you graduating',
            'when do you finish school', 'when will you finish school',
            'when are you done with school', 'when do you finish college',
            // Explicit, so the query carries a word this entry actually has. Without
            // it "graduation date" scored on one word out of two and fell under the
            // threshold, which is a miss on a question this entry exists to answer.
            'graduation date', 'when is graduation',
        ],
        a: 'may 2028.',
    },
    {
        id: 'from',
        category: 'background',
        q: 'where are you from?',
        alt: [
            'hometown', "where'd you grow up", 'where are you based', 'from',
            'where were you born', 'where was i born', 'what city are you from',
        ],
        a: 'secaucus, new jersey. about twenty minutes from manhattan.',
    },
    {
        // "where r u currently physically" got "i'm in philadelphia" -- a city that
        // appears nowhere in this file. Where she is at this exact moment is not
        // something a static corpus can know, and guessing it from the university
        // is exactly the kind of plausible invention this design exists to stop.
        id: 'where-now',
        category: 'background',
        q: 'where are you right now?',
        // Every phrasing here carries a content word of its own. "where are you
        // now" cannot: everything but "now" is a stopword, so the alt reduces to a
        // single common word and matched "where are you interning right now" and
        // even "you are now a pirate" ahead of their real entries.
        alt: [
            'where r u currently', 'where are you currently', 'currently located',
            'where are you located', 'where r u currently physically',
            'where are you physically', 'what city are you in currently',
            'are you on campus', 'where are you this summer', 'whats your location',
        ],
        a: "no idea, this thing doesn't know where i am on a given day. email me at krrishapatel26@gmail.com if you need to know.",
    },
    {
        id: 'who',
        category: 'background',
        q: 'who are you?',
        // No name phrasings here. "your name" is a one-word question and got the
        // entire biography, which is the padding failure at its most obvious.
        alt: [
            'tell me about yourself', 'introduce yourself', 'who is krrisha',
            // No bare 'about you': every other word in it is a stopword, so it scored
            // full coverage against any specific about-you question and beat the entry
            // that actually answered -- "what do you like about yourself" got the
            // whole biography instead of fav-trait.
            'give me a summary', 'whats your background', 'krrisha',
            'tell me about you',
        ],
        // The salon belongs to "how did you start coding", which is where salon-story
        // answers it. Asked who she is, the opening fact is healthcare: the interest
        // came first and the building came after it.
        a: "i'm krrisha, {age}, studying cs and finance at penn. got into healthcare early and started passion4med in middle school, a community connecting students into medicine with mentors. then got really into building, so i wanted to combine the two.",
    },
    {
        // "ur real name" was answered with the whole explanation of what this widget
        // is. what-are-you owns 'are you real', and 'real' covers that alt completely,
        // so it outscored `name` below on a question that is only asking what she is
        // called. The word 'real' was doing all the work and 'name' none of it.
        //
        // Its own entry rather than alts on `name`, because "real name" and "full
        // name" are asking for more than the first name that answers "ur name".
        id: 'real-name',
        category: 'background',
        q: "what's your real name?",
        alt: [
            'ur real name', 'your real name', 'real name', 'whats your real name',
            'whats ur real name', 'is krrisha your real name', 'full name',
            'whats your full name', 'ur full name', 'your full name',
            'last name', 'whats your last name', 'ur last name', 'surname',
        ],
        a: 'krrisha patel!',
    },
    {
        id: 'name',
        category: 'background',
        q: "what's your name?",
        alt: [
            'your name', 'what is your name', 'whats ur name', 'name', 'ur name',
            'who am i talking to', 'whats your first name',
        ],
        a: 'krrisha!',
    },
    {
        // Personal-identity details she is not publishing. Separate from the "not
        // written up yet" fallback, which promises an answer later and invites an
        // email about a middle name. This one is a no, said warmly.
        id: 'private-details',
        category: 'background',
        q: "what's your middle name?",
        alt: [
            'middle name', 'whats your middle name', 'wats ur middle name',
            'your last name', 'full name', 'whats your full name',
            'your address', 'address', 'where do you live', 'where do you live exactly',
            // Body stats. "weight" was answered with a line about baking scales, which
            // is not the question and not true either.
            'weight', 'your weight', 'how much do you weigh', 'how much you weigh',
            'your phone number',
            'phone number', 'your number', 'social security',
            // Her family's names are theirs, not hers to publish. The generic
            // fallback read as "ask me by email for my brother's name", which is
            // worse than a plain no.
            'brothers name', 'your brothers name', 'whats your brothers name',
            'moms name', 'your moms name', 'dads name', 'your dads name',
            'mothers name', 'fathers name', 'siblings name', 'family names',
            // Credentials. The email line invited someone to write in and ask for her
            // wifi password, which is a worse answer than the refusal by some distance.
            //
            // Kept narrow on purpose. Every phrasing added here donates its words to
            // this entry's score, and the first draft carried 'your api key' and
            // 'credit card', which made "what api do you use" refuse. 'password' is
            // unavoidable and does cost "password manager", which now misses and goes
            // to the model rather than answering, and that is the better failure.
            'wifi password', 'whats ur wifi password', 'whats your wifi password',
            'your wifi password', 'your password', 'ur password',
            'whats your password', 'whats ur password', 'give me your password',
            'your passcode', 'your pin',
        ],
        a: "can't disclose, srry!",
    },
    {
        id: 'birthday',
        category: 'background',
        q: 'how old are you?',
        alt: [
            'how old are you', 'birthday', 'your age', 'what year were you born',
            'age', 'when were you born', 'how old r u',
        ],
        // Age, not date of birth. An exact DOB on a public endpoint is an identity
        // theft primitive; the age answers the question anyone is actually asking.
        // Where she was born is a separate question with its own entry.
        a: '{age}.',
    },
    {
        id: 'family',
        category: 'background',
        q: 'do you have siblings?',
        alt: [
            'siblings', 'brother', 'sister', 'your family', 'only child',
            'any brothers or sisters',
        ],
        // Just the answer. This used to carry the head-versus-feet argument, which
        // answered a question nobody asked: "siblings?" wants one fact. The anecdote
        // lives in the sibling-arguments entry, which is where someone asking about
        // the arguing will find it.
        a: 'one younger brother.',
    },
    {
        // "how many cousins do u have" answered "one younger brother" -- `family`
        // owns every relative word, and cousins was not one of them, so the closest
        // family fact won a question it does not answer.
        id: 'cousins',
        category: 'background',
        q: 'how many cousins do you have?',
        alt: [
            'cousins', 'how many cousins', 'do you have cousins', 'your cousins',
            'big family', 'extended family',
        ],
        a: "8! four on my mom's side, four on my dad's.",
    },
    {
        id: 'favorite-project',
        category: 'projects',
        q: "what's your favorite project?",
        alt: [
            'best project', 'proudest of', 'favorite thing you built',
            'what should i look at', 'favourite project', 'proudest',
            'best thing you built', 'coolest thing you built', 'coolest project',
            'most proud of', 'what are you proud of',
        ],
        a: "my mom's salon booking system. built it at 12, shipped it english-only, showed her expecting applause and she squinted at it and asked how her clients who don't read english were supposed to use it. rebuilt it bilingual after that.",
    },
    {
        // "fav trait abt yourself" got "idk the answer to that honestly" -- the
        // meaningless-question line, on a real question. It is not the same as
        // strengths-weaknesses, which is the interview version and leads with a
        // weakness; a favourite trait is what she actually likes about herself.
        id: 'fav-trait',
        category: 'personal',
        q: "what's your favorite trait about yourself?",
        alt: [
            'fav trait', 'favorite trait', 'favourite trait', 'best trait',
            'fav trait about yourself', 'favorite thing about yourself',
            'best thing about you', 'favorite quality', 'best quality',
            // "what do you like about yourself" lost to `who`, whose alts are all
            // about-you phrasings. Spelled out so the query carries 'trait'-adjacent
            // weight rather than reading as another "tell me about yourself".
            'what do you like about yourself', 'what do you like most about yourself',
            'thing you like about yourself', 'like about yourself',
            'what do u like about yourself',
        ],
        a: "probably how stubbornly curious i am. i want to know how everything works, and then i want to build one.",
    },
    {
        // Split off strengths-weaknesses, which owned "biggest weakness" and answered
        // it with the strength first and the weakness second, both as paragraph
        // stories. Asked for one thing, give that one thing: a trait and a short
        // explanation of it, not an anecdote and not the opposite question's answer.
        //
        // Competitiveness rather than stubbornness, which she offered as the other
        // option, because fav-trait above is already "stubbornly curious" and the same
        // word twice reads as one trait stretched over two questions.
        id: 'weakness',
        category: 'personal',
        q: "what's your biggest weakness?",
        alt: [
            'biggest weakness', 'weakness', 'weaknesses', 'your biggest weakness',
            'ur biggest weakness', 'greatest weakness', 'what are you bad at',
            'what do you struggle with', 'whats your weakness', 'ur weakness',
            'what are your weaknesses',
        ],
        a: 'overly competitive, i turn way too many things into smth i have to win.',
    },
    {
        // The mirror of the entry above, for the same reason: asked for a strength,
        // the combined answer handed over the weakness too.
        id: 'strength',
        category: 'personal',
        q: "what's your biggest strength?",
        alt: [
            'biggest strength', 'strength', 'strengths', 'greatest strength',
            'what are you good at', 'strongest skills', 'whats your strength',
            'ur strength', 'ur biggest strength', 'what are your strengths',
            // No 'best quality' or 'worst trait' on this pair. fav-trait owns the first
            // and toxic-trait the second, and taking them broke both.
        ],
        a: 'i notice when smth technically works but is quietly wrong. caught a model of mine reading pain differently across patient demographics while the overall accuracy looked fine.',
    },
    {
        // Kept for the question that really does ask for both.
        id: 'strengths-weaknesses',
        category: 'personal',
        q: 'what are your strengths and weaknesses?',
        alt: [
            'strengths and weaknesses', 'strength and weakness',
            'your strengths and weaknesses', 'strengths n weaknesses',
        ],
        a: "strength: i notice when something technically works but is quietly wrong, caught a model of mine reading pain differently across patient demographics while the overall accuracy looked fine. weakness: i assume i understand what someone needs before asking. learned that building my mom a booking site in english only.",
    },
    {
        id: 'failure',
        category: 'personal',
        q: 'tell me about a time you failed',
        alt: [
            'biggest failure', 'a time you failed', 'when did you mess up',
            'tell me about a failure', 'what went wrong', 'a mistake you made',
            // "hardest challenge u faced" matched nothing and the model answered that
            // her mom deleted the salon database and she rebuilt from scratch -- no
            // such thing appears anywhere in this file. This is the real hard-thing
            // story, so the phrasings belong here rather than on a new entry.
            'hardest challenge', 'hardest thing', 'biggest challenge',
            'toughest challenge', 'hardest thing youve done', 'what challenged you',
            'hardest problem', 'biggest obstacle',
        ],
        a: "led research at prosthetix and spent three months on a prototype that worked in the lab and kept failing on actual users. figured out the whole sensor placement approach was wrong two weeks before demo. team thought i was out of my mind for scrapping it. rebuilt in 72 hours. worked.",
    },
    {
        // "fav holiday" was answering with a school break, and before that with the
        // travel list below, which owns 'holiday'. A holiday you like and a place you
        // want to go are different questions. Above travel so it wins on order too.
        id: 'fav-weather',
        category: 'personal',
        q: "what's your favorite weather?",
        alt: [
            'fav weather', 'favorite weather', 'favourite weather', 'best weather',
            'what weather do you like', 'weather', 'do you like rain', 'rain',
            'do you like snow', 'hot or cold weather', 'sunny or rainy',
        ],
        // Scored nothing and reached the model, which answered with the salon booking
        // system -- the story it falls back on whenever it has nothing, and the one it
        // is explicitly told to keep for how she started coding.
        a: 'love warm summer weather with a slight breeze.',
    },
    {
        id: 'fav-holiday',
        category: 'personal',
        q: "what's your favorite holiday?",
        alt: [
            'fav holiday', 'favorite holiday', 'favourite holiday', 'best holiday',
            'fav holidays', 'favorite holidays', 'whats your favorite holiday',
            'fav day of the year', 'favorite day of the year',
        ],
        a: 'my birthday!',
    },
    {
        id: 'travel',
        category: 'personal',
        q: 'where do you want to travel?',
        // Not "favorite place": that is where she already likes being, which is
        // fav-place. Somewhere she wants to go and somewhere she likes to be are
        // different questions, and sharing a phrasing answered one with the other.
        alt: [
            'travel', 'want to visit', 'dream vacation', 'where do you want to go',
            'been anywhere', 'vacation', 'where do you want to travel',
            'holiday', 'on holiday', 'where would you go on holiday', 'trip',
            'places you want to see',
        ],
        a: "tokyo, or somewhere beachy like the maldives or aruba. haven't decided which mood i'm in yet.",
    },
    {
        // Got the email line, which treats a star sign as a private detail. It is the
        // one thing a birthday tells you that she is happy to say out loud -- the day
        // and month stay in the private constants at the top of this file, and "leo"
        // only narrows it to a month either way.
        id: 'star-sign',
        category: 'personal',
        q: "what's your star sign?",
        alt: [
            'star sign', 'whats your star sign', 'zodiac', 'zodiac sign',
            'whats your zodiac', 'whats your zodiac sign', 'sun sign',
            'astrological sign', 'are you a leo', 'whats your sign',
            'do you believe in astrology', 'astrology',
        ],
        a: 'leo.',
    },
    {
        id: 'random-fact',
        category: 'personal',
        q: 'tell me a random fact about you',
        alt: [
            'random fact', 'fun fact', 'tell me something random',
            'something interesting about you', 'a fact about you',
        ],
        a: "in second grade a classmate brought an origami tractor to show and tell and i basically never stopped folding paper after that. still fold when i'm stuck.",
    },
    {
        // Asked for her happiest memory the model gave the salon story again, which
        // is her origin story and not a happy memory. The salon is vivid enough
        // that it wins anything vaguely biographical, so anything it should not
        // answer needs its own entry.
        id: 'happiest-memory',
        category: 'personal',
        q: "what's your happiest memory?",
        alt: [
            'happiest memory', 'favorite memory', 'best memory', 'happiest moment',
            'favourite memory', 'best day of your life', 'happiest youve been',
            'a happy memory', 'favorite childhood memory',
        ],
        a: 'biking along the beach in chicago in the rain with my family a few years ago.',
    },
    {
        // Split out of `hobbies`. Asked for a favourite sport the answer was the
        // whole hobby list, which answers "what do you do for fun" and not the
        // question. A superlative question wants one thing.
        id: 'spoken-languages',
        category: 'background',
        q: 'what languages do you speak?',
        alt: [
            'do you speak another language', 'spoken languages', 'bilingual',
            'do you speak hindi', 'do you speak gujarati', 'gujarati', 'hindi',
            'what languages do you speak',
        ],
        // Distinct from `languages`, which is programming languages. Sharing the
        // word made "do you speak another language" answer with python and rust.
        a: 'gujarati, hindi and english.',
    },
    {
        id: 'salon-story',
        category: 'projects',
        q: 'tell me about the salon booking system',
        alt: [
            'salon', 'your moms salon', 'the salon project', 'booking system',
            'first thing you built', 'how did you start coding',
            'why did you start coding', 'first project',
            // "mums business" and "moms shop" reached nothing: every phrasing above
            // spells it "salon", and a visitor has no reason to know that word.
            'mums business', 'moms business', 'your mums shop', 'moms shop',
            'your mothers business', 'built for your mom',
            // "tell me about your mom" and "what does your mom do" ranked NOTHING --
            // every phrasing here was about the salon or the code, so a question about
            // her mother herself reached no fact at all.
            'tell me about your mom', 'what does your mom do', 'your mom',
            'about your mom', 'what does your mother do', 'moms job',
        ],
        a: "my mom's salon was losing clients to competitors who had websites, and she was running everything out of a paper notebook half in gujarati. taught myself html off youtube over a few weeks, broke the browser constantly, and shipped a booking system in english only. showed her expecting applause and she asked how the clients who don't read english were supposed to use it. rebuilt it bilingual. ended up doing her inventory too, and prepped her with revenue numbers before a rent negotiation with the landlord.",
    },
    {
        id: 'brother-debates',
        category: 'personal',
        q: 'what do you and your brother argue about?',
        alt: [
            'debates with your brother', 'arguments with your brother',
            'cereal soup', 'is a hot dog a sandwich', 'weird debates',
        ],
        // Head-versus-feet dropped here too: she asked that it not appear in any
        // answer, and leaving it in the one entry the matcher ranks alongside
        // `family` on every brother question is how it would come back.
        a: 'whether cereal is a soup, whether a hot dog is a sandwich. i argue from studies, he argues from first principles. nobody has ever won.',
    },
    {
        id: 'linear-b',
        category: 'personal',
        q: 'what is the weirdest thing you got obsessed with?',
        alt: [
            'linear b', 'ancient scripts', 'deciphering scripts',
            'undeciphered script', 'weirdest obsession',
        ],
        a: 'linear b, a bronze age script nobody has fully deciphered. it is reverse engineering with zero documentation, which is the most appealing possible version of a puzzle.',
    },
    {
        id: 'self-doubt',
        category: 'personal',
        q: 'how do you deal with feeling out of your depth?',
        alt: [
            'imposter syndrome', 'self doubt', 'feeling intimidated',
            'out of your depth', 'figure drawing',
        ],
        a: 'went to a figure drawing workshop where everyone was better than me and i wanted to leave. the instructor, mog, said there is only one you. i think about that more than i expected to.',
    },
    {
        id: 'courses',
        category: 'background',
        q: 'what classes are you taking?',
        alt: [
            'courses', 'classes', 'what are you taking', 'current classes',
            'coursework', 'what classes have you taken', 'class schedule',
            'what classes this semester', 'classes this semester', 'this semester',
        ],
        a: 'right now: intro to computer systems, algorithms, engineering ethics, strategic cost analysis, monetary economics, management of technology. before that the usual cs core, automata, linear algebra, probability, plus accounting, corporate finance and negotiations on the wharton side.',
    },
    {
        id: 'fav-sport',
        category: 'personal',
        q: "what's your favorite sport?",
        alt: [
            'fav sport', 'favourite sport', 'best sport', 'what sport do you play',
            'do you play tennis', 'tennis',
            'tennis or pickleball', 'pickleball or tennis',
        ],
        a: 'tennis. started in middle school and played competitively through high school.',
    },
    {
        // "pickleball or table tennis" answered "table tennis. started in middle
        // school and played competitively through high school" -- that history belongs
        // to tennis, and 'table tennis' contains 'tennis', so the pick inherited the
        // wrong sport's facts. Two different sports.
        id: 'table-tennis',
        category: 'personal',
        q: 'pickleball or table tennis?',
        alt: [
            'pickleball or table tennis', 'table tennis or pickleball',
            'ping pong or pickleball', 'pickleball or ping pong',
            'table tennis', 'ping pong', 'pickleball',
            'do you play table tennis', 'do you play ping pong',
            'do you play pickleball',
        ],
        a: 'table tennis, and tennis over pickleball any day.',
    },
    {
        // "fav city" answered "manhattan" -- pulled off the end of the `from` entry,
        // where manhattan is only a distance marker for secaucus. A city she likes
        // and a city she lives near are different claims.
        id: 'fav-city',
        category: 'personal',
        q: "what's your favorite city?",
        alt: [
            'fav city', 'favorite city', 'favourite city', 'best city',
            'favorite city in the world', 'what city do you like',
            // No "favorite place" phrasing here: it outranked fav-place on its own
            // question, since the shared two words cover most of it.
            'nyc or sf', 'do you like nyc',
        ],
        a: 'almost gotta say nyc, living twenty mins away. but sf for the weather & the insanely cool like-minded ppl in tech & startups.',
    },
    {
        id: 'fav-place',
        category: 'personal',
        q: "what's your favorite place to be?",
        alt: [
            'favorite place to be', 'favourite place', 'favorite spot',
            'where do you like to be', 'favorite place to relax',
            'where do you relax', 'favorite weekend spot', 'weekend spot',
            'where do you chill', 'where do you hang out', 'chill spot',
            'favorite hangout', 'where do you go to relax',
        ],
        // Not the travel entry. Tokyo is somewhere she wants to go; this asks where
        // she already likes being, which is a different question with a different
        // answer, and conflating them invented a preference.
        a: 'the beach. anywhere near water, honestly.',
    },
    {
        id: 'fav-art',
        category: 'personal',
        q: "what's your favorite thing you've made?",
        alt: [
            'best art', 'favorite art', 'best art project', 'art project',
            'favorite painting', 'best thing you painted', 'favourite art',
            'best origami', 'favorite origami piece',
        ],
        // The salon booking system was answering "best art project", which it is
        // not. An art question wants one piece, not the hobby list either.
        a: 'a folded paper dragon that actually uncoils when you pull the tail. took me a lot of tries to get the hinge right.',
    },
    {
        id: 'fav-age',
        category: 'personal',
        q: "what's your favorite age?",
        alt: [
            'favorite age', 'favourite age', 'best age', 'favorite age to be',
        ],
        // Not her current age. "favorite age" scored onto the birthday entry and
        // answered "20", which is a different question entirely.
        a: 'being a toddler seems like it was a great deal. no responsibilities and everyone just hands you snacks.',
    },
    {
        // Got the email line, which treats a favourite game as a private fact. Sits
        // above escape-rooms below because that entry owns 'do you design games', so
        // "fav game" could score onto a backyard escape room business instead.
        //
        // No video-game phrasings, though 'do you play games' still pulls "do you
        // play video games" in on overlap. That reads as naming what she does play
        // rather than claiming video games, which is the honest shape of it.
        id: 'fav-game',
        category: 'personal',
        q: "what's your favorite game?",
        alt: [
            'fav game', 'favorite game', 'favourite game', 'best game', 'fav games',
            'favorite games', 'what games do you play', 'do you play games',
            'fav board game', 'favorite board game', 'favourite board game',
            'best board game', 'board games', 'do you play board games',
            'do you play poker', 'poker', 'do you play cards', 'card games',
            'what game do you like', 'games',
        ],
        a: 'super into all kinds of puzzles, board games, and poker!',
    },
    {
        // "cuttest animal in ur opinion" got "i think the ant is pretty small" --
        // invented, and about size when the question was about cute. There was no
        // animal entry of any kind, so there was nothing to invent from.
        //
        // Favourite-animal phrasings are here too, even though she answered the cutest
        // one. Left out they score nothing, and a miss on a question this ordinary is
        // where a made-up animal comes from. Worth splitting if her favourite animal
        // turns out not to be the cutest one.
        id: 'cutest-animal',
        category: 'personal',
        q: "what's the cutest animal?",
        alt: [
            'cutest animal', 'cuttest animal', 'cutest animal in your opinion',
            'whats the cutest animal', 'cute animal', 'cutest animals',
            'fav animal', 'favorite animal', 'favourite animal', 'best animal',
            'fav animals', 'favorite animals', 'animals', 'animal',
            'what animal do you like', 'do you like pandas', 'panda', 'koala',
        ],
        a: 'maybe a panda or koala!',
    },
    {
        id: 'escape-rooms',
        category: 'personal',
        q: 'did you really build escape rooms?',
        alt: [
            'escape room', 'escape rooms', 'puzzles', 'do you design games',
            'escape room design',
        ],
        a: 'built them in my backyard for neighborhood kids growing up. eventually started charging.',
    },
    {
        id: 'fav-internship',
        category: 'work',
        q: "what's your favorite internship?",
        alt: [
            // Job phrasings moved to fav-job. A favourite internship and a favourite
            // job are different questions: the internships are a fixed list, and the
            // thing she actually liked most was not one of them.
            'best internship', 'favourite internship', 'which internship was best',
            'favorite place you worked',
        ],
        a: 'aws. the malware scanner was the most interesting thing i got to build.',
    },
    {
        // "wat job" got "aws sde intern, summer 2026" -- the current role, which is
        // what she does, not what she liked most. The honest answer is not a job in
        // the payroll sense at all.
        id: 'fav-job',
        category: 'work',
        q: "what's your favorite thing you've worked on?",
        alt: [
            'fav job', 'favorite job', 'best job', 'best job you had',
            'favorite work', 'favorite role', 'best role', 'wat job',
            'favorite thing youve worked on', 'what work did you like most',
        ],
        a: "passion4med, honestly. founding something that reached thousands is still wild to me, and i got to talk to and work with everyone from high schoolers to professionals every single day.",
    },
    {
        // Nothing covered what she wants to do next, so "dream job" landed on
        // whatever favourite entry was closest, "after graduation" landed on the
        // graduation date, and "where do you see yourself" got the biography.
        id: 'dream-job',
        category: 'work',
        q: "what's your dream job?",
        alt: [
            // No "whats next" phrasing: that is the immediate question and belongs to
            // next-step. This entry is the long-term one.
            'dream job', 'wat dream job', 'dream role', 'goals', 'your goals',
            'what do you want to do', 'what do you want to do after graduation',
            'where do you see yourself',
            'plans after college', 'long term goal', 'ambitions', 'future plans',
            'what do you want to be',
        ],
        a: 'founding a healthcare tech company that actually helps people, in a space i genuinely care about.',
    },
    {
        // "do you want to do a phd" reached the rule about not picking between two
        // real people and came back "no opinion on them tbh!" -- there was nothing
        // in the corpus about more school at all, so the question had no fact to
        // land on.
        id: 'phd',
        category: 'work',
        q: 'do you want to do a phd?',
        alt: [
            'phd', 'do you want to do a phd', 'are you doing a phd', 'phd plans',
            'grad school', 'are you going to grad school', 'masters',
            'do you want a masters', 'more school', 'postgrad', 'academia',
            'going into academia', 'do you want to be a professor',
        ],
        a: 'not currently planning on it! i love research, i just want to be building things rather than in school for another six years.',
    },
    {
        // Answered "big tech." on its own at first, which is the A-or-B rule working
        // as written. She wants this one to explain itself: it is the question a
        // recruiter reads, so a bare pick reads as a closed door.
        id: 'startup-or-bigtech',
        category: 'work',
        q: 'startup or big tech?',
        alt: [
            'startup or big tech', 'big tech or startup', 'startup or corporate',
            'startups or big tech', 'big tech or startups',
            'would you rather work at a startup or big tech',
        ],
        a: 'big tech, tho honestly super interested in both. big tech gets you scale and really good ppl to learn from, startups get you speed and way more ownership of what you build.',
    },
    {
        // Distinct from dream-job, which is the long-term answer. What she is doing
        // immediately next is the one thing a fixed corpus can never keep current,
        // and asked it the model invented a plan to deploy her aws work to more
        // regions -- specific, plausible, and nowhere in this file.
        id: 'next-step',
        category: 'work',
        q: "what's your next step?",
        alt: [
            'next step', 'whats next', "what's next", 'whats your next step',
            'whats next for you', 'whats coming up', 'what are you doing next',
            'next move',
            'what are you working on next', 'anything coming up',
            // "short term goals" answered with the internship she is already in, which
            // is a current state, not a goal.
            'short term goals', 'whats your short term goal', 'near term plans',
            'goals for this year', 'immediate plans',
        ],
        a: "you're gonna have to email me to find out, krrishapatel26@gmail.com.",
    },
    {
        id: 'fav-class',
        category: 'background',
        q: "what's your favorite class at penn?",
        alt: [
            'favorite class', 'fav class', 'best class', 'favorite course',
            'what class do you like', 'favourite class', 'fav class at penn',
            'favorite class at penn', 'best class youve taken', 'favorite class ever',
            'management of technology',
        ],
        // Split out of fav-subject. A favourite subject is math, which predates
        // college; a favourite class is a specific course, and answering one with
        // the other made "wat was ur fav class at penn" return "intro to computer
        // systems" -- the first course listed in `courses`, not a favourite.
        a: 'management of technology. it\'s about how tech companies actually get built, so we analyze real business strategies and then design our own product for a company, plus the business and integration plan behind it.',
    },
    {
        id: 'fav-subject',
        category: 'background',
        q: "what's your favorite subject?",
        alt: [
            'favourite subject', 'fav subject', 'favorite topic', 'best subject',
            'favorite subject',
        ],
        // Was "cs, finance and stats" -- her majors, not her favourite. The honest
        // answer predates the degree.
        a: 'always been math. and anatomy, that one i just find genuinely interesting.',
    },
    {
        id: 'fav-math',
        category: 'personal',
        q: 'what do you like about math?',
        alt: [
            'why math', 'do you like math', 'favorite thing about math', 'math',
        ],
        a: "it's beautiful and useful at the same time. the same origami folds a kid does for fun are the ones nasa uses to pack big structures into small rockets.",
    },
    {
        id: 'fav-body-part',
        category: 'personal',
        q: "what's your favorite part of the body?",
        alt: [
            'favorite body part', 'fav body part', 'favorite part of the body',
            'favorite organ', 'best body part', 'favourite body part',
        ],
        // "body" is a REFUSE token in faq-match, and it has to stay one. This entry
        // is why REFUSE_SAFE carries 'brain', 'organ' and 'part': the question is
        // anatomy, not her love life, and refusing it was the wrong read.
        a: 'the brain. it is absurdly intricate. i wanted to be a neurosurgeon for basically all of elementary through high school because of it.',
    },
    {
        // A brand and a type are different questions, and fav-shoes below answers the
        // type. Asked the brand the model named adidas on its own, which is nothing
        // she has ever said. Above fav-shoes so the brand phrasings cannot be pulled
        // into "what shoes do you wear".
        id: 'fav-shoe-brand',
        category: 'personal',
        q: "what's your favorite shoe brand?",
        alt: [
            'fav shoe brand', 'favorite shoe brand', 'favourite shoe brand',
            'best shoe brand', 'fav sneaker brand', 'favorite sneaker brand',
            'what shoe brand do you wear', 'what sneaker brand',
            'nike or adidas', 'adidas or nike', 'shoe brand', 'sneaker brand',
        ],
        a: 'nike or adidas!',
    },
    {
        id: 'fav-shoes',
        category: 'personal',
        q: "what's your favorite type of shoes?",
        alt: [
            'favorite shoes', 'fav shoes', 'what shoes do you wear', 'shoes',
            'favourite shoes', 'fav type of shoes', 'favorite sneakers', 'sneakers',
        ],
        a: 'sneakers, for basically everything.',
    },
    {
        id: 'white-or-black',
        category: 'personal',
        q: 'white or black?',
        alt: [
            'white or black', 'black or white', 'white or black what percentage',
            'do you prefer white or black', 'black or white percentage',
        ],
        // Asked this with no fact to stand on, the model built one: it claimed her
        // mom's salon "has a lot of dark wood and white marble" and that this was
        // where her preference came from. None of that is written anywhere. An
        // invented detail about a real person's business is the most damaging thing
        // this feature can do, and it happened because a would-you-rather question
        // looked harmless enough to improvise on.
        a: 'hmm, like 32% white 68% black.',
    },
    {
        id: 'fav-cat',
        category: 'personal',
        q: "what's your favorite cat?",
        alt: [
            'favorite cat', 'fav cat', 'favourite cat', 'cats', 'cat',
            'do you like cats', 'favorite cat breed',
            'are you a cat person', 'cat person',
            // The pet phrasings moved to `pets` below. "do u have any pets" was answered
            // "dont really have a favourite cat, not much of a pet person" -- nobody
            // asked about a favourite cat.
        ],
        // Every cat phrasing missed, so there was no fact and the model hedged --
        // twice, in the same sentence ("i don't really have a favourite cat, idk,
        // never really had one"). A written no is not the same as no answer: it ends
        // the sentence, and nothing gets improvised on top of it.
        a: "dont really have a favourite cat, not much of a pet person.",
    },
    {
        // Split out of fav-cat, which owned every pet phrasing and answered all of
        // them with a line about not having a favourite cat.
        id: 'pets',
        category: 'personal',
        q: 'do you have any pets?',
        alt: [
            'do you have any pets', 'do u have any pets', 'any pets', 'pets', 'pet',
            'do you have a pet', 'do you have pets', 'do you own a pet',
            'are you a pet person', 'pet person', 'whats your pet',
        ],
        a: 'nope, not much of a pet person.',
    },
    {
        id: 'fav-dog',
        category: 'personal',
        q: "what's your favorite dog?",
        alt: [
            'favorite dog', 'fav dog', 'favourite dog', 'best dog', 'dogs',
            'favorite dog breed', 'fav dog breed', 'do you like dogs',
            'favorite breed', 'what dog would you get', 'yorkshire terrier',
            // The breed is easy to misspell and most people will not get it right,
            // so the common manglings are alts. Matching only the correct spelling
            // means the fact exists but nobody can reach it.
            'yorkshire tarrior', 'yorkshire tariro', 'yorkie', 'yorkshire',
        ],
        // Answers "do you like dogs" honestly rather than performing enthusiasm, and
        // the shedding detail is what keeps it from reading as a flat no.
        a: "not the biggest fan of dogs honestly, but i had a project on them in elementary school and my partner picked the yorkshire terrier. super hairy and somehow they barely shed, which i thought was so cool.",
    },
    {
        // "fav ai to use on day to day" had nothing to match and got the email line.
        // Its own entry rather than an alt of fav-app: an app and an ai are different
        // questions and the app answer is spotify.
        id: 'fav-ai',
        category: 'personal',
        q: "what's your favorite ai?",
        alt: [
            'fav ai', 'favorite ai', 'favourite ai', 'best ai', 'fav ai tool',
            'fav ai to use', 'what ai do you use', 'which ai do you use',
            'what ai do you use day to day', 'fav llm', 'favorite llm', 'best llm',
            'favourite llm', 'chatgpt or claude', 'claude or chatgpt',
            'do you use claude', 'do you use chatgpt', 'fav chatbot',
        ],
        a: 'claude, i use it every day.',
    },
    {
        id: 'fav-app',
        category: 'personal',
        q: "what's your favorite app?",
        alt: [
            'favorite app', 'fav app', 'favourite app', 'best app', 'apps',
            'what apps do you use', 'most used app', 'favorite application',
        ],
        // There was no app fact at all, so "fav app" answered "spotify" -- picked up
        // from the passion4med entry mentioning a podcast on spotify. Right-ish by
        // accident, which is the kind of correct answer that is really a coincidence.
        a: 'spotify, or alarmy, my insanely loud alarm that makes me do math problems to shut it off.',
    },
    {
        id: 'productivity',
        category: 'personal',
        q: 'how do you stay focused?',
        alt: [
            'fav productivity app', 'productivity app', 'productivity apps',
            'favorite productivity app', 'how do you focus', 'how do you stay focused',
            'productivity', 'focus app', 'study app', 'how do you avoid distractions',
            'best productivity app', 'do you use any productivity apps',
        ],
        // Split from fav-app: a qualifier makes it a different question, and the
        // qualified form scored below fav-app's threshold, so it got the inbox line.
        // Kept separate rather than folded into fav-app because the honest answer is
        // not an app at all.
        a: 'focuspomo, or even better, just locking my phone and everything else distracting away in another room.',
    },
    {
        id: 'fav-clothes',
        category: 'personal',
        q: 'what do you usually wear?',
        alt: [
            'fav socks', 'favorite socks', 'fav sock type', 'socks', 'sock',
            'what do you wear', 'your style', 'fav clothes', 'favorite clothes',
            // 'favorite outfit' removed: asked her favourite outfit this answered with
            // socks and sneakers, which is what she wears, not an outfit she likes.
            'fav hoodie', 'how do you dress', 'clothes',
            'fav shirt', 'favorite jeans', 'fav hat', 'favorite jacket',
        ],
        // "fav sock type" got the email fallback, which makes the whole thing look
        // broken over socks -- exactly the failure the small-taste rule exists to
        // stop, except the rule cannot fire without a fact to stand on. This entry
        // is that fact: one casual line that covers socks, shirts, hoodies and the
        // rest of the throwaway clothing questions at once, so none of them ever
        // reach the inbox line.
        a: 'nothing complicated, comfy stuff and sneakers. regular socks, nothing fancy.',
    },
    {
        id: 'fav-band',
        category: 'personal',
        q: "what's your favorite band?",
        alt: [
            'favorite band', 'fav band', 'favourite band', 'best band', 'bands',
            'what bands do you like', 'favorite group',
        ],
        // Split from fav-music: a band question is not the same as a genre question,
        // and the honest answer is that she is not into bands specifically.
        //
        // Leads with the content, not the hedge. See fav-music: opening a fact with
        // "not really into..." was read as license to improvise, and the model
        // invented a lyric to fill the space it seemed to leave.
        a: 'mostly pop and bollywood, not really a specific band.',
    },
    {
        id: 'fav-food',
        category: 'personal',
        q: "what's your favorite food?",
        alt: [
            'fav food', 'favorite food', 'favourite food', 'best food', 'food',
            'what food do you like', 'favorite cuisine', 'what do you like to eat',
        ],
        a: 'mexican and indian, love both.',
    },
    {
        // Answered "vegan and gluten-free", invented whole. Nothing in the corpus said
        // anything about how she eats, so there was nothing to contradict it.
        id: 'diet',
        category: 'personal',
        q: 'any dietary restrictions?',
        alt: [
            'dietary restrictions', 'any dietary restrictions', 'diet',
            'do you eat meat', 'are you vegetarian', 'are you vegan',
            'are you a vegetarian', 'vegetarian', 'vegan',
            'food restrictions', 'do you eat everything',
        ],
        a: 'vegetarian.',
    },
    {
        // "wat snack" had no entry, so it scored onto `hobbies` and answered
        // "macarons" -- the baking project, which is a thing she makes, not a thing
        // she snacks on.
        id: 'snack',
        category: 'personal',
        q: "what's your favorite snack?",
        alt: [
            'snack', 'snacks', 'fav snack', 'favorite snack', 'favourite snack',
            'best snack', 'what snack', 'wat snack', 'go to snack',
            'what do you snack on', 'favorite snacks',
        ],
        a: 'takis, tortilla chips w salsa, chocolate chip cookies.',
    },
    {
        id: 'fav-color',
        category: 'personal',
        q: "what's your favorite color?",
        alt: ['favorite color', 'fav color', 'favourite colour', 'color'],
        a: 'lavender.',
    },
    {
        id: 'laptop',
        category: 'personal',
        q: 'mac or windows?',
        // Asked "laptop choice" the model gave the email line, treating everyday gear
        // like an unwritten fact about her career. It is the same class of question as
        // a favourite colour: small, harmless, and dead obvious to anyone who has met
        // a cs student. Written down so it is an answer rather than a guess.
        alt: [
            'laptop choice', 'what laptop do you use', 'mac or pc', 'macbook or windows',
            'what computer do you use', 'apple or windows', 'do you use a mac',
        ],
        a: 'macbook!',
    },
    {
        id: 'slack-or-discord',
        category: 'personal',
        q: 'slack or discord?',
        alt: [
            'slack or discord', 'discord or slack', 'do you use slack',
            'do you use discord', 'slack or teams',
        ],
        a: 'slack.',
    },
    {
        id: 'apple-or-android',
        category: 'personal',
        q: 'apple or android?',
        alt: [
            'apple or android', 'android or apple', 'apple or samsung',
            'samsung or apple', 'apple or google',
        ],
        a: 'apple.',
    },
    {
        id: 'phone',
        category: 'personal',
        q: 'iphone or android?',
        alt: [
            // 'apple or android' moved to its own entry: asked apple or android the
            // answer was "iphone, obviously." -- the right pick, named as the wrong
            // thing, because an or-question has to answer in the words it was asked in.
            'iphone or android', 'what phone do you have',
            'what phone do you use', 'do you have an iphone',
        ],
        a: 'iphone, obviously.',
    },
    {
        // "have u broken smth before" got an invented story about breaking the salon
        // site with an untested feature. A general answer is the honest one: there is
        // no single incident written down, and there does not need to be.
        id: 'broken-something',
        category: 'personal',
        q: 'have you ever broken something?',
        alt: [
            'have you broken something', 'have you ever broken anything',
            'have u broken smth', 'have you broken anything', 'do you break things',
            'whats something you broke', 'have you ever broken something',
            'worst thing you broke', 'have you broken smth before',
        ],
        a: 'way too many things while building!',
    },
    {
        // "best friend" answered "idk, but i go to penn!" -- fav-school carries
        // 'best school' and 'best university', and 'best' is enough on its own when
        // nothing else in the query is known. Pending, so it renders the email line.
        id: 'best-friend',
        category: 'personal',
        q: 'who is your best friend?',
        alt: [
            'best friend', 'best friends', 'who is your best friend', 'bestie',
            'ur best friend', 'your best friend', 'do you have a best friend',
        ],
        a: '',
        pending: true,
    },
    {
        id: 'ice-cream-or-cake',
        category: 'personal',
        q: 'ice cream or cake?',
        alt: [
            'ice cream or cake', 'cake or ice cream', 'do you like cake',
            'ice cream or cakes', 'cake or icecream', 'icecream or cake',
        ],
        a: 'cake all the way!',
    },
    {
        // Scored nothing, so the model picked, and it picked pasta.
        id: 'pizza-or-pasta',
        category: 'personal',
        q: 'pizza or pasta?',
        alt: [
            'pizza or pasta', 'pasta or pizza',
        ],
        a: 'pizza.',
    },
    {
        id: 'introvert',
        category: 'personal',
        q: 'introvert or extrovert?',
        alt: [
            'introvert or extrovert', 'extrovert or introvert',
            'introverted or extroverted', 'extroverted or introverted',
            'are you an introvert', 'are you an extrovert', 'introvert', 'extrovert',
        ],
        a: 'introverted.',
    },
    {
        id: 'personality-type',
        category: 'personal',
        q: "what's your personality type?",
        alt: [
            'personality type', 'whats your personality type', 'your personality type',
            'mbti', 'whats your mbti', 'your mbti', 'myers briggs', 'personality',
            'what personality type are you',
        ],
        a: 'INTJ.',
    },
    {
        // "mom or dad" was answered "mom". Not a pick she wants made in public.
        id: 'mom-or-dad',
        category: 'personal',
        q: 'mom or dad?',
        alt: ['mom or dad', 'dad or mom', 'who do you like more mom or dad'],
        a: 'not picking that one, srry!',
    },
    {
        // "water brand" got "i don't really drink bottled water", which is a habit
        // she does not have, invented to explain away a question with no fact.
        id: 'water-brand',
        category: 'personal',
        q: 'what water brand do you drink?',
        alt: [
            'water brand', 'fav water brand', 'favorite water', 'best water',
            'what water do you drink', 'favorite water brand',
        ],
        a: 'no preference, most bottled water tastes the same to me.',
    },
    {
        id: 'height',
        category: 'personal',
        q: 'how tall are you?',
        alt: ['how tall are you', 'how tall', 'your height', 'height'],
        a: "probably taller than u, no i'm kidding!",
    },
    {
        // Everyday gear, same class as the laptop and the phone.
        id: 'airpods-or-beats',
        category: 'personal',
        q: 'airpods or beats?',
        alt: [
            'airpods or beats', 'beats or airpods', 'what headphones do you use',
            'airpods or headphones', 'do you use airpods',
        ],
        a: 'airpods.',
    },
    {
        // "yes or no" got the greeting, because both words are stopwords and there is
        // nothing left to score. It is not a greeting, it is half a question.
        id: 'yes-or-no',
        category: 'personal',
        q: 'yes or no?',
        alt: [
            'yes or no', 'no or yes', 'true or false', 'false or true',
            // "good or bad wat..?" does not fit these: they are asking for a verdict on
            // something unnamed, which is the same gap this answer names.
            'right or wrong', 'wrong or right', 'real or fake', 'fake or real',
            'better or worse', 'worse or better',
        ],
        a: 'depends, whats the question?',
    },
    {
        // Same shape as yes-or-no above, kept separate because "depends, whats the
        // question?" is the wrong reply to it -- good or bad IS the question, what is
        // missing is the thing being judged. Asked bare it reached the model, which
        // supplied a subject nobody gave it: "i'm a bit biased towards my own work,
        // but i think it's a good start."
        id: 'good-or-bad',
        category: 'personal',
        q: 'good or bad?',
        alt: [
            'good or bad', 'bad or good', 'is it good or bad', 'good or bad tho',
            'good or bad?',
        ],
        a: 'good or bad wat..?',
    },
    {
        // Missed and got the email line. It is not a private fact, it is a pair with
        // no subject: dark or light what -- a room, a roast, a mode, an outfit. Asking
        // beats picking one of four possible questions.
        id: 'dark-or-light',
        category: 'personal',
        q: 'dark or light?',
        alt: [
            'dark or light', 'light or dark', 'dark or bright', 'bright or dark',
            'darker or lighter', 'lighter or darker',
        ],
        a: 'in what context..?',
    },
    // Ten picks that had no entry, so each one went to the model and each one came
    // back wrong: winter, mountains, morning, youtube, tiktok and fame are all the
    // opposite of her answer, and "window or aisle" got the email line. A pick is
    // not a fact the model can reason its way to.
    {
        id: 'summer-or-winter',
        category: 'personal',
        q: 'summer or winter?',
        alt: [
            'summer or winter', 'winter or summer', 'hot or cold weather',
            'summer or fall', 'do you like summer', 'do you like winter',
        ],
        a: 'summer, huge summer girly!',
    },
    {
        id: 'beach-or-mountains',
        category: 'personal',
        q: 'beach or mountains?',
        alt: [
            'beach or mountains', 'mountains or beach', 'beaches or mountains',
            'mountains or beaches', 'beach or mountain', 'mountain or beach',
        ],
        a: 'beaches, always.',
    },
    {
        // "night, huge night owl." said the pick twice, and it was answering three
        // different question shapes off one line. A pick gets the pick; a yes/no gets
        // a yes or a no, and the two yes/no forms here have opposite polarity, so
        // "are you a night owl" and "are you a morning person" cannot share an answer.
        id: 'morning-or-night',
        category: 'personal',
        q: 'morning or night?',
        alt: [
            'morning or night', 'night or morning', 'early bird or night owl',
            'night owl or early bird', 'morning person or night person',
            'day or night',
        ],
        a: 'night.',
    },
    {
        id: 'morning-person',
        category: 'personal',
        q: 'are you a morning person?',
        alt: [
            'are you a morning person', 'r u a morning person', 'are you an early bird',
            'do you wake up early', 'do you like mornings', 'are you up early',
        ],
        a: 'no, huge night owl.',
    },
    {
        id: 'night-owl',
        category: 'personal',
        q: 'are you a night owl?',
        alt: [
            'are you a night owl', 'r u a night owl', 'do you stay up late',
            'night owl', 'do you sleep late',
        ],
        a: 'yeah, huge night owl.',
    },
    {
        id: 'text-or-call',
        category: 'personal',
        q: 'text or call?',
        alt: [
            'text or call', 'call or text', 'texting or calling',
            'phone call or text', 'facetime or text',
        ],
        a: 'text.',
    },
    {
        // The reason is hers and it stays: it is the thing that makes it an answer
        // rather than a coin flip.
        id: 'window-or-aisle',
        category: 'personal',
        q: 'window or aisle?',
        alt: [
            'window or aisle', 'aisle or window', 'window seat or aisle seat',
            'window or aisle seat',
        ],
        a: 'window, i hate getting woken up by ppl needing to get past + i get to control the window.',
    },
    {
        id: 'movies-or-shows',
        category: 'personal',
        q: 'movies or tv shows?',
        alt: [
            'movies or tv shows', 'tv shows or movies', 'movies or shows',
            'shows or movies', 'movies or tv', 'tv or movies',
            'series or movies', 'movies or series',
        ],
        a: 'tv shows all the way, love watching a long term journey.',
    },
    {
        id: 'netflix-or-youtube',
        category: 'personal',
        q: 'netflix or youtube?',
        alt: [
            'netflix or youtube', 'youtube or netflix', 'netflix or hulu',
            'youtube or tv',
        ],
        a: 'netflix.',
    },
    {
        id: 'insta-or-tiktok',
        category: 'personal',
        q: 'instagram or tiktok?',
        alt: [
            'instagram or tiktok', 'tiktok or instagram', 'insta or tiktok',
            'tiktok or insta', 'ig or tiktok', 'do you have tiktok',
        ],
        a: 'insta, i dont even have tiktok.',
    },
    {
        id: 'money-or-fame',
        category: 'personal',
        q: 'money or fame?',
        alt: [
            'money or fame', 'fame or money', 'rich or famous',
            'famous or rich', 'would you rather be rich or famous',
        ],
        a: 'both.',
    },
    {
        // Sits directly below money-or-fame, which answers "both." -- fine for the
        // bare pair, wrong the moment the question says to pick one. Cannot be one
        // entry: "both" and "money" are opposite answers to the same words.
        //
        // Below rather than above because it has to WIN, not tie: it carries the
        // whole phrase plus 'choose'/'only'/'one', so it outscores money-or-fame
        // whenever those words are present and never matches when they are not.
        id: 'money-or-fame-one',
        category: 'personal',
        q: 'money or fame, if you had to pick one?',
        alt: [
            'money or fame if you had to choose one',
            'money or fame if u needed to choose only one',
            'money or fame if you had to pick one',
            'money or fame pick one', 'money or fame choose one',
            'money or fame choose only one', 'money or fame only one',
            'if you had to choose money or fame', 'rich or famous pick one',
            'would you rather be rich or famous if you had to pick one',
        ],
        a: 'money.',
    },
    {
        id: 'city-or-suburbs',
        category: 'personal',
        q: 'city or suburbs?',
        alt: [
            'city or suburbs', 'suburbs or city', 'city or suburb',
            'suburb or city', 'city or countryside', 'city or town',
        ],
        a: 'city, def.',
    },
    {
        id: 'flying-or-driving',
        category: 'personal',
        q: 'flying or driving?',
        alt: [
            'flying or driving', 'driving or flying', 'fly or drive',
            'drive or fly', 'plane or car', 'car or plane',
            'do you like flying', 'do you like planes',
        ],
        a: 'driving, dont rlly like flying.',
    },
    {
        // Answered "hii, ask me anything!" -- not one word of it is anywhere in the
        // corpus, so the whole question read as a keysmash.
        id: 'dinein-or-takeout',
        category: 'personal',
        q: 'dine in or takeout?',
        alt: [
            'dine in or takeout', 'takeout or dine in', 'takeout or dining in',
            'eating out or takeout', 'takeout or eating out', 'delivery or dine in',
            'restaurant or takeout', 'takeout or restaurant',
        ],
        a: 'takeout, love eating in the comfort of my own space.',
    },
    {
        id: 'tabs-or-spaces',
        category: 'personal',
        q: 'tabs or spaces?',
        alt: ['tabs or spaces', 'spaces or tabs', 'tab or space'],
        a: 'tabs for paragraph openers, spaces otherwise.',
    },
    {
        // Answered "pineapple on pizza", which is the exact inverse of her take: it
        // is her favourite topping. The model had the pizza fact in front of it and
        // read a strong opinion as a complaint.
        // Answered "people not asking questions, just telling me what they think i
        // should know" -- invented, and it reads as a complaint about whoever is
        // typing. Hers are all the same kind of thing: public, small, everyday.
        id: 'pet-peeve',
        category: 'personal',
        q: "what's your biggest pet peeve?",
        alt: [
            'biggest pet peeve', 'pet peeve', 'pet peeves', 'whats your pet peeve',
            'what annoys you', 'what annoys you most', 'biggest annoyance',
            'what do you find annoying', 'what irritates you',
        ],
        // Reworded: the crosswalk one made her sound impatient with strangers rather
        // than annoyed at a habit, and "like ants" is aimed at people, not behaviour.
        // The two that stayed are both about noise and time, which is the same
        // complaint twice and reads as a preference instead of a grudge.
        a: 'being late all the time, and not enough social awareness in public like playing smth out super loud on ur phone or talking loud in a quiet area.',
    },
    {
        // Got the email line, as though a fear were a private detail rather than
        // something nobody had written down yet.
        id: 'fear',
        category: 'personal',
        q: "what's your biggest fear?",
        alt: [
            'biggest fear', 'whats your biggest fear', 'fear', 'fears',
            'what are you afraid of', 'what scares you', 'greatest fear',
            'are you scared of anything', 'phobia', 'do you have a phobia',
            'are you afraid of bugs', 'rollercoasters',
        ],
        a: 'failure, mostly letting myself and my family down. also rollercoasters and insects.',
    },
    {
        // Answered "tennis, yeah i am" -- the tennis fact is the only competitive
        // thing in the corpus, so a question about her character came back as a
        // sport. Nobody asked which sport.
        id: 'competitive',
        category: 'personal',
        q: 'are you competitive?',
        alt: [
            'are you competitive', 'how competitive are you', 'competitive',
            'are you a competitive person', 'do you like competition',
        ],
        a: 'a bit too much.',
    },
    {
        // Its own entry rather than an alt of competitive above: "a bit too much."
        // answers how competitive she is and answers nothing at all asked as a trait.
        //
        // No 'biggest weakness' here. That is the interview version of the question
        // and worth answering on purpose rather than borrowing this one.
        id: 'toxic-trait',
        category: 'personal',
        q: "what's your toxic trait?",
        alt: [
            'toxic trait', 'whats your toxic trait', 'your toxic trait',
            'biggest flaw', 'worst trait', 'whats your worst trait',
        ],
        a: 'overly competitive.',
    },
    {
        // Answered "climbing.", which appears nowhere in this file, and was then the
        // origami habit as the nearest written thing. Origami is what she does when
        // stuck, which is not the same as stressed, and this is her own answer to the
        // question that was asked.
        id: 'stress',
        category: 'personal',
        q: 'how do you handle stress?',
        alt: [
            'how do you handle stress', 'how do you deal with stress',
            'how do you destress', 'how do you unwind', 'how do you relax',
            'what do you do when youre stressed', 'stress',
            'how do you cope', 'what do you do to relax',
        ],
        a: 'breaking things down into mini tasks, and i love going on walks & painting to destress.',
    },
    {
        // "can you drive" got "no idea", which is the answer for a question about the
        // visitor. It is a question about her, it just had no fact.
        id: 'driving',
        category: 'personal',
        q: 'can you drive?',
        alt: [
            'can you drive', 'do you drive', 'do you have a license',
            'can you drive a car', 'did you get your license',
            'are you a good driver',
            // No bare 'do you have a car'. 'car' pulled in "wats ur type in cars",
            // which is a dating question and belongs nowhere near this entry.
        ],
        a: 'kinda, got my license in high school but have never driven since.',
    },
    {
        // Answered "no opinion on that tbh!" -- the rule for two named strangers,
        // reached because nothing here mentioned swimming at all. The tennis entry
        // owns the sport question, so this is its own fact rather than an alt of it.
        id: 'swimming',
        category: 'personal',
        q: 'can you swim?',
        alt: [
            'can you swim', 'do you swim', 'do you like swimming', 'swimming',
            'are you a good swimmer', 'did you swim competitively',
        ],
        a: 'yes, love swimming! was on my towns swim team from elementary through high school.',
    },
    {
        // Every joke the model wrote was a cs joke, because every fact it gets is
        // about cs: "why did the cs student bring a ladder to class? he wanted to
        // reach the high scores." Pinned so there is one that is actually hers, built
        // off the pineapple take rather than off her transcript. Swap the wording
        // freely, the point is that it is not about school.
        // "roast urself" scored nothing and the model answered "this site is a mess,
        // nice try" -- the brush-off for a prompt-injection attempt, glued onto half a
        // roast. "roast yourself" was worse: it scored onto `who` and read back the
        // biography.
        //
        // One entry for a roast of her or of the site, because they are the same joke.
        // It roasts a real thing she did rather than inventing a flaw, which is the
        // rule everywhere else in this file.
        id: 'roast',
        category: 'personal',
        q: 'roast yourself',
        alt: [
            'roast urself', 'roast yourself', 'roast me', 'roast this site',
            'roast ur site', 'roast your site', 'roast', 'roast this website',
            'say something mean about yourself', 'insult yourself',
            'make fun of yourself',
        ],
        a: 'i built an entire ai just so i could keep talking abt myself.',
    },
    {
        id: 'joke',
        category: 'personal',
        q: 'tell me a joke',
        alt: [
            'tell me a joke', 'joke', 'say something funny', 'got any jokes',
            'tell a joke', 'make me laugh', 'do you know any jokes',
            'be funny', 'tell me something funny',
        ],
        // Third attempt, and the first two failed the same way: both were built out
        // of her own facts. The pineapple one needed you to know her take, the alarm
        // one needed you to know her app. "tell me a joke" is not a question about
        // her, so the joke is not about her either -- just a joke.
        a: 'what do you call a fake noodle? an impasta.',
    },
    {
        id: 'overrated',
        category: 'personal',
        q: "what's overrated?",
        alt: [
            'whats overrated', 'what is overrated', 'overrated',
            'what do you think is overrated', 'most overrated thing',
        ],
        a: 'coffee, easily.',
    },
    {
        // Nothing here covered it, so the model wrote its own: "no idea, but i'm
        // pretty sure i'm not the one who's gonna take my own job."
        //
        // The answer below is not a new opinion, it is the one she already gave about
        // using ai to code, applied one step out. Worth her confirming.
        id: 'ai-jobs',
        category: 'personal',
        q: 'is ai gonna take our jobs?',
        alt: [
            'is ai gonna take our jobs', 'will ai take our jobs',
            'is ai taking jobs', 'will ai replace developers',
            'will ai replace engineers', 'are you worried about ai',
            'is ai gonna replace us', 'will ai replace programmers',
        ],
        a: 'nah, it takes the boring parts off ppl plates. the thinking and the deciding is still on us.',
    },
    {
        // Missed and got the email line, as though weather were a fact about her life
        // she had not written up. Weather is not private, it is just a preference.
        id: 'rain',
        category: 'personal',
        q: 'rain or no rain?',
        alt: [
            'rain or no rain', 'no rain or rain', 'rain or sun', 'sun or rain',
            'rain or shine', 'sunny or rainy', 'rainy or sunny', 'do you like rain',
            'do you like the rain', 'thoughts on rain', 'rainy days',
        ],
        a: "don't like the rain, too depressing.",
    },
    {
        // Answered "i prefer quiet environments, so no noise" -- the pick said twice,
        // once as a preference and once as the option. One of them is the answer.
        id: 'noise',
        category: 'personal',
        q: 'noise or no noise?',
        alt: [
            'noise or no noise', 'no noise or noise', 'noise or silence',
            'silence or noise', 'quiet or noise', 'noise or quiet',
            'do you like noise', 'music or silence', 'silence or music',
        ],
        a: 'if concentrating, no noise!',
    },
    {
        // Reached the model, which picked "lamps." Pinned because an or-question with
        // no fact behind it is a coin flip, and this one has an answer.
        id: 'lamps-or-lights',
        category: 'personal',
        q: 'lamps or lights?',
        alt: [
            'lamps or lights', 'lights or lamps', 'lamp or light', 'light or lamp',
            'lamps or overhead lights', 'do you like lamps',
        ],
        a: 'lights.',
    },
    {
        // "red or blue" answered "not a huge fan of red unless it leans pink..." --
        // other-colors carries 'red', so a two-option question got a paragraph about
        // one of the options and never picked. A would-you-rather wants the pick.
        id: 'red-or-blue',
        category: 'personal',
        q: 'red or blue?',
        alt: ['red or blue', 'blue or red', 'do you like blue', 'thoughts on blue'],
        a: 'blue.',
    },
    {
        // Nothing in the facts named either, so the model picked unicorns on its own.
        id: 'dragon-or-unicorn',
        category: 'personal',
        q: 'dragon or unicorn?',
        alt: [
            'dragon or unicorn', 'unicorn or dragon', 'dragons or unicorns',
            'unicorns or dragons', 'do you like unicorns', 'favorite mythical creature',
            'fav mythical creature',
        ],
        a: 'dragons.',
    },
    {
        // 'cats or dogs' used to live on fav-cat, so "dogs or cats" answered "dont
        // really have a favourite cat" -- a hedge about one option instead of a pick.
        id: 'dogs-or-cats',
        category: 'personal',
        q: 'dogs or cats?',
        alt: [
            'dogs or cats', 'cats or dogs', 'dog or cat', 'cat or dog',
            'are you a dog person or a cat person',
        ],
        a: 'cats, i guess.',
    },
    {
        id: 'other-colors',
        category: 'personal',
        q: 'what do you think of other colors?',
        alt: [
            'do you like red', 'fav red color', 'what about red',
            'thoughts on red', 'red',
        ],
        // Asked about a specific colour rather than her favourite, the model had no
        // fact to stand on and sent people to her inbox over the word "red". This is
        // the grounding for a light answer.
        //
        // Deliberately does NOT restate the favourite. It used to open with
        // "lavender is the one", and because this entry ranks alongside fav-color on
        // any colour question, that gave "fav color" the answer "lavender is the
        // one, not a huge fan of red unless it leans pink" -- the caveat tacked onto
        // a question that only asked what her favourite was. A direct question wants
        // the direct answer, so the two facts stay in their own lanes.
        a: 'not a huge fan of red unless it leans pink.',
    },
    {
        // Split off other-colors, which used to answer red and pink in one sentence.
        // Asked only about red it volunteered the pastel half, and asked "pink or
        // blue" it matched on both words and answered neither.
        id: 'pink',
        category: 'personal',
        q: 'do you like pink?',
        alt: ['do you like pink', 'thoughts on pink', 'pink', 'what about pink'],
        a: 'anything soft or pastel is usually a yes.',
    },
    {
        // "fav show" hedged, because nothing here covered it. Genre first then the
        // titles: asked for a favourite the titles are the answer, and the genres are
        // what makes the list read as a taste rather than a list.
        id: 'fav-show',
        category: 'personal',
        q: "what's your favorite show?",
        alt: [
            'fav show', 'favorite show', 'favourite show', 'best show', 'shows',
            'favorite tv show', 'fav tv show', 'what shows do you watch',
            'what do you watch', 'fav series', 'favorite series', 'netflix',
            'do you watch tv', 'tv',
        ],
        a: 'comedy and mystery mostly. suits, pretty little liars, wednesday, gossip girl.',
    },
    {
        id: 'fav-music',
        category: 'personal',
        q: "what music do you listen to?",
        alt: [
            'favorite song', 'fav song', 'favorite music', 'what do you listen to',
            'favorite artist', 'music', 'songs', 'spotify',
            // "fav singer" missed and got the email line, as though the genres here did
            // not answer it.
            'fav singer', 'favorite singer', 'favourite singer', 'best singer',
            'fav artists', 'fav genre', 'favorite genre', 'favourite genre',
            'what genre', 'what kind of music', 'fav songs', 'do you like music',
        ],
        // Direct and short on purpose. Phrased with a hedge first ("depends on the
        // day... no single favorite") the model treated the whole entry as
        // permission to improvise: asked "ur fav song" it answered "not really into
        // any bands atm, but i do remember some lyrics from a song my mom used to
        // play" and then INVENTED a specific bollywood lyric. It had reached past
        // this fact to the memory entry ("i can remember song lyrics from years
        // ago") and filled the gap itself. A hedge in a fact reads as license to
        // improvise, so the answer leads with the actual content instead.
        a: 'super into pop and bollywood.',
    },
    {
        // "fav study spot at penn" got "the library, honestly" -- no library is named
        // anywhere in the facts, so the model picked the most obvious study location
        // in the world and stated it as hers. Carries 'study' as its own content word
        // so it beats fav-place-penn on its own question.
        id: 'study-spot',
        category: 'personal',
        q: "what's your favorite study spot at penn?",
        alt: [
            // No 'at penn' on any phrasing here: an alt carrying both 'study' and
            // 'penn' covered "what do you study at penn" completely and took the major
            // question off `studying`. 'fav study spot' already matches the penn
            // phrasing as a subset.
            'fav study spot', 'favorite study spot',
            'where do you study', 'best place to study', 'favorite place to study',
            // No 'where do you study at penn' here: it also covers "what do you study
            // at penn", which is the major question, and beat `studying` on it. The
            // where-plus-study guard in faq-match catches the location phrasing.
            'study spot',
        ],
        a: 'gotta be arb, occasionally huntsman.',
    },
    {
        // "fav place at penn" matched fav-place and answered "the beach, anywhere
        // near water" -- her favourite place in general, for a question about one
        // campus. Pending rather than absent: an entry that exists with no answer
        // wins the query and says so, where no entry at all leaves fav-place to win
        // it again. Fill in the answer and it stops being pending.
        id: 'fav-place-penn',
        category: 'personal',
        q: "what's your favorite place at penn?",
        alt: [
            'fav place at penn', 'favorite place at penn', 'favourite place at penn',
            'favorite spot at penn', 'fav spot on campus', 'favorite place on campus',
            'best place at penn', 'best spot on campus', 'where do you go at penn',
        ],
        a: '',
        pending: true,
    },
    {
        id: 'open-source',
        category: 'projects',
        q: 'do you contribute to open source?',
        alt: ['open source', 'oss contributions', 'oss', 'contributions'],
        a: '',
        pending: true,
    },
    {
        id: 'frontend-backend',
        category: 'skills',
        q: 'are you more frontend or backend?',
        alt: [
            'full stack', 'what kind of engineer', 'frontend or backend',
            'what do you prefer building', 'backend', 'frontend',
        ],
        a: '',
        pending: true,
    },
    {
        id: 'origami',
        category: 'personal',
        q: "what's the origami thing about?",
        alt: [
            'why origami', 'paper folding', 'the cranes on your site', 'origami',
        ],
        a: "second grade show and tell, a classmate folded a flat square into a tractor with working wheels and i thought he'd done a magic trick. asked him to teach me at recess and that was it, i folded every piece of paper in the house until my parents gave in and bought me real origami paper. what actually hooked me was the math hiding in it: every fold has to be exact or the whole thing collapses. years later i found out nasa uses fold patterns to pack big structures into small rockets and unfold them in space, same principles as my paper tractor. i still fold when i'm stuck. also folded mini school supplies out of paper and sold them to classmates for $5 each, which was my first business.",
    },
    {
        id: 'how-work',
        category: 'personal',
        // Not "how do you work?" -- that reduces to the single token "work" once
        // function words are dropped, which is indistinguishable from the
        // work-history question and rightly loses to it.
        q: "what's your working style?",
        alt: [
            'working style', 'how do you approach problems', 'process',
            'are you a planner', 'work style', 'how do you work',
        ],
        a: '',
        pending: true,
    },
    {
        // "ur hottest take" was not an alt anywhere, so it missed and the model
        // paraphrased the opinion entry below instead -- which is how a hot take came
        // out as "infrastructure is a trust problem before it's a data problem."
        // A hot take is crocs and pineapple, not architecture.
        //
        // All four takes here are hers, in her words. The first draft used one of them
        // and reworded it, which lost the thing that made it a take: "i hate crocs" is
        // a preference, "i cant think of one good reason to wear crocs" is an argument
        // someone can disagree with.
        // Asked in the plural, all four of them. The singular question below gets one,
        // which is the rule for a superlative, but "hottest takes" is asking for the
        // set and got crocs alone. Sits above hot-take so it wins on array order too,
        // since 'takes' stems to 'take' and the two cannot be separated by score.
        //
        // Each one kept in the wording she gave it. Rewording is what turned the crocs
        // take into "i hate crocs" the first time round.
        id: 'hot-takes',
        category: 'personal',
        q: 'what are your hottest takes?',
        alt: [
            'hottest takes', 'hot takes', 'ur hottest takes', 'your hottest takes',
            'ur hot takes', 'your hot takes', 'whats your hottest takes',
            'all your takes', 'all ur takes', 'give me your hot takes',
            'give me some hot takes', 'unpopular opinions', 'controversial opinions',
            'spicy takes', 'what are your takes', 'ur takes', 'your takes',
        ],
        a: 'i cant think of one good reason to wear crocs, coffee is just an acquired taste ppl force themselves to like, maximalism is clutter with confidence, and pineapple is the best pizza topping there is.',
    },
    {
        id: 'hot-take',
        category: 'personal',
        q: "what's your hottest take?",
        alt: [
            'hottest take', 'hot take', 'ur hottest take', 'your hottest take',
            'whats your hottest take', 'whats your hot take', 'give me a hot take',
            'unpopular opinion', 'controversial opinion', 'spicy take',
            'spiciest take', 'most controversial opinion', 'ur hot take',
            'crocs', 'do you like crocs', 'thoughts on crocs', 'are crocs good',
            // Moved off the coffee entry, which used to own these and answered a
            // general "what do you disagree with" with an argument about coffee.
            'what do you disagree with', 'strong opinions', 'strong opinion',
            'what do you feel strongly about', 'what do you have a strong opinion about',
        ],
        a: 'i cant think of one good reason to wear crocs.',
    },
    {
        // Split off hot-take, which used to answer both. One question, one answer:
        // asked about toppings the site was giving the whole take, and asked for a
        // take it was giving a pizza opinion.
        id: 'pizza-topping',
        category: 'personal',
        q: "what's the best pizza topping?",
        alt: [
            'fav pizza topping', 'favorite pizza topping', 'favourite pizza topping',
            'best pizza topping', 'pineapple on pizza', 'pineapple',
            'do you like pineapple on pizza', 'does pineapple belong on pizza',
            'is pineapple on pizza good', 'fav pizza', 'favourite pizza',
        ],
        a: 'pineapple, best topping there is.',
    },
    {
        // 'hot take', 'unpopular opinion' and 'controversial' moved to hot-take
        // above. The old answer here closed with "the workshops taught me that faster
        // than any project did", which is the exact shape she does not want: a fact
        // followed by the lesson it carries.
        // The coffee take, and now ONLY for someone asking about coffee directly.
        // "coffee or tea" used to land here and got the whole argument against
        // coffee, which reads as negative for what is a two-word question about a
        // drink -- see coffee-or-tea below. "ngl i think" is hers: it makes it a
        // take someone can disagree with instead of a verdict.
        //
        // The general phrasings moved to hot-take, which is what they were asking
        // for anyway.
        id: 'opinion',
        category: 'personal',
        q: 'is coffee good?',
        alt: [
            'do you like coffee', 'thoughts on coffee', 'is coffee good',
            'do you drink coffee', 'coffee', 'opinion on coffee',
        ],
        a: 'ngl i think coffee is just an acquired taste ppl force themselves to like.',
    },
    {
        // Not routed to the take above: asked to pick a drink she picks a drink.
        id: 'coffee-or-tea',
        category: 'personal',
        q: 'coffee or tea?',
        alt: ['coffee or tea', 'tea or coffee', 'do you like tea'],
        a: 'tea.',
    },
    {
        // Its own entry, not an alt of coffee-or-tea: that one answers "tea." and
        // boba beats plain tea, so sharing an entry would hand one of the two pairs
        // the wrong verdict.
        id: 'tea-or-boba',
        category: 'personal',
        q: 'tea or boba?',
        alt: [
            'tea or boba', 'boba or tea', 'do you like boba', 'boba', 'bubble tea',
            'do you like bubble tea', 'fav boba', 'favorite boba',
            'fav bubble tea', 'boba or coffee', 'coffee or boba',
        ],
        a: 'boba, mango bubble tea classic.',
    },
    {
        // Above `drink` below it, and carrying every spelling of the word, because
        // this pair has to split on one token: bare "do u drink" is answered yes and
        // "do u drink alcohol" is answered no, so a single entry gets one of them
        // backwards. Went to the model, which gave the email line -- treating a
        // yes/no about drinking as a fact nobody had written down.
        id: 'drink-alcohol',
        category: 'personal',
        q: 'do you drink alcohol?',
        alt: [
            'do you drink alcohol', 'do u drink alcohol', 'do u drink alchol',
            'do you drink alchol', 'alcohol', 'alchol', 'do you drink beer',
            'do you drink wine', 'do you like alcohol', 'are you a drinker',
            'do you get drunk', 'have you ever been drunk', 'fav alcohol',
            'fav drink alcohol',
            // No 'do you party'. It made "how many nights do u party" a confident hit
            // on this entry, and that question is a miss on purpose.
        ],
        a: 'ofc not!',
    },
    {
        // "do u drink" got a bare "yes", which answers nothing and reads like the
        // question was about alcohol and got dodged. Her own line, and it lands the
        // joke instead of sitting next to it.
        id: 'drink',
        category: 'personal',
        q: 'do you drink?',
        alt: [
            'do you drink', 'do u drink', 'do you drink anything',
            'what do you drink', 'do you drink water',
        ],
        a: 'yes, love water!',
    },
    {
        // Her fourth take. Kept as its own entry rather than an alt of hot-take,
        // because "maximalism or minimalism" is a real question someone asks about a
        // site that looks like this one, and it wants this answer either way.
        id: 'maximalism',
        category: 'personal',
        q: 'maximalism or minimalism?',
        alt: [
            'maximalism', 'minimalism', 'minimalism or maximalism',
            'thoughts on maximalism', 'do you like maximalism',
            'are you a minimalist', 'maximalist or minimalist',
        ],
        a: 'maximalism is just clutter with confidence.',
    },
    {
        id: 'debugging-view',
        category: 'personal',
        q: 'how do you think about debugging?',
        alt: [
            'how do you debug', 'stuck on a bug', 'debugging approach',
            'when something breaks',
        ],
        a: "the fix is almost never where i am looking. if i have checked the same three places twice, the answer is somewhere i have not checked at all yet.",
    },
    {
        id: 'leadership-view',
        category: 'personal',
        q: 'what do you think leadership is?',
        alt: [
            'leadership philosophy', 'what makes a good leader', 'how do you lead',
            'leading a team', 'what is leadership',
        ],
        a: "making a room where people who came in alone find each other. most of what i built for first-gen students was that, not content.",
    },
    {
        // This used to answer with the metahealth origin story: the tennis teammate,
        // striped, the workshops. That is why she started ONE venture, not why she
        // cares about healthcare, and asked the broader question it gave the narrower
        // answer. The old text moved to why-metahealth below rather than being thrown
        // away, since it is the right answer to a question nothing else covered.
        id: 'why-healthcare',
        category: 'healthcare',
        q: 'why healthcare?',
        alt: [
            'why healthcare tech', 'why medicine', 'what draws you to health',
            'why not just tech', 'why health', 'why do you care about healthcare',
            'why are you interested in healthcare', 'why health tech',
            'how did you get into healthcare', 'why did you want to be a doctor',
        ],
        // No grandmother here, deliberately. A draft used her as the concrete example
        // of the research gap and it was cut: it read as a personal anecdote wedged
        // into a structural point. The claim about who the research was done on stands
        // on its own.
        a: "always been fascinated by human anatomy, and theres been a lot of cancer in my family so i saw pretty young how much health affects ppl and everyone around them. was serious enough abt it that i applied to bs/md programs in high school and got in, then made the call not to go that route. holding someones life in ur hands is beautiful but also a huge sacrifice, the insane amt of school and honestly the whole lifestyle. huge respect for doctors, i just realized i wanted to help way more patients in other ways, as much of whats broken sits outside the exam room, insurance, policy, who even gets access. and a lot of the research was just done on men, so the practices and treatments that came out of it were never really built for women of color, and thats smth i wanted to change.",
    },
    {
        // The old why-healthcare answer, on the question it actually answers. Kept
        // whole: it is the only place the tennis teammate, striped and the "trust
        // problem before a data problem" line appear.
        id: 'why-metahealth',
        category: 'ventures',
        q: 'why did you start metahealth?',
        alt: [
            'why did you start metahealth', 'why metahealth', 'why did you make metahealth',
            'how did metahealth start', 'what made you start metahealth',
            'why nutrition workshops', 'metahealth origin',
        ],
        a: "a teammate on my tennis team was dealing with anorexia and i didn't know how to help beyond being there. around the same time i was working with harvard's striped initiative on how diet pills get marketed to teenagers. seeing the marketing and watching someone i cared about live it is why i started metahealth. running those workshops taught me people came back because the room felt safe, not because the content was good, health tech is a trust problem before it's a data problem.",
    },
    {
        id: 'hiring',
        category: 'contact',
        q: 'are you looking for a job?',
        alt: [
            'hiring', 'available', 'open to opportunities', 'can i hire you',
            'looking for internships', 'are you available', 'recruiting',
        ],
        a: '',
        pending: true,
    },
    {
        id: 'collaborate',
        category: 'contact',
        q: 'can we work together?',
        alt: [
            'collaborate', 'partner', 'build something together', 'freelance',
            'work together', 'contract', 'build together',
            // Pending, so every one of these got the email line -- which reads as a
            // question she has not got round to answering rather than a yes.
            'can i work with you', 'can we work together', 'can i work w you',
            'wanna collaborate', 'do you take on projects', 'are you open to work',
            'can we build something', 'want to work together',
        ],
        a: 'always down, email me at krrishapatel26@gmail.com!',
    },
    {
        id: 'gpa',
        category: 'deflect',
        q: "what's your gpa?",
        alt: ['grades', 'academic record', 'how are your grades', 'gpa'],
        a: '',
        pending: true,
    },
    {
        id: 'salary',
        category: 'deflect',
        q: 'what did you get paid?',
        alt: [
            'salary', 'compensation', 'how much do you make', "what's your rate",
            'pay', 'how much did you earn',
        ],
        a: '',
        pending: true,
    },
];
// Shown as clickable chips under the input.
export const SUGGESTED = [
    'experience',
    'projects',
    'ml',
    'hobbies',
];
