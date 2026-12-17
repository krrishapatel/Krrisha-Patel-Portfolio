'use client';

import { useState } from 'react';
import { CITIES } from './gallery-photos';

// A rough, hand-drawn outline of the US with a pin for each city on the photos page.
// Clicking a pin scrolls to that city's prints. The outline is two slightly different
// traces of the same coastline/border points, so it reads as sketched rather than exact.
const LAND = 'M25.6 24.9 Q40.0 19.3 247.1 18.5 Q454.1 17.7 456.1 15.1 Q458.1 12.4 486.9 22.9 Q515.8 33.4 528.1 35.6 Q540.5 37.9 551.5 35.0 Q562.5 32.2 587.6 48.9 Q612.8 65.5 628.5 78.0 Q644.2 90.4 644.8 112.0 Q645.4 133.7 640.3 142.2 Q635.3 150.7 666.1 143.9 Q697.0 137.1 695.5 131.5 Q694.1 125.9 714.4 123.7 Q734.7 121.5 743.5 108.8 Q752.3 96.1 780.1 95.5 Q808.0 95.0 813.0 88.5 Q818.0 82.0 828.0 70.0 Q838.0 58.0 844.0 55.5 Q850.0 53.0 858.0 56.5 Q866.0 60.0 871.0 76.0 Q876.0 92.0 869.0 99.0 Q862.0 106.0 853.0 113.0 Q844.0 120.0 838.0 126.5 Q832.0 133.0 829.0 138.5 Q826.0 144.0 827.5 149.0 Q829.0 154.0 822.5 157.0 Q816.0 160.0 808.0 163.0 Q800.0 166.0 788.0 170.1 Q775.9 174.1 773.8 177.9 Q771.6 181.8 771.9 189.5 Q772.2 197.2 765.2 203.6 Q758.1 209.9 756.9 215.9 Q755.7 221.8 749.0 234.5 Q742.3 247.2 742.8 256.1 Q743.2 265.1 746.4 273.2 Q749.6 281.4 741.3 285.4 Q733.0 289.4 722.6 298.4 Q712.3 307.4 702.1 313.8 Q692.0 320.1 679.8 330.6 Q667.5 341.0 663.6 354.2 Q659.7 367.5 666.5 388.2 Q673.4 409.0 677.5 425.1 Q681.5 441.3 678.7 456.0 Q675.9 470.7 670.9 472.6 Q665.9 474.5 660.1 465.1 Q654.3 455.6 647.2 440.9 Q640.2 426.2 639.9 412.9 Q639.6 399.5 632.2 390.6 Q624.9 381.6 613.5 383.1 Q602.2 384.7 592.4 379.1 Q582.5 373.5 571.7 373.6 Q560.9 373.8 549.8 374.8 Q538.7 375.8 541.0 385.6 Q543.4 395.3 536.1 396.4 Q528.9 397.4 516.9 393.6 Q504.8 389.9 490.4 387.8 Q475.9 385.7 466.2 390.8 Q456.5 395.9 439.7 408.5 Q422.9 421.2 422.5 438.6 Q422.1 456.1 408.8 451.5 Q395.4 446.9 388.4 432.5 Q381.5 418.2 370.4 401.1 Q359.4 384.1 347.6 390.9 Q335.8 397.7 325.3 392.6 Q314.8 387.5 299.9 366.4 Q285.0 345.4 272.3 350.7 Q259.6 356.0 236.9 355.0 Q214.2 354.0 187.4 343.9 Q160.7 333.9 142.9 333.1 Q125.1 332.4 115.1 317.9 Q105.1 303.5 89.0 297.8 Q73.0 292.0 63.2 273.4 Q53.5 254.9 48.9 243.2 Q44.3 231.4 36.0 219.5 Q27.7 207.6 23.7 195.3 Q19.7 183.1 19.3 167.1 Q18.9 151.2 20.4 135.1 Q21.9 118.9 22.5 95.5 Q23.1 72.0 17.1 51.2 Q11.2 30.5 25.6 24.9Z';
const SKETCH = 'M26.1 22.4 Q41.3 16.4 247.6 17.3 Q453.9 18.2 455.4 14.8 Q456.9 11.4 485.3 22.6 Q513.7 33.8 525.0 34.6 Q536.4 35.5 548.7 34.9 Q561.0 34.3 585.5 49.5 Q610.1 64.8 627.4 78.4 Q644.6 92.0 645.2 112.2 Q645.8 132.4 641.8 140.9 Q637.7 149.3 668.0 142.4 Q698.4 135.5 695.5 130.2 Q692.6 125.0 712.5 124.2 Q732.5 123.5 741.1 109.5 Q749.7 95.5 779.0 95.5 Q808.3 95.5 813.2 88.3 Q818.0 81.0 828.0 68.9 Q837.9 56.8 844.6 55.4 Q851.3 54.1 858.7 56.7 Q866.1 59.4 871.7 75.8 Q877.2 92.2 870.2 99.6 Q863.1 107.0 853.6 113.4 Q844.0 119.7 838.2 126.3 Q832.3 132.8 828.6 138.1 Q825.0 143.4 827.5 148.0 Q829.9 152.6 822.3 156.5 Q814.6 160.4 807.0 163.2 Q799.3 166.1 788.2 168.9 Q777.0 171.6 775.5 174.9 Q774.0 178.2 772.3 187.7 Q770.6 197.2 763.0 204.0 Q755.5 210.8 753.6 216.1 Q751.8 221.4 747.2 234.4 Q742.7 247.4 743.8 256.1 Q744.9 264.9 747.3 273.4 Q749.8 281.8 742.0 286.1 Q734.1 290.4 723.7 299.5 Q713.2 308.6 703.1 314.4 Q693.0 320.2 679.1 331.7 Q665.2 343.2 663.2 356.4 Q661.2 369.7 667.7 389.4 Q674.2 409.1 677.4 426.4 Q680.5 443.7 676.4 457.4 Q672.3 471.0 667.5 470.9 Q662.8 470.8 657.2 463.2 Q651.7 455.7 645.2 440.9 Q638.6 426.0 638.6 414.6 Q638.6 403.1 631.0 392.4 Q623.3 381.6 612.8 384.8 Q602.2 388.0 594.0 381.3 Q585.8 374.6 573.0 373.2 Q560.2 371.9 548.5 375.2 Q536.7 378.5 541.5 385.8 Q546.2 393.1 536.4 394.3 Q526.6 395.5 514.8 392.4 Q503.0 389.4 489.1 386.9 Q475.1 384.3 464.4 389.5 Q453.7 394.7 438.3 408.4 Q422.9 422.2 423.1 439.6 Q423.4 457.1 409.4 453.1 Q395.4 449.1 389.1 432.2 Q382.9 415.3 373.0 400.4 Q363.2 385.5 350.4 393.1 Q337.6 400.8 325.7 393.9 Q313.8 387.0 298.0 366.8 Q282.1 346.6 269.2 349.6 Q256.4 352.7 235.1 353.0 Q213.9 353.3 186.6 341.6 Q159.2 329.8 141.0 330.1 Q122.8 330.4 112.6 316.8 Q102.4 303.2 86.5 299.0 Q70.6 294.8 62.6 273.6 Q54.6 252.5 49.0 241.7 Q43.4 230.9 34.8 218.8 Q26.1 206.7 23.9 196.1 Q21.6 185.4 20.5 168.7 Q19.3 151.9 18.9 134.6 Q18.5 117.3 20.8 94.0 Q23.1 70.8 17.0 49.5 Q10.9 28.3 26.1 22.4Z';

