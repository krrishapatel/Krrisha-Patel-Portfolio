import React from 'react';

// A public-domain artwork that closes each blog post, picked for the mood of
// the post rather than to illustrate it. All from the Art Institute of
// Chicago's open-access collection (CC0).

export const ART: Record<string, { alt: string; cap: string; why: string; w: number; h: number }> = {
  'picky-eater': { why: 'so many ways down to the water, and every one of them is mine to pick.', cap: 'new england headlands — hassam, 1899', alt: 'Childe Hassam, New England Headlands, 1899', w: 1000, h: 998 },
  'start-over': { why: 'everything a little loose, and somehow it still holds.', cap: 'fishing in spring — van gogh, 1887', alt: 'Vincent van Gogh, Fishing in Spring, the Pont de Clichy (Asnières), 1887', w: 1164, h: 972 },
  'night-before': { why: 'the lamps aren\u2019t on yet, and everything\u2019s waiting for them.', cap: 'terrace at montmartre — van gogh, 1887', alt: 'Vincent van Gogh, Terrace and Observation Deck at the Moulin de Blute-Fin, Montmartre, 1887', w: 1062, h: 1400 },
  'threading-lady': { why: 'everyone under their own umbrella, each in the middle of their own day.', cap: 'paris street; rainy day — caillebotte, 1877', alt: 'Gustave Caillebotte, Paris Street; Rainy Day, 1877', w: 1200, h: 932 },
  'born-into-it': { why: 'it looks still, but everything’s floating on something deeper.', cap: 'water lilies — monet, 1906', alt: 'Claude Monet, Water Lilies, 1906', w: 1200, h: 1153 },
  'music-hard-drive': { why: 'some places just stick, the way a song does.', cap: 'street in moret — sisley, c. 1890', alt: 'Alfred Sisley, Street in Moret, c. 1890', w: 1200, h: 958 },
  'origami-obsession': { why: 'a stillness that looks like it takes a lot of balance.', cap: 'cranes on snow-covered pine — hokusai, c. 1834', alt: 'Katsushika Hokusai, Cranes on Snow-Covered Pine, c. 1834', w: 644, h: 1400 },
  'three-businesses': { why: 'a few things blooming at once, none of them in a straight line.', cap: 'flower clouds — redon, c. 1903', alt: 'Odilon Redon, Flower Clouds, c. 1903', w: 1200, h: 995 },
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
