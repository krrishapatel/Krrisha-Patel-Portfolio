'use client';

import { useEffect, useRef, useState } from 'react';

// The feed: posts about things she finds beautiful or interesting, none of it
// shown elsewhere on the site. Like a moodboard, a tile shows one cover image and
// a short label on hover; opening it shows every image in the post with a note
// and credited source links. Files are in public/feed.
type Img = { src: string; w: number; h: number };
// video: a short muted loop in public/feed/v that plays while the tile is hovered.
type Post = { id: string; label: string; imgs: Img[]; video?: string; note: string; links: { label: string; href: string }[]; noteBeside?: boolean; trim?: { max: number; y: number } };

const POSTS: Post[] = [
    {
        id: 'prada-marfa',
        label: 'prada marfa',
        imgs: [
            {
                src: 'b-prada-marfa',
                w: 1000,
                h: 668
            }
        ],
        note: 'a prada store in the texas desert that never opens. elmgreen & dragset built it in 2005 and left it to weather.',
        links: [
            {
                label: 'photo: carol m. highsmith, public domain',
                href: 'https://commons.wikimedia.org/wiki/File:Prada_Marfa.tiff'
            }
        ]
    },
    {
        id: 'ai-vend',
        label: 'claude ran a shop',
        imgs: [{ src: 'ai-vend', w: 1000, h: 526 }],
        note: 'anthropic let claude run a little shop in their office for a month. it stocked tungsten cubes because someone asked and sold them at a loss.',
        links: [{ label: 'project vend · anthropic', href: 'https://www.anthropic.com/research/project-vend-1' }]
    },
    {
        id: 'bravia-paint',
        label: 'paint on a tower block',
        video: 'bravia-paint',
        imgs: [
            {
                src: 'b-bravia-paint',
                w: 1000,
                h: 562
            }
        ],
        note: 'sony fired 70,000 litres of paint across a glasgow estate to sell a tv. all of it practical, nothing in the computer.',
        links: [
            {
                label: 'sony bravia, "paint" (2006)',
                href: 'https://www.youtube.com/watch?v=G5tLqb8T5xU'
            }
        ]
    },
    {
        id: 'p-seaside-station',
        label: 'a station by the sea',
        imgs: [{ src: 'p-seaside-station', w: 736, h: 1308 }],
        note: 'a tiny train station a few steps from the sea in japan.',
        links: [{ label: 'pinterest', href: 'https://www.pinterest.com/pin/1139129299549191188/' }]
    },
    {
        id: 'p-risograph',
        label: 'risograph',
        imgs: [{ src: 'p-risograph', w: 735, h: 922 }],
        note: 'riso prints: layered ink, slightly off registration, colors that look printed by hand.',
        links: [{ label: 'pinterest', href: 'https://www.pinterest.com/pin/1088886016583934257/' }]
    },
    {
        id: 'x-socket-vase',
        trim: { max: 0.2, y: 50 },
        label: 'plugged in',
        imgs: [{ src: 'x-socket-vase', w: 736, h: 789 }],
        note: 'an old wall socket turned into a tiny vase.',
        links: [{ label: 'pinterest', href: 'https://www.pinterest.com/pin/1001136192183870918/' }]
    },
    {
        id: 's-oldenburg',
        label: 'giant everyday things',
        imgs: [{ src: 's-oldenburg', w: 454, h: 960 }],
        note: 'claes oldenburg made ordinary objects enormous: a shuttlecock on a lawn, a typewriter eraser, an ice cream cone.',
        links: [{ label: 'pinterest', href: 'https://www.pinterest.com/pin/19421842139450478/' }]
    },
    {
        id: 's-big-red-boots',
        label: 'big red boots',
        imgs: [{ src: 's-big-red-boots', w: 736, h: 736 }],
        note: 'mschf made cartoon boots in real life. they look drawn, and people actually wear them.',
        links: [{ label: 'pinterest', href: 'https://www.pinterest.com/pin/864691197184069348/' }]
    },
    {
        id: 's-arsham-phone',
        label: 'eroded telephone',
        imgs: [{ src: 's-arsham-phone', w: 736, h: 883 }],
        note: 'daniel arsham casts everyday objects so they look dug up from the future, already crumbling.',
        links: [{ label: 'pinterest', href: 'https://www.pinterest.com/pin/846254586216698140/' }]
    },
    {
        id: 's-heinz-draw',
        label: 'draw ketchup',
        imgs: [{ src: 's-heinz-draw', w: 736, h: 474 }],
        note: 'heinz asked people around the world to draw ketchup. almost everyone drew a heinz bottle.',
        links: [{ label: 'pinterest', href: 'https://www.pinterest.com/pin/1112600282964131516/' }]
    },
    {
        id: 's-think-small',
        label: 'think small',
        imgs: [{ src: 's-think-small', w: 463, h: 602 }],
        note: 'volkswagen’s 1959 ad: a tiny car and a lot of white space. it changed how ads were made.',
        links: [{ label: 'pinterest', href: 'https://www.pinterest.com/pin/345299496401740214/' }]
    },
    {
        id: 't-balenciaga-ikea',
        label: 'the $2,145 ikea bag',
        imgs: [{ src: 't-balenciaga-ikea', w: 640, h: 427 }],
        note: 'balenciaga made a leather copy of ikea’s 99 cent blue bag. ikea answered with an ad on how to tell them apart.',
        links: [{ label: 'pinterest', href: 'https://www.pinterest.com/pin/344173596517269180/' }]
    },
    {
        id: 'tokyo-toilet',
        label: 'the tokyo toilet',
        video: 'tokyo-toilet',
        imgs: [{ src: 'x-tokyo-toilet', w: 1000, h: 446 }],
        note: 'public toilets in a tokyo park with glass walls. they go opaque the moment you lock the door.',
        links: [{ label: 'shigeru ban', href: 'https://www.youtube.com/watch?v=tCO3-CvBhbE' }]
    },
    {
        id: 'w-r-place',
        label: 'r/place',
        imgs: [{ src: 'w-r-place', w: 900, h: 600 }],
        note: 'reddit gave everyone one shared canvas where you could place a single pixel every few minutes. this is what millions of strangers made together.',
        links: [{ label: 'wikipedia', href: 'https://en.wikipedia.org/wiki/R/place' }]
    },
    {
        id: 'x-nut-pack',
        label: 'nut packaging',
        imgs: [{ src: 'x-nut-pack', w: 550, h: 550 }],
        note: 'nut bags with an animal\u2019s face on top, so the nuts look like its stuffed cheeks.',
        links: [{ label: 'pinterest', href: 'https://www.pinterest.com/pin/722405596513206277/' }]
    },
    {
        id: 'd-walala-super',
        label: 'supermarket',
        imgs: [{ src: 'd-walala-super', w: 1000, h: 562 }],
        note: 'a shop where every product, from tea to toilet paper, had its packaging designed by a different artist.',
        links: [{ label: 'camille walala at the design museum, 2021 · dezeen', href: 'https://www.dezeen.com/2021/04/20/camille-walala-supermarket-shop-design-museum/' }]
    },
    {
        id: 'spotify-billboards',
        label: 'dear person who played sorry',
        imgs: [{ src: 'w-spotify', w: 600, h: 316 }],
        note: 'spotify turned its listening data into billboards. "dear person who played \'sorry\' 42 times on valentine\'s day, what did you do?"',
        links: [{ label: 'thanks 2016, it\'s been weird · spotify', href: 'https://www.adweek.com/creativity/spotify-crunches-user-data-fun-ways-new-global-outdoor-ad-campaign-174826/' }]
    },
    {
        id: 'jacquemus',
        trim: { max: 0.12, y: 0 },
        label: 'handbag cars',
        video: 'jacquemus',
        imgs: [
            {
                src: 'v2-jacquemus',
                w: 404,
                h: 720
            }
        ],
        note: 'giant le bambino bags driving past the opera in paris. the product is the joke and the billboard at the same time.',
        links: [
            {
                label: 'handbag cars for jacquemus · visualise',
                href: 'https://www.youtube.com/watch?v=IjmNSRn-F3U'
            }
        ]
    },
    {
        id: 'w-tea-ring',
        trim: { max: 0.2, y: 50 },
        label: 'life ring',
        imgs: [{ src: 'w-tea-ring', w: 736, h: 1104 }],
        note: 'a tiny life ring that keeps your biscuit afloat. parle-g dunked in chai is my favorite combo, so this one got me.',
        links: [{ label: 'pinterest', href: 'https://www.pinterest.com/pin/899734831850573023/' }]
    },
    {
        id: 'x-rip-bookmark',
        trim: { max: 0.2, y: 50 },
        label: 'reading in peace',
        imgs: [{ src: 'x-rip-bookmark', w: 736, h: 827 }],
        note: 'a bookmark shaped like a coffin.',
        links: [{ label: 'pinterest', href: 'https://www.pinterest.com/pin/1065312486877069112/' }]
    },
    {
        id: 'golden-gate-claude',
        label: 'golden gate claude',
        imgs: [
            {
                src: 'golden-gate-claude',
                w: 1000,
                h: 525
            }
        ],
        note: 'anthropic found the feature inside claude that means the golden gate bridge and turned it up, and for a while claude thought it was the bridge. the clearest look i have seen at how a model stores an idea.',
        links: [
            {
                label: 'golden gate claude · anthropic',
                href: 'https://www.anthropic.com/news/golden-gate-claude'
            }
        ]
    },
    {
        id: 'moldy-whopper',
        label: 'moldy whopper',
        video: 'moldy-whopper',
        imgs: [{ src: 'w-whopper', w: 1000, h: 500 }],
        note: 'burger king filmed a whopper rotting for 34 days to show it had no preservatives left. an ad that makes you not want the burger.',
        links: [{ label: 'the moldy whopper · burger king, 2020', href: 'https://hypebeast.com/2020/2/burger-king-artificial-preservatives-removal-whopper-commerical' }]
    },
    {
        id: 'ads',
        label: 'ads made for real',
        video: 'ads',
        imgs: [
            {
                src: 'honda-cog',
                w: 1000,
                h: 562
            },
            {
                src: 'sony-balls',
                w: 1000,
                h: 562
            },
            {
                src: 'kenzo-world',
                w: 1000,
                h: 562
            }
        ],
        note: 'ads where the making is the whole point. honda built a chain reaction out of car parts and needed 606 takes. sony let 250,000 bouncy balls loose down a hill in san francisco. spike jonze had margaret qualley dance through a gala for a perfume and barely showed the bottle.',
        links: [
            {
                label: 'the cog · honda, 2003',
                href: 'https://www.youtube.com/watch?v=w4XiaP-WhNw'
            },
            {
                label: 'balls · sony bravia, 2005',
                href: 'https://www.youtube.com/watch?v=0_bx8bnCoiU'
            },
            {
                label: 'kenzo world · spike jonze, 2016',
                href: 'https://www.youtube.com/watch?v=mBdbJbEnTzI'
            }
        ]
    },
    {
        id: 'p-79a9abd0',
        trim: { max: 0.3, y: 50 },
        label: 'esc',
        imgs: [{ src: 'p-79a9abd0', w: 735, h: 973 }],
        note: 'an escape key lifted like a hatch, with stairs going down.',
        links: [{ label: 'via pinterest', href: 'https://www.pinterest.com/pin/935622891349416991/' }]
    },
    {
        id: 'miniature-calendar',
        label: 'miniature calendar',
        noteBeside: true,
        imgs: [
            {
                src: 'miniature-calendar',
                w: 1000,
                h: 1000
            },
            {
                src: 'mc-261202wed1',
                w: 900,
                h: 900
            },
            {
                src: 'mc-261207mon1',
                w: 900,
                h: 900
            },
            {
                src: 'mc-261208tue1',
                w: 900,
                h: 900
            },
            {
                src: 'mc-261210thu1',
                w: 900,
                h: 900
            },
            {
                src: 'mc-261204fri1',
                w: 900,
                h: 900
            },
            {
                src: 'mc-261212sat',
                w: 900,
                h: 900
            }
        ],
        note: 'tatsuya tanaka has made a new tiny diorama every single day since 2011. a book becomes a pool table, an abacus becomes train tracks, a lightbulb becomes a spider, a cream soda becomes a pool. the joke always lands because the object stays completely itself.',
        links: [
            {
                label: 'miniature calendar · tatsuya tanaka',
                href: 'https://miniature-calendar.com/'
            }
        ]
    },
    {
        id: 'z-pizza-glass',
        trim: { max: 0.25, y: 50 },
        label: 'in case of emergency',
        imgs: [{ src: 'z-pizza-glass', w: 650, h: 920 }],
        note: 'a fire-alarm box on the wall, except behind the glass is a slice of pizza. break glass when it’s been a long day.',
        links: [{ label: 'pinterest', href: 'https://www.pinterest.com/pin/723179652645145681/' }]
    },
    {
        id: 'ikea-pee',
        label: 'pee on this ad',
        imgs: [{ src: 'w-ikea-pee', w: 1000, h: 562 }],
        note: 'an ikea magazine ad that works as a pregnancy test. pee on it and, if you\'re pregnant, a discount on a crib shows up.',
        links: [{ label: 'ikea sweden, 2018', href: 'https://www.youtube.com/watch?v=Bxthg0cd5gI' }]
    },
];

