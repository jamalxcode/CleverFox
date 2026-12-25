// Review order and "check before review" (decision 127, items 16 and 17). Used by tools/fetch-pages.mjs (which
// listings are fetched first) and tools/activity.mjs (the admin page's "Check before review" and "Needs a URL" lists).
//
// Reach: how many people a listing's facts are likely to help, from signals the catalog already has. Hand-picked
// (seed) listings first, then listings whose stated facts would put them in a guide once verified (free, free tier,
// a way to pay without a card), then App Store ratings and posts on X. GoatCounter has no API key here: not used.
import { AI_NAME_STRICT, AI_DESC, NOT_APP, ACADEMIC } from './appsources.mjs';

export const REACH = { seed: 5, guideFact: 3, ratingsLog: 1, xLog: 2 };
const CARD = new Set(['card_international', 'card_local']);

export function reach(r, { appstore = {}, xbuzz = {}, seed = false } = {}) {
  let s = 0;
  if (seed) s += REACH.seed;
  const a = r.access || {};
  const pm = Array.isArray(a.payment_methods?.value) ? a.payment_methods.value : [];
  if (['free', 'free_tier'].includes(a.free?.value) || pm.some((m) => !CARD.has(m.method) && !m.needs_card && !m.business_only)) s += REACH.guideFact;
  const apple = appstore[r.id]?.apple;
  if (apple?.confirmed && apple.ratings) s += REACH.ratingsLog * Math.log10(1 + apple.ratings);
  const x = xbuzz[r.id];
  if (x?.posts) s += REACH.xLog * Math.log10(1 + x.posts);
  return +s.toFixed(3);
}

// Likely not an AI app, or a look-alike (the rules of decision 112, reused): listed for a look by the owner before its
// pages are fetched. Nothing is hidden automatically; hiding stays a hand correction in data/corrections.json.
const WORDS_SOURCES = new Set(['model-maker', 'same-developer', 'fdroid', 'homebrew', 'app-store', 'app-store-charts']);
export function junkReason(r, { appstore = {} } = {}) {
  if (r.type !== 'app') return null;
  const name = String(r.name || '');
  if (NOT_APP.test(name)) return 'an event or device-management app, not an AI app';
  if (ACADEMIC.test(String(r.publisher_name || r.publisher || ''))) return 'made by a university or school (campus app?)';
  const apple = appstore[r.id]?.apple;
  if (apple?.found && !apple.confirmed && !apple.ever_confirmed) return `App Store seller "${apple.seller}" doesn't match the publisher (look-alike?)`;
  // Researched descriptions start "AI app by <maker>": that prefix says nothing, so only the store's own words count.
  const desc = String(r.description || '').replace(/^AI app by [^:]+:?\s*/i, '');
  // Only for the sources where decision 112 found plain tools (makers' other apps, same-developer apps, F-Droid, Homebrew)
  // and App Store searches and charts, which also bring mainstream apps (Spotify, iMovie).
  if (WORDS_SOURCES.has(r.discovered_via?.source) && !AI_NAME_STRICT.test(name) && !AI_NAME_STRICT.test(desc) && !AI_DESC.test(`${name} ${desc}`)) return `no AI words in its name or description (found via ${r.discovered_via.source})`;
  return null;
}

// A pricing, plans or billing page among the pages read for the listing (its research, or its facts' sources).
export const PRICING_PATH = /pric|plans?\b|billing|premium|subscri|upgrade|payment/i;
export function pricingPageFound(r) {
  const urls = [...(r.research?.pages || []), ...Object.values(r.access || {}).map((c) => c && typeof c === 'object' ? c.source_url : null)].filter(Boolean);
  return urls.some((u) => { try { return PRICING_PATH.test(new URL(u).pathname); } catch { return false; } });
}