type Pin = { x: number; y: number; label: [number, number]; anchor: 'start' | 'middle' | 'end'; line?: boolean };

// Positions in the map's own units (projected from each city's latitude and longitude).
// The three east-coast cities sit close together, so their names hang off short lines.
const PINS: Record<(typeof CITIES)[number], Pin> = {
  seattle: { x: 47, y: 45, label: [80, 66], anchor: 'start' },
  sf: { x: 46, y: 232, label: [78, 252], anchor: 'start' },
  nyc: { x: 771, y: 176, label: [860, 120], anchor: 'start', line: true },
  philly: { x: 754, y: 191, label: [720, 290], anchor: 'end', line: true },
};

// Places I've been without photos on the page: smaller green dots, named on hover.
const BEEN = [
  { name: 'dallas', x: 430, y: 327, label: [430, 385] },
  { name: 'dc', x: 722, y: 215, label: [785, 305] },
  { name: 'baltimore', x: 736, y: 200, label: [785, 305] },
  { name: 'virginia beach', x: 741, y: 250, label: [785, 305] },
  { name: 'niagara falls', x: 699, y: 139, label: [699, 62] },
  { name: 'orlando', x: 661, y: 408, label: [600, 425] },
  { name: 'chicago', x: 567, y: 154, label: [567, 118] },
  { name: 'indianapolis', x: 589, y: 194, label: [589, 252] },
  { name: 'boston', x: 815, y: 145, label: [845, 178] },
];