// Deal posts into columns, each going to the shortest column so far, so the
// columns end at about the same height. CSS columns left big gaps.
const GAP = 0.078; // the 1.25rem column gap, as a share of a tile's width

function toColumns(posts: Post[], n: number): Post[][] {
  const cols: Post[][] = Array.from({ length: n }, () => []);
  const h = new Array(n).fill(0);
  for (const p of posts) {
    const i = h.indexOf(Math.min(...h));
    cols[i].push(p);
    h[i] += p.imgs[0].h / p.imgs[0].w + GAP;
  }
  return cols;
}

// How much to crop each trimmable tile so the columns end closer together.
// Only posts with a `trim` allowance are cut, and never past it.
function trims(cols: Post[][]): Map<string, number> {
  const out = new Map<string, number>();
  const hs = cols.map((c) => c.reduce((a, p) => a + p.imgs[0].h / p.imgs[0].w + GAP, 0));
  const target = Math.min(...hs);
  cols.forEach((c, i) => {
    let extra = hs[i] - target;
    const room = c.filter((p) => p.trim).map((p) => ({ p, r: (p.imgs[0].h / p.imgs[0].w) * p.trim!.max }));
    const total = room.reduce((a, x) => a + x.r, 0);
    if (!total || extra <= 0) return;
    const k = Math.min(1, extra / total);
    for (const { p } of room) out.set(p.id, p.trim!.max * k);
  });
  return out;
}

