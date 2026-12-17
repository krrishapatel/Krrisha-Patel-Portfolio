// Every photo on the photos page, newest first (the donuts sit last to close out philly);
// the page groups them by city. Each lives in
// public/photos/gallery as <id>-sm.webp (the grid) and <id>.webp (opened).
// w and h are the small file's size, so the grid can hold the space before it loads.
export const GALLERY = [
  { id: "golden-gate-coast-b", city: "sf", date: "2026-07", place: "golden gate coast", alt: "The San Francisco coastline seen from above the Golden Gate", w: 540, h: 720 },
  { id: "pike-place", city: "seattle", date: "2026-07", place: "pike place", alt: "The Public Market Center sign lit red at night", w: 540, h: 720 },
  { id: "balloons", city: "seattle", date: "2026-06", place: "hot air balloon night", alt: "Hot air balloons glowing at dusk over a crowd", w: 540, h: 720 },
  { id: "waterfront-dusk", city: "seattle", date: "2026-07", place: "seattle waterfront", alt: "The waterfront and the Great Wheel at dusk", w: 540, h: 720 },
  { id: "udub", city: "seattle", date: "2026-08", place: "udub", alt: "The University of Washington quad at dusk with a half moon over the brick halls", w: 540, h: 720 },
  { id: "seattle-skyline", city: "seattle", date: "2026-07", place: "the skyline", alt: "The Seattle skyline across the water", w: 540, h: 720 },
  { id: "seattle-from-above-b", city: "seattle", date: "2026-07", place: "south lake union", alt: "Glass towers under heavy gray clouds, the Space Needle and mountains in the distance", w: 540, h: 720 },
  { id: "space-needle", city: "seattle", date: "2026-06", place: "space needle", alt: "The Space Needle rising above dark green trees", w: 540, h: 720 },
  { id: "spheres-b", city: "seattle", date: "2026-08", place: "the spheres", alt: "Inside the Amazon Spheres, a glass dome full of plants", w: 540, h: 720 },
  { id: "sf-bay-light", city: "sf", date: "2026-07", place: "bay", alt: "Sun glittering on dark water in the bay", w: 540, h: 720 },
  { id: "golden-gate", city: "sf", date: "2026-07", place: "golden gate", alt: "The Golden Gate Bridge over blue water", w: 540, h: 720 },
  { id: "lake-22-trail", city: "seattle", date: "2026-06", place: "trail to lake 22", alt: "A small waterfall in a green forest", w: 540, h: 720 },
  { id: "lake-22-above-b", city: "seattle", date: "2026-06", place: "lake 22", alt: "Lake 22 seen from a rock field, with forested slopes around it", w: 540, h: 720 },
  { id: "cascades-b", city: "seattle", date: "2026-07", place: "the cascades", alt: "Pine trees and mountains under big white clouds", w: 540, h: 720 },
  { id: "teneriffe-falls-b", city: "seattle", date: "2026-07", place: "teneriffe falls", alt: "Teneriffe Falls running down a mossy rock face under tall evergreens", w: 540, h: 720 },
  { id: "yc-sign-real", city: "sf", date: "2026-05", place: "yc", alt: "The Y Combinator sign outside its office", w: 720, h: 402, badge: true },
  { id: "robot-barista-v2", city: "sf", date: "2026-07", place: "robot barista", alt: "A robot arm making an iced matcha", w: 463, h: 680, video: true },
  { id: "rittenhouse-b", city: "philly", date: "2025-05", place: "rittenhouse square", alt: "The Duck Girl statue in the reflecting pool at Rittenhouse Square under green trees", w: 540, h: 720 },
  { id: "spring-bloom-b", city: "philly", date: "2025-05", place: "spring bloom", alt: "Bright pink and orange flowers spilling down a building", w: 540, h: 720 },
  { id: "yarn-heart", city: "philly", date: "2025-04", place: "yarn heart", alt: "A heart of red, pink and purple yarn tied onto a chain-link fence", w: 540, h: 720 },
  { id: "schuylkill-gold-b", city: "philly", date: "2025-04", place: "schuylkill river", alt: "The river and skyline from the grass at golden hour", w: 540, h: 720 },
  { id: "tall-ship", city: "philly", date: "2025-04", place: "penn's landing", alt: "A tall ship lit up at night along the waterfront", w: 540, h: 720 },
  { id: "pink-hour-b", city: "philly", date: "2025-03", place: "pink hour", alt: "Bare trees against a pink and lavender sunset", w: 540, h: 720 },
  { id: "golden-street-b", city: "philly", date: "2025-03", place: "golden hour street", alt: "A long city street at golden hour from up high", w: 540, h: 720 },
  { id: "edge-downtown", city: "nyc", date: "2024-07", place: "the edge", alt: "Downtown Manhattan and the Hudson seen from a skyscraper observation deck", w: 540, h: 720 },
  { id: "washington-square", city: "nyc", date: "2025-03", place: "washington square", alt: "Washington Square Park and the city beyond, seen from above", w: 540, h: 720 },
  { id: "nyc-sunset", city: "nyc", date: "2024-07", place: "the edge", alt: "Sunset over the Hudson from a skyscraper observation deck", w: 720, h: 540 },
  { id: "queensboro", city: "nyc", date: "2024-07", place: "queensboro bridge", alt: "The underside of the Queensboro Bridge framing the lit skyline at dusk", w: 720, h: 540 },
  { id: "harbor-sunset", city: "nyc", date: "2024-07", place: "hudson harbor", alt: "Boat masts and the skyline at sunset", w: 720, h: 540 },
  { id: "winter-garden-b", city: "nyc", date: "2024-07", place: "winter garden", alt: "Palm trees inside a glass atrium at sunset", w: 540, h: 720 },
  { id: "rainbow-bagels", city: "nyc", date: "2024-07", place: "rainbow bagels", alt: "Rows of rainbow bagels lining a wall under Wall Street bagel shop signs", w: 540, h: 720 },
  { id: "midtown", city: "nyc", date: "2024-07", place: "midtown at blue hour", alt: "Midtown and the Empire State Building at blue hour from above", w: 720, h: 540 },
  { id: "donuts", city: "philly", date: "2025-05", place: "donuts", alt: "A bakery case of colorful glazed donuts", w: 540, h: 720 },
  // Hidden: these cities aren't in CITIES below, so their photos stay saved but don't show.
  { id: "river-crane-b", city: "chicago", date: "2026-09", place: "chicago river", alt: "A red crane over the Chicago River between glass towers", w: 540, h: 720 },
  { id: "chicago-river", city: "chicago", date: "2026-09", place: "chicago river", alt: "The Chicago River curving between towers", w: 540, h: 720 },
  { id: "chicago-park", city: "chicago", date: "2026-09", place: "grant park", alt: "The skyline over a green park with the sun overhead", w: 540, h: 720 },
  { id: "pier-water", city: "chicago", date: "2026-09", place: "navy pier", alt: "Open blue water with Navy Pier and its wheel in the distance", w: 540, h: 720 },
  { id: "contrails", city: "jersey", date: "2024-11", place: "the meadowlands", alt: "Crossing contrails over marshland at dawn", w: 720, h: 600 },
  { id: "tennis-sunset-v2", city: "jersey", date: "2022-10", place: "after winning counties", alt: "A pink sunset over the tennis courts", w: 720, h: 540 },
  { id: "jersey-shore", city: "jersey", date: "2022-05", place: "asbury park", alt: "The beach and ocean at Asbury Park", w: 720, h: 480 },
] as const;

