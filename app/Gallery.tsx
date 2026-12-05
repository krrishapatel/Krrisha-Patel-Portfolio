'use client';

import { useCallback, useEffect, useState } from 'react';
import CityMap, { cityAnchor } from './CityMap';
import { CITIES, GALLERY, LAYOUTS, ONE_ROW, TRAILS } from './gallery-photos';

// Laid out city by city, in CITIES order (newest first within each, hikes last), and
// stepped through in that same order when one is open.
const ORDERED = CITIES.flatMap((c) => [
  ...GALLERY.filter((p) => p.city === c && !TRAILS.has(p.id)),
  ...GALLERY.filter((p) => p.city === c && TRAILS.has(p.id)),
]);

// A photo with a scale prints that much narrower than its column (a tall photo among wide ones,
// or one of me that shouldn't dominate).
const isVideo = (p: (typeof GALLERY)[number]) => 'video' in p && p.video;

const isBadge = (p: (typeof GALLERY)[number]) => !!(p as { badge?: boolean }).badge;

const scaleOf = (p: (typeof GALLERY)[number]): number => ((p as { scale?: number }).scale ?? 1);

// A city of mostly landscape prints gets two wider columns (on a narrower grid), so its prints
// come out about the size of the tall ones in the four-column cities.
const wideCity = (city: string) => {
  if (ONE_ROW.has(city)) return false;
  const ps = GALLERY.filter((p) => p.city === city && !isBadge(p));
  return ps.filter((p) => p.w > p.h || scaleOf(p) < 1).length / ps.length >= 0.75;
};

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
const when = (d: string) => `${MONTHS[Number(d.slice(5, 7)) - 1]} ${d.slice(0, 4)}`;