// One tile. It uncovers top-down the first time it scrolls into view, and a
// post with several images flips through them while hovered.
function Tile({ p, delay, cut, onOpen }: { p: Post; delay: number; cut: number; onOpen: () => void }) {
  const ref = useRef<HTMLButtonElement>(null);
  const vid = useRef<HTMLVideoElement>(null);
  const [inView, setInView] = useState(false);
  const [seen, setSeen] = useState(false);
  const [k, setK] = useState(0);
  const [hover, setHover] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => { if (e.isIntersecting) { setSeen(true); io.disconnect(); } }, { rootMargin: '0px 0px -8% 0px' });
    io.observe(el);
    // On touch screens there is no hover, so a clip plays while it is on screen.
    const touch = window.matchMedia('(hover: none)').matches;
    const io2 = touch && p.video ? new IntersectionObserver(([e]) => setInView(e.isIntersecting), { threshold: 0.6 }) : null;
    io2?.observe(el);
    return () => { io.disconnect(); io2?.disconnect(); };
  }, [p.video]);

  useEffect(() => {
    const v = vid.current;
    if (!v) return;
    if ((hover || inView) && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) v.play().catch(() => {});
    else { v.pause(); v.currentTime = 0; }
  }, [hover, inView]);

  useEffect(() => {
    if (!hover || p.imgs.length < 2 || p.video) { setK(0); return; }
    const t = setInterval(() => setK((x) => (x + 1) % p.imgs.length), 900);
    return () => clearInterval(t);
  }, [hover, p.imgs.length]);

  const c = p.imgs[0];
  return (
    <button
      ref={ref}
      type="button"
      className="feed-tile"
      data-in={seen || undefined}
      style={{ ['--d' as string]: `${delay}ms` }}
      onClick={onOpen}
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <img src={`/feed/${c.src}.webp`} alt={p.label} width={c.w} height={c.h} loading="lazy" decoding="async" style={cut ? { aspectRatio: `${c.w} / ${c.h * (1 - cut)}`, objectFit: 'cover', objectPosition: `50% ${p.trim!.y}%` } : undefined} />
      {p.imgs.slice(1).map((im, i) => (
        <img key={im.src} className="feed-alt" data-on={k === i + 1 || undefined} src={`/feed/${im.src}.webp`} alt="" loading="lazy" decoding="async" />
      ))}
      {p.video && (
        <video ref={vid} className="feed-video" data-on={hover || inView || undefined} src={`/feed/v/${p.video}.mp4`} muted loop playsInline preload="none" aria-hidden="true" />
      )}
      {p.video && <span className="feed-play" aria-hidden="true">▶</span>}
      {p.imgs.length > 1 && !p.video && <span className="feed-count" aria-hidden="true">{k + 1}/{p.imgs.length}</span>}
      <span className="feed-pill">{p.label}</span>
    </button>
  );
}

