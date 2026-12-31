import { NextResponse, type NextRequest } from 'next/server';
import { SECTIONS } from './app/sections';

// When the site's address is written next to other text, like
// "site | linkedin | github" or "(site)", some apps turn the whole line into
// one link. This sends those to the page they were meant for. Ordinary typos
// still get the 404 page.
const EXTRA = '[^A-Za-z0-9_\\-/]';
const SECTION_PLUS_EXTRA = new RegExp(`^/(${SECTIONS.join('|')})/?${EXTRA}`);
const STARTS_WITH_EXTRA = /^\/+[^A-Za-z0-9_./]/;
const OTHER_PROFILE = /(linkedin|github)\.com/i;

function intendedPath(pathname: string): string | null {
  let path = pathname;
  try { path = decodeURIComponent(pathname); } catch {}
  const section = path.match(SECTION_PLUS_EXTRA);
  // "about" is the homepage.
  if (section?.[1] === 'about' || /^\/about\/?$/.test(path)) return '/';
  if (section) return `/${section[1]}`;
  if (STARTS_WITH_EXTRA.test(path) || OTHER_PROFILE.test(path)) return '/';
  return null;
}

export function middleware(request: NextRequest) {
  const path = intendedPath(request.nextUrl.pathname);
  if (!path) return NextResponse.next();
  const url = request.nextUrl.clone();
  url.pathname = path;
  return NextResponse.redirect(url);
}

// Skip files and internal routes.
export const config = { matcher: '/((?!_next/|_vercel/|api/|.*\\.(?:webp|jpe?g|png|svg|ico|mp4|webm|json|wasm|js|css|pdf|xml|txt|html)$).*)' };
