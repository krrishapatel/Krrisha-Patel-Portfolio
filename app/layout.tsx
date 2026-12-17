import './global.css'
import type { Metadata } from 'next'
import { VercelAnalytics } from './VercelAnalytics'
import { PostHog } from './PostHog'
import { META, OG_IMAGE, SITE_URL } from './sections'

// Defaults for the whole site. Each section overrides title, description and
// canonical in [section]/page.tsx; everything below is either shared or a
// fallback, and About's copy is the default because / is About.
export const metadata: Metadata = {
  // Scrapers require absolute image URLs. metadataBase is what lets the
  // relative '/og.png' below resolve to https://…/og.png in the rendered tag —
  // without it Next warns and emits a relative URL that no scraper can fetch.
  metadataBase: new URL(SITE_URL),
  title: META.about.title,
  description: META.about.description,
  alternates: { canonical: '/', types: { 'application/rss+xml': '/feed.xml' } },
  verification: { google: 'LwXtPEpKXOww_JWNXGB_QdvyC_rGmwo8otwF2CT7ggk' },
  openGraph: {
    title: META.about.title,
    description: META.about.description,
    url: '/',
    siteName: 'Krrisha Patel',
    locale: 'en_US',
    type: 'website',
    // The preview card: the site's own three origami figures over the site's
    // own palette and type, so a shared link looks like the page it opens.
    // Without this every link rendered as a bare grey rectangle.
    images: [OG_IMAGE],
  },
  // Twitter/X ignores og: tags in favour of its own. summary_large_image is
  // what makes the card render full-width rather than as a thumbnail.
  twitter: {
    card: 'summary_large_image',
    title: META.about.title,
    description: META.about.description,
    images: [OG_IMAGE.url],
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      'max-video-preview': -1,
      'max-image-preview': 'large',
      'max-snippet': -1,
    },
  },
}

// Tells search engines who the site is about, so a search for her name can
// tie this site to her LinkedIn and GitHub.
const PERSON = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: 'Krrisha Patel',
  url: SITE_URL,
  image: `${SITE_URL}/og.png`,
  jobTitle: 'Student',
  affiliation: { '@type': 'CollegeOrUniversity', name: 'University of Pennsylvania' },
  knowsAbout: ['Artificial intelligence', 'Machine learning', 'Healthcare technology', 'Finance', 'Origami', 'Oil painting'],
  sameAs: ['https://linkedin.com/in/krrishapatel', 'https://github.com/krrishapatel'],
};

// Tells Google what to call the site in search results. Without it Google guessed
// "Vercel" from the domain.
const WEBSITE = {
  '@context': 'https://schema.org',
  '@type': 'WebSite',
  name: 'Krrisha Patel',
  alternateName: ['krrisha patel', 'Krrisha'],
  url: `${SITE_URL}/`,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode
}) {
  return (
    <html lang="en" className="text-slate-100 bg-[#1b1815]">
      <head>
        {/* Fonts load from <head> as one request. They used to be six @imports
            inside the CSS, which the browser can only discover after the CSS
            itself arrives, one extra round trip each before any text drew. */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@300;400;500;600;700;800;900&family=Nunito+Sans:opsz,wght@6..12,300;6..12,400;6..12,500;6..12,600;6..12,700;6..12,800&family=JetBrains+Mono:wght@300;400;500;600;700&family=Playfair+Display:wght@400;500;600;700;800;900&family=Space+Grotesk:wght@300;400;500;600;700&family=Instrument+Serif:ital@0;1&family=Newsreader:ital,opsz,wght@0,6..72,300..600;1,6..72,300..500&family=Caveat:wght@400..700&display=swap" />
      </head>
      <body className="antialiased" suppressHydrationWarning={true}>
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(PERSON) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(WEBSITE) }}
        />
        {children}
        {/* Page views, referrers and countries, in the Vercel dashboard's Analytics tab. No cookies. */}
        <VercelAnalytics />
        {/* Clicks, time on page and visitor paths, in PostHog. Only runs on the live site. */}
        <PostHog />
      </body>
    </html>
  )
}