export default function Feed() {
  const [open, setOpen] = useState<Post | null>(null);
  const [n, setN] = useState(4);
  const [leaving, setLeaving] = useState(false);

  // Closing fades and blurs the post out before it is removed.
  const close = () => {
    if (leaving) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) { setOpen(null); return; }
    setLeaving(true);
    setTimeout(() => { setOpen(null); setLeaving(false); }, 260);
  };

  useEffect(() => {
    const fit = () => setN(window.innerWidth <= 700 ? 2 : window.innerWidth <= 1100 ? 3 : 4);
    fit();
    window.addEventListener('resize', fit);
    return () => window.removeEventListener('resize', fit);
  }, []);

  useEffect(() => {
    if (!open) return;
    const k = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', k);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', k); document.body.style.overflow = ''; };
  }, [open]);

  const cols = toColumns(POSTS, n);
  const cuts = trims(cols);

  return (
    <div className="feed">
      <div className="feed-grid" style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}>
        {cols.map((col, ci) => (
          <div className="feed-col" key={ci}>
            {col.map((p, ri) => (
              <Tile key={p.id} p={p} cut={cuts.get(p.id) ?? 0} delay={ci * 90 + Math.min(ri, 2) * 60} onOpen={() => setOpen(p)} />
            ))}
          </div>
        ))}
      </div>
      {open && (
        <div className="lens-box feed-box" data-leaving={leaving || undefined} role="dialog" aria-modal="true" aria-label={open.label} onClick={close}>
          <figure className="lens-box-print feed-print" style={open.imgs.length === 1 ? { width: `min(100%, 60rem, calc((100vh - 19rem) * ${open.imgs[0].w / open.imgs[0].h}))` } : undefined} onClick={(e) => e.stopPropagation()}>
            {open.video && (
              <video className="feed-open-video" src={`/feed/v/${open.video}.mp4`} poster={`/feed/${open.imgs[0].src}.webp`} muted loop playsInline autoPlay />
            )}
            {!(open.video && open.imgs.length === 1) && (
            <div className={`feed-post-grid n${Math.min(open.imgs.length, 3)}`}>
              {open.imgs.map((im, i) => (
                <img key={im.src} src={`/feed/${im.src}.webp`} alt="" width={im.w} height={im.h} style={{ ['--w' as string]: `${i * 70}ms` }} />
              ))}
              {open.noteBeside && (
                <div className="feed-note-beside">
                  <p className="feed-note">{open.note}</p>
                  <p className="feed-links">
                    {open.links.map((l, i) => (
                      <span key={l.href}>{i > 0 && ' · '}<a href={l.href} target="_blank" rel="noopener noreferrer">{l.label} ↗</a></span>
                    ))}
                  </p>
                </div>
              )}
            </div>
            )}
            {!open.noteBeside && (<>
            <p className="feed-note">{open.note}</p>
            <p className="feed-links">
              {open.links.map((l, i) => (
                <span key={l.href}>{i > 0 && ' · '}<a href={l.href} target="_blank" rel="noopener noreferrer">{l.label} ↗</a></span>
              ))}
            </p>
            </>)}
          </figure>
          <button type="button" className="lens-close" aria-label="Close" onClick={close}>×</button>
        </div>
      )}
    </div>
  );
}
