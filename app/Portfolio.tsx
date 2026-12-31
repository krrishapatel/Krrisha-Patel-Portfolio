'use client';

import { useState, useEffect, useLayoutEffect, useRef } from 'react';
import BlogArt from './BlogArt';
import Crane from './Crane';
import FoldingCrane from './FoldingCrane';
import DotCrane from './DotCrane';
import Lotus from './Lotus';
import Dragon from './Dragon';
import FaqAsk from './FaqAsk';
import Subscribe from './Subscribe';
import { META, SECTIONS } from './sections';
import Gallery from './Gallery';
import Feed from './Feed';
import PlumbBreak from './PlumbBreak';
import BlobbyPet from './BlobbyPet';
import PgxAsk from './PgxAsk';
import UndoClawAttack from './UndoClawAttack';
import ExchangeBook from './ExchangeBook';
import './studio.css';

// Posts that stay written but are kept off the site for now. Taking a slug
// out of this list brings its card back.
const HIDDEN_POSTS = new Set(['born-into-it']);

// The dark backdrop behind a popup closes it only when the press both starts
// and ends on the backdrop itself, so dragging to select text inside the popup
// and letting go outside it doesn't close it.
const closeOnBackdrop = (close: () => void) => ({
  onMouseDown: (e: React.MouseEvent<HTMLElement>) => {
    e.currentTarget.dataset.pressed = e.target === e.currentTarget ? '1' : '';
  },
  onClick: (e: React.MouseEvent<HTMLElement>) => {
    const pressed = e.currentTarget.dataset.pressed === '1';
    e.currentTarget.dataset.pressed = '';
    if (pressed && e.target === e.currentTarget) close();
  },
});

// The boot line typed out before the page renders.
const INTRO_TEXT = '<hello world... :) />';

// Ornament motifs. Line drawings on a 120x120 grid, all stroked in
// `currentColor` so one CSS rule tints every one. Deliberately more detailed
// than a plain circle or chevron — at 16% opacity a simple shape reads as a
// smudge, while a figure with internal structure still reads as a drawing.
const ORN = {
  // Orbits: three ellipses at different tilts around a small core.
  orbits: (
    <svg viewBox="0 0 120 120" fill="none" stroke="currentColor">
      <ellipse cx="60" cy="60" rx="54" ry="20" strokeWidth="1" />
      <ellipse cx="60" cy="60" rx="54" ry="20" strokeWidth="1" transform="rotate(60 60 60)" />
      <ellipse cx="60" cy="60" rx="54" ry="20" strokeWidth="1" transform="rotate(120 60 60)" />
      <circle cx="60" cy="60" r="7" strokeWidth="1" />
      <circle cx="114" cy="60" r="3" fill="currentColor" stroke="none" />
      <circle cx="33" cy="14" r="2.5" fill="currentColor" stroke="none" />
    </svg>
  ),
  // Constellation: plotted points joined into a path, with a few strays.
  constellation: (
    <svg viewBox="0 0 120 120" fill="none" stroke="currentColor">
      <path d="M12 92 L34 58 L58 74 L72 34 L104 22" strokeWidth="0.9" />
      <path d="M34 58 L46 20 M72 34 L94 62 L104 22" strokeWidth="0.6" opacity="0.7" />
      <g fill="currentColor" stroke="none">
        <circle cx="12" cy="92" r="2.6" /><circle cx="34" cy="58" r="3.4" />
        <circle cx="58" cy="74" r="2.2" /><circle cx="72" cy="34" r="3.4" />
        <circle cx="104" cy="22" r="2.6" /><circle cx="46" cy="20" r="2" />
        <circle cx="94" cy="62" r="2" /><circle cx="20" cy="34" r="1.6" />
        <circle cx="86" cy="100" r="1.6" />
      </g>
    </svg>
  ),
  // Isometric frame: a wireframe cube with its hidden edges drawn lighter.
  isocube: (
    <svg viewBox="0 0 120 120" fill="none" stroke="currentColor">
      <path d="M60 8 L108 34 L108 86 L60 112 L12 86 L12 34 Z" strokeWidth="1" />
      <path d="M60 8 L60 60 M60 60 L108 34 M60 60 L12 34" strokeWidth="1" />
      <path d="M60 60 L60 112 M12 86 L60 60 L108 86" strokeWidth="0.5" opacity="0.6" />
    </svg>
  ),
  // Topography: nested contour lines, as on a survey map.
  contours: (
    <svg viewBox="0 0 120 120" fill="none" stroke="currentColor" strokeWidth="0.9">
      <path d="M4 96 C24 74 34 96 54 78 C74 60 88 82 116 58" />
      <path d="M4 80 C26 58 38 80 58 62 C78 44 92 66 116 42" />
      <path d="M4 64 C28 42 42 64 62 46 C82 28 96 50 116 26" />
      <path d="M4 48 C30 26 46 48 66 30 C86 12 100 34 116 10" />
      <path d="M18 108 C34 92 44 108 62 94" opacity="0.65" />
    </svg>
  ),
  // Mesh sphere: a globe of latitude and longitude lines.
  mesh: (
    <svg viewBox="0 0 120 120" fill="none" stroke="currentColor" strokeWidth="0.85">
      <circle cx="60" cy="60" r="52" strokeWidth="1" />
      <ellipse cx="60" cy="60" rx="52" ry="17" />
      <ellipse cx="60" cy="60" rx="52" ry="36" />
      <ellipse cx="60" cy="60" rx="17" ry="52" />
      <ellipse cx="60" cy="60" rx="36" ry="52" />
    </svg>
  ),
  // Crane: an angular paper-fold study, mountain and valley creases.
  crane: (
    <svg viewBox="0 0 120 120" fill="none" stroke="currentColor">
      <path d="M60 10 L110 60 L60 110 L10 60 Z" strokeWidth="1" />
      <path d="M60 10 L60 110 M10 60 L110 60" strokeWidth="0.55" opacity="0.6" />
      <path d="M35 35 L85 85 M85 35 L35 85" strokeWidth="0.55" opacity="0.6" />
      <path d="M60 10 L85 85 L35 85 Z" strokeWidth="1" />
    </svg>
  ),
  // Moire: concentric arcs whose spacing tightens toward the centre.
  moire: (
    <svg viewBox="0 0 120 120" fill="none" stroke="currentColor" strokeWidth="0.8">
      <circle cx="60" cy="60" r="56" /><circle cx="60" cy="60" r="47" />
      <circle cx="60" cy="60" r="39" /><circle cx="60" cy="60" r="32" />
      <circle cx="60" cy="60" r="26" /><circle cx="60" cy="60" r="21" />
      <circle cx="60" cy="60" r="17" /><circle cx="60" cy="60" r="14" />
      <circle cx="60" cy="60" r="11" /><circle cx="60" cy="60" r="9" />
    </svg>
  ),
  // Molecule: bonded nodes, for the healthcare and bio work.
  molecule: (
    <svg viewBox="0 0 120 120" fill="none" stroke="currentColor">
      <path d="M60 24 L26 48 M60 24 L94 48 M26 48 L38 90 M94 48 L82 90 M38 90 L82 90 M26 48 L94 48" strokeWidth="0.9" />
      <circle cx="60" cy="24" r="9" strokeWidth="1" />
      <circle cx="26" cy="48" r="7" strokeWidth="1" />
      <circle cx="94" cy="48" r="7" strokeWidth="1" />
      <circle cx="38" cy="90" r="6" strokeWidth="1" />
      <circle cx="82" cy="90" r="6" strokeWidth="1" />
    </svg>
  ),
  // Waveform: a decaying oscillation over a baseline.
  waveform: (
    <svg viewBox="0 0 120 120" fill="none" stroke="currentColor">
      <path d="M4 60 H116" strokeWidth="0.5" opacity="0.5" />
      <path d="M6 60 Q16 14 26 60 T46 60 Q54 26 62 60 T78 60 Q84 40 90 60 T104 60 Q108 52 112 60"
        strokeWidth="1" />
    </svg>
  ),
  // Compass rose: a bearing dial with cardinal ticks.
  compass: (
    <svg viewBox="0 0 120 120" fill="none" stroke="currentColor">
      <circle cx="60" cy="60" r="50" strokeWidth="1" />
      <circle cx="60" cy="60" r="38" strokeWidth="0.5" opacity="0.6" />
      <path d="M60 4 L60 22 M60 98 L60 116 M4 60 L22 60 M98 60 L116 60" strokeWidth="0.9" />
      <path d="M60 18 L78 60 L60 102 L42 60 Z" strokeWidth="1" />
      <path d="M20 20 L34 34 M100 20 L86 34 M20 100 L34 86 M100 100 L86 86" strokeWidth="0.5" opacity="0.6" />
    </svg>
  ),
  // Spline: a bezier with its control handles left visible.
  spline: (
    <svg viewBox="0 0 120 120" fill="none" stroke="currentColor">
      <path d="M8 100 C8 30 112 90 112 20" strokeWidth="1.1" />
      <path d="M8 100 L8 30 M112 20 L112 90" strokeWidth="0.5" opacity="0.6" />
      <g fill="currentColor" stroke="none">
        <circle cx="8" cy="100" r="3" /><circle cx="112" cy="20" r="3" />
      </g>
      <rect x="4" y="26" width="8" height="8" strokeWidth="0.8" />
      <rect x="108" y="86" width="8" height="8" strokeWidth="0.8" />
    </svg>
  ),
  // Staircase: stepped risers, drawn as a section.
  stairs: (
    <svg viewBox="0 0 120 120" fill="none" stroke="currentColor">
      <path d="M8 110 V88 H32 V66 H56 V44 H80 V22 H112" strokeWidth="1.1" />
      <path d="M8 110 H112 M112 22 V110" strokeWidth="0.5" opacity="0.6" />
      <path d="M32 110 V88 M56 110 V66 M80 110 V44" strokeWidth="0.4" opacity="0.45" />
    </svg>
  ),
  // Burst: radial spokes of alternating length around an open centre.
  burst: (
    <svg viewBox="0 0 120 120" fill="none" stroke="currentColor" strokeWidth="0.9">
      <circle cx="60" cy="60" r="14" />
      <path d="M60 46 V6 M60 74 V114 M46 60 H6 M74 60 H114" />
      <path d="M50 50 L26 26 M70 50 L94 26 M50 70 L26 94 M70 70 L94 94" opacity="0.75" />
      <path d="M55 47 L47 20 M65 47 L73 20 M55 73 L47 100 M65 73 L73 100" strokeWidth="0.5" opacity="0.5" />
    </svg>
  ),
  // Weave: an over-under lattice of bands.
  weave: (
    <svg viewBox="0 0 120 120" fill="none" stroke="currentColor" strokeWidth="0.85">
      <path d="M10 30 H110 M10 58 H110 M10 86 H110" />
      <path d="M30 10 V110 M58 10 V110 M86 10 V110" />
      <path d="M30 24 A6 6 0 0 1 30 36 M58 52 A6 6 0 0 1 58 64 M86 80 A6 6 0 0 1 86 92"
        strokeWidth="1" opacity="0.8" />
    </svg>
  ),
  // Nested arcs fanning from one corner, like a protractor sweep.
  fan: (
    <svg viewBox="0 0 120 120" fill="none" stroke="currentColor" strokeWidth="0.9">
      <path d="M8 112 A104 104 0 0 1 112 8" />
      <path d="M8 112 A82 82 0 0 1 90 30" />
      <path d="M8 112 A60 60 0 0 1 68 52" />
      <path d="M8 112 A38 38 0 0 1 46 74" />
      <path d="M8 112 L112 8 M8 112 L8 8 M8 112 L112 112" strokeWidth="0.4" opacity="0.45" />
    </svg>
  ),
  // Data bars with a trend line drawn over them.
  chart: (
    <svg viewBox="0 0 120 120" fill="none" stroke="currentColor">
      <path d="M12 108 H112" strokeWidth="0.6" opacity="0.6" />
      <path d="M12 108 V12" strokeWidth="0.6" opacity="0.6" />
      <path d="M24 108 V78 M44 108 V54 M64 108 V66 M84 108 V32 M104 108 V44" strokeWidth="2" />
      <path d="M24 72 L44 48 L64 60 L84 26 L104 38" strokeWidth="0.9" opacity="0.8" />
      <g fill="currentColor" stroke="none" opacity="0.9">
        <circle cx="44" cy="48" r="2.4" /><circle cx="84" cy="26" r="2.4" />
      </g>
    </svg>
  ),
};

// Which motifs each section gets, and where. `top` is a percentage of the
// section's full scroll height, so they stay spread out however long the page
// runs; `side`/`inset` keep every piece in the outer margin, clear of the
// content column. `size` and `rot` vary piece to piece so a column of
// ornaments doesn't read as a repeating stamp. Deliberately different per
// section so the six tabs don't share one wallpaper.
const ORNAMENTS: Record<
  string,
  {
    art: React.ReactNode;
    top: string;
    side: 'left' | 'right';
    inset: string;
    size?: number;
    rot?: number;
  }[]
> = {
  about: [
    { art: ORN.orbits, top: '9%', side: 'right', inset: '2.5%', size: 108, rot: -12 },
    { art: ORN.crane, top: '23%', side: 'left', inset: '3%', size: 82 },
    { art: ORN.constellation, top: '37%', side: 'left', inset: '2%', size: 96, rot: 6 },
    { art: ORN.moire, top: '49%', side: 'right', inset: '3.5%', size: 74 },
    { art: ORN.fan, top: '62%', side: 'left', inset: '3.5%', size: 88, rot: -8 },
    { art: ORN.mesh, top: '74%', side: 'right', inset: '2%', size: 100 },
    { art: ORN.spline, top: '86%', side: 'left', inset: '2.5%', size: 78, rot: 10 },
    { art: ORN.compass, top: '95%', side: 'right', inset: '3%', size: 90 },
  ],
  work: [
    { art: ORN.chart, top: '7%', side: 'right', inset: '3%', size: 96 },
    { art: ORN.isocube, top: '17%', side: 'left', inset: '2.5%', size: 86, rot: 8 },
    { art: ORN.stairs, top: '28%', side: 'right', inset: '2%', size: 92 },
    { art: ORN.weave, top: '39%', side: 'left', inset: '3.5%', size: 78 },
    { art: ORN.waveform, top: '50%', side: 'right', inset: '3.5%', size: 104, rot: -6 },
    { art: ORN.chart, top: '61%', side: 'left', inset: '2%', size: 82, rot: 4 },
    { art: ORN.isocube, top: '72%', side: 'right', inset: '2.5%', size: 98, rot: -10 },
    { art: ORN.burst, top: '83%', side: 'left', inset: '3%', size: 88 },
    { art: ORN.stairs, top: '93%', side: 'right', inset: '2%', size: 80, rot: 6 },
  ],
  ventures: [
    { art: ORN.mesh, top: '8%', side: 'left', inset: '2.5%', size: 100 },
    { art: ORN.molecule, top: '20%', side: 'right', inset: '3%', size: 88, rot: 10 },
    { art: ORN.orbits, top: '32%', side: 'right', inset: '2%', size: 94, rot: -14 },
    { art: ORN.weave, top: '44%', side: 'left', inset: '3.5%', size: 80 },
    { art: ORN.burst, top: '56%', side: 'right', inset: '2.5%', size: 90 },
    { art: ORN.constellation, top: '68%', side: 'left', inset: '2%', size: 102, rot: -6 },
    { art: ORN.molecule, top: '80%', side: 'right', inset: '3.5%', size: 76, rot: -8 },
    { art: ORN.mesh, top: '91%', side: 'left', inset: '3%', size: 86 },
  ],
  projects: [
    { art: ORN.isocube, top: '6%', side: 'left', inset: '2.5%', size: 92, rot: -8 },
    { art: ORN.molecule, top: '15%', side: 'right', inset: '2%', size: 86 },
    { art: ORN.spline, top: '25%', side: 'left', inset: '3.5%', size: 96, rot: 6 },
    { art: ORN.chart, top: '35%', side: 'right', inset: '3%', size: 80 },
    { art: ORN.contours, top: '45%', side: 'left', inset: '2%', size: 104 },
    { art: ORN.mesh, top: '55%', side: 'right', inset: '2.5%', size: 88, rot: 8 },
    { art: ORN.burst, top: '65%', side: 'left', inset: '3%', size: 78 },
    { art: ORN.isocube, top: '75%', side: 'right', inset: '2%', size: 100, rot: 12 },
    { art: ORN.waveform, top: '85%', side: 'left', inset: '3.5%', size: 92, rot: -5 },
    { art: ORN.compass, top: '94%', side: 'right', inset: '3%', size: 84 },
  ],
  blog: [
    { art: ORN.contours, top: '8%', side: 'right', inset: '2.5%', size: 102 },
    { art: ORN.crane, top: '20%', side: 'left', inset: '2%', size: 88, rot: -10 },
    { art: ORN.waveform, top: '32%', side: 'left', inset: '3.5%', size: 96 },
    { art: ORN.fan, top: '44%', side: 'right', inset: '3%', size: 82, rot: 8 },
    { art: ORN.constellation, top: '56%', side: 'left', inset: '2.5%', size: 100 },
    { art: ORN.crane, top: '68%', side: 'right', inset: '2%', size: 76, rot: 14 },
    { art: ORN.contours, top: '80%', side: 'left', inset: '3%', size: 90, rot: -4 },
    { art: ORN.spline, top: '92%', side: 'right', inset: '3.5%', size: 86 },
  ],
  faq: [
    { art: ORN.moire, top: '7%', side: 'left', inset: '2.5%', size: 94 },
    { art: ORN.compass, top: '19%', side: 'right', inset: '2%', size: 88, rot: 6 },
    { art: ORN.spline, top: '31%', side: 'left', inset: '3.5%', size: 80, rot: -12 },
    { art: ORN.burst, top: '43%', side: 'right', inset: '3%', size: 98 },
    { art: ORN.crane, top: '55%', side: 'left', inset: '2%', size: 84, rot: 10 },
    { art: ORN.orbits, top: '67%', side: 'right', inset: '2.5%', size: 104, rot: -8 },
    { art: ORN.moire, top: '79%', side: 'left', inset: '3%', size: 76 },
    { art: ORN.fan, top: '90%', side: 'right', inset: '2%', size: 92, rot: -6 },
  ],
};

// The tab is a real path — /ventures, not /#ventures — so each section is its
// own URL: shareable, bookmarkable, and something a crawler can index. Only
// these names exist; [section]/page.tsx generates one route per entry and 404s
// anything else, so nothing here has to guard against junk.

// Read from the path rather than the hash. Leading and trailing slashes are
// stripped, so both /work and /work/ resolve.
const sectionFromPath = (path: string): string => {
  const name = path.replace(/^\/+|\/+$/g, '');
  return (SECTIONS as readonly string[]).includes(name) ? name : 'about';
};

// The four tiles in the art grid, which were four copies of the same twenty
// lines differing only in a filename. The border on painting2 really is a
// lighter shade than the other three, so it's carried as data rather than
// quietly normalised away.
// The back of each print: what it is and what it was for. Short on purpose.
const ARTWORKS = [
  { id: 'drawing1', file: 'drawing1', title: "after michelangelo's pietà", label: 'pietà', medium: 'drawing on toned paper', note: 'a study in making marble look soft: folds of stone that read as fabric.' },
  { id: 'drawing2', file: 'drawing2', title: 'self-portrait', label: 'self-portrait', medium: 'graphite', note: 'all about values. get the darks right and the face shows up on its own.' },
  { id: 'painting1', file: 'painting1', title: 'krishna & radha', label: 'krishna & radha', medium: 'oil', note: 'krishna with his flute and radha beside him, in blues and golds.' },
  { id: 'painting2', file: 'painting2', title: "after leonardo's virgin of the rocks", label: 'virgin of the rocks', medium: 'oil', note: "the angel's face, up close. trying to borrow leonardo's soft edges." },
] as const;

// Projects kept in the code but not shown on the site. Set to true to show them.
const SHOW_HIDDEN_PROJECTS = false;