// Hikes that sit together in their own row at the bottom of their city.
// Hand-set columns for a city on the four-column grid, top to bottom; any city not listed (or a
// narrower screen) is laid out automatically. scale above prints a photo narrower than its column.
export const LAYOUTS: Record<string, string[][]> = {
  // Rows line up: tall daytime views, then wide sunsets into night.
  // The yc sign sits above the robot barista.
  sf: [['golden-gate-coast-b'], ['sf-bay-light'], ['golden-gate'], ['yc-sign-real', 'robot-barista-v2']],
  nyc: [
    ['edge-downtown', 'nyc-sunset'],
    ['washington-square', 'harbor-sunset'],
    ['rainbow-bagels', 'queensboro'],
    ['winter-garden-b', 'midtown'],
  ],
};

// A photo with badge sits unframed above its column, level with the city's name,
// so the prints below it still line up.
// Cities laid out as a single row of prints on a wide screen.
export const ONE_ROW = new Set(['jersey']);

export const TRAILS = new Set(['lake-22-trail', 'lake-22-above-b', 'cascades-b', 'teneriffe-falls-b']);

// The order the city groups appear in on the page.
// To show chicago or jersey again, add it here (and give it a pin in CityMap.tsx).
export const CITIES = [
  'seattle', 'philly', 'sf', 'nyc',
] as const;
