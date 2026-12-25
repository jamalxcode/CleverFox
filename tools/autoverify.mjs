// Rule-based verification from official data (decision 127). For apps and hosts not yet verified, reads what their
// official sources state in structured form and confirms the free fact and ways to pay with a quote, a source URL and
// a date. Nothing is guessed: a fact the official data doesn't state stays as it is, and a stated fact the data
// disagrees with is left for a review (listed as a conflict). The build applies the result (applyAutoVerify).
//
// Sources, each official:
//  1. App Store: Apple's lookup data (price, from tools/appstore.mjs, only for ids it confirmed by seller) and the
//     listing page's "In-App Purchases" line. Free + in-app purchases = free tier; free, none = free; a price = paid only.
//     In-app purchases or a price = App Store billing as a way to pay.
//  2. Code repositories: the licence the GitHub (or GitLab, Codeberg) API states for the listing's own repository.
//     An OSI-approved licence = free (open source). Source-available licences (BSL, PolyForm, Elastic, "other") are not.
//  3. Hugging Face Spaces: Hugging Face's own docs say "ZeroGPU Spaces are available to use for free to all users"; a
//     public, ungated, running Space on ZeroGPU hardware (Hub API) = free tier (a daily GPU quota per visitor). Other
//     Spaces (CPU, paid GPUs, paused, errors) stay unverified: no official page says what using them costs a visitor.
//  4. Google Play: the listing page's price and "In-app purchases", when robots.txt allows; mapped as the App Store.
//  5. F-Droid: the licence F-Droid's index states (F-Droid lists only free and open-source apps) = free.
// Store data describes the store app: it sets an unknown free fact only for store-only listings; for listings with
// their own website it confirms a stated free fact only when it agrees. Ways to pay through the store are added.
//
// Usage: node tools/autoverify.mjs    Output: data/imported/autoverify.json (kept on the data branch)
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { domainOf } from './sitekey.mjs';
import { robotsAllows } from './discover.mjs';
import { inAppPurchases, visibleText, resetForeignFacts } from './autoresearch.mjs';
import { sellerMatches } from './appstore.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(root, 'data', 'imported', 'autoverify.json');
const UA = 'CleverFox-verify/1.0 (+https://cleverfox.sala.company/)';
// refreshDays: a store page or API answer is read again after this; keepDays: a source that fails keeps its last good
// result this long (last-known-good), then the fact goes back to unchecked.
export const RULES = { refreshDays: 7, keepDays: 14, perSourcePerRun: 200, delayMs: 600, timeoutMs: 20000, backoffMs: 30000, maxLimited: 2, budgetMs: 10 * 60000 };

// OSI-approved licences (SPDX ids, opensource.org/licenses). Anything else, including NOASSERTION, "other",
// BUSL-1.1, PolyForm, Elastic-2.0, SSPL and Commons Clause, is not called open source.
export const OSI = new Set(['0BSD', 'AFL-3.0', 'AGPL-3.0', 'AGPL-3.0-only', 'AGPL-3.0-or-later', 'Apache-1.1', 'Apache-2.0', 'APSL-2.0', 'Artistic-2.0', 'BSD-1-Clause', 'BSD-2-Clause', 'BSD-2-Clause-Patent', 'BSD-3-Clause', 'BSD-3-Clause-Clear', 'BSL-1.0', 'CDDL-1.0', 'CECILL-2.1', 'CPAL-1.0', 'ECL-2.0', 'EFL-2.0', 'EPL-1.0', 'EPL-2.0', 'EUPL-1.1', 'EUPL-1.2', 'GPL-2.0', 'GPL-2.0-only', 'GPL-2.0-or-later', 'GPL-3.0', 'GPL-3.0-only', 'GPL-3.0-or-later', 'ISC', 'LGPL-2.1', 'LGPL-2.1-only', 'LGPL-2.1-or-later', 'LGPL-3.0', 'LGPL-3.0-only', 'LGPL-3.0-or-later', 'LPPL-1.3c', 'MIT', 'MIT-0', 'MPL-1.1', 'MPL-2.0', 'MS-PL', 'MS-RL', 'MulanPSL-2.0', 'NCSA', 'OFL-1.1', 'OSL-3.0', 'PostgreSQL', 'UPL-1.0', 'Unlicense', 'Zlib', 'BlueOak-1.0.0', 'CAL-1.0', 'Unicode-DFS-2016']);
const OSI_LOWER = new Map([...OSI].map((x) => [x.toLowerCase(), x]));
export const osiId = (id) => OSI_LOWER.get(String(id || '').toLowerCase()) || null;

