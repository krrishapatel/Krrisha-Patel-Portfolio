import React from 'react';

// A public-domain artwork that closes each blog post, picked for the mood of
// the post rather than to illustrate it. All from the Art Institute of
// Chicago's open-access collection (CC0).

export const ART: Record<string, { alt: string; cap: string; why: string; w: number; h: number }> = {
  'start-over': { why: 'everything a little loose, and somehow it still holds.', cap: 'fishing in spring — van gogh, 1887', alt: 'Vincent van Gogh, Fishing in Spring, the Pont de Clichy (Asnières), 1887', w: 1164, h: 972 },
  'night-before': { why: 'the lamps aren\u2019t on yet, and everything\u2019s waiting for them.', cap: 'terrace at montmartre — van gogh, 1887', alt: 'Vincent van Gogh, Terrace and Observation Deck at the Moulin de Blute-Fin, Montmartre, 1887', w: 1062, h: 1400 },
  'threading-lady': { why: 'everyone under their own umbrella, each in the middle of their own day.', cap: 'paris street; rainy day — caillebotte, 1877', alt: 'Gustave Caillebotte, Paris Street; Rainy Day, 1877', w: 1200, h: 932 },
  'born-into-it': { why: 'it looks still, but everything’s floating on something deeper.', cap: 'water lilies — monet, 1906', alt: 'Claude Monet, Water Lilies, 1906', w: 1200, h: 1153 },
  'rewiring-notes': { why: 'everything half there, still coming out of the fog.', cap: 'morning mist — hiroshige, c. 1833', alt: 'Utagawa Hiroshige, Mishima: Morning Mist, c. 1833', w: 1200, h: 769 },
  'music-hard-drive': { why: 'loud in every direction, and somehow still in rhythm.', cap: 'improvisation no. 30 — kandinsky, 1913', alt: 'Vasily Kandinsky, Improvisation No. 30 (Cannons), 1913', w: 1200, h: 1206 },
  'origami-obsession': { why: 'a stillness that looks like it takes a lot of balance.', cap: 'cranes on snow-covered pine — hokusai, c. 1834', alt: 'Katsushika Hokusai, Cranes on Snow-Covered Pine, c. 1834', w: 644, h: 1400 },
  'three-businesses': { why: 'everything moving at once, and somehow it still makes something.', cap: 'the bewitched mill — franz marc, 1913', alt: 'Franz Marc, The Bewitched Mill, 1913', w: 968, h: 1400 },
  'figure-drawing': { why: 'bold in every corner, nothing hedged.', cap: 'painting with green center — kandinsky, 1913', alt: 'Vasily Kandinsky, Painting with Green Center, 1913', w: 1200, h: 1117 },
  'head-vs-feet': { why: 'everything gone soft and blue, one small light still on.', cap: 'nocturne: blue and gold — whistler, 1872', alt: 'James McNeill Whistler, Nocturne: Blue and Gold—Southampton Water, 1872', w: 1200, h: 793 },
  'bead-collection': { why: 'colour drifting loose, like it fell off something brighter.', cap: 'flower clouds — redon, c. 1903', alt: 'Odilon Redon, Flower Clouds, c. 1903', w: 1200, h: 995 },
};

export default function BlogArt({ id }: { id: string }) {
  const art = ART[id];
  if (!art) return null;
  return (
    <figure className="blog-art">
      <img src={`/blog/${id}.webp`} alt={art.alt} width={art.w} height={art.h} loading="lazy" decoding="async" />
      <figcaption>
        <span className="blog-art-why">{art.why}</span>
        <span className="blog-art-credit">{art.cap}</span>
      </figcaption>
    </figure>
  );
}
