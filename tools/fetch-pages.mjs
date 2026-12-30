// Fetches the official pages behind unverified apps and hosts (homepage, official and documentation links,
// and every access fact's source), keeping each page's readable text, so a review session can compare the
// listing's facts with what its own pages say. Runs in GitHub Actions ("Fetch pages for verification"),
// where the network reaches these sites; output goes to the `pages-cache` branch.
//
// Decision 127: more pages on a listing's own site (more paths, links by their words, the sitemap, help centres, hosts'
// billing docs), robots.txt respected, bot walls left alone, short pages rendered after the network settles, technical
// failures retried on later runs and read from the Wayback Machine's latest copy, payment logos kept as quotable lines,
// listings in order of reach, and likely junk listed for the owner instead of fetched.
//
// Usage: node tools/fetch-pages.mjs [--all] [--max-listings N] [--offset N] [--out pages-cache] [--retries prev/retries.json]
//   (--all: verified listings too; no --max-listings: every listing that is due, within the time limit)
import { domainOf, SHARED_SITE } from './sitekey.mjs';
import { registrableDomain } from './autoresearch.mjs';
import { robotsAllows } from './discover.mjs';
import { reach, junkReason } from './priority.mjs';
import { reviewStale } from './apply-verification.mjs';
import { readFileSync, writeFileSync, readdirSync, mkdirSync, rmSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const OUT = join(root, arg('--out', 'pages-cache'));
const ALL = process.argv.includes('--all');
// Listings per run (seed first, then imported in turn), so every page of a listing fits the time budget; the
// imported part rotates by day, or starts at --offset.
const MAX = arg('--max-listings', '') === '' ? Infinity : +arg('--max-listings');
const RETRIES = arg('--retries', join(root, 'pages-cache-prev', 'retries.json'));
const OFFSET = arg('--offset', null);
export const RULES = { perListing: 24, discovered: 8, fromSitemap: 4, sitemapFiles: 3, retryMaxDays: 8, retryGiveUp: 6, settleMs: 1500, maxChars: 60000, timeoutMs: 25000, concurrency: 6, renderBelowChars: 800, budgetMs: 33 * 60000, hardStopMs: 38 * 60000 };
// A single page may never hold up the run: after `ms` it counts as a timeout.
const hardStop = (p, ms) => Promise.race([p, new Promise((resolve) => setTimeout(() => resolve({ status: 0, error: 'timeout (hard stop)' }), ms).unref())]);
// Common official pages that often hold pricing and payment facts, on a listing's own site only (decision 127, item 6),
// and billing documentation for hosting providers (item 15).
export const EXTRA_PATHS = ['/pricing', '/plans', '/faq', '/terms', '/billing', '/premium', '/upgrade', '/subscribe', '/help/billing', '/legal/terms', '/tos'];
export const HOST_PATHS = ['/docs/billing', '/docs/payment-methods', '/help/payment'];

// suggested: addresses a maker gave for this listing (tools/suggested-pages.mjs, item 19), read right after its home page.
export function urlsOf(r, { suggested = [] } = {}) {
  const out = [r.url, ...suggested, ...(r.official_urls || []), ...(r.documentation_urls || [])];
  const visit = (o) => { if (!o || typeof o !== 'object') return; if (Array.isArray(o)) return o.forEach(visit); if (typeof o.source_url === 'string') out.push(o.source_url); for (const v of Object.values(o)) if (v && typeof v === 'object') visit(v); };
  visit(r.access); visit(r.data_centers); visit(r.gpu_types); visit(r.publisher_region); visit(r.provider_region); visit(r.interface_languages);
  // The publisher's own store listings, and its pricing, plans, FAQ and terms pages if they exist.
  out.push(...(r.app_store_urls || []));
  out.push(...(r.evidence_urls || []));
  // Not on shared sites (Hugging Face, GitHub, the app stores…): their /pricing and /terms are the site's own, not the
  // app's, and huggingface.co/terms is a user's profile.
  try { const u = new URL(r.url || r.official_urls?.[0]); if (!(domainOf(u.href) in SHARED_SITE)) out.push(...[...EXTRA_PATHS, ...(r.type === 'host' ? HOST_PATHS : [])].map((p) => u.origin + p)); } catch {}
  return [...new Set(out.filter((u) => typeof u === 'string' && /^https?:\/\//.test(u)))].slice(0, RULES.perListing);
}
export const ownSite = (r) => { try { const u = new URL(r.url || r.official_urls?.[0]); return domainOf(u.href) in SHARED_SITE ? null : u; } catch { return null; } };

// Links on a listing's home page (or its help centre) worth reading for prices and payments (items 6 and 8): on its own
// site, links whose text or address says pricing, plans, premium, upgrade, billing, subscribe, payment or FAQ; and help
// centre articles (help.<domain>, support.<domain>, <x>.zendesk.com, intercom.help) about free use, prices, plans,
// payments, billing or refunds, or the help centre's front page.
export const LINK_WORDS = /pric|plans?\b|premium|upgrade|billing|subscri|payment|faq|tarif|preise|precios|preços/i;
export const HELP_WORDS = /\bfree\b|pric|plans?\b|payment|pay\b|billing|refund|subscri|charge|invoice/i;
export const helpHost = (h, base) => /\.zendesk\.com$|(^|\.)intercom\.help$|\.helpscoutdocs\.com$|\.freshdesk\.com$/.test(h) || (/^(help|support|docs)\./.test(h) && registrableDomain(h) === registrableDomain(base));
export function pageLinks(html, base, { help = false } = {}) {
  let b; try { b = new URL(base); } catch { return []; }
  const own = []; const helpLinks = [];
  for (const [, href, label] of String(html).matchAll(/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    let u; try { u = new URL(href.replace(/&amp;/g, '&'), base); } catch { continue; }
    if (!/^https?:$/.test(u.protocol)) continue;
    const text = label.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    const key = `${u.pathname} ${text}`;
    if (helpHost(u.hostname, b.hostname)) {
      if (HELP_WORDS.test(key) || (!help && (u.pathname === '/' || /^\/(hc\/[a-z-]+\/?|[a-z]{2}(-[a-z]{2})?\/?)?$/i.test(u.pathname)) && /help|support|faq/i.test(`${u.hostname} ${text}`))) helpLinks.push(u.href);
    } else if (!help && registrableDomain(u.hostname) === registrableDomain(b.hostname) && !(domainOf(u.href) in SHARED_SITE) && LINK_WORDS.test(key)) own.push(u.href);
  }
  return [...new Set([...own.sort((x, y) => /pric|plan/i.test(y) - /pric|plan/i.test(x)), ...helpLinks])];
}
// Sitemap (item 7): the robots.txt Sitemap: lines (or /sitemap.xml); an index is followed one level, 3 files at most.
export const SITEMAP_WORDS = /\/(pricing|plans?|faq|help|billing|payments?|terms|premium|subscri\w*|upgrade)(\/|$|\.html?$)/i;
export const sitemapUrls = (txt) => [...String(txt || '').matchAll(/^\s*sitemap:\s*(\S+)/gim)].map((m) => m[1]);
export const locs = (xml) => [...String(xml || '').matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((m) => m[1].replace(/&amp;/g, '&'));
export function sitemapPicks(urls, base) {
  const b = new URL(base);
  return [...new Set(urls.filter((u) => { try { const x = new URL(u); return registrableDomain(x.hostname) === registrableDomain(b.hostname) && SITEMAP_WORDS.test(x.pathname) && !/\/(blog|news|changelog)\//i.test(x.pathname); } catch { return false; } }))]
    .sort((x, y) => /pric|plan/i.test(y) - /pric|plan/i.test(x) || x.length - y.length).slice(0, RULES.fromSitemap);
}

// Payment logos (item 14): image alt text, aria-labels and image file names that name a way to pay, kept as lines a
// review can quote ("[payment logo] alt: Visa"), because logos have no visible text.
export const PAY_LOGO = /\b(visa|master ?card|american express|amex|paypal|apple ?pay|google ?pay|g ?pay|alipay|wechat ?pay|weixin ?pay|union ?pay|upi|rupay|paytm|phonepe|m-?pesa|pix|boleto|mercado ?pago|gcash|gopay|ovo|dana|momo|airtel money|orange money|jcb|discover|klarna|sepa|ideal|bancontact|bitcoin|usdt|usdc|crypto|kakao ?pay|naver ?pay|line ?pay|toss|maestro|diners)\b/i;
export function paymentLogos(html) {
  const out = [];
  for (const [tag] of String(html).matchAll(/<(img|svg|span|div|a|button|li|i|figure|picture|source)\b[^>]*>/gi)) {
    const attr = (k) => tag.match(new RegExp(`\\b${k}\\s*=\\s*["']([^"']{1,120})["']`, 'i'))?.[1];
    for (const [k, v] of [['alt', attr('alt')], ['aria-label', attr('aria-label')], ['title', /^<img/i.test(tag) ? attr('title') : null]]) if (v && PAY_LOGO.test(v)) out.push(`[payment logo] ${k}: ${v.trim()}`);
    const src = /^<(img|source)/i.test(tag) ? (attr('src') || attr('srcset') || '') : '';
    const file = src.split(/[\s,]/)[0].split('?')[0].split('/').pop();
    if (file && PAY_LOGO.test(file.replace(/[-_.]/g, ' '))) out.push(`[payment logo] file: ${file}`);
  }
  return [...new Set(out)].slice(0, 30);
}
// Bot walls answer 200 with a challenge instead of the page: a refusal, never rendered or fetched another way.
export const BOT_WALL = /just a moment\.\.\.|attention required|verify you are (a )?human|are you a robot|checking your browser|enable javascript and cookies to continue|access denied|request unsuccessful\. incapsula|pardon our interruption|captcha/i;
export const isBotWall = (res) => res.status === 200 && (res.chars || 0) < 3000 && BOT_WALL.test(`${res.title || ''}\n${(res.text || '').slice(0, 1500)}`);
// Failed for a technical reason (no answer, server error, or nothing readable even rendered), so worth a retry and,
// for pages that never answered with a refusal, an archived copy (items 10 and 11). 401, 403, 429, bot walls,
// robots.txt and 404 are not technical failures.
export const technicalFailure = (res) => !res.refused && !res.robots && (res.status === 0 || res.status >= 500 || (res.status === 200 && !(res.chars > 0) && !res.note));

// Pages that load (HTTP 200) but show almost no text because they're built by JavaScript are opened again in
// a headless browser, when Playwright is installed (the fetch workflow installs it). It identifies itself as
// CleverFox's checker, like the plain fetch; pages that refuse automated visitors (401, 403, 429) are left alone.
let browser = null;
async function render(url) {
  try {
    if (!browser) { const { chromium } = await import('playwright'); browser = await chromium.launch(); }
    const page = await browser.newPage({ userAgent: UA_RENDER });
    try {
      const res = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 20000 }).catch(() => null);
      if (!res || res.status() !== 200) return { status: res?.status() || 0, error: 'not rendered (no 200 answer)', refused: [401, 403, 429].includes(res?.status()) };
      // Item 9: wait for the network to settle, scroll once (lazy sections), and read. Nothing is clicked.
      await page.waitForLoadState('networkidle', { timeout: 12000 }).catch(() => {});
      await page.evaluate(() => window.scrollTo(0, document.body ? document.body.scrollHeight : 0)).catch(() => {});
      await page.waitForTimeout(RULES.settleMs);
      const title = await page.title().catch(() => '');
      const text = (await page.evaluate(() => document.body?.innerText || '').catch(() => '')).split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
      const logos = paymentLogos(await page.content().catch(() => ''));
      const all = logos.length ? `${text}\n${logos.join('\n')}` : text;
      return { status: 200, final_url: page.url(), title, chars: all.length, text: all.slice(0, RULES.maxChars), rendered: true };
    } finally { await page.close(); }
  } catch (e) { return { status: 0, error: `render failed: ${String(e.message || e).slice(0, 80)}` }; }
}
const UA_RENDER = 'CleverFox-verify/1.0 (+https://cleverfox.sala.company/)';
const UA = 'Mozilla/5.0 (compatible; CleverFox-verify/1.0; +https://cleverfox.sala.company/)';

// Readable text: no scripts or styles; headings, list items and table cells on their own lines; payment logos at the end.
export function readable(html) {
  const title = (String(html).match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] || '').replace(/\s+/g, ' ').trim();
  const text = String(html)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ').replace(/<svg[\s\S]*?<\/svg>/gi, ' ')
    .replace(/<\/(p|div|li|h[1-6]|tr|section|article|br|td|th|dt|dd)>/gi, '\n').replace(/<br\s*\/?>/gi, '\n')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n))
    .split('\n').map((l) => l.replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n');
  const logos = paymentLogos(html);
  return { title, text: logos.length ? `${text}\n${logos.join('\n')}` : text };
}

// robots.txt per site (cached for the run): what it allows, and its Sitemap: lines.
export function makeRobots(fetchImpl = fetch) {
  const cache = new Map();
  return async (url) => {
    const u = new URL(url);
    if (!cache.has(u.origin)) cache.set(u.origin, (async () => { try { const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 10000); const r = await fetchImpl(`${u.origin}/robots.txt`, { headers: { 'user-agent': UA }, signal: ctl.signal }); clearTimeout(t); return r.ok ? await r.text() : ''; } catch { return ''; } })());
    const txt = await cache.get(u.origin);
    return { allowed: robotsAllows(txt, u.pathname + u.search), txt };
  };
}

export async function fetchPage(url, { fetchImpl = fetch, robots = null, keepHtml = false } = {}) {
  if (robots && !(await robots(url)).allowed) return { status: 0, error: 'robots.txt disallows', robots: true };
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), RULES.timeoutMs);
  try {
    const res = await fetchImpl(url, { redirect: 'follow', signal: ctl.signal, headers: { 'user-agent': UA, accept: 'text/html,application/xhtml+xml,*/*', 'accept-language': 'en' } });
    const type = res.headers?.get?.('content-type') || 'text/html';
    if (!res.ok) return { status: res.status, final_url: res.url, refused: [401, 403, 429].includes(res.status) };
    if (!/html|text|json|xml/.test(type)) return { status: res.status, final_url: res.url, note: `not a text page (${type})` };
    const html = await res.text();
    const { title, text } = readable(html);
    const out = { status: res.status, final_url: /^https?:\/\//.test(res.url || '') ? res.url : url, title, chars: text.length, text: text.slice(0, RULES.maxChars), ...(keepHtml ? { html } : {}) };
    if (isBotWall(out)) return { status: 200, final_url: out.final_url, error: 'bot wall (left alone)', refused: true };
    return out;
  } catch (e) { return { status: 0, error: e.name === 'AbortError' ? 'timeout' : String(e.message || e).slice(0, 100) }; } finally { clearTimeout(t); }
}

// Item 10: the Wayback Machine's latest copy of a page that failed for a technical reason (never a refusal), when
// archive.org's robots.txt allows the availability API and the copy. Labelled with the copy's date; a fact quoted from it
// carries the archived address and date, and the re-check (tools/recheck.mjs) reads the live page later.
export async function archivedCopy(url, { fetchImpl = fetch, robots = null } = {}) {
  const api = `https://archive.org/wayback/available?url=${encodeURIComponent(url)}`;
  if (robots && !(await robots(api)).allowed) return null;
  try {
    const r = await fetchImpl(api, { headers: { 'user-agent': UA, accept: 'application/json' } });
    if (!r.ok) return null;
    const snap = (await r.json())?.archived_snapshots?.closest;
    if (!snap?.available || String(snap.status) !== '200' || !/^\d{14}$/.test(snap.timestamp || '')) return null;
    const copy = `https://web.archive.org/web/${snap.timestamp}id_/${url}`;
    const archivedUrl = `https://web.archive.org/web/${snap.timestamp}/${url}`;
    const res = await fetchPage(copy, { fetchImpl, robots });
    if (!res.text) return null;
    const ts = snap.timestamp;
    return { ...res, final_url: archivedUrl, archived: { url: archivedUrl, date: `${ts.slice(0, 4)}-${ts.slice(4, 6)}-${ts.slice(6, 8)}` } };
  } catch { return null; }
}

// Item 11: technical failures are tried again on later runs, waiting 1, 2, 4, then 8 days, and given up after 6; a
// success clears the record. Refusals are recorded once and never retried (or fetched another way).
export function noteResult(retries, url, res, now = new Date()) {
  if (res.text) { delete retries[url]; return; }
  if (res.refused || res.robots) { retries[url] = { refused: res.error || `HTTP ${res.status}`, at: now.toISOString() }; return; }
  if (!technicalFailure(res)) { delete retries[url]; return; }
  const failures = (retries[url]?.failures || 0) + 1;
  retries[url] = { failures, last_error: res.error || `HTTP ${res.status}`, at: now.toISOString(), next_try: failures >= RULES.retryGiveUp ? null : new Date(+now + Math.min(2 ** (failures - 1), RULES.retryMaxDays) * 86400000).toISOString() };
}
export const retryDue = (e, now = new Date()) => !!e?.next_try && new Date(e.next_try) <= now;

// The listings whose pages a review needs: hand-researched (data/seed) and automatically researched apps and hosts
// (data/imported/apps-researched.json, hosts-researched.json, restored from the data branch), unless already verified
// (seed status, a stored review in data/reviews/verifications.json, or rules from official data in autoverify.json), or
// reviewed in the last 30 days (unless one of their pages is due a retry). Seed listings first, then by reach (item 16);
// likely junk is set aside (item 17). Each keeps its file so a review can name it.
export function toReview({ root: dir = root, all = false, max = Infinity, offset = null, now = new Date(), retries = {}, junk = null } = {}) {
  const readJ = (p) => existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null;
  const seed = readdirSync(join(dir, 'data', 'seed')).filter((f) => f.endsWith('.json')).sort().flatMap((f) => readJ(join(dir, 'data', 'seed', f)).map((r) => ({ ...r, _file: f })));
  const verifs = readJ(join(dir, 'data', 'reviews', 'verifications.json')) || {};
  const seen = new Set(seed.map((r) => r.id));
  const imported = ['apps-researched.json', 'hosts-researched.json'].flatMap((f) => (readJ(join(dir, 'data', 'imported', f)) || []).map((r) => ({ ...r, _file: `imported/${f}` })))
    .filter((r) => !seen.has(r.id) && (seen.add(r.id), true));
  const appstore = readJ(join(dir, 'data', 'imported', 'appstore.json'))?.apps || {};
  const xbuzz = readJ(join(dir, 'data', 'imported', 'x.json'))?.buzz || {};
  const suggested = readJ(join(dir, 'data', 'imported', 'suggested-pages.json'))?.listings || {};
  // Reviewed in the last 30 days (a stored review of a researched listing, or a dated review note on a seed record): not
  // fetched again until then, so each run reaches listings no one has looked at yet.
  const recent = (d) => d && (now - new Date(d)) / 86400000 < 30;
  const reviewedLately = (r) => recent(verifs[r.id]?.reviewed_at) || [...String(r.research_notes || '').matchAll(/Verification review (\d{4}-\d{2}-\d{2})/g)].some((m) => recent(m[1]));
  const retryNow = (r) => urlsOf(r, { suggested: (suggested[r.id] || []).map((x) => x.url) }).some((u) => retryDue(retries[u], now));
  // A maker's suggested page not fetched yet makes the listing due again.
  const newSuggestion = (r) => (suggested[r.id] || []).some((x) => !recent(verifs[r.id]?.reviewed_at) || new Date(x.accepted_at) > new Date(verifs[r.id].reviewed_at));
  // Hidden or merged by a hand correction: not listed, so not worth fetching.
  const corr = readJ(join(dir, 'data', 'corrections.json')) || {};
  const gone = new Set([...(corr.hide || []), ...(corr.merge || [])].map((c) => c.id));
  // A stored review whose facts changed since (the listing was researched again and says something else) is due at once.
  const stale = (r) => reviewStale(r, verifs[r.id]);
  const want = (r) => !gone.has(r.id) && (r.type === 'app' || r.type === 'host') && (all || stale(r) || (r.verification_status !== 'verified' && verifs[r.id]?.verification_status !== 'verified' && (!reviewedLately(r) || retryNow(r) || newSuggestion(r))));
  const set = (r) => { const why = !all && junkReason(r, { appstore }); if (why && junk) junk.push({ id: r.id, name: r.name, reason: why }); return !why; };
  const prio = (r, isSeed) => reach(r, { appstore, xbuzz, seed: isSeed });
  const s = seed.filter(want).filter(set).map((r) => ({ ...r, _reach: prio(r, true) })).sort((a, b) => b._reach - a._reach || a.id.localeCompare(b.id));
  const im = imported.filter(want).filter(set).map((r) => ({ ...r, _reach: prio(r, false) })).sort((a, b) => b._reach - a._reach || a.id.localeCompare(b.id));
  for (const r of [...s, ...im]) r._suggested = (suggested[r.id] || []).map((x) => x.url);
  const room = Math.max(0, max - s.length);
  if (im.length <= room) return [...s, ...im];
  const start = offset != null ? offset % im.length : 0;
  return [...s, ...Array.from({ length: room }, (_, i) => im[(start + i) % im.length])];
}

// One listing's pages: its listed addresses first; the home page's links, help centre and sitemap add up to
// RULES.discovered more (item 6-8, own site only).
export async function discoverFor(r, home, { fetchImpl = fetch, robots = null } = {}) {
  const site = ownSite(r); if (!site || !home?.html) return [];
  const links = pageLinks(home.html, home.final_url || site.href);
  const helpRoots = links.filter((u) => helpHost(new URL(u).hostname, site.hostname) && !HELP_WORDS.test(u)).slice(0, 1);
  const out = links.filter((u) => !helpRoots.includes(u));
  for (const h of helpRoots) { const p = await fetchPage(h, { fetchImpl, robots, keepHtml: true }); if (p.html) out.push(h, ...pageLinks(p.html, p.final_url || h, { help: true }).slice(0, 4)); }
  // Sitemap
  try {
    const rb = robots ? await robots(site.origin + '/') : { txt: '' };
    let maps = sitemapUrls(rb.txt).filter((u) => { try { return registrableDomain(new URL(u).hostname) === registrableDomain(site.hostname); } catch { return false; } });
    if (!maps.length) maps = [site.origin + '/sitemap.xml'];
    const found = []; let files = 0;
    for (const m of maps.slice(0, 2)) {
      if (files >= RULES.sitemapFiles) break;
      const x = await fetchPage(m, { fetchImpl, robots, keepHtml: true }); files++;
      if (!x.html) continue;
      if (/<sitemapindex/i.test(x.html)) {
        const kids = locs(x.html).sort((a, b) => /page|main|en|static|site/i.test(b) - /page|main|en|static|site/i.test(a));
        for (const k of kids) { if (files >= RULES.sitemapFiles) break; const y = await fetchPage(k, { fetchImpl, robots, keepHtml: true }); files++; if (y.html) found.push(...locs(y.html)); }
      } else found.push(...locs(x.html));
    }
    out.push(...sitemapPicks(found, site.href));
  } catch {}
  return [...new Set(out)];
}

async function main() {
  const prevRetries = existsSync(RETRIES) ? JSON.parse(readFileSync(RETRIES, 'utf8')) : {};
  const retries = { ...prevRetries }; const junk = [];
  const list = toReview({ root, all: ALL, max: MAX, offset: OFFSET == null ? null : +OFFSET, retries, junk });
  rmSync(OUT, { recursive: true, force: true }); mkdirSync(join(OUT, 'pages'), { recursive: true });
  const robots = makeRobots();
  // Jobs: every listed address now; a listing's home page adds what it links to when it has been read.
  const jobs = list.flatMap((r) => urlsOf(r, { suggested: r._suggested }).map((u, i) => ({ id: r.id, file: r._file, url: u, n: i, home: i === 0, kind: r._suggested.includes(u) ? 'suggested' : 'listed', r })));
  const count = new Map(list.map((r) => [r.id, urlsOf(r, { suggested: r._suggested }).length]));
  const index = {}; let next = 0; let ok = 0; let inflight = 0; const started = Date.now(); let skipped = 0; let archived = 0;
  const save = (note = '') => {
    writeFileSync(join(OUT, 'index.json'), JSON.stringify({ fetched_at: new Date().toISOString(), listings: list.length, pages: jobs.length, readable: ok, archived, note, junk, index }, null, 1) + '\n');
    writeFileSync(join(OUT, 'retries.json'), JSON.stringify(retries, null, 1) + '\n');
  };
  // Hard stop: whatever is still hanging, save what was fetched and exit before the job's time limit.
  setTimeout(() => { save('stopped at the hard time limit; some pages were not fetched'); console.log(`Hard time limit: saved ${ok} readable pages.`); process.exit(0); }, RULES.hardStopMs).unref();
  const record = (j, res) => {
    const name = `${j.id.replace(/^cf:/, '').replace(/[^a-z0-9.-]+/gi, '_')}__${j.n}.txt`;
    if (res.text) { ok++; writeFileSync(join(OUT, 'pages', name), `URL: ${res.archived ? res.archived.url : j.url}\n${res.archived ? `ARCHIVED: ${res.archived.date} (Wayback Machine copy of ${j.url}, which failed to load: ${res.live_error})\n` : ''}FINAL: ${res.final_url}\nSTATUS: ${res.status}\nTITLE: ${res.title}\nFETCHED: ${new Date().toISOString()}\n\n${res.text}\n`); }
    (index[j.id] ||= { file: j.file, pages: [] }).pages.push({ url: j.url, kind: j.kind, file: res.text ? `pages/${name}` : null, status: res.status, chars: res.chars || 0, rendered: !!res.rendered, error: res.error || res.note || null, final_url: res.final_url || null, ...(res.archived ? { archived: res.archived, label: `archived copy, ${res.archived.date}` } : {}) });
  };
  await Promise.all(Array.from({ length: RULES.concurrency }, async () => {
    for (;;) {
      if (next >= jobs.length) { if (!inflight) break; await new Promise((r) => setTimeout(r, 200)); continue; }
      const j = jobs[next++];
      // Time budget: stop starting pages and save what was fetched (the rest is listed as skipped).
      if (Date.now() - started > RULES.budgetMs) { skipped++; (index[j.id] ||= { file: j.file, pages: [] }).pages.push({ url: j.url, kind: j.kind, file: null, status: 0, chars: 0, error: 'skipped: time budget' }); continue; }
      inflight++;
      try {
        let res = await hardStop(fetchPage(j.url, { robots, keepHtml: j.home }), 45000);
        // Only pages that answered 200 with almost no text (built by JavaScript) are rendered; refusals and bot walls stay refusals.
        if (res.status === 200 && !res.refused && (res.chars || 0) < RULES.renderBelowChars) { const rr = await hardStop(render(j.url), 60000); if (rr.text && rr.chars > (res.chars || 0)) res = { ...rr, html: res.html }; }
        noteResult(retries, j.url, res);
        // Never for a site that refused this checker anywhere (a refusal on one page counts for the whole site).
        const origin = new URL(j.url).origin; const refusedSite = Object.entries(retries).some(([u, e]) => e.refused && !/robots/.test(e.refused) && u.startsWith(origin + '/'));
        if (technicalFailure(res) && !res.text && !refusedSite) { const a = await hardStop(archivedCopy(j.url, { robots }), 45000); if (a?.text) { res = { ...a, live_error: res.error || `HTTP ${res.status}` }; archived++; } }
        record(j, res);
        // The home page's links, help centre and sitemap (own sites only), up to RULES.discovered more pages.
        if (j.home && res.html) {
          const have = new Set(jobs.filter((x) => x.id === j.id).map((x) => x.url));
          const more = (await hardStop(discoverFor(j.r, res, { robots }), 60000).catch(() => [])) || [];
          let n = count.get(j.id);
          for (const u of (Array.isArray(more) ? more : []).filter((u) => !have.has(u)).slice(0, RULES.discovered)) jobs.push({ id: j.id, file: j.file, url: u, n: n++, kind: 'found', r: j.r });
          count.set(j.id, n);
        }
      } finally { inflight--; }
    }
  }));
  save();
  if (browser) await hardStop(browser.close(), 10000);
  console.log(`Fetched ${jobs.length - skipped} of ${jobs.length} pages for ${list.length} listings; ${ok} readable (${archived} from archived copies)${skipped ? `; ${skipped} skipped for time` : ''}; ${junk.length} likely junk set aside for the owner.`);
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main().then(() => process.exit(0));