// Hugging Face's own statement about using ZeroGPU Spaces (the docs page is read every run; no quote, no Spaces).
export const ZEROGPU_DOC = { url: 'https://huggingface.co/docs/hub/spaces-zerogpu', quote: 'ZeroGPU Spaces are available to use for free to all users' };
export const ZEROGPU_LIMITS = 'A daily GPU time quota per visitor (Hugging Face ZeroGPU); Hugging Face PRO gives more';

const norm = (s) => String(s || '').normalize('NFKC').replace(/[\u2010\u2011\u2012\u2013]/g, '-').replace(/\s+/g, ' ').trim();
const isUnknown = (v) => v == null || v === 'unknown';
const curFree = (r) => r.access?.free?.value ?? 'unknown';

// ---- which listings, and where their official data lives ----
export function appleOf(r, appstore) {
  const a = appstore?.[r.id]?.apple;
  return a && a.found !== false && a.confirmed ? a : null;
}
export function repoOf(r) {
  const u = r.url || r.official_urls?.[0]; let url; try { url = new URL(u); } catch { return null; }
  const host = url.hostname.replace(/^www\./, '');
  if (!['github.com', 'gitlab.com', 'codeberg.org'].includes(host)) return null;
  const parts = url.pathname.split('/').filter(Boolean);
  if (parts.length < 2) return null;
  // GitLab groups can nest; GitHub and Codeberg are owner/repo.
  const path = host === 'gitlab.com' ? parts.slice(0, parts.indexOf('-') > 0 ? parts.indexOf('-') : parts.length).join('/') : parts.slice(0, 2).join('/');
  return { host, path: path.replace(/\.git$/, ''), url: `https://${host}/${path.replace(/\.git$/, '')}` };
}
export function spaceOf(r) {
  const m = String(r.url || r.official_urls?.[0] || '').match(/^https?:\/\/huggingface\.co\/spaces\/([^/?#]+\/[^/?#]+)/);
  return m ? m[1] : null;
}
export function playOf(r) {
  for (const u of [r.url, ...(r.official_urls || []), ...(r.app_store_urls || [])]) {
    try { const x = new URL(u); if (x.hostname === 'play.google.com' && x.searchParams.get('id')) return x.searchParams.get('id'); } catch {}
  }
  return null;
}
export function fdroidOf(r) {
  for (const u of [r.discovered_via?.url, r.url, ...(r.official_urls || [])]) { const m = String(u || '').match(/^https?:\/\/f-droid\.org\/(?:[a-z]{2}(?:[-_][A-Za-z]+)?\/)?packages\/([\w.]+)/); if (m) return m[1]; }
  return null;
}

// ---- mapping official data to facts (pure) ----
// Store data -> { free, payment, skipped }. store: 'App Store' | 'Google Play'. price: { free: bool, paid: bool, quote,
// url }, iap: { quote, url } | null, read: whether the listing page was read in full (so "no in-app purchases" is
// Apple's or Google's own answer, not a page that failed to load).
export function storeFacts(r, { store, by, storeOnly, price, iap, read, at }) {
  const out = { skipped: [] };
  const mapped = price.paid ? 'paid_only' : price.free && iap ? 'free_tier' : price.free && read ? 'free' : null;
  const cur = curFree(r);
  if (mapped) {
    const fact = { value: mapped, source_url: price.url, quote: price.quote, by, observed_at: at, evidence: iap ? [{ url: iap.url, quote: iap.quote }] : [] };
    if (storeOnly && (isUnknown(cur) || cur === mapped)) out.free = fact;
    else if (!storeOnly && cur === mapped) out.free = fact;
    else if (isUnknown(cur)) out.skipped.push(`${store} says ${mapped}; the listing has its own website, so the store app's price doesn't set its free fact`);
    else out.skipped.push(`conflict: ${store} says ${mapped}, the listing says ${cur}`);
  } else out.skipped.push(`${store} page not read in full, so in-app purchases are unknown`);
  if (iap || price.paid) {
    const q = iap || price;
    out.payment = { method: 'app_store_billing', note: `"${q.quote}" (${store} listing)`, source_url: q.url, quote: q.quote, by, observed_at: at };
  }
  return out;
}
export function repoFacts(r, lic, at) {
  if (lic?.error) return { skipped: [`repository licence not read: ${lic.error}`] };
  if (!lic?.spdx) return { skipped: ['no licence stated by the repository'] };
  const id = osiId(lic.spdx);
  if (!id) return { skipped: [`licence ${lic.spdx} isn't an OSI-approved open-source licence`] };
  const cur = curFree(r);
  if (!isUnknown(cur) && cur !== 'free') return { skipped: [`conflict: open-source licence ${id}, the listing says ${cur}`] };
  return { free: { value: 'free', source_url: lic.url, quote: lic.name || id, by: 'licence', observed_at: at, free_limits: `Open-source code (${lic.name || id})`, evidence: [{ url: lic.api, quote: `"spdx_id":"${lic.spdx}"` }] } };
}
export function spaceFacts(r, api, doc, at) {
  if (!doc?.ok) return { skipped: ["Hugging Face's ZeroGPU statement wasn't found on its docs page this run"] };
  if (!api) return { skipped: ['Space not found on the Hub API'] };
  const hw = String(api.runtime?.hardware?.current || api.runtime?.hardware?.requested || '');
  const stage = api.runtime?.stage || 'unknown';
  if (api.private || api.disabled || (api.gated && api.gated !== false)) return { skipped: ['private, disabled or gated Space'] };
  if (stage !== 'RUNNING') return { skipped: [`Space stage ${stage}`] };
  if (!/^zero-/.test(hw)) return { skipped: [`Space runs on ${hw || 'unknown hardware'}; no official page says what using it costs a visitor`] };
  const cur = curFree(r);
  if (!isUnknown(cur) && cur !== 'free_tier') return { skipped: [`conflict: ZeroGPU Space (free tier), the listing says ${cur}`] };
  const apiUrl = `https://huggingface.co/api/spaces/${api.id}`;
  return { free: { value: 'free_tier', source_url: doc.url, quote: doc.quote, by: 'hf_space', observed_at: at, free_limits: ZEROGPU_LIMITS, evidence: [{ url: apiUrl, quote: `"stage":"RUNNING"` }, { url: apiUrl, quote: `"current":"${hw}"` }] } };
}
export function fdroidFacts(r, pkg, license, at) {
  if (!license) return { skipped: ['no F-Droid licence on record yet'] };
  const cur = curFree(r);
  if (!isUnknown(cur) && cur !== 'free') return { skipped: [`conflict: F-Droid (free and open source, ${license}), the listing says ${cur}`] };
  return { free: { value: 'free', source_url: `https://f-droid.org/packages/${pkg}/`, quote: license, by: 'f_droid', observed_at: at, free_limits: `Open-source app on F-Droid (${license})`, evidence: [{ url: 'https://f-droid.org/repo/index-v1.json', quote: `"license": "${license}"` }] } };
}

// Apple's listing page: in-app purchases (the "In-App Purchases" line, with the plans), and whether the page was
// read in full (its Information section names the seller).
export function readApplePage(html, url, seller) {
  const raw = visibleText(html); const t = norm(raw);
  // Some storefronts (China) name the developer at the top and no seller in the Information section.
  const named = [...t.matchAll(/\b(Seller|Developer)\b/g)].some((m) => !seller || sellerMatches(t.slice(m.index, m.index + 200), [seller]));
  const read = /\bInformation\b/.test(t) && named;
  // Apple's Information section ("In-App Purchases Yes ...") first, else the line under the app's name.
  const yes = t.search(/In-App Purchases\s+Yes\b/i); const at = yes >= 0 ? yes : t.search(/In-App Purchases/i);
  if (at < 0) return { read, iap: null };
  // The quote is the page's own text: "In-App Purchases", Apple's "Yes" and the first plan with its price when listed.
  const quote = t.slice(at).match(/^In-App Purchases(?:\s+Yes)?(?:\s+[^$€£₹]{1,60}?\s?(?:US)?[$€£₹]\s?\d[\d.,]*\d)?/i)[0];
  return { read, iap: { quote, url } };
}
// Google Play's listing page: price button and "In-app purchases" / "Contains ads", read in full when it names the
// developer and shows Install or Buy.
export function readPlayPage(html, url, publisher) {
  const t = norm(visibleText(html));
  const head = t.slice(0, 4000);
  const priced = head.match(/([$€£₹]\s?\d[\d.,]*)\s+Buy\b/);
  const install = /\bInstall\b/.test(head);
  const read = (install || !!priced) && sellerMatches(head, [publisher].filter(Boolean));
  const iapAt = head.search(/In-app purchases/i);
  return {
    read,
    price: priced ? { paid: true, free: false, quote: `${priced[1]} Buy`, url } : install ? { free: true, paid: false, quote: 'Install', url } : null,
    iap: iapAt >= 0 ? { quote: head.slice(iapAt, iapAt + 'In-app purchases'.length), url } : null,
  };
}

// ---- fetching (honest: says who it is, robots.txt for web pages, backs off on 429, stops when refused) ----
export function makeFetcher({ fetchImpl = fetch, sleep = (ms) => new Promise((r) => setTimeout(r, ms)), token = process.env.GITHUB_TOKEN || process.env.GH_TOKEN } = {}) {
  const robots = {}; const limited = {}; const last = {};
  async function get(url, { json = false, page = false } = {}) {
    const u = new URL(url); const host = u.hostname;
    if ((limited[host] || 0) >= RULES.maxLimited) return { status: 429, error: 'rate-limited this run' };
    if (page) {
      robots[u.origin] ??= await fetchImpl(`${u.origin}/robots.txt`, { headers: { 'user-agent': UA } }).then((r) => (r.ok ? r.text() : '')).catch(() => '');
      if (!robotsAllows(robots[u.origin], u.pathname)) return { status: 0, error: 'robots.txt disallows' };
    }
    const wait = (last[host] || 0) + RULES.delayMs - Date.now(); if (wait > 0) await sleep(wait);
    for (let i = 0; i < 3; i++) {
      last[host] = Date.now();
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), RULES.timeoutMs);
      try {
        const headers = { 'user-agent': UA, accept: json ? 'application/json' : 'text/html,*/*', 'accept-language': 'en' };
        if (token && host === 'api.github.com') headers.authorization = `Bearer ${token}`;
        const res = await fetchImpl(url, { headers, redirect: 'follow', signal: ctl.signal });
        if (res.status === 429 || (res.status === 403 && host === 'api.github.com' && res.headers?.get?.('x-ratelimit-remaining') === '0')) {
          limited[host] = (limited[host] || 0) + 1; if (limited[host] >= RULES.maxLimited) return { status: 429, error: 'rate-limited' };
          const ra = +(res.headers?.get?.('retry-after') || 0); await sleep(Math.min(ra ? ra * 1000 : RULES.backoffMs, 120000)); continue;
        }
        if (!res.ok) return { status: res.status, error: `HTTP ${res.status}` };
        return { status: res.status, body: json ? await res.json() : await res.text(), url: res.url || url };
      } catch (e) { if (i === 2) return { status: 0, error: e.name === 'AbortError' ? 'timeout' : String(e.message || e).slice(0, 80) }; await sleep(2000); } finally { clearTimeout(t); }
    }
    return { status: 0, error: 'failed' };
  }
  return get;
}

// ---- the run ----
export function loadListings(dir = root) {
  const readJ = (p) => existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null;
  const seed = readdirSync(join(dir, 'data', 'seed')).filter((f) => f.endsWith('.json')).sort().flatMap((f) => readJ(join(dir, 'data', 'seed', f)));
  const seen = new Set(seed.map((r) => r.id));
  const imported = ['apps-researched.json', 'hosts-researched.json'].flatMap((f) => readJ(join(dir, 'data', 'imported', f)) || []).filter((r) => !seen.has(r.id) && (seen.add(r.id), true));
  resetForeignFacts(imported); // the facts the build publishes (decision 118)
  const verifs = readJ(join(dir, 'data', 'reviews', 'verifications.json')) || {};
  const corr = readJ(join(dir, 'data', 'corrections.json')) || {};
  const gone = new Set([...(corr.hide || []), ...(corr.merge || [])].map((c) => c.id));
  return [...seed, ...imported].filter((r) => (r.type === 'app' || r.type === 'host') && !gone.has(r.id) && r.verification_status !== 'verified' && verifs[r.id]?.verification_status !== 'verified');
}

const PAGE_V = 2; // bump when the page reading changes, so cached reads are redone
const days = (a, b) => (new Date(b) - new Date(a)) / 86400000;
export async function run({ listings = [], appstore = {}, appSources = {}, prev = {}, get, now = new Date().toISOString().replace(/\.\d+Z$/, 'Z'), log = console.log } = {}) {
  const out = { checked_at: now, doc: prev.doc || null, listings: {}, counts: {} };
  const started = Date.now(); const used = {};
  const room = (src) => Date.now() - started < RULES.budgetMs && (used[src] = (used[src] || 0) + 1) <= RULES.perSourcePerRun;
  const old = (e) => !e?.at || days(e.at, now) >= RULES.refreshDays;
  const keep = (e) => e?.at && days(e.at, now) < RULES.keepDays ? e : null;
  // The ZeroGPU statement, once per run.
  if (listings.some(spaceOf)) {
    const d = await get(ZEROGPU_DOC.url, { page: true });
    const ok = !!d.body && norm(visibleText(d.body)).includes(ZEROGPU_DOC.quote);
    out.doc = d.body ? { url: ZEROGPU_DOC.url, quote: ZEROGPU_DOC.quote, ok, at: now } : keep(prev.doc) || { url: ZEROGPU_DOC.url, ok: false, at: now, error: d.error };
  }
  const fdroidLicense = new Map((appSources.sources?.fdroid?.candidates || []).filter((c) => c.license).map((c) => [String(c.key).replace(/^fdroid:/, ''), c.license]));
  for (const r of listings) {
    const p = prev.listings?.[r.id] || {}; const e = { sources: {} };
    // 1. App Store
    const apple = appleOf(r, appstore);
    if (apple) {
      let pg = p.sources?.app_store?.page;
      if ((old(pg) || pg.v !== PAGE_V) && room('app_store')) {
        // In English, so the Information section can be read in every storefront.
        const url = `${apple.url || `https://apps.apple.com/${apple.store || 'us'}/app/id${apple.id}`}${(apple.store || 'us') === 'us' ? '' : '?l=en-GB'}`;
        const res = await get(url, { page: true });
        pg = res.body ? { ...readApplePage(res.body, url, apple.seller), at: now, v: PAGE_V } : keep(pg) || { read: false, iap: null, at: now, error: res.error };
      }
      const priceValue = apple.price_value ?? (apple.price === 'Free' ? 0 : null);
      const price = { free: priceValue === 0, paid: priceValue > 0, quote: `"formattedPrice":"${apple.price}"`, url: `https://itunes.apple.com/lookup?id=${apple.id}&country=${apple.store || 'us'}` };
      if (apple.price && priceValue != null) e.sources.app_store = { page: pg, ...storeFacts(r, { store: 'App Store', by: 'app_store', storeOnly: domainOf(r.url) === 'apps.apple.com', price, iap: pg?.iap || null, read: !!pg?.read, at: apple.checked_at || now }) };
      else e.sources.app_store = { page: pg, skipped: ['no price in the App Store data yet'] };
    }
    // 4. Google Play
    const play = playOf(r);
    if (play) {
      let pg = p.sources?.google_play?.page;
      if (old(pg) && room('google_play')) {
        const url = `https://play.google.com/store/apps/details?id=${encodeURIComponent(play)}&hl=en&gl=US`;
        const res = await get(url, { page: true });
        pg = res.body ? { ...readPlayPage(res.body, url, r.publisher_name || r.publisher), at: now } : keep(pg) || { read: false, at: now, error: res.error };
      }
      e.sources.google_play = pg?.read && pg.price ? { page: pg, ...storeFacts(r, { store: 'Google Play', by: 'google_play', storeOnly: domainOf(r.url) === 'play.google.com', price: pg.price, iap: pg.iap, read: true, at: pg.at }) } : { page: pg, skipped: [pg?.error ? `Google Play not read: ${pg.error}` : 'Google Play page not read in full'] };
    }
    // 5. F-Droid
    const pkg = fdroidOf(r);
    if (pkg) e.sources.f_droid = fdroidFacts(r, pkg, fdroidLicense.get(pkg), now);
    // 2. Code repositories
    const repo = repoOf(r);
    if (repo) {
      let lic = p.sources?.licence?.lic;
      if (old(lic) && room('licence')) {
        const api = repo.host === 'github.com' ? `https://api.github.com/repos/${repo.path}/license` : repo.host === 'gitlab.com' ? `https://gitlab.com/api/v4/projects/${encodeURIComponent(repo.path)}?license=true` : `https://codeberg.org/api/v1/repos/${repo.path}`;
        const res = await get(api, { json: true });
        if (res.body) {
          const b = res.body;
          lic = repo.host === 'github.com' ? { spdx: b.license?.spdx_id || null, name: b.license?.name || null, url: b.html_url || `${repo.url}`, api, at: now }
            : repo.host === 'gitlab.com' ? { spdx: b.license?.key ? (osiId(b.license.key) || b.license.key) : null, name: b.license?.name || null, url: b.license_url || repo.url, api, at: now }
              : { spdx: Array.isArray(b.licenses) && b.licenses.length === 1 ? b.licenses[0] : null, name: Array.isArray(b.licenses) && b.licenses.length === 1 ? b.licenses[0] : null, url: repo.url, api, at: now };
        } else lic = res.status === 404 ? { spdx: null, at: now, api } : keep(lic) || { spdx: null, at: now, api, error: res.error };
      }
      e.sources.licence = { lic, ...repoFacts(r, lic, lic?.at || now) };
    }
    // 3. Hugging Face Spaces
    const space = spaceOf(r);
    if (space) {
      let api = p.sources?.hf_space?.api;
      if (old(api) && room('hf_space')) {
        const res = await get(`https://huggingface.co/api/spaces/${space}`, { json: true });
        api = res.body ? { id: res.body.id || space, private: !!res.body.private, gated: res.body.gated || false, disabled: !!res.body.disabled, runtime: { stage: res.body.runtime?.stage || null, hardware: res.body.runtime?.hardware || null }, likes: res.body.likes || 0, at: now } : keep(api) || (res.status === 404 ? { id: space, missing: true, at: now } : null);
      }
      e.sources.hf_space = { api, ...spaceFacts(r, api?.missing ? null : api, out.doc, api?.at || now) };
    }
    if (!Object.keys(e.sources).length) continue;
    // The facts: the first source that states each one (stores before licences before Spaces).
    for (const k of ['app_store', 'google_play', 'f_droid', 'licence', 'hf_space']) {
      const s = e.sources[k]; if (!s) continue;
      if (s.free && !e.free) e.free = s.free;
      if (s.payment && !e.payment) e.payment = s.payment;
    }
    out.listings[r.id] = e;
  }
  const ls = Object.values(out.listings);
  for (const k of ['app_store', 'google_play', 'f_droid', 'licence', 'hf_space']) out.counts[k] = { checked: ls.filter((e) => e.sources[k]).length, free: ls.filter((e) => e.sources[k]?.free).length, payment: ls.filter((e) => e.sources[k]?.payment).length };
  log(`Official data: ${ls.filter((e) => e.free || e.payment).length} listings with a confirmed fact (${Object.entries(out.counts).map(([k, c]) => `${k} ${c.free + c.payment ? `${c.free} free, ${c.payment} pay` : 0} of ${c.checked}`).join('; ')})`);
  return out;
}

// ---- the build step ----
// Applies confirmed facts to listings that aren't verified: an unknown fact takes the official value; a stated one that
// agrees gets a check. Every claim checked (here or by a review) carries `check: { by, at, url, quote }`. A listing is
// verified when at least one price or payment fact is stated and every stated one is checked (decision 127); it is then
// "verified" with verification_method "automated" unless a person reviewed it.
export const CHECK_LABEL = { review: 'official pages read', app_store: 'App Store data', google_play: 'Google Play listing', f_droid: 'F-Droid', licence: 'licence stated by the repository', hf_space: 'Hugging Face docs and Space status' };
export function factStatus(r) {
  const a = r.access || {};
  const out = [];
  const free = a.free; const pm = a.payment_methods;
  if (free && !isUnknown(free.value)) out.push({ key: 'free', check: free.check || null });
  if (pm && Array.isArray(pm.value) && pm.value.length) {
    const methods = pm.value.map((m) => m.method);
    const checked = pm.check ? (pm.check.methods || methods) : [];
    out.push({ key: 'payment_methods', check: pm.check && methods.every((m) => checked.includes(m)) ? pm.check : null, partly: !!pm.check && !methods.every((m) => checked.includes(m)), methods_checked: checked.filter((m) => methods.includes(m)) });
  }
  return out;
}
export function applyAutoVerify(records, av, { manual = () => false } = {}) {
  const n = { facts: 0, verified: 0, partly: 0 };
  for (const r of records) {
    const e = av?.listings?.[r.id];
    if (!e || r.verification_status === 'verified' || !r.access) continue;
    const date = (x) => x?.observed_at || av.checked_at;
    if (e.free) {
      const c = r.access.free ||= { value: 'unknown', observed_at: date(e.free) };
      const check = { by: e.free.by, at: date(e.free), url: e.free.source_url, quote: e.free.quote, ...(e.free.evidence?.length ? { evidence: e.free.evidence } : {}) };
      if (isUnknown(c.value)) {
        Object.assign(c, { value: e.free.value, source_url: e.free.source_url, source_type: 'official', observed_at: date(e.free), check });
        if (e.free.free_limits && !r.access.free_limits) r.access.free_limits = e.free.free_limits;
        n.facts++;
      } else if (c.value === e.free.value) { c.check = check; n.facts++; }
    }
    if (e.payment) {
      const c = r.access.payment_methods ||= { value: 'unknown', observed_at: date(e.payment) };
      const check = { by: e.payment.by, at: date(e.payment), url: e.payment.source_url, quote: e.payment.quote, methods: [e.payment.method] };
      if (!Array.isArray(c.value)) Object.assign(c, { value: [{ method: e.payment.method, note: e.payment.note }], source_url: e.payment.source_url, source_type: 'official', observed_at: date(e.payment), check });
      else {
        if (!c.value.some((m) => m.method === e.payment.method)) c.value.push({ method: e.payment.method, note: e.payment.note });
        c.check = { ...check, methods: [...new Set([...(c.check?.methods || []), e.payment.method])] };
      }
      n.facts++;
    }
    const st = factStatus(r);
    if (st.length && st.every((f) => f.check)) {
      r.verification_status = 'verified';
      const bys = [...new Set(st.map((f) => f.check.by))].map((b) => CHECK_LABEL[b] || b);
      if (!manual(r)) { r.verified_by_rules = `${bys.join(' and ')}, ${String(st[0].check.at || av.checked_at).slice(0, 10)}`; delete r.verified_by; }
      n.verified++;
    } else if (st.some((f) => f.check || f.partly)) n.partly++;
  }
  return n;
}

async function main() {
  mkdirSync(dirname(OUT), { recursive: true });
  const readJ = (p) => existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : {};
  const prev = readJ(OUT);
  try {
    const res = await run({ listings: loadListings(), appstore: readJ(join(root, 'data', 'imported', 'appstore.json')).apps || {}, appSources: readJ(join(root, 'data', 'imported', 'app-sources.json')), prev, get: makeFetcher() });
    writeFileSync(OUT, JSON.stringify(res, null, 1) + '\n');
  } catch (e) { console.warn(`Official-data verification failed, keeping the last results: ${e.message}`); }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) main();