// Where i'm from, marked with a star instead of a pin: no photos to jump to.
const HOME = { x: 776, y: 204 };
const starPoints = (cx: number, cy: number, R: number, r: number) =>
  Array.from({ length: 10 }, (_, i) => {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const d = i % 2 ? r : R;
    return `${(cx + d * Math.cos(a)).toFixed(1)},${(cy + d * Math.sin(a)).toFixed(1)}`;
  }).join(' ');

export const cityAnchor = (city: string) => `photos-${city}`;

export default function CityMap() {
  // The green dot tapped last shows its name (phones can't hover); tapping it again hides it.
  const [shown, setShown] = useState<string | null>(null);
  const go = (city: string) =>
    document.getElementById(cityAnchor(city))?.scrollIntoView({ behavior: 'smooth', block: 'start' });

  return (
    <svg className="lens-map" viewBox="-10 -10 1000 500" role="group" aria-label="Map of the cities on this page">
      <path className="lens-map-land" d={LAND} />
      <path className="lens-map-sketch" d={SKETCH} />
      {BEEN.map((b) => (
        <g
          key={b.name}
          className={`lens-been${shown === b.name ? ' is-on' : ''}`}
          tabIndex={0}
          aria-label={`Been to ${b.name}`}
          onClick={() => setShown((n) => (n === b.name ? null : b.name))}
        >
          <circle className="lens-hit" cx={b.x} cy={b.y} r={40} />
          <circle cx={b.x} cy={b.y} r={9} />
          <text x={b.label[0]} y={b.label[1]} textAnchor={b.label[0] === b.x ? 'middle' : 'start'}>{b.name}</text>
        </g>
      ))}
      {CITIES.map((city) => {
        const p = PINS[city];
        const [lx, ly] = p.label;
        return (
          <g
            key={city}
            className="lens-pin"
            role="link"
            tabIndex={0}
            aria-label={`Jump to ${city}`}
            onClick={() => go(city)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                go(city);
              }
            }}
          >
            {p.line && <line className="lens-pin-line" x1={p.x} y1={p.y} x2={lx + (p.anchor === 'end' ? 6 : -6)} y2={ly - 10} />}
            <circle cx={p.x} cy={p.y} r={14} />
            <text x={lx} y={ly} textAnchor={p.anchor}>
              {city}
            </text>
          </g>
        );
      })}
      {/* Home: a star in jersey, named on hover or tap like the green dots. Drawn last so it sits on top. */}
      <g
        className={`lens-been lens-home${shown === 'jersey' ? ' is-on' : ''}`}
        tabIndex={0}
        aria-label="Home: jersey"
        onClick={() => setShown((n) => (n === 'jersey' ? null : 'jersey'))}
      >
        <polygon points={starPoints(HOME.x, HOME.y, 22, 9)} />
        <text x={785} y={305} textAnchor="start">jersey</text>
      </g>
    </svg>
  );
}