// The photos page: every print taped up in loose columns under its city. Clicking one opens it
// large; arrow keys or the side buttons move through them, Escape closes.
export default function Gallery() {
  const [open, setOpen] = useState<number | null>(null);
  const n = ORDERED.length;
  const step = useCallback((by: number) => setOpen((i) => (i === null ? i : (i + by + n) % n)), [n]);

  useEffect(() => {
    if (open === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(null);
      else if (e.key === 'ArrowRight') step(1);
      else if (e.key === 'ArrowLeft') step(-1);
    };
    window.addEventListener('keydown', onKey);
    const { overflow } = document.body.style;
    document.body.style.overflow = 'hidden';
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = overflow;
    };
  }, [open, step]);

  const [cols, setCols] = useState(2);
  useEffect(() => {
    const wide = window.matchMedia('(min-width: 1024px)');
    const mid = window.matchMedia('(min-width: 768px)');
    const set = () => setCols(wide.matches ? 4 : mid.matches ? 3 : 2);
    set();
    wide.addEventListener('change', set);
    mid.addEventListener('change', set);
    return () => {
      wide.removeEventListener('change', set);
      mid.removeEventListener('change', set);
    };
  }, []);

  // Masonry by hand: deal the prints into columns so the columns end as level as possible (biggest
  // prints first, each into the shortest column, then swaps that even out what's left), and keep
  // each column in page order. A city with only a few photos still spreads across the full width.
  const columnsFor = (city: string) => {
    const n = wideCity(city) ? Math.min(cols, 2) : cols;
    type Item = { p: (typeof ORDERED)[number]; i: number; h: number };
    const items: Item[] = [];
    ORDERED.forEach((p, i) => {
      if (p.city === city)
        items.push({ p, i, h: isBadge(p) ? 0 : scaleOf(p) * (p.h / p.w) + 0.08 });
    });
    if (ONE_ROW.has(city) && items.length <= n) return items.map((x) => [x]);
    const layout = LAYOUTS[city];
    if (layout && layout.length === n)
      return layout.map((ids) => ids.map((id) => items.find((x) => x.p.id === id)).filter((x): x is Item => !!x));
    const out: Item[][] = Array.from({ length: n }, () => []);
    const sum = (col: Item[]) => col.reduce((t, x) => t + x.h, 0);
    [...items].sort((a, b) => b.h - a.h || a.i - b.i).forEach((it) => {
      const hs = out.map(sum);
      out[hs.indexOf(Math.min(...hs))].push(it);
    });
    const spread = () => {
      const hs = out.map(sum);
      return Math.max(...hs) - Math.min(...hs);
    };
    for (let round = 0; round < 40; round++) {
      let best = spread();
      let move: (() => void) | null = null;
      for (let a = 0; a < n; a++)
        for (let b = 0; b < n; b++) {
          if (a === b) continue;
          for (let x = 0; x < out[a].length; x++) {
            // Move one print from a to b, or swap it with one of b's.
            for (let y = -1; y < out[b].length; y++) {
              const A = out[a], B = out[b];
              const ax = A[x], by = y < 0 ? null : B[y];
              A.splice(x, 1);
              if (by) B.splice(y, 1, ax); else B.push(ax);
              if (by) A.splice(x, 0, by);
              const s2 = spread();
              if (by) { A.splice(x, 1); B.splice(y, 1, by); } else B.pop();
              A.splice(x, 0, ax);
              if (s2 < best - 1e-9) {
                best = s2;
                move = () => {
                  out[a].splice(x, 1);
                  if (by) { out[b].splice(y, 1, ax); out[a].splice(x, 0, by); } else out[b].push(ax);
                };
              }
            }
          }
        }
      if (!move) break;
      move();
    }
    // ORDERED already puts hikes after the rest, so page order keeps them at the column bottoms.
    out.forEach((col) => col.sort((a, b) => a.i - b.i));
    // Columns left to right by their first print, so the top row reads in page order.
    out.sort((a, b) => (a[0]?.i ?? Infinity) - (b[0]?.i ?? Infinity));
    return out;
  };

  const photo = open === null ? null : ORDERED[open];

  return (
    <>
      <CityMap />
      {CITIES.map((city) => (
        <section key={city} id={cityAnchor(city)} className="lens-city" aria-label={city}>
          <h3 className="lens-city-name">{city}</h3>
            <div className={`lens-grid${wideCity(city) ? ' is-wide' : ''}`}>
              {columnsFor(city).map((col, c) => (
                <div key={c} className="lens-col">
                  {col.map(({ p, i }) => (
                    <button
                      key={p.id}
                      type="button"
                      className={`lens-print${isBadge(p) ? ' lens-above' : ''}`}
                      style={{
                        ...(isBadge(p) ? {} : { ['--tilt' as string]: `${[-1.6, 1.2, -0.8, 1.8, -2.1, 0.9, 1.5, -1.1][i % 8]}deg` }),
                        ...(scaleOf(p) < 1 ? { width: `${scaleOf(p) * 100}%` } : {}),
                      }}
                      onClick={() => setOpen(i)}
                      aria-label={`Open photo: ${p.place}`}
                    >
                      {isVideo(p) ? (
                        <video src={`/photos/gallery/${p.id}.mp4`} poster={`/photos/gallery/${p.id}-sm.webp`} width={p.w} height={p.h} muted autoPlay loop playsInline preload="metadata" aria-label={p.alt} style={{ aspectRatio: `${p.w} / ${p.h}`, objectFit: 'cover', objectPosition: 'top' }} />
                      ) : (
                        <img src={`/photos/gallery/${p.id}-sm.webp`} alt={p.alt} width={p.w} height={p.h} loading="lazy" decoding="async" />
                      )}
                    </button>
                  ))}
                </div>
              ))}
            </div>
        </section>
      ))}

      {photo && (
        <div className="lens-box" role="dialog" aria-modal="true" aria-label={photo.place} onClick={() => setOpen(null)}>
          <figure className="lens-box-print" onClick={(e) => e.stopPropagation()}>
            {isVideo(photo) ? (
              <video key={photo.id} src={`/photos/gallery/${photo.id}.mp4`} poster={`/photos/gallery/${photo.id}-sm.webp`} muted autoPlay loop playsInline aria-label={photo.alt} />
            ) : (
              <img src={`/photos/gallery/${photo.id}.webp`} alt={photo.alt} />
            )}
            <figcaption>
              <span>{photo.place}</span>
              <span className="lens-box-when">{when(photo.date)}</span>
            </figcaption>
          </figure>
          <button type="button" className="lens-nav lens-prev" aria-label="Previous photo" onClick={(e) => { e.stopPropagation(); step(-1); }}>←</button>
          <button type="button" className="lens-nav lens-next" aria-label="Next photo" onClick={(e) => { e.stopPropagation(); step(1); }}>→</button>
          <button type="button" className="lens-close" aria-label="Close" onClick={() => setOpen(null)}>×</button>
        </div>
      )}
    </>
  );
}