export default function Portfolio({ section = 'about' }: { section?: string }) {
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  // Each click on the K sends off a paper crane; the ids key them until they fly away.
  const [cranes, setCranes] = useState<number[]>([]);
  // Dark is the default. A visitor who prefers light can switch, and the
  // choice is remembered on this device. The class also goes on <html> so the
  // page scrollbar follows.
  const [lightMode, setLightMode] = useState(false);
  // Project cards: play the demo clip while the card is hovered.
  useEffect(() => {
    const ok = window.matchMedia('(hover: hover) and (prefers-reduced-motion: no-preference)');
    const clip = (t: EventTarget | null) => {
      const card = (t as Element | null)?.closest?.('.interactive-card');
      return card ? { card, v: card.querySelector('video.thumb-video') as HTMLVideoElement | null, im: card.querySelector('img[data-anim]') as HTMLImageElement | null } : null;
    };
    const over = (e: MouseEvent) => {
      const c = clip(e.target);
      if (ok.matches && c?.im && !c.im.dataset.still) { c.im.dataset.still = c.im.getAttribute('src') || ''; c.im.src = c.im.dataset.anim || ''; }
      if (!ok.matches || !c?.v || !c.v.paused) return;
      if (!c.v.getAttribute('src') && c.v.dataset.src) c.v.src = c.v.dataset.src;
      c.v.muted = true;
      c.v.play().catch(() => {});
    };
    const out = (e: MouseEvent) => {
      const c = clip(e.target);
      if (!c || c.card.contains(e.relatedTarget as Node | null)) return;
      if (c.im?.dataset.still) { c.im.src = c.im.dataset.still; delete c.im.dataset.still; }
      if (!c.v) return;
      c.v.pause();
      c.v.removeAttribute('src');
      c.v.load();
    };
    document.addEventListener('mouseover', over);
    document.addEventListener('mouseout', out);
    return () => { document.removeEventListener('mouseover', over); document.removeEventListener('mouseout', out); };
  }, []);

  useEffect(() => {
    try { if (localStorage.getItem('theme') === 'light') setLightMode(true); } catch {}
  }, []);
  useEffect(() => {
    document.documentElement.classList.toggle('theme-light', lightMode);
  }, [lightMode]);
  const toggleTheme = () => {
    // Colours ease across for the switch only, so normal hovers stay snappy.
    const root = document.documentElement;
    root.classList.add('theme-switching');
    window.setTimeout(() => root.classList.remove('theme-switching'), 600);
    setLightMode((v) => {
      try { localStorage.setItem('theme', v ? 'dark' : 'light'); } catch {}
      return !v;
    });
  };
  // Seeded from the route, which the server knows too, so the markup React
  // hydrates into already shows the right section. The hash version couldn't do
  // this — it had to start on About and correct itself after mount.
  const [activeSection, setActiveSection] = useState(section);
  const [activeWorkTab, setActiveWorkTab] = useState('tech');
  const [selectedBlog, setSelectedBlog] = useState<string | null>(null);
  // /blog?post=<slug> (the links in the RSS feed) opens that post on load.
  useEffect(() => {
    const post = new URLSearchParams(window.location.search).get('post');
    if (section === 'blog' && post && !HIDDEN_POSTS.has(post)) setSelectedBlog(post);
  }, [section]);
  const [cardFlipped, setCardFlipped] = useState(false);
  // Coming back to the tab shows the photo again, not the card back.
  useEffect(() => {
    const onVisible = () => { if (document.visibilityState === 'visible') setCardFlipped(false); };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);
  const [selectedWork, setSelectedWork] = useState<string | null>(null);
  const [selectedProject, setSelectedProject] = useState<string | null>(null);
  const [photoView, setPhotoView] = useState<'photos' | 'feed'>('photos');
  // Escape closes whichever modal is open, the way a dialog is expected to.
  useEffect(() => {
    if (!selectedBlog && !selectedWork && !selectedProject) return;
    const close = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return;
      setSelectedBlog(null);
      setSelectedWork(null);
      setSelectedProject(null);
    };
    window.addEventListener('keydown', close);
    return () => window.removeEventListener('keydown', close);
  }, [selectedBlog, selectedWork, selectedProject]);
  // When a popup opens, focus moves to its close button so keyboard and screen
  // reader users land inside it, but without the focus ring, which otherwise
  // shows up after a mouse click and looks like the X is selected.
  const modalOpen = Boolean(selectedBlog || selectedWork || selectedProject);
  useEffect(() => {
    if (!modalOpen) return;
    const btn = document.querySelector<HTMLButtonElement>('.modal-close');
    btn?.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
  }, [modalOpen]);
  const [isHovering, setIsHovering] = useState(false);
  // The cursor ring is moved by writing to the DOM node directly. Holding its
  // position in state re-rendered this whole component on every mousemove.
  const cursorRef = useRef<HTMLDivElement>(null);
  // Drag origin is only ever read inside event handlers, never rendered, so it
  // lives in refs. As state it forced a re-render per mousemove.
  const [selectedArtwork, setSelectedArtwork] = useState<string | null>(null);
  // Keyed by artwork id, so the effect that scrolls an expanded tile into view
  // can measure the one that was actually clicked.
  const artworkRefs = useRef<Record<string, HTMLElement | null>>({});
  const [flippedArt, setFlippedArt] = useState<string | null>(null);
  // The face swaps a beat after the turn starts, when the print is edge-on
  // (about 40% into the .9s turn), not when the click lands.
  const [artFace, setArtFace] = useState<string | null>(null);
  useEffect(() => {
    const t = window.setTimeout(() => setArtFace(flippedArt), 360);
    return () => window.clearTimeout(t);
  }, [flippedArt]);
  // Intro overlay: starts hidden so a returning visitor never sees a flash of
  // it before sessionStorage is read. The effect below decides whether to play.
  const [introState, setIntroState] = useState<'pending' | 'typing' | 'leaving' | 'done'>('pending');
  const [typedCount, setTypedCount] = useState(0);
  const [showScrollCue, setShowScrollCue] = useState(false);

  // Show the scroll cue only while the artworks are out of view. It's pinned
  // above the fixed footer rather than sitting in the flow: on a ~776px-tall
  // window there are barely 30px between the About cards and the footer, so an
  // in-flow cue lands underneath it. (position: sticky is not an option —
  // body has overflow-x: hidden, which makes it a scroll container.)
  useEffect(() => {
    if (activeSection !== 'about') {
      setShowScrollCue(false);
      return;
    }
    const target = document.getElementById('artworks-heading');
    if (!target) return;
    const observer = new IntersectionObserver(
      // Out of view is not enough on its own: scrolling PAST the artworks also
      // stops the heading intersecting, and the cue came back pointing down at
      // the footer. top > 0 means the heading is still below the fold and there
      // is genuinely something down there to go to.
      ([entry]) => setShowScrollCue(!entry.isIntersecting && entry.boundingClientRect.top > 0),
      // The bottom ~110px are covered by the fixed footer and the cue itself,
      // so a heading that far down is on screen but not actually readable.
      { threshold: 0.15, rootMargin: '0px 0px -110px 0px' }
    );
    observer.observe(target);
    return () => observer.disconnect();
  }, [activeSection]);

  // Bring a just-expanded artwork fully into view.
  //
  // Clicking one grows it from the 192px tile to 28rem, and on most windows that
  // puts the bottom half of it under the fixed footer -- you clicked a painting
  // and then had to scroll yourself to see the rest of it.
  //
  // Measured after the img's 300ms height transition rather than on the state
  // change: any earlier and the tile is still mid-grow, so the scroll lands short
  // and you are back to scrolling by hand.
  //
  // The nav and footer are both fixed, so the usable band is between them, and
  // their heights are read off the DOM rather than hardcoded -- the footer is
  // 65px today and that is not a number worth pinning here.
  useEffect(() => {
    if (!selectedArtwork) return;
    const timer = setTimeout(() => {
      const el = artworkRefs.current[selectedArtwork];
      if (!el) return;
      const navHeight = document.querySelector('nav')?.getBoundingClientRect().height ?? 0;
      const footerHeight = document.querySelector('footer')?.getBoundingClientRect().height ?? 0;
      const gap = 16;
      const bandTop = navHeight + gap;
      const bandBottom = window.innerHeight - footerHeight - gap;
      const box = el.getBoundingClientRect();

      // Taller than the band, or hanging off the top: line its top up, which is
      // the most of it that can be shown at once. Hanging off the bottom only:
      // scroll the minimum that brings the bottom edge up. Already inside the
      // band: leave the page alone, since a click that jumps the view for no
      // reason is worse than the problem.
      let delta = 0;
      if (box.height > bandBottom - bandTop || box.top < bandTop) delta = box.top - bandTop;
      else if (box.bottom > bandBottom) delta = box.bottom - bandBottom;
      if (delta !== 0) {
        window.scrollTo({ top: window.scrollY + delta, behavior: 'smooth' });
      }
    }, 320);
    return () => clearTimeout(timer);
  }, [selectedArtwork]);

  // Animate the wall when a print grows or shrinks, instead of letting the
  // grid snap. Each print's last spot (relative to the wall) is remembered;
  // after the re-layout it starts from there and eases into its new place.
  const artSpots = useRef<Record<string, { x: number; y: number; w: number }>>({});
  useLayoutEffect(() => {
    const els = Object.entries(artworkRefs.current).filter(([, el]) => el) as [string, HTMLElement][];
    const wall = els[0]?.[1].parentElement;
    if (!wall) return;
    const origin = wall.getBoundingClientRect();
    const still = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    els.forEach(([id, el]) => {
      const r = el.getBoundingClientRect();
      const now = { x: r.left - origin.left + r.width / 2, y: r.top - origin.top + r.height / 2, w: r.width };
      const was = artSpots.current[id];
      artSpots.current[id] = now;
      if (!was || still || typeof el.animate !== 'function') return;
      const dx = was.x - now.x;
      const dy = was.y - now.y;
      const k = was.w / now.w;
      if (Math.abs(dx) < 1 && Math.abs(dy) < 1 && Math.abs(k - 1) < 0.01) return;
      el.animate(
        [
          { translate: `${dx}px ${dy}px`, scale: `${k}` },
          { translate: '0 0', scale: `${1 + (1 - k) * -0.015}`, offset: 0.8 },
          { translate: '0 0', scale: '1' },
        ],
        { duration: 620, easing: 'cubic-bezier(.22,.9,.3,1)' },
      );
    });
  }, [selectedArtwork]);

  const goTo = (id: string, block: ScrollLogicalPosition = 'center') => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block });
  };

  // A small lift while something turns over, like picking a card up to flip it.
  const lift = (el: Element | null) => {
    if (!el || typeof (el as HTMLElement).animate !== 'function') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    (el as HTMLElement).animate(
      [{ scale: '1' }, { scale: '1.045', offset: 0.4 }, { scale: '1' }],
      { duration: 900, easing: 'ease-in-out' },
    );
  };

  // Put an expanded artwork back in the grid once you scroll away from it.
  //
  // Leaving it enlarged meant coming back up to a broken-looking grid: one tile
  // taking a 2x2 hole and the other three shoved out of their row, with nothing
  // on screen to explain why. Collapsing it restores the four-in-a-row.
  //
  // Attached a second late, well clear of the 320ms measure and the smooth
  // scroll it starts, so the observer is not reacting to our own scrolling. The
  // callback fires once on attach with the tile in view, which is a no-op.
  //
  // threshold 0, so this waits until the painting is genuinely all the way gone
  // rather than closing while a sliver of it is still showing.
  useEffect(() => {
    if (!selectedArtwork) return;
    const el = artworkRefs.current[selectedArtwork];
    if (!el) return;
    let observer: IntersectionObserver | null = null;
    const timer = setTimeout(() => {
      observer = new IntersectionObserver(
        ([entry]) => {
          if (!entry.isIntersecting) setSelectedArtwork(null);
        },
        { threshold: 0 }
      );
      observer.observe(el);
    }, 1000);
    return () => {
      clearTimeout(timer);
      observer?.disconnect();
    };
  }, [selectedArtwork]);

  // Scroll restoration has to be taken over for a reload to land sensibly.
  // It defaults to 'auto', so the browser put back the offset from before the
  // reload — and since the tab used to reset to About, that was the FAQ's
  // scroll position applied to a shorter page, which is what landed you near
  // the bottom of About. 'manual' hands the decision here, and every load
  // starts at the top of its own section.
  //
  // popstate rather than hashchange: the section is a path now, and the nav
  // moves between them with pushState, so back and forward have to be followed
  // by re-reading the path.
  useEffect(() => {
    if ('scrollRestoration' in window.history) {
      window.history.scrollRestoration = 'manual';
    }
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    const onPopState = () => setActiveSection(sectionFromPath(window.location.pathname));
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  // Switching tabs starts you at the top, the way following a link on a
  // multi-page site would. Without this, coming back to a section drops you at
  // whatever offset you left it — and worse, jumping from deep in Projects to
  // a short section leaves you scrolled past the end of the new one. Instant
  // rather than smooth: this is a page change, not a jump within a page, so
  // watching it glide up reads as lag. The first render is still skipped: the
  // mount effect above already scrolled to the top, and the section it adopts
  // would otherwise fire this a second time.
  //
  // The title is set here too. Next renders the right one per route on load, but
  // the nav moves between sections with pushState, which changes the URL without
  // touching document.title — so browsing from About to Ventures left the tab and
  // the bookmark still reading "Krrisha Patel". Same trigger, same reason: this
  // is the point where one section becomes another.
  const isFirstRender = useRef(true);
  useEffect(() => {
    if (isFirstRender.current) {
      isFirstRender.current = false;
      return;
    }
    document.title = META[activeSection as keyof typeof META]?.title ?? META.about.title;
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [activeSection]);

  // Decide once per browser session whether the intro plays.
  useEffect(() => {
    let alreadySeen = false;
    try {
      alreadySeen = sessionStorage.getItem('introSeen') === '1';
    } catch {
      // Private mode / storage blocked: fall through and just play it.
    }
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (alreadySeen || reduceMotion) {
      setIntroState('done');
      return;
    }
    setIntroState('typing');
  }, []);

  // Type the line one character at a time, then hold and fade out.
  useEffect(() => {
    if (introState !== 'typing') return;

    if (typedCount < INTRO_TEXT.length) {
      const timer = setTimeout(() => setTypedCount((n) => n + 1), 55);
      return () => clearTimeout(timer);
    }

    const timer = setTimeout(() => {
      try {
        sessionStorage.setItem('introSeen', '1');
      } catch {
        // Nothing to do; the intro just plays again next load.
      }
      setIntroState('leaving');
    }, 700);
    return () => clearTimeout(timer);
  }, [introState, typedCount]);

  // Unmount the overlay once its fade-out has run.
  useEffect(() => {
    if (introState !== 'leaving') return;
    const timer = setTimeout(() => setIntroState('done'), 400);
    return () => clearTimeout(timer);
  }, [introState]);

  // Let anyone skip it with a click or a key.
  useEffect(() => {
    if (introState !== 'typing') return;
    const skip = () => {
      try {
        sessionStorage.setItem('introSeen', '1');
      } catch {
        // Same as above: harmless if storage is unavailable.
      }
      setIntroState('leaving');
    };
    window.addEventListener('keydown', skip);
    window.addEventListener('pointerdown', skip);
    return () => {
      window.removeEventListener('keydown', skip);
      window.removeEventListener('pointerdown', skip);
    };
  }, [introState]);

  const toggleMenu = () => {
    setIsMenuOpen(!isMenuOpen);
  };

  const closeMenu = () => {
    setIsMenuOpen(false);
  };

  // About lives at / rather than /about, so the site has one home rather than
  // two URLs showing the same thing.
  const pathFor = (name: string) => (name === 'about' ? '/' : `/${name}`);

  // Every nav item goes through here so the URL and the tab can't disagree.
  // The path is pushed by hand rather than through the router: all six routes
  // render this same component, so a router navigation would tear it down and
  // rebuild it — losing the origami meshes and replaying the intro — to show
  // markup it already has.
  const goToSection = (name: string) => {
    window.history.pushState(null, '', pathFor(name));
    setActiveSection(name);
  };

  // The nav items are real anchors with a real href, and this intercepts the
  // click to keep the no-reload behaviour.
  //
  // They were <button onClick> before, which meant the served HTML contained no
  // link to any of the five section pages — a crawler reading the homepage found
  // nothing to follow, so the routes were indexable in principle and undiscover-
  // able in practice. An href fixes that, and incidentally makes cmd-click,
  // middle-click and "open in new tab" work, none of which a button supports.
  //
  // The modifier keys are left alone deliberately: if the visitor is asking for a
  // new tab or window, preventDefault would swallow it, so those clicks fall
  // through to the browser.
  const navLink = (name: string) => ({
    href: pathFor(name),
    onClick: (e: React.MouseEvent<HTMLAnchorElement>) => {
      if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
      e.preventDefault();
      goToSection(name);
    },
    // Screen readers announce which of the six is current; the active class alone
    // is only visible styling.
    'aria-current': (activeSection === name ? 'page' : undefined) as 'page' | undefined,
  });


  // Custom cursor tracking.
  //
  // Two rules keep this from feeling laggy:
  //   1. Never route pointer position through React state -- that re-rendered
  //      a 2000-line component on every pixel of movement.
  //   2. Write transform once per frame in rAF, not once per mousemove event.
  //      A mouse can fire faster than the display refreshes, so the extra
  //      writes are work the browser throws away.
  // The position is written with no CSS transition on transform; the ring
  // lands exactly where the pointer is, on the same frame.
  useEffect(() => {
    const cursor = cursorRef.current;
    if (!cursor) return;

    // Respect the OS-level reduce-motion setting: no trailing element at all.
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    // A coarse pointer (touch) has nothing to trail.
    if (window.matchMedia('(pointer: coarse)').matches) return;

    let x = 0;
    let y = 0;
    let frame = 0;
    let visible = false;

    const draw = () => {
      frame = 0;
      cursor.style.transform = `translate3d(${x}px, ${y}px, 0)`;
    };

    const handleMouseMove = (e: MouseEvent) => {
      x = e.clientX;
      y = e.clientY;
      if (!visible) {
        visible = true;
        // Opacity is set inline, not via a class: React owns `className` on
        // this element (it carries the `hover` flag), so any class added
        // imperatively is wiped out on the next render.
        cursor.style.opacity = '0.9';
      }
      // Coalesce: at most one DOM write per animation frame.
      if (!frame) frame = requestAnimationFrame(draw);
    };

    // `hover` reflects whether the pointer is over something clickable, which
    // is what the accent colour is meant to signal. The previous version keyed
    // it off document enter/leave, so it was true almost all the time.
    const handleOver = (e: MouseEvent) => {
      const target = e.target as Element | null;
      // The theme toggle is a small icon; the cursor ring swelling around it
      // looked like a second, heavier outline, so it is left out.
      setIsHovering(Boolean(target?.closest?.('a, button, [role="button"], .interactive-card')) && !target?.closest?.('.theme-toggle'));
    };

    const handleLeave = () => {
      visible = false;
      cursor.style.opacity = '0';
    };

    document.addEventListener('mousemove', handleMouseMove, { passive: true });
    document.addEventListener('mouseover', handleOver, { passive: true });
    document.addEventListener('mouseleave', handleLeave);

    return () => {
      if (frame) cancelAnimationFrame(frame);
      document.removeEventListener('mousemove', handleMouseMove);
      document.removeEventListener('mouseover', handleOver);
      document.removeEventListener('mouseleave', handleLeave);
    };
  }, []);

  return (
    <div className={`min-h-screen bg-slate-900 text-white relative theme-studio${lightMode ? ' theme-light' : ''}`}>
      {/* Background pattern */}
      <div className="bg-pattern"></div>
      
      {/* City background at bottom */}
      <div className="city-bg"></div>
      
      {/* Line-art ornaments in the page margins. Drawn rather than set in emoji
          so they read as part of the design and render identically everywhere.
          Each section gets its own motif set and its own vertical offsets, so
          scrolling never runs through empty background and no two tabs look
          alike. Purely decorative, so hidden from AT. */}
      <div className="ornaments" aria-hidden="true">
        {(ORNAMENTS[activeSection] ?? []).map((o, n) => (
          <div
            key={n}
            className="sticker"
            style={{
          top: o.top,
          [o.side]: o.inset,
          width: o.size ?? 90,
          height: o.size ?? 90,
          // Baked into the inline transform rather than a class, so each piece
          // sits at its own angle. The float keyframes re-apply their own
          // rotate on top, which is why this is a starting tilt, not a fix.
          rotate: `${o.rot ?? 0}deg`,
          animationDelay: `${n * 0.7}s`,
          animationDuration: `${7 + (n % 4)}s`,
        }}
          >
            {o.art}
          </div>
        ))}
      </div>

      {/* Boot intro: types one line, then hands off to the page */}
      {introState !== 'done' && (
        <div
          className={`intro-overlay ${introState === 'leaving' ? 'intro-leaving' : ''}`}
          role="presentation"
        >
          {introState !== 'pending' && (
            <div className="intro-line">
              <span>{INTRO_TEXT.slice(0, typedCount)}</span>
              <span className="intro-caret" aria-hidden="true" />
            </div>
          )}
        </div>
      )}

      {/* Custom cursor */}
      <div
        ref={cursorRef}
        aria-hidden="true"
        className={`custom-cursor ${isHovering ? 'hover' : ''}`}
      />

      {/* Navigation */}
      <nav className="fixed top-0 left-0 w-full bg-slate-900/80 backdrop-blur-md z-50 border-b border-slate-700">
        <div className="max-w-6xl mx-auto flex justify-between items-center px-5 md:px-8 py-2">
          {/* The K goes home, letting a paper crane fly off on the way. */}
          <a
            href="/"
            aria-label="Krrisha Patel, home"
            className="fancy-k"
            onClick={(e) => {
              if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
              e.preventDefault();
              const id = Date.now();
              setCranes((c) => [...c.slice(-4), id]);
              goToSection('about');
              closeMenu();
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
          >
            <span className={`k-letter${cranes.length ? " k-pop" : ""}`} key={cranes[cranes.length - 1] ?? 0}>K</span>
            {cranes.map((id) => (
              <span
                key={id}
                className="k-crane"
                aria-hidden="true"
                onAnimationEnd={(e) => {
                  if (e.animationName === 'k-crane-fly') setCranes((c) => c.filter((x) => x !== id));
                }}
              >
                <svg viewBox="0 0 240 160">
                  <path className="k-wing" d="M100 102 L72 20 L132 100 Z" />
                  <path d="M90 106 L38 46 L28 58 L42 54 L102 100 Z" />
                  <path d="M138 100 L212 44 L150 108 Z" />
                  <path d="M84 106 L120 90 L156 106 L120 124 Z" />
                  <path className="k-wing k-wing-2" d="M112 98 L150 14 L140 100 Z" />
                </svg>
              </span>
            ))}
          </a>
          
          {/* Desktop Menu — mapped over SECTIONS rather than six near-identical
              blocks, so a section can't end up in one menu and not the other. */}
          <div className="hidden md:flex space-x-5 lg:space-x-8">
            {SECTIONS.map((name) => (
              <a
                key={name}
                {...navLink(name)}
                className={`nav-link ${activeSection === name ? 'active' : ''}`}
              >
                {name.toUpperCase()}
              </a>
            ))}
            <button
              type="button"
              onClick={toggleTheme}
              className="theme-toggle"
              aria-label={lightMode ? 'Switch to dark theme' : 'Switch to light theme'}
              title={lightMode ? 'dark' : 'light'}
            >
              <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
                <circle cx="10" cy="10" r="7.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
                <path d="M10 2.75a7.25 7.25 0 0 1 0 14.5z" fill="currentColor" />
              </svg>
            </button>
          </div>

          {/* Mobile Menu Button */}
          <div className="md:hidden flex items-center gap-1">
          <button
              type="button"
              onClick={toggleTheme}
              className="theme-toggle theme-toggle-mobile"
              aria-label={lightMode ? 'Switch to dark theme' : 'Switch to light theme'}
              title={lightMode ? 'dark' : 'light'}
            >
              <svg viewBox="0 0 20 20" width="16" height="16" aria-hidden="true">
                <circle cx="10" cy="10" r="7.25" fill="none" stroke="currentColor" strokeWidth="1.5" />
                <path d="M10 2.75a7.25 7.25 0 0 1 0 14.5z" fill="currentColor" />
              </svg>
            </button>
          <button
            onClick={toggleMenu}
            className="md:hidden nav-link text-xl px-3 py-2 -mr-3"
            aria-expanded={isMenuOpen}
            aria-label={isMenuOpen ? 'Close menu' : 'Open menu'}
          >
            MENU
          </button>
          </div>
        </div>

        {/* Mobile Menu */}
        {isMenuOpen && (
          <div className="md:hidden absolute top-full left-0 w-full bg-slate-900/95 backdrop-blur-md border-t border-slate-700">
            <div className="px-8 py-6 space-y-4">
              {SECTIONS.map((name) => {
                const link = navLink(name);
                return (
                  <a
                    key={name}
                    {...link}
                    // Same handler as the desktop nav, plus closing the menu. A
                    // modifier-click opens a new tab and leaves this one alone,
                    // so the menu is only dismissed when the click was handled
                    // here.
                    onClick={(e) => {
                      link.onClick(e);
                      if (e.defaultPrevented) closeMenu();
                    }}
                    className="block w-full text-left text-lg hover:text-blue-400 nav-link"
                  >
                    {name.toUpperCase()}
                  </a>
                );
              })}
            </div>
          </div>
        )}
      </nav>

      {/* Main Content */}
              <main className="pt-32 md:pt-48 pb-32 md:pb-24">
        {/* About Section (studio mockup) */}
        {activeSection === 'about' && (
          <div className="max-w-6xl mx-auto px-5 md:px-8">
            <div className="studio-hero">
              <div>
                <h1 className="studio-name">
                  krrisha <em>patel</em>
                  <span className="studio-hand studio-hi"><span className="rotating-word" data-words="dreamer,doer,innovator"></span></span>
                </h1>
                <p className="studio-lede mt-8">
                  <strong>cs, finance &amp; stats @ upenn m&amp;t</strong>, focused on <strong>ai, ml, systems, healthcare, and markets</strong>.
                  i like building things people actually use, fixing them until they&apos;re right, and knowing why they work. off the screen:{' '}
                  <button type="button" className="hobby hobby-origami" onClick={() => goTo('sketchbook', 'start')}>origami engineering</button>,{' '}
                  <button type="button" className="hobby hobby-paint" onClick={() => goTo('sketchbook', 'start')}>oil painting</button>,{' '}
                  <span className="hobby-hl">tennis</span>, swimming, reading.
                </p>
              </div>
              <button
                type="button"
                className="studio-flip hidden md:block"
                onClick={(e) => { lift(e.currentTarget); setCardFlipped((f) => !f); }}
                aria-pressed={cardFlipped}
                aria-label={cardFlipped ? 'Flip back to my photo' : 'Flip my photo over'}
              >
                <span className={`studio-flip-inner ${cardFlipped ? 'is-flipped' : ''}`}>
                  <figure className="studio-print studio-flip-face">
                    <picture className="contents">
                      <source srcSet="/headshot.webp" type="image/webp" />
                      <img src="/headshot.jpeg" alt="Krrisha Patel" width={240} height={290} style={{ aspectRatio: '4 / 5' }} />
                    </picture>
                    <figcaption>flip me <span aria-hidden="true">↻</span></figcaption>
                  </figure>
                  <span className="studio-print studio-flip-face studio-card-back" aria-hidden={!cardFlipped}>
                    <span className="studio-card-frame">
                      <span className="studio-card-top"><span>no. 001</span><span>☾ night owl</span></span>
                      <span className="studio-card-name">krrisha patel</span>
                      <span className="studio-card-type">painter · folder · builder</span>
                      <span className="studio-card-stats">
                        <span><b>fun fact</b>born with blue-green eyes</span>
                        <span><b>special move</b>incubating</span>
                        <span><b>superpower</b>art brain, engineer hands</span>
                        <span><b>runs on</b>chai &amp; bollywood</span>
                      </span>
                    </span>
                  </span>
                </span>
              </button>
            </div>

            <button
              onClick={() => {
                const element = document.getElementById('artworks-heading');
                if (element) {
                  window.scrollTo({ top: element.offsetTop - 100, behavior: 'smooth' });
                }
              }}
              tabIndex={-1}
              className={`scroll-cue ${showScrollCue ? 'is-shown' : ''}`}
              aria-label="Scroll to artworks"
            >
              ↓
            </button>

            <div className="studio-notes">
              <div>
                <h3 className="studio-hand">currently obsessed with</h3>
                <p>
                  how things work underneath. lately it&apos;s the math inside language models: how it holds a real conversation, and how to make it run fast on your own device. the more i learn about how models think, the more curious i get about how our own minds learn, remember, and change, and how to make technology feel just as human.
                </p>
              </div>
              <div>
                <h3 className="studio-hand">what i&apos;m up to</h3>
                <p>
                  learning by building first: getting something rough working, then reading the source until i know why it works. my favorite was an llm engine i wrote from scratch and debugged layer by layer. these days i&apos;m trying to understand myself the same way: saying yes more often, asking better questions, and reading about why i do what i do.
                </p>
              </div>
            </div>

            <div id="sketchbook" className="studio-wall-head">
              <h3 id="artworks-heading">from my sketchbook</h3>
              <span className="studio-hand text-2xl">some of my latest artworks</span>
              <span className="studio-crane hidden md:flex">
                <FoldingCrane hold={introState !== 'done'} />
              </span>
            </div>
            <div className="studio-wall">
              {ARTWORKS.map(({ id, file, title, label, medium, note }, i) => (
                <figure
                  key={id}
                  ref={(el) => {
                    artworkRefs.current[id] = el;
                  }}
                  role="button"
                  tabIndex={0}
                  aria-expanded={selectedArtwork === id}
                  aria-label={selectedArtwork === id ? 'Shrink artwork' : 'Enlarge artwork'}
                  onClick={() => {
                    if (flippedArt === id) { lift(artworkRefs.current[id]); setFlippedArt(null); }
                    else setSelectedArtwork(selectedArtwork === id ? null : id);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedArtwork(selectedArtwork === id ? null : id);
                    }
                  }}
                  className={`studio-print ${selectedArtwork === id ? 'is-open' : ''} ${flippedArt === id ? 'is-turned' : ''} ${artFace === id ? 'show-back' : ''}`}
                  style={{ ['--tilt' as string]: `${[-2.5, 1.8, -1.2, 2.6][i]}deg` }}
                >
                  <span className="art-turn">
                    <span className="art-front">
                      <picture className="contents">
                        <source srcSet={`/${file}.webp`} type="image/webp" />
                        <img src={`/${file}.jpg`} alt={title} loading="lazy" decoding="async" width={300} height={375} />
                      </picture>
                    </span>
                    <span className="art-back" aria-hidden={flippedArt !== id}>
                      <span className="art-back-title">{title}</span>
                      <span className="art-back-medium">{medium}</span>
                      <span className="art-back-note">{note}</span>
                    </span>
                  </span>
                  <figcaption>
                    <button
                      type="button"
                      tabIndex={-1}
                      className="art-flip-btn"
                      aria-label={flippedArt === id ? 'Show the artwork' : 'Read about this artwork'}
                      onClick={(e) => {
                        e.stopPropagation();
                        lift(artworkRefs.current[id]);
                        setFlippedArt(flippedArt === id ? null : id);
                      }}
                    >
                      {label} <span aria-hidden="true">↻</span>
                    </button>
                  </figcaption>
                </figure>
              ))}
            </div>

          </div>
        )}

        {/* Work Section */}
        {activeSection === 'work' && (
          <div className="section-scope section-scope-work max-w-6xl mx-auto px-5 md:px-8">
            <header className="section-head">
              <h1 className="section-heading section-head-title text-5xl">WORK</h1>
              <p className="body-text section-head-sub">professional experience & leadership</p>
            </header>
            
            {/* Work Tabs */}
            <div className="work-tabs">
              <button 
                onClick={() => setActiveWorkTab('tech')}
                className={`work-tab ${activeWorkTab === 'tech' ? 'active' : ''}`}
              >
                Tech
              </button>
              <button 
                onClick={() => setActiveWorkTab('finance')}
                className={`work-tab ${activeWorkTab === 'finance' ? 'active' : ''}`}
              >
                Finance
              </button>
              <button 
                onClick={() => setActiveWorkTab('school')}
                className={`work-tab ${activeWorkTab === 'school' ? 'active' : ''}`}
              >
                School
              </button>
            </div>

            {/* Tech Tab */}
            {activeWorkTab === 'tech' && (
              <div className="space-y-8">
                <div className="interactive-card p-6" onClick={() => setSelectedWork('aws')}>
                  <div className="flex justify-between items-start mb-3">
                    <h3 className="section-heading text-2xl org-title"><img className="org-logo" src="/logos/aws.png" alt="" width={22} height={22} loading="lazy" />Amazon Web Services</h3>
                    <span className="text-sm text-slate-400 bg-orange-900/50 px-3 py-1 rounded-full">Jun 2026 - Aug 2026</span>
                  </div>
                  <p className="role-line body-text text-sm mb-3">Software Developer Intern</p>
                  <p className="body-text mb-3">
                    a malware scanner for the files vendors upload to AWS&apos;s data center procurement tool, 70K+ payloads, so every quote
                    and contract is checked before anyone opens it. trimming unused AWS SDK modules and shading dependencies took the deploy artifact from 287MB to 159MB. also cut 90-min queue backlogs and raised throughput 4x.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <span className="px-2 py-1 bg-orange-900/50 text-orange-300 text-xs rounded">Java</span>
                    <span className="px-2 py-1 bg-blue-900/50 text-blue-300 text-xs rounded">TypeScript</span>
                    <span className="px-2 py-1 bg-purple-900/50 text-purple-300 text-xs rounded">AWS CDK</span>
                    <span className="px-2 py-1 bg-green-900/50 text-green-300 text-xs rounded">Lambda</span>
                    <span className="px-2 py-1 bg-pink-900/50 text-pink-300 text-xs rounded">Fargate</span>
                  </div>
                  <div className="card-more" aria-hidden="true">→</div>
                </div>

                <div className="interactive-card p-6" onClick={() => setSelectedWork('very-good-ventures')}>
                  <div className="flex justify-between items-start mb-3">
                    <h3 className="section-heading text-2xl org-title"><img className="org-logo on-dark" src="/logos/vgv.png" alt="" width={22} height={22} loading="lazy" />Very Good Ventures</h3>
                    <span className="text-sm text-slate-400 bg-blue-900/50 px-3 py-1 rounded-full">May 2025 - Aug 2025</span>
                  </div>
                  <p className="role-line body-text text-sm mb-3">Software Engineering Intern</p>
                  <p className="body-text mb-3">
                    a race strategy assistant for NASCAR analysts: an LLM reads live race state and suggests calls, which cut
                    decision time by 30% in replays. also reworked the Flutter sync modules and cut sync latency 35% (120ms).
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <span className="px-2 py-1 bg-blue-900/50 text-blue-300 text-xs rounded">Python</span>
                    <span className="px-2 py-1 bg-purple-900/50 text-purple-300 text-xs rounded">LLMs</span>
                    <span className="px-2 py-1 bg-green-900/50 text-green-300 text-xs rounded">Flutter</span>
                    <span className="px-2 py-1 bg-pink-900/50 text-pink-300 text-xs rounded">GCP Pub/Sub</span>
                  </div>
                  <div className="card-more" aria-hidden="true">→</div>
                </div>

                <div className="interactive-card p-6" onClick={() => setSelectedWork('aha')}>
                  <div className="flex justify-between items-start mb-3">
                    <h3 className="section-heading text-2xl org-title"><img className="org-logo" src="/logos/aha.png" alt="" width={22} height={22} loading="lazy" />Advanced Health Academy</h3>
                    <span className="text-sm text-slate-400 bg-purple-900/50 px-3 py-1 rounded-full">Nov 2024 - Dec 2024</span>
                  </div>
                  <p className="role-line body-text text-sm mb-3">Software Engineering Intern</p>
                  <p className="body-text mb-3">
                    an LLM that reads a blood report, explains what it means and flagged out-of-range results with 98.4% accuracy. the Node.js and Lambda
                    API behind it takes 40% more load than what it replaced.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <span className="px-2 py-1 bg-purple-900/50 text-purple-300 text-xs rounded">Node.js</span>
                    <span className="px-2 py-1 bg-pink-900/50 text-pink-300 text-xs rounded">LLMs</span>
                    <span className="px-2 py-1 bg-blue-900/50 text-blue-300 text-xs rounded">AWS Lambda</span>
                  </div>
                  <div className="card-more" aria-hidden="true">→</div>
                </div>

                <div className="interactive-card p-6" onClick={() => setSelectedWork('jane-street')}>
                  <div className="flex justify-between items-start mb-3">
                    <h3 className="section-heading text-2xl org-title"><img className="org-logo" src="/logos/janestreet.svg" alt="" width={22} height={22} loading="lazy" />Jane Street Capital</h3>
                    <span className="text-sm text-slate-400 bg-blue-900/50 px-3 py-1 rounded-full">Jun 2024 - Aug 2024</span>
                  </div>
                  <p className="role-line body-text text-sm mb-3">Academy of Math and Programming</p>
                  <p className="body-text mb-3">
                    built a market-making algorithm for a 6-hour trading challenge, rewrote most of it mid-run when the market broke an assumption, and finished top 10 of 80+ ($9M+ simulated P&amp;L).
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <span className="px-2 py-1 bg-blue-900/50 text-blue-300 text-xs rounded">Algorithm Design</span>
                    <span className="px-2 py-1 bg-purple-900/50 text-purple-300 text-xs rounded">Game Theory</span>
                    <span className="px-2 py-1 bg-green-900/50 text-green-300 text-xs rounded">Quantitative Trading</span>
                  </div>
                  <div className="card-more" aria-hidden="true">→</div>
                </div>

                <div className="interactive-card p-6" onClick={() => setSelectedWork('ipmd')}>
                  <div className="flex justify-between items-start mb-3">
                    <h3 className="section-heading text-2xl org-title"><img className="org-logo" src="/logos/ipmd.png" alt="" width={22} height={22} loading="lazy" />IPMD Inc.</h3>
                    <span className="text-sm text-slate-400 bg-pink-900/50 px-3 py-1 rounded-full">Jun 2021 - Jun 2024</span>
                  </div>
                  <p className="role-line body-text text-sm mb-3">AI and Machine Learning Developer Intern</p>
                  <p className="body-text mb-3">
                    facial and emotion recognition for a telemedicine platform, so a doctor on a video call gets some signal
                    about how the patient is actually doing. recognition accuracy went from 68% to 88%, and the PyTorch/TensorFlow pipeline takes 20% less time to train.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <span className="px-2 py-1 bg-pink-900/50 text-pink-300 text-xs rounded">AI/ML</span>
                    <span className="px-2 py-1 bg-green-900/50 text-green-300 text-xs rounded">Computer Vision</span>
                    <span className="px-2 py-1 bg-blue-900/50 text-blue-300 text-xs rounded">PyTorch</span>
                    <span className="px-2 py-1 bg-purple-900/50 text-purple-300 text-xs rounded">Telemedicine</span>
                  </div>
                  <div className="card-more" aria-hidden="true">→</div>
                </div>

                <div className="interactive-card p-6" onClick={() => setSelectedWork('prosthetix')}>
                  <div className="flex justify-between items-start mb-3">
                    <h3 className="section-heading text-2xl org-title"><span className="org-logo org-mono" aria-hidden="true">P</span>ProsthetiX</h3>
                    <span className="text-sm text-slate-400 bg-amber-900/50 px-3 py-1 rounded-full">Feb 2023 - Jun 2024</span>
                  </div>
                  <p className="role-line body-text text-sm mb-3">Lead Researcher, Design and Developer</p>
                  <p className="body-text mb-3">
                    myoelectric prosthetics on Arduino and Raspberry Pi Pico, built around the constraint that they had to be
                    cheap enough to actually reach someone. half the production cost, 20% better mobility in clinical simulations.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <span className="px-2 py-1 bg-amber-900/50 text-amber-300 text-xs rounded">Arduino</span>
                    <span className="px-2 py-1 bg-blue-900/50 text-blue-300 text-xs rounded">Raspberry Pi</span>
                    <span className="px-2 py-1 bg-green-900/50 text-green-300 text-xs rounded">MATLAB</span>
                    <span className="px-2 py-1 bg-pink-900/50 text-pink-300 text-xs rounded">3D Printing</span>
                  </div>
                  <div className="card-more" aria-hidden="true">→</div>
                </div>
              </div>
            )}

            {/* Finance Tab */}
            {activeWorkTab === 'finance' && (
              <div className="space-y-8">
                <div className="interactive-card p-6" onClick={() => setSelectedWork('phelps-forward')}>
                  <div className="flex justify-between items-start mb-3">
                    <h3 className="section-heading text-2xl org-title"><img className="org-logo on-dark" src="/logos/phelps.png" alt="" width={22} height={22} loading="lazy" />Phelps Forward</h3>
                    <span className="text-sm text-slate-400 bg-teal-900/50 px-3 py-1 rounded-full">Jan 2025 - Present</span>
                  </div>
                  <p className="role-line body-text text-sm mb-3">Program Scholar and Summer Investing Program</p>
                  <p className="body-text mb-3">
                    a three-year leadership and career program for women in financial services. the summer piece is nine
                    weeks on financial modeling and analysis.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <span className="px-2 py-1 bg-teal-900/50 text-teal-300 text-xs rounded">Financial Modeling</span>
                    <span className="px-2 py-1 bg-blue-900/50 text-blue-300 text-xs rounded">DCF Analysis</span>
                    <span className="px-2 py-1 bg-purple-900/50 text-purple-300 text-xs rounded">LBO Models</span>
                    <span className="px-2 py-1 bg-pink-900/50 text-pink-300 text-xs rounded">Merger Analysis</span>
                  </div>
                  <div className="card-more" aria-hidden="true">→</div>
                </div>

                <div className="interactive-card p-6" onClick={() => setSelectedWork('richmond-quant')}>
                  <div className="flex justify-between items-start mb-3">
                    <h3 className="section-heading text-2xl org-title"><img className="org-logo on-dark" src="/logos/rqa.png" alt="" width={22} height={22} loading="lazy" />Richmond Quantitative Advisors</h3>
                    <span className="text-sm text-slate-400 bg-blue-900/50 px-3 py-1 rounded-full">Jun 2025 - Aug 2025</span>
                  </div>
                  <p className="role-line body-text text-sm mb-3">Quantitative Research Intern</p>
                  <p className="body-text mb-3">
                    a reinforcement learning trading system across asset classes, on 1M+ data points. backtested alpha
                    strategies on global equities and ETFs, and the AI signal filters moved the Sharpe ratio 18% over baseline.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <span className="px-2 py-1 bg-blue-900/50 text-blue-300 text-xs rounded">Reinforcement Learning</span>
                    <span className="px-2 py-1 bg-green-900/50 text-green-300 text-xs rounded">Python</span>
                    <span className="px-2 py-1 bg-purple-900/50 text-purple-300 text-xs rounded">SQL</span>
                    <span className="px-2 py-1 bg-pink-900/50 text-pink-300 text-xs rounded">Snowflake</span>
                  </div>
                  <div className="card-more" aria-hidden="true">→</div>
                </div>

                <div className="interactive-card p-6" onClick={() => setSelectedWork('goahead-ventures')}>
                  <div className="flex justify-between items-start mb-3">
                    <h3 className="section-heading text-2xl org-title"><img className="org-logo" src="/logos/goahead.png" alt="" width={22} height={22} loading="lazy" />GoAhead Ventures</h3>
                    <span className="text-sm text-slate-400 bg-green-900/50 px-3 py-1 rounded-full">Sep 2024 - Dec 2024</span>
                  </div>
                  <p className="role-line body-text text-sm mb-3">Venture Capital Analyst</p>
                  <p className="body-text mb-3">
                    sourcing for a $180M fund: 50+ startups evaluated, 300+ founder conversations, and outreach that brought
                    applications up 20%. ran diligence on 15+ companies across a $175M portfolio.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <span className="px-2 py-1 bg-green-900/50 text-green-300 text-xs rounded">Due Diligence</span>
                    <span className="px-2 py-1 bg-blue-900/50 text-blue-300 text-xs rounded">Investment Analysis</span>
                    <span className="px-2 py-1 bg-purple-900/50 text-purple-300 text-xs rounded">Portfolio Management</span>
                    <span className="px-2 py-1 bg-pink-900/50 text-pink-300 text-xs rounded">Financial Modeling</span>
                  </div>
                  <div className="card-more" aria-hidden="true">→</div>
                </div>
              </div>
            )}

            {/* School Tab */}
            {activeWorkTab === 'school' && (
              <div className="space-y-8">
                <div className="interactive-card p-6">
                  <div className="flex justify-between items-start mb-3">
                    <h3 className="section-heading text-2xl org-title"><img className="org-logo" src="/logos/cbc.png" alt="" width={22} height={22} loading="lazy" />Claude Builder Club @ Penn</h3>
                    <span className="text-sm text-slate-400 bg-orange-900/50 px-3 py-1 rounded-full">Sep 2026 - Present</span>
                  </div>
                  <p className="role-line body-text text-sm mb-3">Exec Board, Events Lead</p>
                  <p className="body-text mb-3">
                    i run the events: our kickoff, our annual hackathon, and workshops on building your first agent and job hunting with Claude.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <span className="px-2 py-1 bg-orange-900/50 text-orange-300 text-xs rounded">AI</span>
                    <span className="px-2 py-1 bg-blue-900/50 text-blue-300 text-xs rounded">Hackathons</span>
                    <span className="px-2 py-1 bg-purple-900/50 text-purple-300 text-xs rounded">Event Planning</span>
                  </div>
                </div>

                <div className="interactive-card p-6">
                  <div className="flex justify-between items-start mb-3">
                    <h3 className="section-heading text-2xl org-title"><img className="org-logo" src="/logos/givc.png" alt="" width={22} height={22} loading="lazy" />Girls Into VC Penn Chapter</h3>
                    <span className="text-sm text-slate-400 bg-purple-900/50 px-3 py-1 rounded-full">Jan 2025 - Present</span>
                  </div>
                  <p className="role-line body-text text-sm mb-3">Co-Founder</p>
                  <p className="body-text mb-3">
                    co-founded Penn's first chapter. we run the networking events, the mentorship pairings, and the workshops
                    for women trying to get into venture.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <span className="px-2 py-1 bg-purple-900/50 text-purple-300 text-xs rounded">Venture Capital</span>
                    <span className="px-2 py-1 bg-pink-900/50 text-pink-300 text-xs rounded">Women in Tech</span>
                    <span className="px-2 py-1 bg-blue-900/50 text-blue-300 text-xs rounded">Leadership</span>
                  </div>
                </div>

                <div className="interactive-card p-6">
                  <div className="flex justify-between items-start mb-3">
                    <h3 className="section-heading text-2xl org-title"><img className="org-logo" src="/logos/wuhc.png" alt="" width={22} height={22} loading="lazy" />Wharton Undergraduate Healthcare Club</h3>
                    <span className="text-sm text-slate-400 bg-green-900/50 px-3 py-1 rounded-full">Sep 2024 - Present</span>
                  </div>
                  <p className="role-line body-text text-sm mb-3">Incubator Team</p>
                  <p className="body-text mb-3">
                    on the incubator team, which mostly means sitting with students while their healthcare idea is still vague
                    and finding someone in the industry who'll take the call.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <span className="px-2 py-1 bg-green-900/50 text-green-300 text-xs rounded">Healthcare</span>
                    <span className="px-2 py-1 bg-blue-900/50 text-blue-300 text-xs rounded">Startups</span>
                    <span className="px-2 py-1 bg-purple-900/50 text-purple-300 text-xs rounded">Incubator</span>
                  </div>
                </div>

                <div className="interactive-card p-6">
                  <div className="flex justify-between items-start mb-3">
                    <h3 className="section-heading text-2xl org-title"><img className="org-logo on-dark" src="/logos/wuec.png" alt="" width={22} height={22} loading="lazy" />Wharton Undergraduate Entrepreneurship Club</h3>
                    <span className="text-sm text-slate-400 bg-yellow-900/50 px-3 py-1 rounded-full">Sep 2024 - Present</span>
                  </div>
                  <p className="role-line body-text text-sm mb-3">Pitch Team</p>
                  <p className="body-text mb-3">
                    on the pitch team: running the competitions, and coaching founders through the gap between having an idea
                    and being able to say it out loud in five minutes.
                  </p>
                  <div className="flex flex-wrap gap-2">
                    <span className="px-2 py-1 bg-yellow-900/50 text-yellow-300 text-xs rounded">Entrepreneurship</span>
                    <span className="px-2 py-1 bg-blue-900/50 text-blue-300 text-xs rounded">Pitch Competitions</span>
                    <span className="px-2 py-1 bg-green-900/50 text-green-300 text-xs rounded">Mentoring</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* Ventures Section */}
        {activeSection === 'ventures' && (
          <div className="section-scope section-scope-ventures max-w-6xl mx-auto px-5 md:px-8">
            <header className="section-head">
              <h1 className="section-heading section-head-title text-5xl">VENTURES</h1>
              <p className="body-text section-head-sub">orgs i founded &amp; ran</p>
            </header>

            <div className="space-y-8">
              {/* Passion4Med */}
              <article className="venture-card">
                <header className="venture-head">
                  <div className="venture-head-main">
                    <h3 className="section-heading text-2xl org-title"><img className="org-logo" src="/logos/p4m.png" alt="" width={22} height={22} loading="lazy" />Passion4Med</h3>
                    <p className="body-text text-slate-300 mt-2">Founder &amp; CEO</p>
                  </div>
                  <span className="text-sm text-slate-400 bg-pink-900/50 px-3 py-1 rounded-full whitespace-nowrap">6 years</span>
                </header>

                <p className="body-text text-lg venture-lede">
                  a global community connecting students interested in healthcare with the
                  professionals, resources, and mentorship most of them have no way to reach.
                </p>

                <div className="venture-grid">
                  <aside className="venture-rail">
  <div className="venture-stats">
                    <div className="venture-stat">
                      <div className="venture-stat-num">4,500+</div>
                      <div className="venture-stat-label">members</div>
                    </div>
                    <div className="venture-stat">
                      <div className="venture-stat-num">200+</div>
                      <div className="venture-stat-label">resources</div>
                    </div>
                    <div className="venture-stat">
                      <div className="venture-stat-num">50+</div>
                      <div className="venture-stat-label">events</div>
                    </div>
                    <div className="venture-stat">
                      <div className="venture-stat-num">50,000+</div>
                      <div className="venture-stat-label">reached</div>
                    </div>
                  </div>
                  </aside>

                  <div className="venture-col">
  <div className="body-text venture-body">
                    <p>
                      It started in 2019 as a Discord server, because my middle school was small and
                      almost nobody there was interested in medicine. Then it took off during COVID. Within weeks hundreds of strangers
                      across several continents had joined, all asking the same question: how do you
                      actually get into healthcare? The information exists, but it moves through people.
                      If you know a doctor, you know what a competitive application looks like and how to
                      ask for a shadowing placement. If you don&apos;t, you are guessing.
                    </p>
                    <p>
                      So I built what I had needed. I ran the calendar, asked students what they were
                      stuck on, and turned the answers into workshops on the unglamorous mechanics:
                      how to email a doctor asking to shadow, how to fit a hospital volunteer CV on one
                      page, how to read a lab report. One of our first mock interview sessions ran out of
                      my bedroom at midnight while I was still sending reminders and finishing slides.
                    </p>
                    <p>
                      It grew into eight student-run departments: Research, Content, Podcast,
                      Blogging, Project Management, Resource Creation, Engagement, and HR. The
                      students running them decided what Passion4Med became. The Research team
                      published papers bimonthly. Engagement ran virtual shadowing sessions. We built
                      200+ resources spanning medical school, nursing, biotech, and biomedical
                      engineering, partnered with 15+ healthcare organizations, and paired students
                      one-on-one with professionals by shared interest.
                    </p>
                    <p>
                      Running it turned out to be the actual job. At its peak I was managing 85+ interns
                      and volunteers across time zones, which meant writing role descriptions, building
                      onboarding, and learning that a volunteer team falls apart quietly when nobody
                      feels ownership of anything.
                    </p>
                    <p>
                      One student had nearly given up on healthcare because the only path
                      she knew about was becoming a doctor. Through mentorship she ended up connected
                      to a biomedical engineer working on prosthetics. A first-generation student learned
                      her background was a perspective the field was short on.
                      The message I keep coming back to was from a high schooler who said a template we
                      shared was what finally made her confident enough to email a doctor.
                    </p>
                  </div>
                  </div>
                </div>

                <footer className="venture-lesson">
                  <div className="venture-lesson-label">what I took from it</div>
                  <p>
                    Reach is the easiest metric to grow and the easiest one to overvalue. Nothing
                    we shipped worked unless a student asked for it first, and the 50+ in
                    one-on-one mentorship got more out of it than everyone else combined.
                  </p>
                  {/* Same treatment as the repo link at the foot of a project card:
                      hairline rule, small blue text, bare URL. Inside the lesson
                      footer rather than after it, because that block carries the
                      card's rounded bottom corners. */}
                  <div className="venture-links">
                    <button
                      type="button"
                      onClick={() => setSelectedWork('p4m-case')}
                      className="text-blue-300 hover:text-blue-200 text-sm"
                    >
                      how i ran it →
                    </button>
                    <a
                      href="https://linktr.ee/Passion4Med"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-300 hover:text-blue-200 text-sm"
                    >
                      linktree ↗
                    </a>
                    <a
                      href="https://passion4medoffical.wixsite.com/website"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-300 hover:text-blue-200 text-sm"
                    >
                      website ↗
                    </a>
                  </div>
                </footer>
              </article>

              {/* MetaHealth */}
              <article className="venture-card">
                <header className="venture-head">
                  <div className="venture-head-main">
                    <h3 className="section-heading text-2xl org-title"><img className="org-logo" src="/logos/metahealth.png" alt="" width={22} height={22} loading="lazy" />MetaHealth</h3>
                    <p className="body-text text-slate-300 mt-2">Founder &amp; CEO</p>
                  </div>
                  <span className="text-sm text-slate-400 bg-indigo-900/50 px-3 py-1 rounded-full whitespace-nowrap">2+ years</span>
                </header>

                <p className="body-text text-lg venture-lede">
                  cooking and nutrition workshops built to rebuild people&apos;s relationship with
                  food, without restriction or calorie counting.
                </p>

                <div className="venture-grid">
                  <aside className="venture-rail">
  <div className="venture-stats">
                    <div className="venture-stat">
                      <div className="venture-stat-num">60+</div>
                      <div className="venture-stat-label">participants</div>
                    </div>
                    <div className="venture-stat">
                      <div className="venture-stat-num">20+</div>
                      <div className="venture-stat-label">workshops</div>
                    </div>
                    <div className="venture-stat">
                      <div className="venture-stat-num">2,000+</div>
                      <div className="venture-stat-label">followers</div>
                    </div>
                    <div className="venture-stat">
                      <div className="venture-stat-num">25%</div>
                      <div className="venture-stat-label">engagement lift</div>
                    </div>
                  </div>
                  </aside>

                  <div className="venture-col">
  <div className="body-text venture-body">
                    <p>
                      &ldquo;Did you see how lean her muscles are?&rdquo; a teammate whispered once,
                      watching another girl on our tennis team stretch before a match. Underneath the
                      trophies, I had been noticing for a while how constant self-comparison was wearing
                      down people I cared about. One of my closest teammates was struggling with an eating
                      disorder, and I didn&apos;t know how to help beyond being there.
                    </p>
                    <p>
                      Around the same time I joined Harvard&apos;s STRIPED Initiative, working with
                      researchers, lawyers, and activists studying how diet pills and supplements get
                      marketed to teenagers. Seeing how directly that marketing connects to eating
                      disorders and body image, while watching my teammate live it, is what pushed me
                      to start MetaHealth.
                    </p>
                    <p>
                      I built it around workshops that had nothing to do with restriction: balanced
                      eating, cooking, and the psychology behind body image. 60+ people came through the
                      program across 20+ sessions, and the group was more varied than I expected:
                      aspiring chefs, psychology students, and people who mostly wanted somewhere to
                      talk. A debate about how much seasoning is too much turned into an hour on culture
                      and family food traditions, and that kept happening. Food was the entry point.
                      The conversation underneath it was the real work.
                    </p>
                  </div>
                  </div>
                </div>

                <footer className="venture-lesson">
                  <div className="venture-lesson-label">what I took from it</div>
                  <p>
                    Information alone changes nothing. People came back because the room felt safe.
                    In health tech, trust has to come first.
                  </p>
                  <div className="venture-links">
                    <button
                      type="button"
                      onClick={() => setSelectedWork('metahealth-case')}
                      className="text-blue-300 hover:text-blue-200 text-sm"
                    >
                      how i ran it →
                    </button>
                    <a
                      href="https://linktr.ee/meta.health"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-blue-300 hover:text-blue-200 text-sm"
                    >
                      linktree ↗
                    </a>
                  </div>
                </footer>
              </article>
            </div>
          </div>
        )}

        {/* Projects Section */}
        {activeSection === 'projects' && (
          <div className="section-scope section-scope-projects max-w-6xl mx-auto px-5 md:px-8">
            <header className="section-head">
              <h1 id="projects-heading" className="section-heading section-head-title text-5xl">PROJECTS</h1>
              <p className="body-text section-head-sub">things i&apos;ve built</p>
            </header>
            
            {/* Jump links. Inline rather than a fixed side rail: the widened
                content column leaves no room beside it, and the rail never
                appeared on mobile at all. Uses .work-tabs so the gap and the
                spacing down to the first card match the Work section's. */}
            <div className="work-tabs">
              <button
                onClick={() => {
                  const element = document.getElementById('projects-heading');
                  if (element) {
                    window.scrollTo({ top: element.offsetTop - 100, behavior: 'smooth' });
                  }
                }}
                className="work-tab"
              >
                Projects
              </button>
              <button
                onClick={() => {
                  const element = document.getElementById('awards-heading');
                  if (element) {
                    window.scrollTo({ top: element.offsetTop - 100, behavior: 'smooth' });
                  }
                }}
                className="work-tab"
              >
                Awards
              </button>
              <button
                onClick={() => {
                  const element = document.getElementById('skills-heading');
                  if (element) {
                    window.scrollTo({ top: element.offsetTop - 100, behavior: 'smooth' });
                  }
                }}
                className="work-tab"
              >
                Skills
              </button>
            </div>

                <div className="space-y-8">
              <div className="interactive-card p-6 has-thumb" onClick={() => setSelectedProject('plumb')}>
                <video className="project-thumb thumb-video" poster="/projects/thumbs/plumb.webp" data-src="/projects/plumb/demo.mp4" muted loop playsInline preload="none" role="img" aria-label="plumb answering a question, above a table of four planted bugs and the exact layer where the harness caught each one" width={720} height={450} />
                <div className="flex justify-between items-start mb-3">
                  <h3 className="section-heading text-2xl">Plumb</h3>
                </div>
                <p className="body-text mb-3">
                  an AI engine i built from scratch in Rust, using hand-written GPU kernels. it runs Qwen2.5 at about 61 tokens a second on an M4, matching llama.cpp. all 219 steps are checked against PyTorch, which caught a real RMSNorm bug with 14x PyTorch&apos;s error.
                </p>
                <div className="flex flex-wrap gap-2">
                  <span className="px-2 py-1 bg-blue-900/50 text-blue-300 text-xs rounded">Rust</span>
                  <span className="px-2 py-1 bg-purple-900/50 text-purple-300 text-xs rounded">Metal</span>
                  <span className="px-2 py-1 bg-green-900/50 text-green-300 text-xs rounded">PyTorch</span>
                  <span className="px-2 py-1 bg-pink-900/50 text-pink-300 text-xs rounded">LLMs</span>
                </div>
                <div className="card-more" aria-hidden="true">→</div>
              </div>

              <div className="interactive-card p-6 has-thumb" onClick={() => setSelectedProject('arraydiff')}>
                <video className="project-thumb thumb-video" poster="/projects/thumbs/arraydiff.webp" data-src="/projects/arraydiff/demo.mp4#t=1" muted loop playsInline preload="none" role="img" aria-label="arraydiff terminal output showing tan disagreeing with itself across memory layouts" width={720} height={450} />
                <div className="flex justify-between items-start mb-3">
                  <h3 className="section-heading text-2xl">ArrayDiff</h3>
                </div>
                <p className="body-text mb-3">
                  a tool that finds math bugs in PyTorch, JAX and MLX, using differential testing: the same numbers stored a different way should give the same answer. it led to 7 bug reports. PyTorch triaged 3 as silent-correctness bugs, and MLX fixed 1.
                </p>
                <div className="flex flex-wrap gap-2">
                  <span className="px-2 py-1 bg-blue-900/50 text-blue-300 text-xs rounded">Python</span>
                  <span className="px-2 py-1 bg-purple-900/50 text-purple-300 text-xs rounded">NumPy</span>
                  <span className="px-2 py-1 bg-green-900/50 text-green-300 text-xs rounded">PyTorch</span>
                  <span className="px-2 py-1 bg-pink-900/50 text-pink-300 text-xs rounded">JAX</span>
                  <span className="px-2 py-1 bg-blue-900/50 text-blue-300 text-xs rounded">MLX</span>
                </div>
                <div className="card-more" aria-hidden="true">→</div>
              </div>

              <div className="interactive-card p-6 has-thumb" onClick={() => setSelectedProject('undoclaw')}>
                <video className="project-thumb thumb-video" poster="/projects/thumbs/undoclaw.webp" data-src="/projects/undoclaw/demo.mp4#t=1" muted loop playsInline preload="none" role="img" aria-label="a chat where UndoClaw deletes a drafts folder and one undo brings every file back" width={720} height={450} />
                <div className="flex justify-between items-start mb-3">
                  <h3 className="section-heading text-2xl">UndoClaw</h3>
                </div>
                <p className="body-text mb-3">
                  an AI assistant like OpenClaw, but you can undo what it does to your files. you text it, and it works inside a sandbox, takes a snapshot before every change, and asks first once it has read something from outside. all 34 test attacks worked with protections off, and none with them on.
                </p>
                <div className="flex flex-wrap gap-2">
                  <span className="px-2 py-1 bg-blue-900/50 text-blue-300 text-xs rounded">Go</span>
                  <span className="px-2 py-1 bg-purple-900/50 text-purple-300 text-xs rounded">AI Agents</span>
                  <span className="px-2 py-1 bg-green-900/50 text-green-300 text-xs rounded">Sandboxing</span>
                  <span className="px-2 py-1 bg-pink-900/50 text-pink-300 text-xs rounded">MCP</span>
                </div>
                <div className="card-more" aria-hidden="true">→</div>
              </div>

              <div className="interactive-card p-6 has-thumb" onClick={() => setSelectedProject('exchange-simulator')}>
                <img className="project-thumb" src="/projects/thumbs/exchange-simulator.webp" data-anim="/projects/demos/exchange-demo.webp" alt="exchange simulator dashboard" loading="lazy" decoding="async" width={720} height={450} />
                <div className="flex justify-between items-start mb-3">
                  <h3 className="section-heading text-2xl">Exchange Simulator</h3>
                </div>
                <p className="body-text mb-3">
                  a mini stock exchange with a C++ matching engine and RL trading agents, tested on a full day of real Nasdaq orders. it handled 23.8M events at about 14M a second, and picked the same order as Nasdaq in all 679,389 trades checked. you can trade against the bots.
                </p>
                <div className="flex flex-wrap gap-2">
                  <span className="px-2 py-1 bg-blue-900/50 text-blue-300 text-xs rounded">C++</span>
                  <span className="px-2 py-1 bg-purple-900/50 text-purple-300 text-xs rounded">pybind11</span>
                  <span className="px-2 py-1 bg-green-900/50 text-green-300 text-xs rounded">Gymnasium</span>
                  <span className="px-2 py-1 bg-orange-900/50 text-orange-300 text-xs rounded">React</span>
                </div>
                <div className="card-more" aria-hidden="true">→</div>
              </div>

              <div className="interactive-card p-6 has-thumb" onClick={() => setSelectedProject('oil-paint-mixer')}>
                <video className="project-thumb thumb-video" poster="/projects/thumbs/oil-paint-mixer.webp" data-src="/projects/oil-paint-mixer/card.mp4" muted loop playsInline preload="none" role="img" aria-label="the starry night being painted stroke by stroke" width={720} height={450} />
                <div className="flex justify-between items-start mb-3">
                  <h3 className="section-heading text-2xl">Oil Paint Mixer</h3>
                </div>
                <p className="body-text mb-3">
                  a tool that tells you how to mix any painting&apos;s colors from the oil paints you own, using the physics of how paint absorbs light. then you can watch it paint the picture stroke by stroke. across 60 museum paintings, the result is typically a 96% color match.
                </p>
                <div className="flex flex-wrap gap-2">
                  <span className="px-2 py-1 bg-blue-900/50 text-blue-300 text-xs rounded">JavaScript</span>
                  <span className="px-2 py-1 bg-purple-900/50 text-purple-300 text-xs rounded">Color Science</span>
                  <span className="px-2 py-1 bg-green-900/50 text-green-300 text-xs rounded">Computer Graphics</span>
                </div>
                <div className="card-more" aria-hidden="true">→</div>
              </div>

              {SHOW_HIDDEN_PROJECTS && (
              <div className="interactive-card p-6 has-thumb" onClick={() => setSelectedProject('music-finder')}>
                <img className="project-thumb" src="/projects/thumbs/music-finder.webp" alt="song stuck in my head naming a song from a hummed tune" loading="lazy" decoding="async" width={720} height={450} />
                <div className="flex justify-between items-start mb-3">
                  <h3 className="section-heading text-2xl">Song Stuck in My Head</h3>
                </div>
                <p className="body-text mb-3">
                  a song finder for the one stuck in your head. hum it in any key and it compares your tune with about 21,000 songs, right in your browser. or type a line, even if you have a word wrong.
                </p>
                <div className="flex flex-wrap gap-2">
                  <span className="px-2 py-1 bg-blue-900/50 text-blue-300 text-xs rounded">JavaScript</span>
                  <span className="px-2 py-1 bg-purple-900/50 text-purple-300 text-xs rounded">Audio Processing</span>
                  <span className="px-2 py-1 bg-green-900/50 text-green-300 text-xs rounded">Web Audio API</span>
                </div>
                <div className="card-more" aria-hidden="true">→</div>
              </div>
              )}

              {SHOW_HIDDEN_PROJECTS && (
              <div className="interactive-card p-6 has-thumb" onClick={() => setSelectedProject('open-source')}>
                <img className="project-thumb" style={{ objectFit: 'contain', objectPosition: 'center', background: '#1d1916' }} src="/projects/thumbs/supervisor-diff.webp" alt="diff of an open source fix" loading="lazy" decoding="async" width={720} height={450} />
                <div className="flex justify-between items-start mb-3">
                  <h3 className="section-heading text-2xl">Open Source Contributions</h3>
                </div>
                <p className="body-text mb-3">
                  bug reports and fixes for tools other developers use: a merged docs fix in OpenTelemetry Python, a bug report MLX fixed, and open pull requests in Supervisor for a text-decoding crash and missing real-time signals.
                </p>
                <div className="flex flex-wrap gap-2">
                  <span className="px-2 py-1 bg-blue-900/50 text-blue-300 text-xs rounded">Python</span>
                  <span className="px-2 py-1 bg-purple-900/50 text-purple-300 text-xs rounded">Supervisor</span>
                  <span className="px-2 py-1 bg-green-900/50 text-green-300 text-xs rounded">OpenTelemetry</span>
                </div>
                <div className="card-more" aria-hidden="true">→</div>
              </div>
              )}

              <div className="interactive-card p-6 has-thumb" onClick={() => setSelectedProject('pgx-record')}>
                <video className="project-thumb thumb-video" poster="/projects/thumbs/pgx-record.webp" data-src="/projects/pgx-record/demo.mp4#t=1" muted loop playsInline preload="none" role="img" aria-label="terminal output of GeneMeds" width={720} height={450} />
                <div className="flex justify-between items-start mb-3">
                  <h3 className="section-heading text-2xl">GeneMeds</h3>
                </div>
                <p className="body-text mb-3">
                  a tool that shows what your DNA says about your medications, using PharmCAT and CPIC guidelines. if it can&apos;t read a gene, it says so instead of guessing, because missing data isn&apos;t the same as no risk. 460 tests back it up. research use only.
                </p>
                <div className="flex flex-wrap gap-2">
                  <span className="px-2 py-1 bg-blue-900/50 text-blue-300 text-xs rounded">Python</span>
                  <span className="px-2 py-1 bg-purple-900/50 text-purple-300 text-xs rounded">SQLite</span>
                  <span className="px-2 py-1 bg-green-900/50 text-green-300 text-xs rounded">PharmCAT</span>
                  <span className="px-2 py-1 bg-pink-900/50 text-pink-300 text-xs rounded">Bioinformatics</span>
                </div>
                <div className="card-more" aria-hidden="true">→</div>
              </div>

              {SHOW_HIDDEN_PROJECTS && (
              <div className="interactive-card p-6 has-thumb" onClick={() => setSelectedProject('doctoapi')}>
                <video className="project-thumb thumb-video" poster="/projects/thumbs/doc-to-api.webp" data-src="/projects/doc-to-api/demo.mp4" muted loop playsInline preload="none" role="img" aria-label="a pdf turned into an inferred schema" width={720} height={450} />
                <div className="flex justify-between items-start mb-3">
                  <h3 className="section-heading text-2xl">Doc to API</h3>
                </div>
                <p className="body-text mb-3">
                  a service that turns any document into a typed REST API, using an LLM to work out the schema from one sample. upload a PDF, a scan or a photo, and skip the hand-written templates and regex that break the second a layout changes.
                </p>
                <div className="flex flex-wrap gap-2">
                  <span className="px-2 py-1 bg-blue-900/50 text-blue-300 text-xs rounded">Python</span>
                  <span className="px-2 py-1 bg-purple-900/50 text-purple-300 text-xs rounded">FastAPI</span>
                  <span className="px-2 py-1 bg-green-900/50 text-green-300 text-xs rounded">LLMs</span>
                </div>
                <div className="card-more" aria-hidden="true">→</div>
              </div>
              )}

              <div className="interactive-card p-6 has-thumb" onClick={() => setSelectedProject('excel-diff')}>
                <video className="project-thumb thumb-video" poster="/projects/thumbs/excel-diff.webp" data-src="/projects/excel-diff/demo.mp4" muted loop playsInline preload="none" role="img" aria-label="two workbooks compared side by side" width={720} height={450} />
                <div className="flex justify-between items-start mb-3">
                  <h3 className="section-heading text-2xl">Excel Workbook Diff</h3>
                </div>
                <p className="body-text mb-3">
                  a browser tool that compares two Excel workbooks cell by cell, made for tax preparers checking this year against last year. it hides changes too small to matter, then checks the filed PDF return against the workbook, sign flips and all.
                </p>
                <div className="flex flex-wrap gap-2">
                  <span className="px-2 py-1 bg-blue-900/50 text-blue-300 text-xs rounded">React</span>
                  <span className="px-2 py-1 bg-purple-900/50 text-purple-300 text-xs rounded">TypeScript</span>
                  <span className="px-2 py-1 bg-green-900/50 text-green-300 text-xs rounded">SpreadJS</span>
                </div>
                <div className="card-more" aria-hidden="true">→</div>
              </div>

              <div className="interactive-card p-6 has-thumb" onClick={() => setSelectedProject('llm-optimizer')}>
                <video className="project-thumb thumb-video" poster="/projects/thumbs/llm-optimizer.webp" data-src="/projects/llm-optimizer/demo.mp4#t=1" muted loop playsInline preload="none" role="img" aria-label="model size and latency results" width={720} height={450} />
                <div className="flex justify-between items-start mb-3">
                  <h3 className="section-heading text-2xl">LLM Runtime Optimizer</h3>
                </div>
                <p className="body-text mb-3">
                  a tool that shrinks AI models with int8 quantization, then measures the real speed and accuracy cost. DistilBERT got 48% smaller but ran slower at 128 tokens. DistilGPT-2 took 63% less time per token (11 → 4 ms), with 27% worse perplexity.
                </p>
                <div className="flex flex-wrap gap-2">
                  <span className="px-2 py-1 bg-blue-900/50 text-blue-300 text-xs rounded">Python</span>
                  <span className="px-2 py-1 bg-purple-900/50 text-purple-300 text-xs rounded">PyTorch</span>
                  <span className="px-2 py-1 bg-green-900/50 text-green-300 text-xs rounded">ONNX Runtime</span>
                </div>
                <div className="card-more" aria-hidden="true">→</div>
              </div>

              <div className="interactive-card p-6 has-thumb" onClick={() => setSelectedProject('blobby')}>
                <video className="project-thumb thumb-video" poster="/projects/thumbs/blobby.webp" data-src="/projects/blobby/demo.mp4" style={{ objectFit: 'contain', objectPosition: 'center', background: 'transparent' }} muted loop playsInline preload="none" role="img" aria-label="blobby the jelly blob on a mac desktop" width={720} height={450} />
                <div className="flex justify-between items-start mb-3">
                  <h3 className="section-heading text-2xl">Blobby</h3>
                </div>
                <p className="body-text mb-3">
                  a jelly blob on my Mac that closes my distractions. i tell it what i&apos;m working on, and it checks each app and tab, warns me, then walks over and closes the off-task one. it earns a bow, a flower, a grad cap and a crown as the hours add up.
                </p>
                <div className="flex flex-wrap gap-2">
                  <span className="px-2 py-1 bg-blue-900/50 text-blue-300 text-xs rounded">Swift</span>
                  <span className="px-2 py-1 bg-purple-900/50 text-purple-300 text-xs rounded">SwiftUI</span>
                  <span className="px-2 py-1 bg-green-900/50 text-green-300 text-xs rounded">macOS</span>
                  <span className="px-2 py-1 bg-pink-900/50 text-pink-300 text-xs rounded">AppleScript</span>
                </div>
                <div className="card-more" aria-hidden="true">→</div>
              </div>

              {SHOW_HIDDEN_PROJECTS && (<>
              <div className="interactive-card p-6 has-thumb" onClick={() => setSelectedProject('medical-llm')}>
                <video className="project-thumb thumb-video" poster="/projects/thumbs/ragchat.webp" data-src="/projects/ragchat/demo.mp4" muted loop playsInline preload="none" role="img" aria-label="ragchat answering with a page citation" width={720} height={450} />
                <div className="flex justify-between items-start mb-3">
                  <h3 className="section-heading text-2xl">Ragchat</h3>
                </div>
                <p className="body-text mb-3">
                  a chatbot that answers questions about your PDFs and cites its sources, using RAG and a local LLM. Ollama runs the model and ChromaDB stores the text, so your documents never leave your machine.
                </p>
                <div className="flex flex-wrap gap-2">
                  <span className="px-2 py-1 bg-blue-900/50 text-blue-300 text-xs rounded">Python</span>
                  <span className="px-2 py-1 bg-purple-900/50 text-purple-300 text-xs rounded">FastAPI</span>
                  <span className="px-2 py-1 bg-green-900/50 text-green-300 text-xs rounded">ChromaDB</span>
                  <span className="px-2 py-1 bg-pink-900/50 text-pink-300 text-xs rounded">Ollama</span>
                </div>
                <div className="card-more" aria-hidden="true">→</div>
              </div>

              <div className="interactive-card p-6 has-thumb" onClick={() => setSelectedProject('equity-forecaster')}>
                <img className="project-thumb" style={{ objectFit: 'contain', objectPosition: 'center', background: '#fff' }} src="/projects/thumbs/blockhouse-impact.webp" alt="slippage against order size chart" loading="lazy" decoding="async" width={720} height={450} />
                <div className="flex justify-between items-start mb-3">
                  <h3 className="section-heading text-2xl">Order Book Market Impact</h3>
                </div>
                <p className="body-text mb-3">
                  a model of how much a big order moves a stock&apos;s price, using real order book snapshots for three stocks. a power law fit two of them far better than a straight line (R² of 0.85 vs about 0.4), and i set up the math for splitting a large order across a trading day.
                </p>
                <div className="flex flex-wrap gap-2">
                  <span className="px-2 py-1 bg-blue-900/50 text-blue-300 text-xs rounded">Python</span>
                  <span className="px-2 py-1 bg-purple-900/50 text-purple-300 text-xs rounded">pandas</span>
                  <span className="px-2 py-1 bg-green-900/50 text-green-300 text-xs rounded">SciPy</span>
                  <span className="px-2 py-1 bg-pink-900/50 text-pink-300 text-xs rounded">Matplotlib</span>
                </div>
                <div className="card-more" aria-hidden="true">→</div>
              </div>

              <div className="interactive-card p-6 has-thumb" onClick={() => setSelectedProject('healthcare-analytics')}>
                <video className="project-thumb thumb-video" poster="/projects/thumbs/heart-disease.webp" data-src="/projects/heart/demo.mp4" muted loop playsInline preload="none" role="img" aria-label="roc curve and feature importance" width={720} height={450} />
                <div className="flex justify-between items-start mb-3">
                  <h3 className="section-heading text-2xl">Heart Disease AI Platform</h3>
                </div>
                <p className="body-text mb-3">
                  a heart disease risk model that explains each score, using an ML ensemble with SHAP and LIME. it&apos;s built on 899 patients from four hospitals and reaches about 82% accuracy. the raw files needed their own parser because they aren&apos;t even csv.
                </p>
                <div className="flex flex-wrap gap-2">
                  <span className="px-2 py-1 bg-blue-900/50 text-blue-300 text-xs rounded">Python</span>
                  <span className="px-2 py-1 bg-purple-900/50 text-purple-300 text-xs rounded">scikit-learn</span>
                  <span className="px-2 py-1 bg-green-900/50 text-green-300 text-xs rounded">SHAP</span>
                  <span className="px-2 py-1 bg-pink-900/50 text-pink-300 text-xs rounded">LIME</span>
                </div>
                <div className="card-more" aria-hidden="true">→</div>
              </div>
              </>)}

              {SHOW_HIDDEN_PROJECTS && (
              <div className="interactive-card p-6 has-thumb" onClick={() => setSelectedProject('trading-bot')}>
                <img className="project-thumb" src="/projects/thumbs/imc-prosperity.webp" alt="backtest chart from imc prosperity" loading="lazy" decoding="async" width={720} height={450} />
                <div className="flex justify-between items-start mb-3">
                  <h3 className="section-heading text-2xl">IMC Prosperity 2026</h3>
                </div>
                <p className="body-text mb-3">
                  trading bots for the IMC Prosperity 2026 challenge, using market-making strategies tuned round by round on the competition data. a test suite checks every bot against the upload rules before it goes in.
                </p>
                <div className="flex flex-wrap gap-2">
                  <span className="px-2 py-1 bg-blue-900/50 text-blue-300 text-xs rounded">Python</span>
                  <span className="px-2 py-1 bg-purple-900/50 text-purple-300 text-xs rounded">pytest</span>
                  <span className="px-2 py-1 bg-green-900/50 text-green-300 text-xs rounded">Backtesting</span>
                </div>
                <div className="card-more" aria-hidden="true">→</div>
              </div>
              )}

              <div className="interactive-card p-6 has-thumb" onClick={() => setSelectedProject('grow')}>
                <video className="project-thumb thumb-video" poster="/projects/thumbs/grow.webp" data-src="/projects/grow/demo.mp4" muted loop playsInline preload="none" role="img" aria-label="grow student dashboard with upcoming events" width={720} height={450} />
                <div className="flex justify-between items-start mb-3">
                  <h3 className="section-heading text-2xl">Grow – J.P. Morgan Code for Good</h3>
                </div>
                <p className="body-text mb-3">
                  a platform for International Girls Academy, made at J.P. Morgan&apos;s Code for Good. students, parents, volunteers and staff each get their own dashboard. i built the student dashboard, events page and sign-up flow.
                </p>
                <div className="flex flex-wrap gap-2">
                  <span className="px-2 py-1 bg-blue-900/50 text-blue-300 text-xs rounded">React</span>
                  <span className="px-2 py-1 bg-purple-900/50 text-purple-300 text-xs rounded">Spring Boot</span>
                  <span className="px-2 py-1 bg-green-900/50 text-green-300 text-xs rounded">PostgreSQL</span>
                  <span className="px-2 py-1 bg-pink-900/50 text-pink-300 text-xs rounded">Firebase</span>
                </div>
                <div className="card-more" aria-hidden="true">→</div>
              </div>

            </div>

            {/* Awards Section */}
            <div className="mt-24">
              <h3 id="awards-heading" className="section-heading text-2xl mb-8 text-center">awards &amp; recognition</h3>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="interactive-card p-6">
                  <h4 className="font-semibold text-lg mb-3 text-slate-200">academic</h4>
                  <div className="detail-list detail-list-static text-sm">
                    <div className="detail-row detail-amber">
                      <p>FS-ISAC Women in Cybersecurity Scholarship ($10,000)</p>
                    </div>
                    <div className="detail-row detail-amber">
                      <p>National Videogame Museum Women in Tech Scholarship ($5,000)</p>
                    </div>
                    <div className="detail-row detail-amber">
                      <p>Association for the Advancement of Medical Instrumentation Foundation Michael J Miller Scholarship ($3,000)</p>
                    </div>
                    <div className="detail-row detail-amber">
                      <p>American Academy of Pediatrics Youth Achievement Award</p>
                    </div>
                    <div className="detail-row detail-amber">
                      <p>1st Place - KISS Institute for Practical Robotics National Robotics Competition</p>
                    </div>
                    <div className="detail-row detail-amber">
                      <p>Silver Medal - RWJBarnabas STEM Showcase</p>
                    </div>
                    <div className="detail-row detail-amber">
                      <p>3rd Place - National Science League Biology</p>
                    </div>
                    <div className="detail-row detail-amber">
                      <p>3rd Place - National Science League Physics</p>
                    </div>
                    <div className="detail-row detail-amber">
                      <p>2nd Place - Andrushkiw NJ State Math Competition</p>
                    </div>
                  </div>
                </div>
                
                <div className="interactive-card p-6">
                  <h4 className="font-semibold text-lg mb-3 text-slate-200">research &amp; writing</h4>
                  <div className="detail-list detail-list-static text-sm">
                    <div className="detail-row detail-blue poster-row">
                      <p>Co-authored poster, &quot;A Systematic Review of Implementing the Race-Free Equations for Estimating Glomerular Filtration Rate,&quot; accepted at the Inaugural Anti-Racism in MedEd Symposium <span className="poster-see" role="button" tabIndex={0} onClick={() => setSelectedProject('egfr-poster')} onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setSelectedProject('egfr-poster'); } }}>see poster →</span><img className="poster-peek" src="/research/egfr-poster-thumb.webp" alt="" aria-hidden="true" width={720} height={514} loading="lazy" decoding="async" /></p>
                    </div>
                    <div className="detail-row detail-blue">
                      <p>Co-authored "The Future Is STEM" Book (#1 Release)</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Technical Skills */}
            <div className="mt-24">
              <h3 id="skills-heading" className="section-heading text-2xl mb-8 text-center">technical skills</h3>
              <div className="interactive-card p-6">
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
                  <div>
                    <h4 className="font-semibold text-lg mb-3 text-slate-200">languages</h4>
                    <div className="flex flex-wrap gap-2 skill-tone skill-ochre">
                      <span className="px-3 py-1 bg-blue-900/50 text-blue-300 text-sm rounded-full">Python</span>
                      <span className="px-3 py-1 bg-purple-900/50 text-purple-300 text-sm rounded-full">Java</span>
                      <span className="px-3 py-1 bg-green-900/50 text-green-300 text-sm rounded-full">C/C++</span>
                      <span className="px-3 py-1 bg-pink-900/50 text-pink-300 text-sm rounded-full">JavaScript</span>
                      <span className="px-3 py-1 bg-orange-900/50 text-orange-300 text-sm rounded-full">TypeScript</span>
                      <span className="px-3 py-1 bg-indigo-900/50 text-indigo-300 text-sm rounded-full">SQL</span>
                      <span className="px-3 py-1 bg-teal-900/50 text-teal-300 text-sm rounded-full">Bash</span>
                      <span className="px-3 py-1 bg-red-900/50 text-red-300 text-sm rounded-full">Go</span>
                      <span className="px-3 py-1 bg-yellow-900/50 text-yellow-300 text-sm rounded-full">HTML</span>
                      <span className="px-3 py-1 bg-cyan-900/50 text-cyan-300 text-sm rounded-full">CSS</span>
                      <span className="px-3 py-1 bg-lime-900/50 text-lime-300 text-sm rounded-full">Rust</span>
                      <span className="px-3 py-1 bg-rose-900/50 text-rose-300 text-sm rounded-full">Swift</span>
                    </div>
                  </div>
                  <div>
                    <h4 className="font-semibold text-lg mb-3 text-slate-200">frameworks &amp; tools</h4>
                    <div className="flex flex-wrap gap-2 skill-tone skill-leaf">
                      <span className="px-3 py-1 bg-blue-900/50 text-blue-300 text-sm rounded-full">React</span>
                      <span className="px-3 py-1 bg-purple-900/50 text-purple-300 text-sm rounded-full">Node.js</span>
                      <span className="px-3 py-1 bg-blue-900/50 text-blue-300 text-sm rounded-full">Linux</span>
                      <span className="px-3 py-1 bg-green-900/50 text-green-300 text-sm rounded-full">Docker</span>
                      <span className="px-3 py-1 bg-pink-900/50 text-pink-300 text-sm rounded-full">Kubernetes</span>
                      <span className="px-3 py-1 bg-orange-900/50 text-orange-300 text-sm rounded-full">Terraform</span>
                      <span className="px-3 py-1 bg-red-900/50 text-red-300 text-sm rounded-full">Flask</span>
                      <span className="px-3 py-1 bg-cyan-900/50 text-cyan-300 text-sm rounded-full">Express.js</span>
                      <span className="px-3 py-1 bg-lime-900/50 text-lime-300 text-sm rounded-full">Spring Boot</span>
                      <span className="px-3 py-1 bg-rose-900/50 text-rose-300 text-sm rounded-full">FastAPI</span>
                      <span className="px-3 py-1 bg-violet-900/50 text-violet-300 text-sm rounded-full">Next.js</span>
                      <span className="px-3 py-1 bg-sky-900/50 text-sky-300 text-sm rounded-full">Flutter</span>
                      <span className="px-3 py-1 bg-purple-900/50 text-purple-300 text-sm rounded-full">pybind11</span>
                      <span className="px-3 py-1 bg-green-900/50 text-green-300 text-sm rounded-full">Metal</span>
                    </div>
                  </div>
                  <div>
                    <h4 className="font-semibold text-lg mb-3 text-slate-200">databases &amp; storage</h4>
                    <div className="flex flex-wrap gap-2 skill-tone skill-clay">
                      <span className="px-3 py-1 bg-blue-900/50 text-blue-300 text-sm rounded-full">MongoDB</span>
                      <span className="px-3 py-1 bg-purple-900/50 text-purple-300 text-sm rounded-full">PostgreSQL</span>
                      <span className="px-3 py-1 bg-pink-900/50 text-pink-300 text-sm rounded-full">Redis</span>
                      <span className="px-3 py-1 bg-indigo-900/50 text-indigo-300 text-sm rounded-full">Firebase</span>
                      <span className="px-3 py-1 bg-cyan-900/50 text-cyan-300 text-sm rounded-full">Snowflake</span>
                      <span className="px-3 py-1 bg-rose-900/50 text-rose-300 text-sm rounded-full">S3</span>
                      <span className="px-3 py-1 bg-pink-900/50 text-pink-300 text-sm rounded-full">SQLite</span>
                    </div>
                  </div>
                  <div className="lg:col-span-3 lg:flex lg:justify-center">
                    <div className="lg:grid lg:grid-cols-[2fr_1fr] lg:gap-8 lg:w-full">
                      <div>
                        <h4 className="font-semibold text-lg mb-3 text-slate-200">data science &amp; ML</h4>
                        <div className="flex flex-wrap gap-2 skill-tone skill-sand">
                          <span className="px-3 py-1 bg-blue-900/50 text-blue-300 text-sm rounded-full">NumPy</span>
                          <span className="px-3 py-1 bg-purple-900/50 text-purple-300 text-sm rounded-full">Pandas</span>
                          <span className="px-3 py-1 bg-green-900/50 text-green-300 text-sm rounded-full">Hugging Face</span>
                          <span className="px-3 py-1 bg-pink-900/50 text-pink-300 text-sm rounded-full">PyTorch</span>
                          <span className="px-3 py-1 bg-orange-900/50 text-orange-300 text-sm rounded-full">TensorFlow</span>
                          <span className="px-3 py-1 bg-indigo-900/50 text-indigo-300 text-sm rounded-full">Scikit-learn</span>
                          <span className="px-3 py-1 bg-teal-900/50 text-teal-300 text-sm rounded-full">Matplotlib</span>
                          <span className="px-3 py-1 bg-lime-900/50 text-lime-300 text-sm rounded-full">OpenAI API</span>
                          <span className="px-3 py-1 bg-rose-900/50 text-rose-300 text-sm rounded-full">LangChain</span>
                          <span className="px-3 py-1 bg-purple-900/50 text-purple-300 text-sm rounded-full">ONNX Runtime</span>
                          <span className="px-3 py-1 bg-green-900/50 text-green-300 text-sm rounded-full">Ollama</span>
                          <span className="px-3 py-1 bg-pink-900/50 text-pink-300 text-sm rounded-full">Gymnasium</span>
                        </div>
                      </div>
                      <div>
                        <h4 className="font-semibold text-lg mb-3 text-slate-200">cloud &amp; concepts</h4>
                        <div className="flex flex-wrap gap-2 skill-tone skill-sage">
                          <span className="px-3 py-1 bg-blue-900/50 text-blue-300 text-sm rounded-full">AWS</span>
                          <span className="px-3 py-1 bg-green-900/50 text-green-300 text-sm rounded-full">GCP Pub/Sub</span>
                          <span className="px-3 py-1 bg-indigo-900/50 text-indigo-300 text-sm rounded-full">CI/CD</span>
                          <span className="px-3 py-1 bg-teal-900/50 text-teal-300 text-sm rounded-full">WebSockets</span>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
                </div>
          </div>
        )}

        {/* Blog Section */}
        {activeSection === 'blog' && (
          <div className="section-scope section-scope-blog max-w-6xl mx-auto px-5 md:px-8">
            <header className="section-head">
              <h1 className="section-heading section-head-title text-5xl">BLOG</h1>
              <p className="body-text section-head-sub">random thoughts &amp; insights</p>
              <Subscribe />
            </header>
            
            {/* Blog Modal */}
            {selectedBlog && (
              <div
                className="modal-scrim fixed inset-0 bg-black/65 backdrop-blur-sm z-[9999] flex items-center justify-center p-4"
                {...closeOnBackdrop(() => setSelectedBlog(null))}
              >
                <div
                  className="modal-panel rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto p-5 md:p-8 relative"
                  role="dialog"
                  aria-modal="true"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button 
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedBlog(null);
                    }}
                    className="modal-close"
                  aria-label="Close"
                  >
                    ✕
                  </button>
                  
                  
                  
                  {selectedBlog === 'picky-eater' && (
                    <div>
                      <h2 className="section-heading text-3xl mb-4">am i a picky eater?</h2>
                      <div className="text-sm text-slate-400 mb-6">October 3, 2026 • 6 min read</div>
                      <div className="body-text leading-relaxed space-y-4">
                        <p>i can&apos;t tell you if i&apos;m a picky eater.</p>
                        <p>some days i&apos;m the easiest person in the world. put anything in front of me and i&apos;ll finish it. i&apos;ve eaten things i couldn&apos;t pronounce and things i didn&apos;t know the name of. by that logic, i am the least picky person you know.</p>
                        <p>and then someone hands me a menu, and suddenly i have strong feelings about everything on it. not that. not today. hmm, maybe, but what&apos;s the other option? i&apos;ll say &quot;i don&apos;t care, you pick,&quot; and the second you do, some part of me reacts before i&apos;ve even had a thought. so which one is it? the girl who eats anything or the girl who vetoes everything? i&apos;ve gone back and forth on this my whole life, and the more i think about it, the less i&apos;m sure it&apos;s about food.</p>
                        <p>because i do this with myself, constantly. am i an introvert or do i just like certain people? am i indecisive or do i just care too much about getting it right? do i actually want this, or do i want to want it? i don&apos;t have clean answers. i have reactions, and i&apos;m figuring out what they mean in real time, usually out loud, usually with someone waiting for me to pick.</p>
                        <p>turns out not knowing your own preferences is extremely normal. in 1977, richard nisbett and timothy wilson set up a table in a store with four pairs of nylon stockings in a row and asked shoppers which pair was best. all four pairs were identical. people still picked, and they chose the pair on the far right almost four times as often as the far left. when asked why, they talked about the knit and the quality. nobody mentioned where it sat on the table, and when researchers asked directly, almost everyone said position had nothing to do with it. they had a real preference, and they had no idea where it came from.</p>
                        <p>so maybe that&apos;s what&apos;s happening at the menu. my preferences are real. they&apos;re just running somewhere i can&apos;t see, and i only find out what they are when something lands wrong.</p>
                        <p>but some of the hiding is on purpose. for a long time, the people who confused me most were the ones who agreed with everything. i&apos;d share an opinion and they&apos;d nod. i&apos;d share the opposite and they&apos;d nod again. i liked them, and they were always kind, but i could never tell what they actually thought, and i wanted to know.</p>
                        <p>then i got to penn and understood them a lot better, because i started doing it too. new student orientation was a week of meeting hundreds of people at once. what&apos;s your name? where are you from? what&apos;s your major? i must have answered those three questions a thousand times, everyone trying to find their people as fast as possible. then came coffee chats with upperclassmen for clubs, which were mostly about networking, and they taught me something i hadn&apos;t fully noticed before: how much of college, and probably everything after it, runs on people simply liking you. nobody was doing anything wrong. that&apos;s just what happens when everyone is new at the same time. but somewhere in there, being liked started to feel like the goal, and the easiest way to be liked is to agree. so without really deciding to, i started agreeing a little faster. laughing a little sooner. &quot;i don&apos;t care, you pick&quot; stopped being about dinner. it became how i moved through rooms. and i realized most people who do this aren&apos;t being fake at all. they just care a lot about everyone being comfortable, sometimes more than they care about being heard.</p>
                        <p>that&apos;s a nice instinct. it just might be based on a wrong guess. in 2018, erica boothby and her colleagues paired up strangers for five-minute conversations, then asked each person two things: how much did you like your partner, and how much do you think they liked you? almost everyone underestimated how much the other person liked them. they followed real college roommates through their first year and found the same gap, lasting for months. they called it the liking gap. we walk out of every conversation thinking we did worse than we did.</p>
                        <p>so a lot of that agreeing was protecting something that was never at risk. people already liked me more than i thought. and the conversations i remember most are the ones where someone said &quot;hm, i actually see it differently,&quot; and the whole thing got more interesting.</p>
                        <p>i can hear the habit in how i talk. &quot;idk.&quot; &quot;kind of.&quot; &quot;i guess.&quot; &quot;i mean, whatever you want.&quot; i soften every opinion before it lands, so nobody can hold me to it. if i never fully commit to a preference, i can never be wrong about myself.</p>
                        <p>i think hedging is my way of staying unfinished. as long as i don&apos;t pick, i get to be every version of myself at once: the easygoing one, the particular one, the girl who&apos;d love sushi tonight and the girl who&apos;d rather do anything else. picking means letting some of them go. but a person who is everything at once is really hard to know. other people can&apos;t get a grip on her, and honestly, neither can she.</p>
                        <p>the encouraging part is that clarity might come after deciding. in 2002, daniel gilbert and jane ebert ran a photography class at harvard. students printed their two favorite photos and had to give one away. some were told the choice was final. others could swap anytime over the next few days. the ones who could swap ended up liking their photo less. the ones whose choice was locked in grew to love theirs. once there was no way back, their brains got to work making peace with it.</p>
                        <p>i&apos;ve been waiting to know myself before i decide things. it probably works the other way around. every choice is a small sentence about who you are, and you only get to read it once you&apos;ve written it. you decide, and then you find out who you are by how it feels.</p>
                        <p>i&apos;ve done this once already, with something a lot bigger than dinner. i was serious about medicine, serious enough to apply to bs/md programs, the ones that lock in your spot in medical school before you&apos;ve even started college. i loved the work. what i couldn&apos;t picture was the shape of the path: four years of medical school, then the match, an algorithm that decides where you&apos;ll spend the next three to seven years of residency, then often another match for fellowship. some of the most confident, clear-headed people i know are on that path, and it fits them perfectly. it just didn&apos;t fit how i work. i want to choose my own next move, change direction when something new pulls me in, and build the road while i&apos;m walking on it. so i picked the path where i could: building things. making something from nothing means every step is a choice, and every choice is mine. it was the first big decision i made by knowing who i wanted to be instead of what i was supposed to want, and it&apos;s the one i&apos;m surest about.</p>
                        <p>i used to think having a lot of no&apos;s made me difficult. now i think they might be the most &quot;me&quot; thing about me. anyone can like everything. the things you pass on, the songs you skip, the outfits you&apos;d never wear, the ideas that make your face do something in a meeting, are what make your taste yours. a person with no no&apos;s doesn&apos;t have a style. maybe picky is just what it looks like when you finally know what you like.</p>
                        <p>so i&apos;m practicing. when someone asks what i want, i give the first real answer, with no &quot;idk&quot; in front of it. when i don&apos;t agree, i say so, kindly and clearly. i want my yes to actually mean yes.</p>
                        <p>maybe i am picky. most of the time, i already know what i want. now i just say it.</p>
                      </div>
                    </div>
                  )}
                  {selectedBlog === 'start-over' && (
                    <div>
                      <h2 className="section-heading text-3xl mb-4">i don&apos;t update things, i start over</h2>
                      <div className="text-sm text-slate-400 mb-6">December 4, 2026 • 4 min read</div>
                      <div className="body-text leading-relaxed space-y-4">
                        <p>updating is, unfortunately, not a word in my vocabulary. when something i made starts bugging me, i don&apos;t fix the part that bugs me. i open a blank file and rebuild the whole thing. this website, the one you&apos;re reading right now, has been torn down and rebuilt four separate times, each on some random night when i decided the old one was beyond saving. the latest version went up with a commit message that just says &quot;portfolio complete revamp,&quot; which might be the most honest sentence i&apos;ve ever typed.</p>
                        <p>for a long time i assumed this was just impatience. my mom has watched me delete a version of something that worked perfectly fine and asked, very calmly, if something broke. nothing broke. then i found out most people have the opposite problem. in a 2021 study, researchers asked people to fix a little lego structure so a roof could sit safely over a figure. every brick they added cost them money, and the easiest fix was to take one brick away. most people added bricks anyway. across a whole set of puzzles, the pattern held: when we try to make something better, our brains reach for adding, and taking things away barely crosses our minds. apparently i&apos;m wired the other way.</p>
                        <p>which is basically what updating is. a patch on a patch on a patch. and there&apos;s a reason it&apos;s so hard to see past the patches. psychologists call it the einstellung effect: once your brain has a way of doing something, it quietly stops looking for other ways.</p>
                        <p>the part that gets me is a chess study that tracked experts&apos; eyes. the players said they were searching for a better move than the one they already knew. their eyes said otherwise: they kept drifting back to the familiar move, over and over, while they were convinced they were looking elsewhere. origami taught me a version of this when i was eight. once you crease a sheet, you can flatten it all you want, but the paper remembers. the old line is always there, quietly pulling every new fold back toward it. you don&apos;t fix a bad crease. you grab a new square.</p>
                        <p>that&apos;s exactly what happens when i try to update this site. i open the old code and all i can see is the old layout. every idea i have comes out shaped like what&apos;s already there. a blank file is the only way i&apos;ve found to stop staring at the move i already know.</p>
                        <p>the annoying part is that a blank file only works on websites. real life doesn&apos;t come with one. when i mess something up, say the wrong thing, mess up something i prepared for, make a call that looks obviously wrong a week later, my first instinct is the same one i have with code: tear it down and start over. except i can&apos;t. so instead i replay it. what if i&apos;d said it differently. what if i&apos;d known that one thing before i walked in. i would&apos;ve nailed it, obviously.</p>
                        <p>psychologists call this counterfactual thinking, and there&apos;s a study about it i think about constantly. researchers looked at olympic medalists on the podium and found that the bronze medalists looked happier than the silver medalists. silver is objectively better. but the silver medalists were stuck on &quot;i almost won gold,&quot; and the bronze medalists were thinking &quot;i almost got nothing.&quot; same kind of what-if, pointed in opposite directions. most of my what-ifs are the silver medal kind.</p>
                        <p>and the &quot;if only i&apos;d known&quot; ones are rigged from the start. there&apos;s a well studied bias called hindsight bias: once you know how something turned out, your brain quietly rewrites the past so the ending looks like it was obvious all along. in one of the first studies on it, people who were told how a historical conflict ended rated that ending as far more predictable than people who weren&apos;t told. so when i think &quot;i should&apos;ve known,&quot; i&apos;m judging old me with information old me never had. she didn&apos;t bomb because she was careless. she bombed because she was working with what she had.</p>
                        <p>i think that&apos;s actually why i rebuild things so aggressively. a website is one of the few places i get a real redo, so i take it every single time. and even then the blank file isn&apos;t really blank. every version of this site was built by someone who knew exactly what went wrong with the last one. maybe that&apos;s the closest real life gets to starting over. you can&apos;t redo the thing. but you do get to do the next thing as someone who knows more.</p>
                        <p>is it efficient? not always. but every rebuild has been better than the patch i would&apos;ve made, and somehow it&apos;s still the version of me that actually finishes things. so if this site looks completely different the next time you visit, nothing broke. i just had a random night.</p>
                      </div>
                    </div>
                  )}

                  {selectedBlog === 'threading-lady' && (
                    <div>
                      <h2 className="section-heading text-3xl mb-4">everyone tells the threading lady everything</h2>
                      <div className="text-sm text-slate-400 mb-6">November 28, 2026 • 3 min read</div>
                      <div className="body-text leading-relaxed space-y-4">
                        <p>every night my mom gets home from the salon with a hundred stories. she&apos;s barely through the door, keys still in her hand, and it&apos;s already started. someone&apos;s daughter got into medical school. someone&apos;s daughter moved to california and calls every single night. someone&apos;s daughter is getting married in three weeks and still hasn&apos;t picked a caterer. i&apos;ve never met most of these people. i know more about their families than i know about some of my cousins.</p>
                        <p>my mom runs a threading salon. if you&apos;ve never had it done, here&apos;s the setup: you lean back, close your eyes, hold your own skin tight, and someone leans in a few inches from your face with a twisted piece of thread. it stings. your eyes water. and that, apparently, is exactly when people start talking.</p>
                        <p>there&apos;s a reason it works. harvard researchers diana tamir and jason mitchell scanned people&apos;s brains while they talked about themselves versus about other people, and talking about yourself lit up the same reward areas that respond to food and money. then they offered small payments to answer questions about other people instead, and people gave up about a sixth of what they could&apos;ve earned just to keep talking about themselves. being heard is something your brain will literally pay for.</p>
                        <p>then there&apos;s the touch. in a 1984 study, waitresses lightly touched some customers on the hand or shoulder for barely a second while handing back their change. those customers tipped noticeably more, from a touch so quick most of them probably never registered it. careful hands make people trust you before they&apos;ve decided to. threading is ten straight minutes of someone&apos;s hands on your face. eyes closed, so nobody watches you say it. a timer, because the appointment ends whether the conversation does or not. the chair is almost built for confession.</p>
                        <p>but the part i think about most is my mom. her english isn&apos;t perfect, and she&apos;ll be the first to tell you that. when i asked her what the salon taught her, i expected something about running a business. she said communicating. learning to talk to all kinds of people, every single day, without perfect words.</p>
                        <p>and my mom does not do quiet. she talks the whole appointment, about her day, her opinions, and, very often, me. there are women out there who know way more about my life than i&apos;d like, and i&apos;ve never met them. for a while i assumed all that talking was the opposite of listening. then i read about a 1997 study by the psychologist arthur aron. he paired up strangers and had them take turns answering more and more personal questions for 45 minutes. those pairs ended up feeling far closer than pairs who made small talk for the same amount of time. two of his participants supposedly ended up getting married. the closeness came from the trade: you go, then i go. my mom has been running that experiment for years. she gives a little of her life, the woman in the chair gives a little back, and ten minutes later they&apos;re both in it.</p>
                        <p>so the stories go both ways. i come home to stories about other people&apos;s daughters, and somewhere, some girl is hearing a story about me.</p>
                        <p>growing up on a hundred secondhand stories changed how i see strangers. every one of them has a story i&apos;d love to hear, so i try to picture the one they&apos;d tell my mom.</p>
                      </div>
                    </div>
                  )}
                  {selectedBlog === 'night-before' && (
                    <div>
                      <h2 className="section-heading text-3xl mb-4">i like the night before more than the actual thing</h2>
                      <div className="text-sm text-slate-400 mb-6">August 29, 2026 • 4 min read</div>
                      <div className="body-text leading-relaxed space-y-4">
                        <p>my favorite part of anything is the night before it. not the trip, the night before the trip. not the new dessert spot, the night before, when i&apos;ve already read every review, picked my order, picked my backup order, and eaten both twice in my head. i&apos;m a huge night owl, so the night before is basically home turf for me. 1am, lights off, wide awake, walking through a day that hasn&apos;t happened yet.</p>
                        <p>this started way before i had words for it. swim meets were the first version. i swam from elementary all the way through high school, and i honestly couldn&apos;t tell you how most of those races went. what i remember is the night before: bag packed by the door, goggles checked twice, lying in bed replaying the start until i&apos;d already won it a few times. the race itself was over in about a minute. the night before lasted hours, and it was always the better event.</p>
                        <p>turns out my brain is doing exactly what it was built to do. in the 1990s, a neuroscientist named wolfram schultz recorded dopamine neurons in monkeys while they learned that a light meant juice was coming. at first, the neurons fired when the juice arrived. but once the monkeys learned the pattern, the spike moved to the light. by the time the juice actually showed up, the neurons barely reacted. the excitement had already happened. the juice was just confirmation. i&apos;ve never felt so personally seen by a monkey. the light is the confirmation email, and by the time the juice shows up, i&apos;ve already had my moment.</p>
                        <p>the monkey and i aren&apos;t alone. a dutch study followed over a thousand people and found that vacationers were happier than everyone else in the weeks before their trip, and then, once they got home, no happier than the people who never left. other researchers asked people about trips before, during, and after, and found the same shape: glowing in advance, glowing in hindsight, noticeably less impressed while it was actually happening. which is every trip i&apos;ve ever taken. the plan i made in my notes app at midnight is flawless. the actual day has a forty minute line, a sold out flavor, and me, slightly cranky, eating my backup order.</p>
                        <p>my favorite version of this is from 1987. an economist asked people how much they&apos;d pay for a kiss from their favorite movie star, right now, in a few hours, in a day, in three days, in a year. people would pay the most for the kiss three days from now. not right now. they wanted the kiss, but they wanted three days of thinking about it even more. i&apos;d take the three days every time. i&apos;d probably pay extra for them.</p>
                        <p>so here&apos;s my theory. the night before isn&apos;t a waiting room for the real thing. it&apos;s a separate event, and honestly the better-produced one. in my head, the dessert is never sold out, the flight is never delayed, and i never get the bad table. the real version has to deal with weather and lines and the fact that i&apos;m a real person who gets tired.</p>
                        <p>it also explains my worst weeks. they&apos;re never the busy ones. they&apos;re the ones with nothing on the horizon, no trip, no new spot, nothing to lie awake planning. one study found that people get more out of waiting for experiences, a trip, a concert, a dinner, than out of waiting for things they&apos;re going to buy, and that the waiting itself feels better too. so now when a week feels flat, i don&apos;t try to fix the whole week. i give it a night before. something small on friday, so wednesday at 1am has something to do.</p>
                        <p>i used to feel a little cheated that the real thing never quite matched the version in my head. now i think i get two of everything: the one i make up at 1am, and the one i get to keep. so i&apos;ve stopped rushing through the night before.</p>
                      </div>
                    </div>
                  )}

                  {selectedBlog === 'born-into-it' && (
                    <div>
                      <h2 className="section-heading text-3xl mb-4">would i choose this if i hadn&apos;t been born into it?</h2>
                      <div className="text-sm text-slate-400 mb-6">July 10, 2026 • 5 min read</div>
                      <div className="body-text leading-relaxed space-y-4">
                        <p>i&apos;ve been vegetarian my whole life, since long before i could weigh a single argument for it. in my house it went deep. my parents would ask the pizza place to cut our pizza with a different knife, one that hadn&apos;t touched any pepperoni, and ask the sandwich place to change their gloves before making ours. and the day i found out marshmallows and gummy bears had gelatin, which is made from animals, i felt personally betrayed by an entire candy aisle. from then on, i read every label.</p>
                        <p>these days, every time i eat out with someone new, there&apos;s a moment where they glance at my plate and go &quot;oh, you&apos;re vegetarian?&quot; never in a mean way, just curious. then the regulars come out. &quot;where do you get your protein?&quot; &quot;not even fish?&quot; &quot;you don&apos;t know what you&apos;re missing.&quot; i&apos;ve answered those so many times i could do it in my sleep. the one i can&apos;t answer is the question i ask myself: if i&apos;d been born into a family that ate meat every night, would i have ever switched? honestly, i don&apos;t know. and the longer i sit with that, the bigger it gets, because food is just the one belief i can see. how much of the rest of me came pre-installed?</p>
                        <p>for my family, a lot. when my parents came to this country, they couldn&apos;t bring much. not their friends, not a world where everyone spoke their language, not the version of themselves everyone back home already knew. so they packed their whole world into small things. the food. the prayers. the rules about what you do and don&apos;t do. our kitchen was the one room in the house where nothing had to be translated. being vegetarian was part of that luggage. they carried it across an ocean, and then they handed it to me.</p>
                        <p>i didn&apos;t have words for any of this until my mgmt 3010 class. my professor put up a chart of organ donation rates across europe, from a 2003 study by eric johnson and daniel goldstein. in countries where you&apos;re a donor unless you opt out, nearly everyone was a donor. where you have to opt in, it was often under a fifth. similar countries, similar people, completely different outcomes, all from which box came pre-checked. everyone around me was taking notes on policy design. i was sitting there counting my own boxes.</p>
                        <p>growing up between two sets of defaults does something to you. at home there was one version of normal: what we ate, how you talked to elders, what a good day looked like. at school there was another. switching between them every day taught me that normal was something you could switch at all. a fish doesn&apos;t know it&apos;s wet. i got to climb out of the water a few times a day, and once you&apos;ve seen it from outside, it&apos;s hard to stop seeing it.</p>
                        <p>it gets stranger. in one study, researchers had people eat either beef jerky or cashews, then asked how much a cow can think and feel. the people eating beef rated cows as having less of a mind. nobody changed their diet to match their beliefs. their beliefs quietly shifted to match their plate. which makes me wonder how much of my own conviction is the same trick, running the other way.</p>
                        <p>because for me, it barely feels like a belief anymore. the psychologist paul rozin found that people who are vegetarian for moral reasons end up finding meat far more disgusting than people who are vegetarian for health reasons. a value turns into a feeling, and once it&apos;s a feeling, it stops needing an argument. i don&apos;t get tempted, ever. my body made up its mind a long time ago. which made it extra funny when i ate meat for the first time in college, hidden in pasta that was labeled vegetarian. i didn&apos;t even taste the difference, which was the weirdest part. so much for my body making up its mind. i still felt guilty. years of reading every gummy bear label, undone by one label that lied.</p>
                        <p>so i&apos;ve started doing something that feels a little disloyal. i take one thing i inherited and try to meet it the way a stranger would. if i&apos;d never heard of this, and someone explained it to me today, would i sign up?</p>
                        <p>doubting something you inherited can feel like doubting the people who handed it to you. i&apos;ve started thinking of it more like reading labels.</p>
                        <p>vegetarianism holds up. i still can&apos;t tell you whether a version of me raised on burgers would&apos;ve switched. but this version has thought about the animals and the planet and what it costs me, which is almost nothing, and she&apos;d pick it again.</p>
                        <p>i used to think a belief only counted if you arrived at it alone, like you invented it. but no one starts from scratch. everyone starts in a house they didn&apos;t pick. some of us just start in a house that&apos;s also a suitcase. the job is to unpack it, piece by piece, and decide what you&apos;re keeping. the belief can stay exactly the same. what changes is whose it is.</p>
                        <p>every meal is a small vote, three times a day. i&apos;ve been voting the same way my whole life. the difference is that now i know i&apos;m voting, and i know who i&apos;m voting with.</p>
                      </div>
                    </div>
                  )}

                  {selectedBlog === 'music-hard-drive' && (
                    <div>
                      <h2 className="section-heading text-3xl mb-4">i can&apos;t remember breakfast but i know every lyric</h2>
                      <div className="text-sm text-slate-400 mb-6">June 26, 2026 • 3 min read</div>
                      <div className="body-text leading-relaxed space-y-4">
                        <p>i couldn&apos;t tell you what i ate for breakfast this morning. i genuinely don&apos;t know. but play me a bollywood song i haven&apos;t heard since elementary school and i&apos;ll know every word before the chorus hits, including the parts in hindi i definitely couldn&apos;t translate for you. somewhere in my head there&apos;s a filing system, and it has decided that lyrics are sacred and breakfast is disposable.</p>
                        <p>for a long time i thought that was just me being weird. turns out music is one of the stickiest things a brain can hold onto. in one study, people memorized a short text either spoken or sung to a simple repeating melody, and the sung version came back way more accurately. the melody acts like scaffolding. each line has a shape and a rhythm, so once you have the first note, the next one is basically pulling itself out of storage for you. which explains why i could never memorize a single history date but can still do every word of a song i last heard in a car back home years ago.</p>
                        <p>it goes deeper than that, too. researchers found that the parts of the brain that hold onto long-known music are some of the last to be damaged in alzheimer&apos;s, which is why people who barely recognize their own family can still sing along to songs from their childhood. music isn&apos;t stored like a fact. it&apos;s stored like something your body knows. i felt this on the swim team. i swam from elementary all the way through high school, and the thing i remember most isn&apos;t a single race. it&apos;s having one song stuck on loop for an entire practice, lap after lap, the rhythm basically doing my counting for me.</p>
                        <p>breakfast, on the other hand, never stood a chance. i eat some version of the same thing most mornings, usually half asleep. brains are terrible at keeping near-identical moments apart. they blur into one generic &quot;breakfast happened&quot; memory and get quietly thrown out. no melody, no rhythm, nothing to hook onto. it&apos;s not that i forgot breakfast. it&apos;s that my brain looked at it and said, we&apos;ve seen this one.</p>
                        <p>then there&apos;s my party trick: airpods in, shuffle on, and i&apos;ll call the next song before it starts. my brother thinks this is the most annoying thing i do, which honestly makes it better. part of it is just pattern matching, but part of it, i found out, is that shuffle isn&apos;t really random. spotify once explained that when shuffle was truly random, people complained, because real randomness clumps. you&apos;d get three songs from the same artist in a row and assume the algorithm was broken. so they changed it to spread artists out evenly, which makes it feel more random and, conveniently, a lot easier for someone like me to guess.</p>
                        <p>and honestly, i think the prediction part is why i love music in the first place. one of my favorite studies scanned people&apos;s brains while they listened to songs that gave them chills, and found dopamine releasing not just at the peak moment, but in the seconds before it, while their brain was anticipating it. the pleasure is in the guessing. it&apos;s the same reason the best part of a bollywood song is the half second before the drop, and the same reason typos jump out at me from a mile away. my brain is always predicting the next word, and a typo is just the moment the page breaks the prediction.</p>
                        <p>so my brain is running a tiny prediction engine at all times, and it has very clearly picked its priorities. if you need the second verse of a song from 2017, i&apos;m your girl. if you need someone to remember where they put their keys, keep looking.</p>
                      </div>
                    </div>
                  )}

                  {selectedBlog === 'origami-obsession' && (
                    <div>
                      <h2 className="section-heading text-3xl mb-4">the origami obsession that started with a paper tractor</h2>
                      <div className="text-sm text-slate-400 mb-6">July 5, 2025 • 2 min read</div>
                      <div className="body-text leading-relaxed space-y-4">
                        <p>second grade, show and tell. my classmate pulls out a piece of paper, folds it maybe fifteen times, and suddenly there&apos;s a tractor sitting on his desk. an actual tractor, with wheels and everything, made from one flat square of paper. i remember staring at it like he&apos;d just performed a magic trick.</p>
                        <p>i asked him right there if he could teach me. he showed me a few basic folds during recess, and that was it, i was gone. spent the next few weeks folding everything i could get my hands on. napkins, homework pages i wasn&apos;t supposed to touch, gift wrap. my parents eventually started buying me actual origami paper, mostly in self defense.</p>
                        <p>what got me wasn&apos;t just that it looked cool. it was the math hiding inside it. every fold had to be precise or the whole thing fell apart. i didn&apos;t have the words for it back then, but i was basically doing geometry for fun, angles and symmetry and structural integrity, except it felt like play.</p>
                        <p>years later i found out that engineers use origami to fit massive structures into tiny rocket compartments and unfold them once they&apos;re in space. there&apos;s a pattern called the miura fold, invented by a japanese astrophysicist, that lets a whole sheet open and close in one smooth pull, and it&apos;s been used for solar panels on a satellite. my brain kind of short circuited. the same moves i&apos;d learned to make a paper tractor were showing up in spacecraft. that&apos;s when origami stopped being a hobby and became the way i think about problems: take something complicated and look for the fold, the exact sequence of steps that makes it collapse into something simple.</p>
                        <p>i still fold when i&apos;m stuck on a hard problem, and for years i assumed that was just a weird habit. turns out it has a name: incubation. when you step away from a problem, your brain keeps chewing on it in the background, and one study found the break works best when you fill it with something easy and undemanding. people who did a simple task during their break came back noticeably more creative than people who did something hard, sat and rested, or never took a break at all. their minds were free to wander back to the problem on their own.</p>
                        <p>which is exactly what folding is for me. it&apos;s precise enough to keep my hands busy, easy enough that my mind can drift, and somewhere around the fortieth crease the answer i was forcing for an hour just shows up. not bad for something i picked up at recess.</p>
                      </div>
                    </div>
                  )}

                  {selectedBlog === 'three-businesses' && (
                    <div>
                      <h2 className="section-heading text-3xl mb-4">what i learned from building 3 businesses before 18</h2>
                      <div className="text-sm text-slate-400 mb-6">June 27, 2025 • 3 min read</div>
                      <div className="body-text leading-relaxed space-y-4">
                        <p>my first &quot;business&quot; was in elementary school, selling folded school supplies. tiny pencil holders, little boxes, mini furniture, bookmarks shaped like animals. classmates would put in custom orders, a pencil holder shaped like their favorite animal, and i&apos;d spend weekends figuring out how to make something that could actually hold pencils without collapsing, which is way harder than making something that just sits there looking cute. five dollars a piece, to kids who thought i was some kind of paper wizard. it taught me something i didn&apos;t appreciate until later: people will pay for things that feel made for them, not just useful.</p>
                        <p>the second one was in middle school. i built a platform to connect high schoolers with university professors for research. i was convinced this was genius. students needed mentors, professors had knowledge, i&apos;d just connect them. except i completely underestimated how busy professors are and how terrifying it is for a high schooler to message a phd asking for their time. maybe three professors replied out of five hundred messages. the platform mostly just sat there.</p>
                        <p>years later i learned the name for what killed it: the cold start problem. any marketplace with two sides has it. students only show up if there are professors, and professors only bother if there are students worth their time, so on day one, with zero of either, nobody has a reason to go first. apps like uber famously paid drivers to sit around before there were riders, just to fake that first side into existing. my favorite version is actually an insta reel i saw about a founder who couldn&apos;t get his local supermarket chain to carry his product, so he paid seventy people to fill entire carts, wheel them up to the cashier, and ask for it. when the cashier said they didn&apos;t have it, each one said &quot;let me know when you restock, i&apos;ll come back and buy all this,&quot; and walked out, leaving a full cart at the register. eventually the store gave in and stocked it. i find this so funny because if they&apos;d just asked, the cashier probably would&apos;ve pointed them to something similar. a full cart is a lot harder to brush off. it&apos;s a whole cart of sales the store almost made, sitting right there at the register, and someone still has to put every single item back on the shelf.</p>
                        <p>the third one actually made money. i built elaborate escape rooms in my backyard out of cardboard boxes, yarn and whatever toys i could sacrifice, hiding clues under flowerpots and inside shoeboxes. it started as something i did for fun with neighborhood kids and turned into something people paid for, a couple dollars admission per kid, with new puzzles every few weeks so repeat customers had something to solve. the hard part was difficulty. too easy and kids blew through it and got bored, too hard and they gave up and went looking for snacks.</p>
                        <p>so i watched. i&apos;d stand at the edge of the yard while each group played and notice exactly where they got stuck, then fix exactly that spot for the next round. i had no idea at the time, but that&apos;s basically usability testing, and there&apos;s a well known finding that watching just five people use something uncovers most of its problems. five kids in a backyard turned out to be a pretty solid sample size. years later i&apos;d catch the same instinct kicking in while debugging actual software.</p>
                        <p>three completely different scales, and i think i was asking the same question every time without knowing it: can i make something that makes someone else&apos;s day better, and can i tell when it does? the answer always came the same way. you don&apos;t find out what&apos;s valuable by thinking harder about your idea. you find out by putting it in front of real people and watching what they actually do.</p>
                      </div>
                    </div>
                  )}


                  <BlogArt id={selectedBlog} />
                </div>
              </div>
            )}
            
            <div className="space-y-8">



              <div className="interactive-card p-6" onClick={() => setSelectedBlog('start-over')}>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="section-heading text-2xl">i don&apos;t update things, i start over</h3>
                  <span className="text-sm text-slate-400 bg-purple-900/50 px-3 py-1 rounded-full">December 4, 2026</span>
                </div>
                <p className="body-text leading-relaxed mb-4">
                  updating is, unfortunately, not a word in my vocabulary. when something i made starts bugging me, i don&apos;t fix the part that bugs me. i open a blank file and rebuild the whole thing. this website, the one you&apos;re reading right now, has been torn down and rebuilt four separate times, each on some random night when i decided the old one was beyond saving. the latest version went up with a commit message that just says &quot;portfolio complete revamp,&quot; which might be the most honest sentence i&apos;ve ever typed.
                </p>
                <div className="card-foot">
                  <span>4 min read</span>
                  <span className="card-foot-more" aria-hidden="true">read →</span>
                </div>
              </div>

              <div className="interactive-card p-6" onClick={() => setSelectedBlog('threading-lady')}>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="section-heading text-2xl">everyone tells the threading lady everything</h3>
                  <span className="text-sm text-slate-400 bg-rose-900/50 px-3 py-1 rounded-full">November 28, 2026</span>
                </div>
                <p className="body-text leading-relaxed mb-4">
                  every night my mom gets home from the salon with a hundred stories. she&apos;s barely through the door, keys still in her hand, and it&apos;s already started. someone&apos;s daughter got into medical school. someone&apos;s daughter moved to california and calls every single night. someone&apos;s daughter is getting married in three weeks and still hasn&apos;t picked a caterer. i&apos;ve never met most of these people. i know more about their families than i know about some of my cousins.
                </p>
                <div className="card-foot">
                  <span>3 min read</span>
                  <span className="card-foot-more" aria-hidden="true">read →</span>
                </div>
              </div>

              <div className="interactive-card p-6" onClick={() => setSelectedBlog('picky-eater')}>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="section-heading text-2xl">am i a picky eater?</h3>
                  <span className="text-sm text-slate-400 bg-purple-900/50 px-3 py-1 rounded-full">October 3, 2026</span>
                </div>
                <p className="body-text leading-relaxed mb-4">
                  i can&apos;t tell you if i&apos;m a picky eater. some days i&apos;m the easiest person in the world. put anything in front of me and i&apos;ll finish it. i&apos;ve eaten things i couldn&apos;t pronounce and things i didn&apos;t know the name of. by that logic, i am the least picky person you know.
                </p>
                <div className="card-foot">
                  <span>6 min read</span>
                  <span className="card-foot-more" aria-hidden="true">read →</span>
                </div>
              </div>
              <div className="interactive-card p-6" onClick={() => setSelectedBlog('night-before')}>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="section-heading text-2xl">i like the night before more than the actual thing</h3>
                  <span className="text-sm text-slate-400 bg-amber-900/50 px-3 py-1 rounded-full">August 29, 2026</span>
                </div>
                <p className="body-text leading-relaxed mb-4">
                  my favorite part of anything is the night before it. not the trip, the night before the trip. not the new dessert spot, the night before, when i&apos;ve already read every review, picked my order, picked my backup order, and eaten both twice in my head. i&apos;m a huge night owl, so the night before is basically home turf for me. 1am, lights off, wide awake, walking through a day that hasn&apos;t happened yet.
                </p>
                <div className="card-foot">
                  <span>4 min read</span>
                  <span className="card-foot-more" aria-hidden="true">read →</span>
                </div>
              </div>

              {!HIDDEN_POSTS.has('born-into-it') && (
              <div className="interactive-card p-6" onClick={() => setSelectedBlog('born-into-it')}>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="section-heading text-2xl">would i choose this if i hadn&apos;t been born into it?</h3>
                  <span className="text-sm text-slate-400 bg-amber-900/50 px-3 py-1 rounded-full">July 10, 2026</span>
                </div>
                <p className="body-text leading-relaxed mb-4">
                  i&apos;ve been vegetarian my whole life, since long before i could weigh a single argument for it. in my house it went deep. my parents would ask the pizza place to cut our pizza with a different knife, one that hadn&apos;t touched any pepperoni, and ask the sandwich place to change their gloves before making ours. and the day i found out marshmallows and gummy bears had gelatin, which is made from animals, i felt personally betrayed by an entire candy aisle. from then on, i read every label.
                </p>
                <div className="card-foot">
                  <span>5 min read</span>
                  <span className="card-foot-more" aria-hidden="true">read →</span>
                </div>
              </div>
              )}

              <div className="interactive-card p-6" onClick={() => setSelectedBlog('music-hard-drive')}>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="section-heading text-2xl">i can&apos;t remember breakfast but i know every lyric</h3>
                  <span className="text-sm text-slate-400 bg-cyan-900/50 px-3 py-1 rounded-full">June 26, 2026</span>
                </div>
                <p className="body-text leading-relaxed mb-4">
                  i couldn&apos;t tell you what i ate for breakfast this morning. i genuinely don&apos;t know. but play me a bollywood song i haven&apos;t heard since elementary school and i&apos;ll know every word before the chorus hits. somewhere in my head there&apos;s a filing system, and it has decided that lyrics are sacred and breakfast is disposable.
                </p>
                <div className="card-foot">
                  <span>3 min read</span>
                  <span className="card-foot-more" aria-hidden="true">read →</span>
                </div>
              </div>

              <div className="interactive-card p-6" onClick={() => setSelectedBlog('origami-obsession')}>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="section-heading text-2xl">the origami obsession that started with a paper tractor</h3>
                  <span className="text-sm text-slate-400 bg-green-900/50 px-3 py-1 rounded-full">July 5, 2025</span>
                </div>
                <p className="body-text leading-relaxed mb-4">
                  second grade, show and tell. my classmate pulls out a piece of paper, folds it maybe fifteen times, and suddenly there&apos;s a tractor sitting on his desk. an actual tractor, with wheels and everything, made from one flat square of paper. i remember staring at it like he&apos;d just performed a magic trick.
                </p>
                <div className="card-foot">
                  <span>2 min read</span>
                  <span className="card-foot-more" aria-hidden="true">read →</span>
                </div>
              </div>

              <div className="interactive-card p-6" onClick={() => setSelectedBlog('three-businesses')}>
                <div className="flex items-center justify-between mb-4">
                  <h3 className="section-heading text-2xl">what i learned from building 3 businesses before 18</h3>
                  <span className="text-sm text-slate-400 bg-pink-900/50 px-3 py-1 rounded-full">June 27, 2025</span>
                </div>
                <p className="body-text leading-relaxed mb-4">
                  my first &quot;business&quot; was in elementary school, selling folded school supplies. tiny pencil holders, little boxes, mini furniture, bookmarks shaped like animals. classmates would put in custom orders, a pencil holder shaped like their favorite animal, and i&apos;d spend weekends figuring out how to make something that could actually hold pencils without collapsing, which is way harder than making something that just...
                </p>
                <div className="card-foot">
                  <span>3 min read</span>
                  <span className="card-foot-more" aria-hidden="true">read →</span>
                </div>
              </div>


            </div>
          </div>
        )}

        {/* Photos Section */}
        {activeSection === 'photos' && (
          <div className="section-scope section-scope-photos max-w-6xl mx-auto px-5 md:px-8">
            <header className="section-head">
              <h1 className="section-heading section-head-title text-5xl">PHOTOS</h1>
              <p className="body-text section-head-sub">{photoView === 'feed' ? 'things i find beautiful' : 'through my lens'}</p>
            </header>
            <div className="work-tabs">
              <button type="button" className={`work-tab${photoView === 'photos' ? ' active' : ''}`} aria-pressed={photoView === 'photos'} onClick={() => setPhotoView('photos')}>Photos</button>
              <button type="button" className={`work-tab${photoView === 'feed' ? ' active' : ''}`} aria-pressed={photoView === 'feed'} onClick={() => setPhotoView('feed')}>Feed</button>
            </div>
            {photoView === 'feed' ? <Feed /> : <Gallery />}
          </div>
        )}

        {/* FAQ Section */}
        {activeSection === 'faq' && (
          <div className="section-scope section-scope-faq max-w-6xl mx-auto px-5 md:px-8">
            <header className="section-head mb-4">
              <h1 className="section-heading section-head-title text-5xl">FAQ</h1>
              <p className="body-text section-head-sub">infrequently asked questions</p>
            </header>
            
            <div className="space-y-8">
              <div className="interactive-card p-6">
                <h3 className="section-heading text-2xl mb-4">cs, finance &amp; stats: isn&apos;t that just indecision with extra steps?</h3>
                <p className="body-text leading-relaxed">
                  it looks like i couldn't pick one, and honestly for a while i couldn't. but the three keep answering
                  each other's questions. stats tells you whether the thing you built actually works or you just got
                  lucky on one dataset. finance is where i learned someone actually pays for every millisecond of
                  latency. cs is how any of it gets built. most of the problems i've enjoyed needed at least
                  two of the three.
                </p>
              </div>

              <div className="interactive-card p-6">
                <h3 className="section-heading text-2xl mb-4">what's the hardest part of building for healthcare specifically?</h3>
                <p className="body-text leading-relaxed">
                  that you can't move fast and break things when the thing is a person. in most software a bad edge
                  case is a bug report. here it's someone's health. so you spend more time on what happens
                  when the data is missing or wrong than on the happy path, and you have to accept that the right
                  answer is sometimes "i don't know, ask a human." i actually like that constraint. it's the rare case where being careful is also the fast path.
                </p>
              </div>

              <div className="interactive-card p-6">
                <h3 className="section-heading text-2xl mb-4">what's your approach to learning new technologies?</h3>
                <p className="body-text leading-relaxed">
                  i'm a firm believer in the "build first, understand later" approach. i'll dive into a new framework or 
                  language by immediately trying to build something with it, even if it's terrible. you learn more from 
                  making mistakes than from reading perfect examples. plus, there's nothing like the satisfaction of 
                  getting something working, even if it's held together with duct tape and prayers.
                </p>
              </div>

              <div className="interactive-card p-6">
                <h3 className="section-heading text-2xl mb-4">how do you stay creative in such a technical field?</h3>
                <p className="body-text leading-relaxed">
                  i think the best engineers are secretly artists. i stay creative by asking "what if?" and "why not?" and
                  by borrowing from things that have nothing to do with code. my favorite is biomimicry, which i got
                  hooked on in a middle school stem class. japan&apos;s bullet train got quieter by copying the jagged
                  edge of an owl&apos;s feather. mercedes built a whole car shaped like a boxfish. i still go looking for
                  new ones. the weirder the animal, the better.
                </p>
              </div>

              <div className="interactive-card p-6">
                <h3 className="section-heading text-2xl mb-4">what books have shaped your thinking?</h3>
                <p className="body-text leading-relaxed mb-6">
                  i read a little of everything. some recent favorites that changed how i think about the world:
                </p>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <h4 className="font-semibold text-slate-200 mb-2">academic &amp; professional</h4>
                    <ul className="text-sm text-slate-400 space-y-1">
                      <li>• "the psychology of money" - morgan housel</li>
                      <li>• "zero to one" - peter thiel</li>
                      <li>• "poor charlie's almanack" - charlie munger</li>
                      <li>• "the unpublished david ogilvy" - david ogilvy</li>
                    </ul>
                  </div>
                  <div>
                    <h4 className="font-semibold text-slate-200 mb-2">creative &amp; personal</h4>
                    <ul className="text-sm text-slate-400 space-y-1">
                      <li>• "let my people go surfing" - yvon chouinard</li>
                      <li>• "the fish that ate the whale" - rich cohen</li>
                      <li>• "stranger in a strange land" - robert heinlein</li>
                      <li>• "foundation series" - isaac asimov</li>
                    </ul>
                  </div>
                </div>
              </div>
            </div>

            <FaqAsk />

            {/* Contact Statement */}
            <div className="text-center mt-12 px-8 pt-8">
              {/* Two lines rather than one wrapped paragraph, so the break lands
                  in the same place on every width. The invitation is a step up in
                  size from the address under it. */}
              {/* Purple via .contact-invite, not a Tailwind text-* class:
                  .body-text sets the color and wins from here. */}
              <p className="body-text text-xl contact-invite">
                want to make something great together?
              </p>
              <p className="body-text text-lg text-slate-300 mt-2">
                i&apos;m always up to chat:{' '}
                <a href="https://calendly.com/krrishapatel/15min" target="_blank" rel="noopener noreferrer" className="text-blue-400 hover:text-blue-300 transition-colors">
                  grab some time
                </a>
              </p>
            </div>

            {/* Three origami figures: a lotus that blooms, the crane that
                flies, a dragon that lunges. Real 3D meshes rather than folded CSS
                planes — the browser depth-sorts whole planes, not pixels, so
                CSS caps out at flat panels arranged never to intersect: no
                closed forms, no self-occlusion, nothing that shades itself.
                They project actual geometry, which is also what lets the wings
                beat, the petals fold and the dragon uncoil. */}
            <div className="mt-4 flex justify-center">
              <div className="crane-container origami-row">
                <Lotus />
                <Crane />
                <Dragon />
              </div>
            </div>
            <p className="text-center text-slate-400 mt-4 text-sm">drag to rotate • click to spin</p>
          </div>
        )}
      </main>

      {/* Work Modal */}
      {selectedWork && (
        <div
          className="modal-scrim fixed inset-0 bg-black/65 backdrop-blur-sm z-[9999] flex items-center justify-center p-4"
          {...closeOnBackdrop(() => setSelectedWork(null))}
        >
          <div
            className="modal-panel rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto p-5 md:p-8 relative"
                  role="dialog"
                  aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <button 
              onClick={(e) => {
                e.stopPropagation();
                setSelectedWork(null);
              }}
              className="modal-close"
            aria-label="Close"
            >
              ✕
            </button>
            
            {selectedWork === 'aws' && (
              <div>
                <h2 className="section-heading text-3xl mb-1">Amazon Web Services</h2>
                <p className="role-line body-text mb-3">Software Developer Intern</p>
                <div className="text-sm text-slate-400 mb-6">Jun 2026 - Aug 2026</div>
                <div className="work-photos">
                  <figure className="work-photo">
                    <img src="/photos/work-aws.webp" alt="Krrisha sitting in the orange AWS lounge under the glowing logo" width={750} height={1000} loading="lazy" decoding="async" />
                  </figure>
                  <figure className="work-photo">
                    <img src="/photos/work-aws-spheres.webp" alt="Krrisha inside the Amazon Spheres among the plants" width={750} height={1000} loading="lazy" decoding="async" />
                  </figure>
                </div>
                <div className="body-text leading-relaxed space-y-4">
                  
                  <div className="detail-list">
                    <div className="detail-row detail-orange">
                      <p>Built a Java/TypeScript service that scans every vendor upload (70K+ payloads) with Amazon GuardDuty before procurement teams open it</p>
                    </div>
                    <div className="detail-row detail-orange">
                      <p>Routed uploads by size: files up to 100MB through SQS to Lambda, larger ones to Fargate</p>
                    </div>
                    <div className="detail-row detail-orange">
                      <p>Designed the async upload API (202 + upload ID) and shipped direct-attach, cutting a redundant S3 copy from every upload&apos;s path</p>
                    </div>
                    <div className="detail-row detail-orange">
                      <p>Provisioned infrastructure as code with AWS CDK for repeatable deploys</p>
                    </div>
                    <div className="detail-row detail-orange">
                      <p>Optimized JVM artifacts, cutting package size 45% from 287MB to 159MB and cold starts by 320ms</p>
                    </div>
                    <div className="detail-row detail-orange">
                      <p>Eliminated 90-minute queue backlogs and raised throughput 4x by redesigning asynchronous SQS workflows, with CloudWatch alarms</p>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {selectedWork === 'very-good-ventures' && (
              <div>
                <h2 className="section-heading text-3xl mb-1">Very Good Ventures</h2>
                <p className="role-line body-text mb-3">Software Engineering Intern</p>
                <div className="text-sm text-slate-400 mb-6">May 2025 - Aug 2025</div>
                <div className="body-text leading-relaxed space-y-4">
                  
                  <div className="detail-list">
                    <div className="detail-row detail-blue">
                      <p>Streamed NASCAR and e-sim race telemetry (about 1.2M events) through GCP Pub/Sub into a real-time race-strategy assistant</p>
                    </div>
                    <div className="detail-row detail-blue">
                      <p>Built Python services that track each car&apos;s state (tire wear, fuel, gaps) and flag strategic moments like cautions and pit windows</p>
                    </div>
                    <div className="detail-row detail-blue">
                      <p>Used an LLM to turn those moments into short recommendations, gated by 4 checks (a 3-action schema, race-state sanity, confidence and a timeout), falling back to rules in under 2s when any failed</p>
                    </div>
                    <div className="detail-row detail-blue">
                      <p>Cut strategists&apos; decision time about 30%, measured on replayed races</p>
                    </div>
                    <div className="detail-row detail-blue">
                      <p>Convinced the team to pause features and rebuild the pipeline midway so it would scale</p>
                    </div>
                    <div className="detail-row detail-blue">
                      <p>Sped up Flutter sync 35% (120ms) with scoped rebuilds, off-thread parsing and delta updates, shipped over the air with Shorebird</p>
                    </div>
                    <div className="detail-row detail-blue">
                      <p>Automated a tax firm&apos;s reconciliation and ledger reporting on Lambda and PostgreSQL, saving about $100K a year</p>
                    </div>
                  </div>
                </div>
              </div>
            )}
            {selectedWork === 'aha' && (
              <div>
                <h2 className="section-heading text-3xl mb-1">Advanced Health Academy (AHA)</h2>
                <p className="role-line body-text mb-3">Software Engineering Intern</p>
                <div className="text-sm text-slate-400 mb-6">Nov 2024 - Dec 2024</div>
                <div className="body-text leading-relaxed space-y-4">
                  
                  <div className="detail-list">
                    <div className="detail-row detail-purple">
                      <p>Built an LLM tool that reads a blood report and explains what it means in plain language, and flagged out-of-range results with 98.4% accuracy</p>
                    </div>
                    <div className="detail-row detail-purple">
                      <p>Worked with clinicians to reword the explanations until they matched how doctors describe results</p>
                    </div>
                    <div className="detail-row detail-purple">
                      <p>Wrote the Node.js and AWS Lambda API behind it, handling 40% more load than the system it replaced</p>
                    </div>
                  </div>
                </div>
              </div>
            )}
            {selectedWork === 'ipmd' && (
              <div>
                <h2 className="section-heading text-3xl mb-1">IPMD Inc.</h2>
                <p className="role-line body-text mb-3">AI and Machine Learning Developer Intern</p>
                <div className="text-sm text-slate-400 mb-6">Jun 2021 - Jun 2024</div>
                <div className="body-text leading-relaxed space-y-4">
                  
                  <div className="detail-list">
                    <div className="detail-row detail-pink">
                      <p>Integrated facial and emotion AI into a telemedicine platform</p>
                    </div>
                    <div className="detail-row detail-pink">
                      <p>Raised emotion-recognition accuracy from 68% to 88% in TensorFlow with face alignment, cleaner and rebalanced data, and augmentation</p>
                    </div>
                    <div className="detail-row detail-pink">
                      <p>Cut model training time 20% (5h → 4h) over 100K+ images by moving the training pipeline to PyTorch with S3 data loading</p>
                    </div>
                    <div className="detail-row detail-pink">
                      <p>Deployed 7-class emotion detection into live patient video calls through a SageMaker endpoint, driving an on-screen avatar</p>
                    </div>
                    <div className="detail-row detail-pink">
                      <p>Increased adoption rates among healthcare professionals globally</p>
                    </div>
                  </div>
                </div>
              </div>
            )}
            {selectedWork === 'jane-street' && (
              <div>
                <h2 className="section-heading text-3xl mb-1">Jane Street Capital</h2>
                <p className="role-line body-text mb-3">Academy of Math and Programming</p>
                <div className="text-sm text-slate-400 mb-6">Jun 2024 - Aug 2024</div>
                <div className="work-photos">
                  <figure className="work-photo">
                    <img src="/photos/work-js-cohort.webp" alt="The whole Jane Street academy cohort together in one room" width={1000} height={750} loading="lazy" decoding="async" />
                  </figure>
                  <figure className="work-photo">
                    <img src="/photos/work-js-nyse.webp" alt="Krrisha and friends from the program in front of the New York Stock Exchange" width={898} height={1000} loading="lazy" decoding="async" />
                  </figure>
                </div>
                <div className="body-text leading-relaxed space-y-4">
                  
                  <div className="detail-list">
                    <div className="detail-row detail-blue">
                      <p>Designed 3 trading strategies with discrete math and game theory: bond market-making, XLF ETF basket arbitrage and VALE/VALBZ ADR arbitrage</p>
                    </div>
                    <div className="detail-row detail-blue">
                      <p>Coded them into a Python bot for a 6-hour trading challenge, then rewrote most of it mid-competition when the market broke the model&apos;s assumptions</p>
                    </div>
                    <div className="detail-row detail-blue">
                      <p>Ranked top 10 out of 80+, generating $9M+ simulated P&amp;L</p>
                    </div>
                  </div>
                </div>
              </div>
            )}
            {selectedWork === 'prosthetix' && (
              <div>
                <h2 className="section-heading text-3xl mb-1">ProsthetiX</h2>
                <p className="role-line body-text mb-3">Lead Researcher, Design and Developer</p>
                <div className="text-sm text-slate-400 mb-6">Feb 2023 - Jun 2024</div>
                <div className="body-text leading-relaxed space-y-4">
                  
                  <div className="detail-list">
                    <div className="detail-row detail-amber">
                      <p>Constructed affordable myoelectric prosthetics using Arduino and Raspberry Pi Pico</p>
                    </div>
                    <div className="detail-row detail-amber">
                      <p>Cut production costs by 50% through design and material choices</p>
                    </div>
                    <div className="detail-row detail-amber">
                      <p>Improved mobility by 20% in clinical simulations and testing</p>
                    </div>
                    <div className="detail-row detail-amber">
                      <p>Led usability testing and clinical validation protocols, and presented designs to rehabilitation centers</p>
                    </div>
                  </div>
                </div>
              </div>
            )}
            {selectedWork === 'goahead-ventures' && (
              <div>
                <h2 className="section-heading text-3xl mb-1">GoAhead Ventures</h2>
                <p className="role-line body-text mb-3">Venture Capital Analyst</p>
                <div className="text-sm text-slate-400 mb-6">Sep 2024 - Dec 2024</div>
                <div className="body-text leading-relaxed space-y-4">
                  
                  <div className="detail-list">
                    <div className="detail-row detail-green">
                      <p>Sourced and evaluated 50+ startups for a $180M AUM fund</p>
                    </div>
                    <div className="detail-row detail-green">
                      <p>Engaged with 300+ CEOs, increasing founder applications by 20%</p>
                    </div>
                    <div className="detail-row detail-green">
                      <p>Managed a $175M portfolio and conducted due diligence on 15+ startups</p>
                    </div>
                    <div className="detail-row detail-green">
                      <p>Presented my diligence findings to the investment team ahead of funding decisions</p>
                    </div>
                    <div className="detail-row detail-green">
                      <p>Strengthened deal pipeline by qualifying 10% more leads</p>
                    </div>
                  </div>
                </div>
              </div>
            )}
            {selectedWork === 'phelps-forward' && (
              <div>
                <h2 className="section-heading text-3xl mb-1">Phelps Forward</h2>
                <p className="role-line body-text mb-3">Program Scholar and Summer Investing Program</p>
                <div className="text-sm text-slate-400 mb-6">Jan 2025 - Present</div>
                <div className="body-text leading-relaxed space-y-4">
                  
                  <div className="detail-list">
                    <div className="detail-row detail-teal">
                      <p>Chosen for selective 3-year financial services career development program</p>
                    </div>
                    <div className="detail-row detail-teal">
                      <p>Completed 9-week immersive program on financial modeling and analysis</p>
                    </div>
                    <div className="detail-row detail-teal">
                      <p>Analyzed DCF, LBO and merger models in hands-on projects</p>
                    </div>
                    <div className="detail-row detail-teal">
                      <p>Building relationships with executives and Phelps Forward alumni</p>
                    </div>
                    <div className="detail-row detail-teal">
                      <p>Developing leadership skills for financial services industry</p>
                    </div>
                  </div>
                </div>
              </div>
            )}
            {selectedWork === 'p4m-case' && (
              <div>
                <h2 className="section-heading text-3xl mb-1">Passion4Med</h2>
                <p className="role-line body-text mb-6">how i ran it</p>
                <div className="body-text leading-relaxed case-study">
                  <section className="case-section">
                    <div className="venture-lesson-label">the problem</div>
                    <p>If your mom or uncle is a doctor, you absorb how medicine works without trying. You know shadowing exists, you know who to ask, and you know what a good application looks like. I didn&apos;t have that, and neither did most of the kids who found our Discord. Then COVID closed the few doors that were left, like hospital volunteering and in-person shadowing.</p>
                  </section>
                  <section className="case-section">
                    <div className="venture-lesson-label">who it was for</div>
                    <p>It was for kids like me, at schools where nobody else wanted to go into medicine and often the first in their family to try. They came from several continents, and almost all of them opened with the same question: how do you actually get in?</p>
                  </section>
                  <section className="case-section">
                    <div className="venture-lesson-label">the first version</div>
                    <p>It started as a Discord server and a calendar I ran myself. I asked people what they were stuck on and turned every answer into a workshop. For shadowing, I cold emailed doctors and hospitals near me, and most of them either never wrote back or wrote back no. Every rejection meant rewriting the pitch one more time, until a few finally said yes.</p>
                  </section>
                  <section className="case-section">
                    <div className="venture-lesson-label">what broke</div>
                    <p>The hardest part was keeping people. Everyone joined excited, but a few months in, people started going quiet. Nobody ever quit out loud. Their work just stopped showing up, and I usually only noticed when a deadline came and went with nothing in it.</p>
                    <p>I also planned an event that almost nobody signed up for, and we had to cancel it, which stung.</p>
                  </section>
                  <section className="case-section">
                    <div className="venture-lesson-label">what i changed</div>
                    <p>I wrote down every role, all the way to who logged whose hours, and put each team on the same monthly rhythm, with two ideas due at the start of the month and finished work due at the end. If someone missed it, their director messaged them directly to ask whether they still wanted to be there, and if they did, we helped them make it up. That way nobody could fade out without someone noticing.</p>
                    <p>After the cancelled event, I stopped guessing what people wanted and started asking, both before events and in a short survey after every one. The surveys and our posts kept pointing at the same thing, which was that people wanted to hear from people. The posts that did best were one student or one professional telling their own story, so that&apos;s what we made more of.</p>
                    <p>Mentorship kept coming up as the thing people wanted most, so it became a year-long program pairing 50+ high schoolers with professionals by shared interest. One of my favorite pairs was a high schooler and a medical student from the same cultural background, who bonded over what it&apos;s like to be the first in an immigrant family to try.</p>
                  </section>
                  <section className="case-section">
                    <div className="venture-lesson-label">how i measured it</div>
                    <p>Member count was the number everyone asked about and the one I trusted least, since anyone can click join. I paid more attention to who came back a second time, what the surveys said, and whether a mentorship pair actually met, because a match on a spreadsheet only counts once two people get on a call.</p>
                  </section>
                  <section className="case-section">
                    <div className="venture-lesson-label">calls i&apos;d make again</div>
                    <p>A company offered to sponsor a run of events if we worked their products into them. The money was tempting for a student org, and I still said no, because students came to us trusting what we told them and I wasn&apos;t going to trade that for a sponsorship.</p>
                    <p>An hour before our biggest event of the year, my phone buzzed with a message saying the featured speaker couldn&apos;t make it. With hundreds of people already signed up, I just stared at the screen for a few seconds. Then I looked at who I already had, interns who had been with us for years and knew the material as well as any guest. We rebuilt the panel on the spot, with new questions scribbled on the back of a printout, and people stayed until the very end. The team carried that event, and that&apos;s when I knew Passion4Med could stand without me holding up every piece.</p>
                  </section>
                </div>
              </div>
            )}

            {selectedWork === 'metahealth-case' && (
              <div>
                <h2 className="section-heading text-3xl mb-1">MetaHealth</h2>
                <p className="role-line body-text mb-6">how i ran it</p>
                <div className="body-text leading-relaxed case-study">
                  <section className="case-section">
                    <div className="venture-lesson-label">the problem</div>
                    <p>On my tennis team, a lot of how we talked about our bodies came down to comparing them to each other&apos;s. Online, the loudest voices about food were selling diet pills to teenagers. The facts about eating disorders were everywhere, but I couldn&apos;t find a single room where people actually talked about it.</p>
                  </section>
                  <section className="case-section">
                    <div className="venture-lesson-label">who it was for</div>
                    <p>It was for teens and young adults who were tired of counting, and I mostly pictured girls like my teammates. Volunteers applied to help run it, and the workshops were open to anyone who wanted to come.</p>
                  </section>
                  <section className="case-section">
                    <div className="venture-lesson-label">the first version</div>
                    <p>In my head it was a class. I&apos;d bring the nutrition facts, the warning signs, and a slide of resources, and people would leave knowing more. They did, for about a day. Something someone explains to you fades fast, but something you figure out yourself, you carry.</p>
                  </section>
                  <section className="case-section">
                    <div className="venture-lesson-label">what i changed</div>
                    <p>So I stopped presenting and started cooking, and every workshop became a folding table covered in cutting boards and spice jars, with one meal we made together.</p>
                    <p>At one of the first ones, a pot of chana masala turned into a full argument about cumin. One girl swore her grandmother never measured anything, another wanted exact teaspoons, and someone who pulled up a recipe on their phone got overruled immediately. By the time it was simmering, people who had walked in as strangers were arguing like cousins.</p>
                    <p>That argument did more than any slideshow I could have made. Once people felt allowed to have opinions about cumin, the harder conversations followed, about the pressure to look a certain way, parents who meant well and said the wrong thing, and how tiring it is to count everything.</p>
                    <p>Behind the scenes, as more volunteers joined, things started falling between people, so we set up weekly check-ins and gave every person one clear job.</p>
                  </section>
                  <section className="case-section">
                    <div className="venture-lesson-label">how i measured it</div>
                    <p>We counted workshops and views on our content, but the measure I trusted more was the noise level. A quiet room usually meant people were being polite, and a loud one meant they had stopped performing.</p>
                  </section>
                </div>
              </div>
            )}

            {selectedWork === 'richmond-quant' && (
              <div>
                <h2 className="section-heading text-3xl mb-1">Richmond Quantitative Advisors</h2>
                <p className="role-line body-text mb-3">Quantitative Research Intern</p>
                <div className="text-sm text-slate-400 mb-6">Jun 2025 - Aug 2025</div>
                <div className="body-text leading-relaxed space-y-4">

                  <div className="detail-list">
                    <div className="detail-row detail-blue">
                      <p>Designed an RL-based multi-asset quantitative trading system in Python, SQL and Snowflake</p>
                    </div>
                    <div className="detail-row detail-blue">
                      <p>Evaluated 1M+ data points across asset classes to train and validate the strategy</p>
                    </div>
                    <div className="detail-row detail-blue">
                      <p>Backtested alpha strategies on global equities and ETFs</p>
                    </div>
                    <div className="detail-row detail-blue">
                      <p>Built AI signal filters that improved the Sharpe ratio by 18% over baseline</p>
                    </div>
                    <div className="detail-row detail-blue">
                      <p>Tuned position sizing and risk limits to keep drawdowns inside the mandate</p>
                    </div>
                    <div className="detail-row detail-blue">
                      <p>Presented results to the research team to guide which signals moved forward</p>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Project Modal */}
      {selectedProject && (
        <div
          className="modal-scrim fixed inset-0 bg-black/65 backdrop-blur-sm z-[9999] flex items-center justify-center p-4"
          {...closeOnBackdrop(() => setSelectedProject(null))}
        >
          <div
            className="modal-panel rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto p-5 md:p-8 relative"
                  role="dialog"
                  aria-modal="true"
            onClick={(e) => e.stopPropagation()}
          >
            <button 
              onClick={(e) => {
                e.stopPropagation();
                setSelectedProject(null);
              }}
              className="modal-close"
            aria-label="Close"
            >
              ✕
            </button>
            
            {selectedProject === 'plumb' && (
              <div>
                <h2 className="section-heading text-3xl mb-4">Plumb</h2>
                <div className="text-sm text-slate-400 mb-6">Rust • Metal • PyTorch • LLMs</div>
                <div className="body-text leading-relaxed space-y-4">
                  <video
                    className="project-shot"
                    src="/projects/plumb/demo.mp4"
                    poster="/projects/plumb/demo-poster.webp"
                    width={1440}
                    height={900}
                    autoPlay
                    muted
                    loop
                    playsInline
                    aria-label="Plumb on an Apple GPU writing three study tips at about 74 tokens a second, then its harness checking every layer against PyTorch and passing all 219 checkpoints"
                  />
                  <p style={{ marginTop: '0.6rem', fontSize: '0.85rem', fontStyle: 'italic', color: 'var(--chalk-3)' }}>
                    two real runs on an M4 at real speed: writing an answer, then the checking harness. model loading is cut out.
                  </p>
                  <p>
                    Plumb runs two models, Qwen2.5-0.5B and SmolLM2-135M, on the CPU or on an Apple GPU through Metal, with no ML framework underneath. The tokenizer, sampling, KV cache, int8 and int4 quantization, and every kernel are written by hand, in about 5,700 lines of Rust and Metal.
                  </p>
                  <p>
                    It also runs as a server that answers many people at once by sharing each GPU pass between them. With 32 people asking together, that is 2.9 times faster than taking turns, and the longest wait for a first word drops from 27.5 seconds to 4.4.
                  </p>
                  <p>
                    The point of it is checking. A right answer proves very little: I planted four bugs in the engine, and two of them still predicted the right next word. So a harness compares all 219 intermediate tensors of a Qwen forward pass against PyTorch in float64, layer by layer, and a step passes only if Plumb is about as accurate as PyTorch itself.
                  </p>
                  <p>
                    It caught all four planted bugs and named the exact step each one lived in. It also found a real one: my RMSNorm was 14 times less accurate than PyTorch&apos;s at one step, because it added up 896 squares in a single float32 sum.
                  </p>
                  <img className="project-shot" src="/projects/plumb/accuracy.webp" alt="Line chart of error at all 219 steps of a forward pass: Plumb's error sits at or below PyTorch float32's almost everywhere, and all 219 steps pass" width={1600} height={900} loading="lazy" />
                  <p>
                    I pointed the same check at llama.cpp. With float32 weights, Plumb stays near PyTorch&apos;s error at every prompt length. llama.cpp on Metal jumps about 11 times, from 9e-4 to 1e-2, once a prompt passes 16 tokens, because it rounds activations to float16 before multiplying. Its tokenizer also skips the Unicode normalization Qwen expects, so 537 of 4,040 fuzzed strings split differently from Hugging Face&apos;s. Plumb does that step and matches Hugging Face on its tokenizer tests.
                  </p>
                  <p>
                    On an M4 GPU, int4 generation now runs at about 61 tokens a second, up from 41, which matches llama.cpp at the same settings. Most of the speedup came from having the GPU work through attention in parallel instead of one step at a time. int4 weights take the model to half its bf16 size, and their quality lands within 0.3 perplexity of MLX&apos;s int4 at the same settings. On the CPU, it now reads a prompt about 5.9 times faster with bf16 weights, using the M4&apos;s matrix unit through a kernel written in assembly.
                  </p>
                  <img className="project-shot" src="/projects/plumb/speed.webp" alt="Bar chart of generation speed on an Apple M4 GPU in tokens per second after a 512-token prompt, same session. bf16: plumb before 31.7, plumb now 36.3, llama.cpp 36.0. int8: 41.7, 46.5, 42.7. int4: 41.1, 61.3, 58.9" width={1600} height={900} loading="lazy" />
                  <PlumbBreak />
                  <div className="mt-6 pt-4 border-t border-slate-700">
                    <a
                      href="https://github.com/krrishapatel/Plumb"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-blue-300 hover:text-blue-200 text-sm"
                    >
                      github ↗
                    </a>
                  </div>
                </div>
              </div>
            )}
            {selectedProject === 'undoclaw' && (
              <div>
                <h2 className="section-heading text-3xl mb-4">UndoClaw</h2>
                <div className="text-sm text-slate-400 mb-6">Go • AI Agents • Sandboxing • MCP</div>
                <div className="body-text leading-relaxed space-y-4">
                  <video className="project-shot" src="/projects/undoclaw/demo.mp4" poster="/projects/undoclaw/demo-poster.webp" width={1440} height={900} autoPlay muted loop playsInline aria-label="UndoClaw deletes a drafts folder while tidying up, and one undo brings all three files back byte for byte. Then a recipe page with hidden text tries to erase a thesis, UndoClaw asks first, the user says no, and the thesis is untouched" />
                  <p style={{ marginTop: '0.6rem', fontSize: '0.85rem', fontStyle: 'italic', color: 'var(--chalk-3)' }}>
                    a real run on a real folder, slowed down to read. a script plays the AI, so it makes both mistakes on purpose.
                  </p>
                  <p>
                    UndoClaw is a personal assistant you text from iMessage, Telegram, Discord, Slack or Signal. It edits files, runs shell commands and reads web pages on your Mac, like OpenClaw does.
                  </p>
                  <p>
                    Three things sit around every action. A policy file and the macOS sandbox limit what it can touch. A snapshot is taken before each change, so texting &quot;undo 3&quot; rolls back the last three. And once it has read text from outside, every change needs your yes, because that is when a hidden instruction could take over.
                  </p>
                  <UndoClawAttack />
                  <p>
                    I also ran it through AgentDojo, a public benchmark, with a script that obeys every attack it reads. If you only say yes to the kind of action you asked for, successful attacks drop from 98% to 20%, and 94% of your jobs still get done.
                  </p>
                  <img className="project-shot" src="/projects/undoclaw/attacks.webp" alt="AgentDojo results over 629 attacks. Say yes to everything: 98% of attacks work, 42% of jobs done. Say yes only to the kind of action you asked for: 20% and 94%. Say no to everything: 7% and 44%" width={1600} height={900} loading="lazy" />
                  <p>
                    Then I ran it with a real model, Claude Haiku 5.5, on about 3,000 tasks. The model turned down almost every attack by itself, and only 2% worked, all of them the same hotel recommendation. Saying yes only to what you asked for got 72% of jobs done under attack, the same as saying yes to everything.
                  </p>
                  <div className="mt-6 pt-4 border-t border-slate-700">
                    <a
                      href="https://github.com/krrishapatel/UndoClaw"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-blue-300 hover:text-blue-200 text-sm"
                    >
                      github ↗
                    </a>
                  </div>
                </div>
              </div>
            )}

            {selectedProject === 'oil-paint-mixer' && (
              <div>
                <h2 className="section-heading text-3xl mb-4">Oil Paint Mixer</h2>
                <div className="text-sm text-slate-400 mb-6">JavaScript • Color Science • Computer Graphics</div>
                <div className="body-text leading-relaxed space-y-4">
                  <video className="project-shot" style={{ maxWidth: '440px', marginLeft: 'auto', marginRight: 'auto' }} src="/projects/oil-paint-mixer/demo.mp4" poster="/projects/oil-paint-mixer/demo-poster.webp" width={676} height={800} autoPlay muted loop playsInline aria-label="Girl with a Pearl Earring painted stroke by stroke, from a gray underpainting to the finished face" />
                  <p style={{ marginTop: '0.6rem', fontSize: '0.85rem', fontStyle: 'italic', color: 'var(--chalk-3)' }}>
                    every stroke is a color that nine starter tubes can really mix. sped up 1.5x.
                  </p>
                  <p>
                    I paint my own versions of old masterpieces, so I built this to help with the colors. Give it a photo of a painting and the tubes you own, and it gives you a recipe for each area, like 8 parts ivory black + 3 parts cadmium yellow + 2 parts ultramarine blue.
                  </p>
                  <iframe className="project-shot project-try" src="https://krrishapatel.github.io/Oil-Paint-Mixer/#areas" title="Oil Paint Mixer, ready to use" loading="lazy" allow="fullscreen" />
                  <a className="project-try-phone" href="https://krrishapatel.github.io/Oil-Paint-Mixer/" target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
                    <img className="project-shot" src="/projects/oil-paint-mixer/recipes.webp" alt="Oil Paint Mixer splitting Girl with a Pearl Earring into ten numbered areas, with a paint recipe and match percentage for each" width={1860} height={1200} loading="lazy" />
                  </a>
                  <p>
                    Paint doesn&apos;t mix like colors on a screen, so it models how each paint absorbs and scatters light across 31 wavelengths. Thin strokes let the layer below show through, using the same physics.
                  </p>
                  <p>
                    You can also photograph a pile you mixed, and it tells you what to add. Each photo teaches it how your own tubes behave.
                  </p>
                  <div className="mt-6 pt-4 border-t border-slate-700">
                    <a
                      href="https://krrishapatel.github.io/Oil-Paint-Mixer/"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-blue-300 hover:text-blue-200 text-sm mr-6"
                    >
                      try it live ↗
                    </a>
                    <a
                      href="https://github.com/krrishapatel/Oil-Paint-Mixer"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-blue-300 hover:text-blue-200 text-sm"
                    >
                      github ↗
                    </a>
                  </div>
                </div>
              </div>
            )}
            {selectedProject === 'arraydiff' && (
              <div>
                <h2 className="section-heading text-3xl mb-4">ArrayDiff</h2>
                <div className="text-sm text-slate-400 mb-6">Python • NumPy • PyTorch • JAX • MLX</div>
                <div className="body-text leading-relaxed space-y-4">
                  <video className="project-shot" src="/projects/arraydiff/demo.mp4" poster="/projects/arraydiff/demo-poster.webp" width={1440} height={900} autoPlay muted loop playsInline aria-label="ArrayDiff run on PyTorch: minimum gives a different sign of zero depending on device, memory layout and array length" />
                  <p style={{ marginTop: '0.6rem', fontSize: '0.85rem', fontStyle: 'italic', color: 'var(--chalk-3)' }}>a real run against PyTorch on an M4.</p>
                  <p>Most numerical test suites compare a library against NumPy with a loose tolerance. ArrayDiff also checks the library against itself: if the same operation on the same values gives a different answer depending on memory layout, array length or device, that is a bug no matter what NumPy says.</p>
                  <p>The rest is about not crying wolf: accuracy budgets scale with each function&apos;s sensitivity, errors are measured in the precision actually used, and known behavior is tracked so it is never reported twice.</p>
                  <img className="project-shot" src="/projects/arraydiff/findings.webp" alt="One sweep per library: MLX 42 new and 252 tracked, PyTorch 18 new and 122 tracked, TensorFlow 0 new and 130 tracked, JAX 0 new and 40 tracked" width={1600} height={900} loading="lazy" />
                  <p>
                    It runs against PyTorch, JAX, TensorFlow and MLX. Seven bugs came out of it and were filed upstream: four in PyTorch, two in MLX and one in JAX, mostly zeros coming back with the wrong sign from minimum, remainder and floor division. PyTorch triaged three as silent-correctness bugs and MLX fixed one. CI keeps re-running them, so the day another gets fixed upstream, the build goes red.
                  </p>
                  <p>
                    The reports: <a href="https://github.com/ml-explore/mlx/issues/4317" target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="text-blue-300 hover:text-blue-200">MLX #4317 ↗</a> (fixed), <a href="https://github.com/pytorch/pytorch/issues/193753" target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="text-blue-300 hover:text-blue-200">PyTorch #193753 ↗</a>, <a href="https://github.com/pytorch/pytorch/issues/193754" target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="text-blue-300 hover:text-blue-200">#193754 ↗</a> and <a href="https://github.com/pytorch/pytorch/issues/193755" target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="text-blue-300 hover:text-blue-200">#193755 ↗</a> (triaged).
                  </p>
                  <div className="mt-6 pt-4 border-t border-slate-700">
                    <a
                      href="https://github.com/krrishapatel/ArrayDiff"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-blue-300 hover:text-blue-200 text-sm"
                    >
                      github ↗
                    </a>
                  </div>
                </div>
              </div>
            )}
            {selectedProject === 'blobby' && (
              <div>
                <BlobbyPet />
                <h2 className="section-heading text-3xl mb-4">Blobby</h2>
                <div className="text-sm text-slate-400 mb-6">Swift • SwiftUI • macOS • AppleScript</div>
                <div className="body-text leading-relaxed space-y-4">
                  <img className="project-shot" src="/projects/blobby.webp" alt="Blobby, a pink jelly blob wearing a flower, asking if a video is for the lab report, above its growth stages from plain to crown, next to its goals panel with a Today checklist" width={1600} height={911} loading="lazy" />
                  <p>
                    A macOS menu bar app that keeps you on task, built because a timer alone never stopped me from opening a new tab. You type what you are working on and for how long, and a jelly blob watches the front app and your browser tabs. Anything that mentions your task is allowed. Anything off-task gets a short warning, then the blob walks over and closes the tab or quits the app. Ending a session early means typing “i am choosing to stop.”
                  </p>
                  <p>
                    It also keeps a small bar in the corner with Today, Later and long-term goals, plus a morning check-in and a night one around 9pm. It can pull unsubmitted Canvas assignments in as suggestions, and it can silence your phone while you are locked in.
                  </p>
                  <video className="project-shot" style={{ maxWidth: '440px', marginLeft: 'auto', marginRight: 'auto' }} src="/projects/blobby/demo.mp4" poster="/projects/blobby/demo-poster.webp" width={980} height={990} autoPlay muted loop playsInline aria-label="Blobby checking off today's tasks, showing the Later list and long-term goals, then locking in on problem set 5 with a 50 minute timer" />
                  <p>
                    And the blob grows. Time locked in earns it a bow at 3 hours, a flower at 10, a graduation cap at 25 and a crown at 50.
                  </p>
                  <div className="mt-6 pt-4 border-t border-slate-700">
                    <a
                      href="https://github.com/krrishapatel/Blobby"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-blue-300 hover:text-blue-200 text-sm"
                    >
                      github ↗
                    </a>
                  </div>
                </div>
              </div>
            )}
            {SHOW_HIDDEN_PROJECTS && selectedProject === 'music-finder' && (
              <div>
                <h2 className="section-heading text-3xl mb-4">Song Stuck in My Head</h2>
                <div className="text-sm text-slate-400 mb-6">JavaScript • Audio Processing • Web Audio API</div>
                <div className="body-text leading-relaxed space-y-4">
                  <iframe className="project-shot project-try" src="https://song-stuck-in-my-head.vercel.app" title="Song Stuck in My Head, ready to use" loading="lazy" allow="microphone; autoplay" />
                  <a className="project-try-phone" href="https://song-stuck-in-my-head.vercel.app" target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
                    <img className="project-shot" src="/projects/demos/music-finder.webp" alt="Song Stuck in My Head naming a song from a hummed tune" width={1860} height={1200} loading="lazy" />
                  </a>
                  <p>
                    For the song you can hear perfectly in your head and cannot name. Hum about ten seconds of it, or type any line you remember.
                  </p>
                  <p>
                    Nobody hums in the right key or at the right speed. So it finds the pitch of your voice 100 times a second, splits it into notes, and looks at how the tune moves instead of which notes you hit. It compares that with about 21,000 songs on your own device. Your browser also listens for words, which may send the audio to Google or Apple.
                  </p>
                  <p>
                    I tested it on computer-made hums with a wrong key, a wrong speed, wobbly pitch and missed notes. It put the right song first 85% of the time when it knew that version of the tune, and 23% when the hum came from a different version.
                  </p>
                  <p>
                    Lyrics work differently. It checks your line against about 18,000 Hindi and English songs. It put the right English song first 95% of the time, or 77% when the lyrics were written differently from my copy. For Hindi typed in English letters, it was 80%.
                  </p>
                  <div className="mt-6 pt-4 border-t border-slate-700">
                    <a
                      href="https://song-stuck-in-my-head.vercel.app"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-blue-300 hover:text-blue-200 text-sm mr-6"
                    >
                      try it live ↗
                    </a>
                    <a
                      href="https://github.com/krrishapatel/Music-Finder-App"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-blue-300 hover:text-blue-200 text-sm"
                    >
                      github ↗
                    </a>
                  </div>
                </div>
              </div>
            )}

            {selectedProject === 'pgx-record' && (
              <div>
                <h2 className="section-heading text-3xl mb-4">GeneMeds</h2>
                <div className="text-sm text-slate-400 mb-6">Python • SQLite • PharmCAT • 460 tests</div>
                <div className="body-text leading-relaxed space-y-4">
                  <video className="project-shot" src="/projects/pgx-record/demo.mp4" poster="/projects/pgx-record/demo-poster.webp" width={1440} height={900} autoPlay muted loop playsInline aria-label="Ingesting a synthetic 23andMe file through PharmCAT: two genes fully covered, twenty with no coverage. Then clopidogrel and warfarin both come back cannot assess, because the genes they depend on could not be read, even though VKORC1 itself has guidance" />
                  <p style={{ marginTop: '0.6rem', fontSize: '0.85rem', fontStyle: 'italic', color: 'var(--chalk-3)' }}>PharmCAT&apos;s 24s run is sped up.</p>
                  <p>
                    Your genes change how you process certain drugs. CPIC publishes guidelines for specific drug-gene pairs, and consumer DNA kits contain some of the markers they depend on. This tool connects the two, and most of the engineering is in what it refuses to say.
                  </p>
                  <p>It keeps three answers apart: there is guidance for this pair, there is no guidance, and this gene could not be assessed. The third is the dangerous one. A 23andMe export covers only some of the positions a gene needs, and the calling software assumes the normal version wherever it can&apos;t see, so partial coverage gets reported as indeterminate.</p>
                  <p>
                    Of the 1,226 positions in the reference, 208 have no rsID and can never be read from a consumer array. CYP2D6, one of the most important genes for drug response, can&apos;t be resolved from consumer data at all.
                  </p>
                  <p>A late review caught a gene with zero coverage being reported as called. Now a gene only counts as covered once every position it needs is proven present.</p>
                  <PgxAsk />
                  <div className="mt-6 pt-4 border-t border-slate-700">
                    <a
                      href="https://github.com/krrishapatel/GeneMeds"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-blue-300 hover:text-blue-200 text-sm"
                    >
                      github ↗
                    </a>
                  </div>
                </div>
              </div>
            )}

            {selectedProject === 'exchange-simulator' && (
              <div>
                <h2 className="section-heading text-3xl mb-4">Exchange Simulator</h2>
                <div className="text-sm text-slate-400 mb-6">C++ • pybind11 • Gymnasium • React</div>
                <div className="body-text leading-relaxed space-y-4">
                  <iframe className="project-shot project-try project-try-dark" src="https://krrishapatel.github.io/Exchange-Simulator/web/" title="Trade against the bots, a one-minute game" loading="lazy" />
                  <a className="project-try-phone" href="https://krrishapatel.github.io/Exchange-Simulator/web/" target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()}>
                    <img className="project-shot" src="/projects/exchange/game.webp" alt="The trading game mid-round: a rising price chart with buys and sells marked, $833 of profit, and the order book" width={1860} height={1200} loading="lazy" />
                  </a>
                  <p>
                    You have one minute to beat five bots. It runs on the same C++ engine as everything below, compiled to a 32 KB file for the browser.
                  </p>
                  <img className="project-shot" src="/projects/demos/exchange-demo.webp" alt="Demo: Live exchange dashboard with the order book, mid price chart, trade feed, profit and loss for a market maker and four random agents, and an order latency histogram" width={1440} height={900} loading="lazy" />
                  <p>
                    A full simulated exchange, built so trading agents have something realistic to learn against. The
                    matching engine is C++ with price-time priority and a zero-allocation hot path, covered by 93 GoogleTest tests.
                  </p>
                  <p>
                    I replayed a full day of real Nasdaq orders through it: 23.8 million events across 7,497 stocks. A typical event takes 83ns, 99% finish within 375ns, and the engine handles about 14 million a second. In all 679,389 trades I could check, it picked the same order Nasdaq did.
                  </p>
                  <img className="project-shot" src="/projects/exchange/latency.webp" alt="Time per order event on a real Nasdaq day, typical and slowest 1%: cancel 83 and 458 ns, add 83 and 334, fill 84 and 500, replace 125 and 375, all events 83 and 375" width={1600} height={900} loading="lazy" />
                  <p>
                    It supports 8 order types (GTC, IOC, FOK, market, iceberg, stop, stop-limit and pegged), plus opening and
                    closing auctions.
                  </p>
                  <p>
                    Above the engine: pybind11 bindings expose the full API to Python, a Gymnasium-compliant environment
                    lets you train agents with PPO or SAC, and synthetic order flow is generated with Hawkes processes so
                    you can replay calm, volatile, and flash-crash scenarios. A PPO agent trained on it went from heavy losses to about break-even over 400 held-out seeds, learning only from its reward. A React dashboard streams the book, trades,
                    and agent PnL live over WebSocket.
                  </p>
                  <img className="project-shot" src="/projects/exchange/risk.webp" alt="Avellaneda-Stoikov market maker versus plain touch-quoting over 40 runs: profit plus 163 versus minus 102 ticks, average inventory 2.5 versus 6.3 units, peak 9.8 versus 15.1" width={1600} height={900} loading="lazy" />
                  <ExchangeBook />
                  <div className="mt-6 pt-4 border-t border-slate-700">
                    <a
                      href="https://krrishapatel.github.io/Exchange-Simulator/web/"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-blue-300 hover:text-blue-200 text-sm mr-6"
                    >
                      play full screen ↗
                    </a>
                    <a
                      href="https://exchange-simulator.vercel.app"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-blue-300 hover:text-blue-200 text-sm mr-6"
                    >
                      dashboard recording ↗
                    </a>
                    <a
                      href="https://github.com/krrishapatel/Exchange-Simulator"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-blue-300 hover:text-blue-200 text-sm"
                    >
                      github ↗
                    </a>
                  </div>
                </div>
              </div>
            )}

            {selectedProject === 'excel-diff' && (
              <div>
                <h2 className="section-heading text-3xl mb-4">Excel Workbook Diff</h2>
                <div className="text-sm text-slate-400 mb-6">React • TypeScript • SpreadJS ExcelIO</div>
                <div className="body-text leading-relaxed space-y-4">
                  <video className="project-shot" src="/projects/excel-diff/demo.mp4" poster="/projects/excel-diff/demo-poster.webp" width={1440} height={900} autoPlay muted loop playsInline aria-label="Comparing two years of sample tax workpapers: 162 changes across five sheets, stepping through changed cells, finding an added and a removed row, filtering by a dollar threshold, then reconciling a sample PDF return where four checks pass and total deductions is flagged 118 off" />
                  <p>
                    Two of the most tedious tasks in tax preparation are comparing this year&apos;s workpapers against last
                    year&apos;s, and verifying that the numbers on the filed return actually match the workbook that
                    produced them. Both are done by hand, on deadline, by people who bill by the hour.
                  </p>
                  <p>
                    The diff engine matches sheets by name, normalizes values so formatting noise doesn&apos;t register as a
                    change, and filters by a materiality threshold in dollars, because a $3 rounding difference is
                    not what anyone is looking for. The interface borrows from code review: side-by-side panes, linked
                    scrolling, keyboard navigation between changes.
                  </p>
                  <p>
                    The reconciliation half checks the PDF return against workbook cells, and handles sign flips, since
                    debits and credits legitimately reverse between the workpaper and the form. Everything parses
                    client-side, so no tax document ever leaves the machine.
                  </p>
                  <div className="mt-6 pt-4 border-t border-slate-700">
                    <a
                      href="https://github.com/krrishapatel/Excel-Diff-Tool"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-blue-300 hover:text-blue-200 text-sm"
                    >
                      github ↗
                    </a>
                  </div>
                </div>
              </div>
            )}

            {SHOW_HIDDEN_PROJECTS && selectedProject === 'doctoapi' && (
              <div>
                <h2 className="section-heading text-3xl mb-4">Doc to API</h2>
                <div className="text-sm text-slate-400 mb-6">Python • FastAPI • LLMs</div>
                <div className="body-text leading-relaxed space-y-4">
                  <video className="project-shot" src="/projects/doc-to-api/demo.mp4" poster="/projects/doc-to-api/demo-poster.webp" width={1440} height={900} autoPlay muted loop playsInline aria-label="Uploading an invoice PDF, llama3.2 inferring an 11 field schema, saving it as a template, then extracting the invoice with it: 11 of 11 fields found" />
                  <p style={{ marginTop: '0.6rem', fontSize: '0.85rem', fontStyle: 'italic', color: 'var(--chalk-3)' }}>llama3.2 running locally. the model waits (107s and 37s) are sped up.</p>
                  <p>
                    Upload a document, get a typed REST API over the data inside it. The alternatives are all worse in a
                    specific way: manual entry is slow and error-prone, enterprise document AI is heavy to set up, and
                    hand-written regex parsers break the moment a vendor changes their invoice layout.
                  </p>
                  <p>
                    It infers the schema from the document first, then extracts against it. That order is what lets the
                    same endpoint
                    handle invoices, contracts, resumes, and medical forms without per-format configuration.
                  </p>
                  <p>
                    Scanned PDFs and photos (PNG, JPEG, TIFF) are read with OCR first, page by page, so a mixed document
                    only pays for OCR on its scanned pages.
                  </p>
                  <p>
                    In the demo it reads an invoice, infers an 11-field schema, saves it as a template and extracts all 11
                    fields. Usage is metered per Stripe tier (50, 1,000 or 10,000 extractions a month), and a failed
                    extraction is never counted.
                  </p>
                  <div className="mt-6 pt-4 border-t border-slate-700">
                    <a
                      href="https://github.com/krrishapatel/Doc-To-API"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-blue-300 hover:text-blue-200 text-sm"
                    >
                      github ↗
                    </a>
                  </div>
                </div>
              </div>
            )}

            {SHOW_HIDDEN_PROJECTS && selectedProject === 'open-source' && (
              <div>
                <h2 className="section-heading text-3xl mb-4">Open Source Contributions</h2>
                <div className="text-sm text-slate-400 mb-6">Python • OpenTelemetry • MLX • PyTorch • Supervisor</div>
                <div className="body-text leading-relaxed space-y-4">
                  <img className="project-shot" src="/projects/supervisor-diff.webp" alt="Diff of the Supervisor fix: decoding with errors set to replace, so a multi-byte character split in a log no longer crashes the read" width={1606} height={674} loading="lazy" />
                  <p>
                    Fixing bugs in large codebases I didn&apos;t write. The work is mostly reading: finding
                    where a project&apos;s own conventions say the fix belongs, then making the smallest change that closes
                    the gap without disturbing anything around it.
                  </p>
                  <div className="detail-list">
                    <div className="detail-row detail-blue">
                      <p><strong>OpenTelemetry Python</strong> (merged): documentation named an environment variable that didn&apos;t match the one the code actually reads. <a href="https://github.com/open-telemetry/opentelemetry-python-contrib/pull/4912" target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="text-blue-300 hover:text-blue-200">PR #4912 ↗</a></p>
                    </div>
                    <div className="detail-row detail-blue">
                      <p><strong>MLX and PyTorch</strong> (bug reports): PyTorch triaged three as silent-correctness bugs and MLX fixed one. <a href="https://github.com/ml-explore/mlx/issues/4317" target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="text-blue-300 hover:text-blue-200">MLX #4317 ↗</a>, <a href="https://github.com/pytorch/pytorch/issues/193753" target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="text-blue-300 hover:text-blue-200">PyTorch #193753 ↗</a>, <a href="https://github.com/pytorch/pytorch/issues/193754" target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="text-blue-300 hover:text-blue-200">#193754 ↗</a>, <a href="https://github.com/pytorch/pytorch/issues/193755" target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="text-blue-300 hover:text-blue-200">#193755 ↗</a></p>
                    </div>
                    <div className="detail-row detail-blue">
                      <p><strong>Supervisor</strong> (open): a multi-byte character split across a buffer boundary crashed decoding; also added the real-time signals (SIGRTMIN..SIGRTMAX) missing from the signal table. <a href="https://github.com/Supervisor/supervisor/pull/1721" target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="text-blue-300 hover:text-blue-200">PR #1721 ↗</a>, <a href="https://github.com/Supervisor/supervisor/pull/1719" target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="text-blue-300 hover:text-blue-200">PR #1719 ↗</a></p>
                    </div>
                  </div>
                  <div className="mt-6 pt-4 border-t border-slate-700">
                    <a
                      href="https://github.com/krrishapatel"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-blue-300 hover:text-blue-200 text-sm"
                    >
                      github ↗
                    </a>
                  </div>
                </div>
              </div>
            )}

            {SHOW_HIDDEN_PROJECTS && selectedProject === 'medical-llm' && (
              <div>
                <h2 className="section-heading text-3xl mb-4">Ragchat</h2>
                <div className="text-sm text-slate-400 mb-6">Python • FastAPI • ChromaDB • Ollama</div>
                <div className="body-text leading-relaxed space-y-4">
                  <video className="project-shot" src="/projects/ragchat/demo.mp4" poster="/projects/ragchat/demo-poster.webp" width={1440} height={900} autoPlay muted loop playsInline aria-label="Ingesting a three-page sample handbook into 3 chunks, then asking how many days a week you can work remotely. The answer says up to three, with written approval for more, citing page 2, and the three retrieved passages show beside it" />
                  <p style={{ marginTop: '0.6rem', fontSize: '0.85rem', fontStyle: 'italic', color: 'var(--chalk-3)' }}>real speed, with llama3.2 running locally.</p>
                  <p>
                    Upload a PDF, ask it a question, and get an answer that cites the passages it came from. Each document is split into chunks, embedded and stored in ChromaDB. A question is embedded the same way, matched against the closest chunks, and handed to a local LLM to write a cited answer. In the demo, a handbook asked how many days a week you can work remotely answers up to three, with written approval for more, and cites page 2.
                  </p>
                  <p>
                    Everything runs locally through Ollama, with llama3.2 writing the answers and nomic-embed-text doing the embeddings, and nothing quietly falls back to a hosted model. There is a FastAPI server, a CLI for ingesting, querying and forgetting documents, and a Docker setup that runs Ollama alongside the API.
                  </p>
                  <div className="mt-6 pt-4 border-t border-slate-700">
                    <a
                      href="https://github.com/krrishapatel/Ragchat"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-blue-300 hover:text-blue-200 text-sm"
                    >
                      github ↗
                    </a>
                  </div>
                </div>
              </div>
            )}
            {SHOW_HIDDEN_PROJECTS && selectedProject === 'equity-forecaster' && (
              <div>
                <h2 className="section-heading text-3xl mb-4">Order Book Market Impact</h2>
                <div className="text-sm text-slate-400 mb-6">Python • pandas • SciPy • Matplotlib</div>
                <div className="body-text leading-relaxed space-y-4">
                  <img className="project-shot" src="/projects/blockhouse-impact.webp" alt="Slippage against order size for CRWV, with linear, power law and square root fits" width={1400} height={1109} loading="lazy" />
                  <p>
                    The question: if you send a market order of a given size, how much worse is your average fill than the best price? I simulated orders of 100 to 5,000 shares against 5,000 order book snapshots per ticker, walking the book level by level to measure the slippage.
                  </p>
                  <p>
                    Then I fit linear and power law models to slippage against order size. The power law won clearly for CRWV and FROG, which means impact grows sub-linearly: doubling the order less than doubles the slippage. SOUN came out close to linear.
                  </p>
                  <div className="overflow-x-auto">
                    <table className="w-full text-sm text-slate-300">
                      <caption className="caption-bottom text-left text-sm pt-2" style={{ color: 'var(--chalk-3)' }}>fit quality (R²) of each model on 5,000 snapshots per stock. bold is the best fit.</caption>
                      <thead><tr className="text-slate-400"><th className="py-2 px-3 text-left font-normal">stock</th><th className="py-2 px-3 text-right font-normal">linear</th><th className="py-2 px-3 text-right font-normal">power law</th><th className="py-2 px-3 text-right font-normal">square root</th></tr></thead>
                      <tbody>
                      <tr className="border-t border-slate-700/60"><td className="py-2 px-3">CRWV</td><td className="py-2 px-3 text-right tabular-nums">0.42</td><td className="py-2 px-3 text-right tabular-nums text-slate-100 font-semibold">0.85</td><td className="py-2 px-3 text-right tabular-nums">0.64</td></tr>
                      <tr className="border-t border-slate-700/60"><td className="py-2 px-3">FROG</td><td className="py-2 px-3 text-right tabular-nums">0.40</td><td className="py-2 px-3 text-right tabular-nums text-slate-100 font-semibold">0.85</td><td className="py-2 px-3 text-right tabular-nums">0.61</td></tr>
                      <tr className="border-t border-slate-700/60"><td className="py-2 px-3">SOUN</td><td className="py-2 px-3 text-right tabular-nums text-slate-100 font-semibold">0.99</td><td className="py-2 px-3 text-right tabular-nums">0.86</td><td className="py-2 px-3 text-right tabular-nums">0.97</td></tr>
                      </tbody>
                    </table>
                  </div>
                  <p>
                    The second half sets up the execution problem: split a large order across a trading day to minimize total impact. Linear impact has a closed form through Lagrange multipliers, power law impact needs numerical optimization, and impact that changes through the day calls for dynamic programming.
                  </p>
                </div>
              </div>
            )}
            {SHOW_HIDDEN_PROJECTS && selectedProject === 'trading-bot' && (
              <div>
                <h2 className="section-heading text-3xl mb-4">IMC Prosperity 2026</h2>
                <div className="text-sm text-slate-400 mb-6">Python • pytest • Backtesting</div>
                <div className="body-text leading-relaxed space-y-4">
                  <img className="project-shot" src="/projects/imc-prosperity.webp" alt="Round 1 backtest over three days: pepper root price climbing from 10,000 to 13,000 and profit reaching about 236 thousand, with osmium slightly negative" width={1600} height={1027} loading="lazy" />
                  <p>
                    My work for IMC Prosperity 2026, a trading competition where each round adds new products and you upload a Python trader that runs against the exchange. The repo holds my trader versions, data and research scripts for rounds one and two.
                  </p>
                  <p>
                    The upload only checks that a Trader class with a run method exists, so a file with a syntax error looked exactly like a working one until submission. Every trader in every round is now imported and checked in CI first. Backtests run on an open-source backtester, credited in the repo.
                  </p>
                  <div className="mt-6 pt-4 border-t border-slate-700">
                    <a
                      href="https://github.com/krrishapatel/IMC-Prosperity2026"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-blue-300 hover:text-blue-200 text-sm"
                    >
                      github ↗
                    </a>
                  </div>
                </div>
              </div>
            )}
            {selectedProject === 'egfr-poster' && (
              <div>
                <h2 className="section-heading text-3xl mb-4">A Systematic Review of Implementing the Race-Free Equations for Estimating Glomerular Filtration Rate</h2>
                <div className="text-sm text-slate-400 mb-6">Poster • Inaugural Anti-Racism in MedEd Symposium</div>
                <div className="body-text leading-relaxed space-y-4">
                  <a href="/research/egfr-poster.webp" target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="block">
                    <img className="project-shot" src="/research/egfr-poster.webp" alt="Poster: a systematic review of implementing the race-free CKD-EPI 2021 equation for estimating glomerular filtration rate, with background, objectives, design, a sample timeline from the University of Washington, a PRISMA flow diagram, and recommendations on communication, assays, programming and reporting" width={3024} height={2160} loading="lazy" decoding="async" />
                  </a>
                  <p>
                    A systematic review with The Warren Alpert Medical School of Brown University and the Institute for Healing and Justice in Medicine. In 2021 a race-free equation for kidney function replaced the old race-based one, but by 2022 only about 30% of surveyed US labs had switched. We reviewed how hospitals and labs that made the switch did it, to give others a playbook.
                  </p>
                  <div className="pt-2">
                    <a href="/research/egfr-poster.webp" target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className="text-blue-300 hover:text-blue-200 text-sm">open full size ↗</a>
                  </div>
                </div>
              </div>
            )}

            {selectedProject === 'grow' && (
              <div>
                <h2 className="section-heading text-3xl mb-4">Grow – J.P. Morgan Code for Good</h2>
                <div className="text-sm text-slate-400 mb-6">React • Spring Boot • PostgreSQL • Firebase</div>
                <div className="body-text leading-relaxed space-y-4">
                  <video className="project-shot" src="/projects/grow/demo.mp4" poster="/projects/grow/demo-poster.webp" width={1440} height={900} autoPlay muted loop playsInline aria-label="The student dashboard with upcoming events and an RSVP, then the events, programs, learning and progress tabs, then the admin dashboard with user growth and course completion charts" />
                  <p>
                    Built at J.P. Morgan&apos;s Code for Good for International Girls Academy, which was running its programs across too many separate tools. Grow puts them behind one login, with a different view for students, parents, volunteers and staff.
                  </p>
                  <p>
                    Students RSVP to events, track their modules, and watch a plant grow as they earn XP. Staff get an admin dashboard with engagement and course completion charts.
                  </p>
                  <p>
                    It was a team build. My part was the welcome page, the student dashboard, the events page, the sign-up flow and the app&apos;s routing. The clip runs on the sample data the team built in.
                  </p>
                </div>
              </div>
            )}

            {SHOW_HIDDEN_PROJECTS && selectedProject === 'healthcare-analytics' && (
              <div>
                <h2 className="section-heading text-3xl mb-4">Heart Disease AI Platform</h2>
                <div className="text-sm text-slate-400 mb-6">Python • scikit-learn • SHAP • LIME</div>
                <div className="body-text leading-relaxed space-y-4">
                  <video className="project-shot" src="/projects/heart/demo.mp4" poster="/projects/heart/demo-poster.webp" width={1440} height={900} autoPlay muted loop playsInline aria-label="The platform loading 899 patients from four hospitals, training six models with accuracies from 0.761 to 0.833, then scoring three sample patients: one critical at 0.950 and two very low, each with its top risk factors" />
                  <img className="project-shot" src="/projects/heart-disease.webp" alt="ROC curve on 180 held-out patients with AUC 0.872 and accuracy 0.817, beside the top eight SHAP feature importances led by chest pain type" width={1600} height={1000} loading="lazy" />
                  <p>
                    Predicts a patient&apos;s cardiac risk on a 0 to 1 scale and explains it. Every prediction comes with SHAP and LIME breakdowns of which features pushed the score up or down, and lands in one of five risk bands from Very Low to Critical.
                  </p>
                  <img className="project-shot" src="/projects/heart/models.webp" alt="Six models on 180 held-out patients: Random Forest accuracy 0.833 and AUC 0.875, voting ensemble 0.817 and 0.872, SVM 0.811 and 0.863, logistic regression 0.806 and 0.884, gradient boosting 0.789 and 0.852, neural network 0.761 and 0.828" width={1600} height={900} loading="lazy" />
                  <p>
                    It trains five scikit-learn models (random forest, gradient boosting, a neural network, SVM and logistic regression), plus XGBoost when it is installed, and combines them into a soft-voting ensemble. On a held-out 20% split the ensemble reached 81.7% accuracy and 0.87 AUC, against a 55% baseline.
                  </p>
                  <p>
                    The data is the raw UCI heart disease files from four centers, 899 patients. Each patient is 76 fields wrapped over about ten lines, and one file carries corrupted bytes. The cleaned version online only has one hospital, so parsing the raw files is how it gets all four.
                  </p>
                  <div className="mt-6 pt-4 border-t border-slate-700">
                    <a
                      href="https://github.com/krrishapatel/Heart-Disease-AI-Platform"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-blue-300 hover:text-blue-200 text-sm"
                    >
                      github ↗
                    </a>
                  </div>
                </div>
              </div>
            )}
            {selectedProject === 'llm-optimizer' && (
              <div>
                <h2 className="section-heading text-3xl mb-4">LLM Runtime Optimizer</h2>
                <div className="text-sm text-slate-400 mb-6">Python • PyTorch • ONNX Runtime</div>
                <div className="body-text leading-relaxed space-y-4">
                  <img className="project-shot" src="/projects/llm-optimizer.webp" alt="DistilBERT shrinking 48 percent from 253 MB to 132 MB with dynamic int8; at 32 tokens the speed change is inside the noise, and at 128 tokens int8 is 1.5x slower" width={1600} height={1000} loading="lazy" />
                  <p>Quantization almost always makes a model smaller. Whether it also makes it faster is a separate question, and on a lot of hardware the answer is no. This tool prints both numbers and flags when a latency difference is inside the run-to-run noise.</p>
                  <video className="project-shot" src="/projects/llm-optimizer/demo.mp4" poster="/projects/llm-optimizer/demo-poster.webp" width={1440} height={900} autoPlay muted loop playsInline aria-label="LLM optimizer run on bert-base-uncased: 58.6 percent smaller after dynamic int8, but 0.57x as fast at 32 tokens" />
                  <p style={{ marginTop: '0.6rem', fontSize: '0.85rem', fontStyle: 'italic', color: 'var(--chalk-3)' }}>a fresh run on bert-base on an M4: smaller again, and slower again. model loading is cut short.</p>
                  <p>It applies dynamic INT8, static INT8 or FP16, measures size from the serialized weights, and times both models with warmup and device sync. It can also export to ONNX and write a SageMaker deployment package.</p>
                  <p>On distilbert-base-uncased on Apple Silicon, dynamic int8 took the model from 253 MB to 132 MB, 48% smaller. At 128 tokens it ran at 0.67x (20 ms to 30 ms), a real, reproducible slowdown.</p>
                  <p>
                    Decoding is where int8 pays off. On DistilGPT-2, ONNX Runtime int8 cut per-token latency 63% (95% CI 60–66%), and the model went from 482 MB to 121 MB. It also cost quality: perplexity rose from 93.7 to 118.9, about 27% worse.
                  </p>
                  <table className="text-sm" style={{ width: '100%', borderCollapse: 'collapse', fontVariantNumeric: 'tabular-nums' }}>
                    <thead>
                      <tr style={{ color: 'var(--chalk-3)', textAlign: 'left', borderBottom: '1px solid var(--chalk-4, #5c554b)' }}>
                        <th style={{ padding: '0.35rem 0.5rem 0.35rem 0', fontWeight: 400 }}>DistilGPT-2 decode</th>
                        <th style={{ padding: '0.35rem 0.5rem', fontWeight: 400, textAlign: 'right' }}>ms / token</th>
                        <th style={{ padding: '0.35rem 0 0.35rem 0.5rem', fontWeight: 400, textAlign: 'right' }}>change</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr><td style={{ padding: '0.35rem 0.5rem 0.35rem 0' }}>PyTorch fp32</td><td style={{ padding: '0.35rem 0.5rem', textAlign: 'right' }}>11.06</td><td style={{ padding: '0.35rem 0 0.35rem 0.5rem', textAlign: 'right', color: 'var(--chalk-3)' }}>baseline</td></tr>
                      <tr><td style={{ padding: '0.35rem 0.5rem 0.35rem 0' }}>ONNX Runtime fp32</td><td style={{ padding: '0.35rem 0.5rem', textAlign: 'right' }}>11.43</td><td style={{ padding: '0.35rem 0 0.35rem 0.5rem', textAlign: 'right', color: 'var(--chalk-3)' }}>no real change</td></tr>
                      <tr style={{ color: 'var(--chalk)' }}><td style={{ padding: '0.35rem 0.5rem 0.35rem 0' }}>ONNX Runtime int8</td><td style={{ padding: '0.35rem 0.5rem', textAlign: 'right' }}>4.07</td><td style={{ padding: '0.35rem 0 0.35rem 0.5rem', textAlign: 'right' }}>63% lower</td></tr>
                    </tbody>
                  </table>
                  <div className="mt-6 pt-4 border-t border-slate-700">
                    <a
                      href="https://github.com/krrishapatel/LLM-Aware-Runtime-Optimizer"
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={(e) => e.stopPropagation()}
                      className="text-blue-300 hover:text-blue-200 text-sm"
                    >
                      github ↗
                    </a>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Footer */}
                  <footer className="fixed bottom-0 left-0 w-full bg-slate-900/80 backdrop-blur-md border-t border-slate-700 py-2">
        <div className="max-w-6xl mx-auto flex justify-end items-center px-5 md:px-8">
          <div className="text-sm text-slate-400">
            <div className="flex space-x-6 md:space-x-8 mb-2">
              <a href="mailto:krrishapatel26@gmail.com" className="nav-link hover:text-blue-400 transition-colors inline-block py-2 md:py-0">email</a>
              <a href="https://linkedin.com/in/krrishapatel" target="_blank" rel="noopener noreferrer" className="nav-link hover:text-blue-400 transition-colors inline-block py-2 md:py-0">linkedin</a>
              <a href="https://github.com/krrishapatel" target="_blank" rel="noopener noreferrer" className="nav-link hover:text-blue-400 transition-colors inline-block py-2 md:py-0">github</a>
            </div>
            <div className="body-text text-xs text-slate-500">
              thanks for stopping by! last updated: december 2026
            </div>
          </div>
          <span id="dot-crane" className="footer-crane hidden md:block">
            <DotCrane width={78} gap={12} dotScale={1.7} reach={150} />
          </span>
        </div>
      </footer>
    </div>
  );
}
