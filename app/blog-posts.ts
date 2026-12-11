// The blog posts, for the RSS feed at /feed.xml. The posts themselves live in
// Portfolio.tsx; when a new one goes up there, add a line here too.
// hidden: true keeps a post out of the feed and the newsletter while its card
// is hidden on the site (HIDDEN_POSTS in Portfolio.tsx).
export const ALL_POSTS: { slug: string; title: string; date: string; excerpt: string; hidden?: boolean }[] = [
  {
    slug: 'start-over',
    title: "i don't update things, i start over",
    date: '2026-12-04',
    excerpt:
      "updating is, unfortunately, not a word in my vocabulary. when something i made starts bugging me, i don't fix the part that bugs me. i open a blank file and rebuild the whole thing. this website, the one you're reading right now, has been torn down and rebuilt four separate times, each on some random night when i decided the old one was beyond saving. the latest version went up with a commit message that just says \"portfolio complete revamp,\" which might be the most honest sentence i've ever typed.",
  },
  {
    slug: 'threading-lady',
    title: "everyone tells the threading lady everything",
    date: '2026-11-28',
    excerpt:
      "every night my mom gets home from the salon with a hundred stories. she's barely through the door, keys still in her hand, and it's already started. someone's daughter got into medical school. someone's daughter moved to california and calls every single night. someone's daughter is getting married in three weeks and still hasn't picked a caterer. i've never met most of these people. i know more about their families than i know about some of my cousins.",
  },
  {
    slug: 'picky-eater',
    title: "am i a picky eater?",
    date: '2026-10-03',
    excerpt:
      "i can't tell you if i'm a picky eater. some days i'm the easiest person in the world. put anything in front of me and i'll finish it. i've eaten things i couldn't pronounce and things i didn't know the name of. by that logic, i am the least picky person you know.",
  },
  {
    slug: 'night-before',
    title: "i like the night before more than the actual thing",
    date: '2026-08-29',
    excerpt:
      "my favorite part of anything is the night before it. not the trip, the night before the trip. not the new dessert spot, the night before, when i've already read every review, picked my order, picked my backup order, and eaten both twice in my head. i'm a huge night owl, so the night before is basically home turf for me. 1am, lights off, wide awake, walking through a day that hasn't happened yet.",
  },
  {
    slug: 'born-into-it',
    hidden: true,
    title: "would i choose this if i hadn't been born into it?",
    date: '2026-07-10',
    excerpt:
      "i've been vegetarian my whole life, since long before i could weigh a single argument for it. in my house it went deep. my parents would ask the pizza place to cut our pizza with a different knife, one that hadn't touched any pepperoni, and ask the sandwich place to change their gloves before making ours. and the day i found out marshmallows and gummy bears had gelatin, which is made from animals, i felt personally betrayed by an entire candy aisle. from then on, i read every label.",
  },
  {
    slug: 'music-hard-drive',
    title: "i can't remember breakfast but i know every lyric",
    date: '2026-06-26',
    excerpt:
      "i couldn't tell you what i ate for breakfast this morning. i genuinely don't know. but play me a bollywood song i haven't heard since elementary school and i'll know every word before the chorus hits. somewhere in my head there's a filing system, and it has decided that lyrics are sacred and breakfast is disposable.",
  },
  {
    slug: 'origami-obsession',
    title: "the origami obsession that started with a paper tractor",
    date: '2025-07-05',
    excerpt:
      "second grade, show and tell. my classmate pulls out a piece of paper, folds it maybe fifteen times, and suddenly there's a tractor sitting on his desk. an actual tractor, with wheels and everything, made from one flat square of paper. i remember staring at it like he'd just performed a magic trick.",
  },
  {
    slug: 'three-businesses',
    title: "what i learned from building 3 businesses before 18",
    date: '2025-06-27',
    excerpt:
      "my first \"business\" was in elementary school, selling folded school supplies. tiny pencil holders, little boxes, mini furniture, bookmarks shaped like animals. classmates would put in custom orders, a pencil holder shaped like their favorite animal, and i'd spend weekends figuring out how to make something that could actually hold pencils without collapsing, which is way harder than making something that just...",
  },
];

export const BLOG_POSTS = ALL_POSTS.filter((p) => !p.hidden);
