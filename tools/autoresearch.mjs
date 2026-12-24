import { domainOf, siteKey, SHARED_SITE } from './sitekey.mjs';
// Auto-research, rules only (decision 85): turns queued AI apps (App Store searches, Product Hunt launches) into
// "not yet verified" listings with facts read from official sources only, each with a quote, a link and a date:
//  - the App Store listing (Apple's lookup API, written by the publisher): name, seller, website, price, languages;
//  - the app's own website (home page, then its pricing / plans / FAQ pages): free plan or trial, ways to pay, sign-up.
// Nothing is guessed: a fact without a quote stays unknown. Countries come later from the daily App Store check
// (tools/appstore.mjs picks these listings up), never from silence on a page. robots.txt is respected, the fetcher
// says who it is, and 401/403/429 answers are left alone. Records are reviewed (decision 67) before "verified".
//
// Usage: node tools/autoresearch.mjs     Output: data/imported/apps-researched.json (+ autoresearch-state.json)
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { robotsAllows } from './discover.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'data', 'imported');
const OUT = join(outDir, 'apps-researched.json');
const STATE = join(outDir, 'autoresearch-state.json');
const UA = 'CleverFox/1.0 (+https://jamalxcode.github.io/CleverFox/)';
// version: bump when the rules change, so apps researched under older rules are researched again.
// retryDays: a refresh that failed (site or App Store down) is tried again after this many days, the last good record kept.
export const RULES = { version: 3, newPerRun: 25, refreshDays: 14, retryDays: 1, pagesPerApp: 3, timeoutMs: 20000, quoteChars: 200, storefronts: 2 };

// Ways to pay, by words that only mean payment (stricter than the re-check's lists: no bare "card", "wire" or
// "app store", which also appear as download badges and in unrelated text).
export const PAY_TERMS = {
  paypal: ['paypal'], crypto: ['bitcoin', 'usdc', 'usdt', 'cryptocurrenc', 'pay with crypto', 'stablecoin'],
  mobile_money: ['m-pesa', 'mpesa', 'mobile money', 'airtel money', 'mtn momo', 'mtn mobile money', 'orange money', 'telebirr', 'ecocash', 'vodafone cash', 'tigo pesa'],
  upi: ['upi', 'unified payments interface'], pix: ['pix'], alipay: ['alipay', '支付宝'], wechat_pay: ['wechat pay', 'weixin pay', '微信支付'],
  bank_transfer: ['bank transfer', 'wire transfer', 'sepa', 'transferencia bancaria', 'transferência bancária'],
  app_store_billing: ['in-app purchase', 'billed through your apple', 'billed to your apple', 'google play billing', 'charged to your itunes', 'charged to your apple id'],
  prepaid_or_gift_card: ['gift card', 'prepaid card', 'redeem code'], carrier_billing: ['carrier billing', 'phone bill', 'operator billing'],
  card_international: ['visa', 'mastercard', 'american express', 'credit card', 'debit card'], card_local: ['rupay', 'unionpay', 'verve card', 'elo card', 'mir card', 'jcb'],
};
const FREE_TIER = /\b(free plan|free tier|free forever|free version|free account|forever free|basic plan is free|start for free|get started for free|free to use|use it for free)\b/i;
const TRIAL = /\b(free trial|\d+[- ]day trial|try (it )?free for \d+|trial period)\b/i;
const SIGNUP = /\b(sign (up|in)|log in|continue) with (google|apple|email|your email|phone|microsoft|github)[^.]{0,80}/i;

const wordRe = (w) => (/^[a-z]/.test(w) && w.length <= 5) ? new RegExp(`(^|[^a-z0-9])${w.replace(/[$.*+?^{}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`, 'i') : new RegExp(w.replace(/[$.*+?^{}()|[\]\\]/g, '\\$&'), 'i');
export const visibleText = (html) => String(html || '').replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>|<noscript[\s\S]*?<\/noscript>/gi, ' ')
  .replace(/<[^>]+>/g, ' ').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&').replace(/&#39;|&apos;/g, "'").replace(/&quot;/g, '"').replace(/\s+/g, ' ').trim();
// The sentence around a match, trimmed to quoteChars: the quote kept with the fact.
export function quoteAround(text, re) {
  const m = re.exec(text); return m ? quoteAt(text, m.index, m[0].length) : null;
}
export function quoteAt(text, index, len) {
  const s = Math.max(text.lastIndexOf('. ', index) + 2, index - 120, 0); const e = Math.min(text.indexOf('. ', index + len) + 1 || text.length, s + RULES.quoteChars);
  return text.slice(s, e).trim();
}
// Negative statements are not facts: "No free plan", "We do not accept PayPal", "No credit card required",
// "PayPal is not supported", "crypto isn't accepted", "coming soon". A match counts only when the few words before it in
// its own sentence hold no negation and the words after it don't say it is unavailable. Anything else stays unknown.
const NEG_BEFORE = /(^|[^a-z'])(no|not|non|don't|doesn't|didn't|isn't|aren't|wasn't|won't|can't|cannot|never|without|nor|neither|unable|except|excluding|unavailable)([^a-z']|$)/i;
const NEG_AFTER = /^[^a-z]*([a-z]+[^a-z]+){0,3}?(is|are|currently|still|yet)?[^a-z]*(not|isn't|aren't|no longer)[^a-z]+(yet[^a-z]+)?(available|supported|accepted|offered|included|possible|enabled)|^[^a-z]*([a-z]+[^a-z]+){0,3}?(unavailable|unsupported|coming soon|soon)([^a-z]|$)/i;
export function negatedAt(text, index, len) {
  const t = text.replace(/[’‘]/g, "'");
  const before = t.slice(Math.max(0, index - 200), index + 1); // + the char a whole-word match starts with
  const clause = before.split(/[.!?;:]\s|[\n•|]/).pop();
  const lastWords = clause.split(/\s+/).filter(Boolean).slice(-5).join(' ');
  if (NEG_BEFORE.test(lastWords)) return true;
  const after = t.slice(index + len, index + len + 80).split(/[.!?;:](\s|$)|[\n•|]/)[0];
  return NEG_AFTER.test(after);
}
// The quote around the first match that isn't negated, or null.
export function affirmedQuote(text, re) {
  const g = new RegExp(re.source, re.flags.includes('g') ? re.flags : re.flags + 'g');
  for (const m of text.matchAll(g)) if (!negatedAt(text, m.index, m[0].length)) return quoteAt(text, m.index, m[0].length);
  return null;
}
// Facts from official pages: { free, payment_methods, signup }, each with a quote and the page it came from.
export function extractFacts(pages) {
  const facts = { free: null, payment_methods: [], signup: null };
  for (const p of pages) {
    const t = p.text;
    if (!facts.free) { const q = affirmedQuote(t, FREE_TIER); if (q) facts.free = { value: 'free_tier', quote: q, url: p.url }; }
    if (!facts.free) { const q = affirmedQuote(t, TRIAL); if (q) facts.free = { value: 'trial', quote: q, url: p.url }; }
    if (!facts.signup) { const q = quoteAround(t, SIGNUP); if (q) facts.signup = { value: q, url: p.url }; }
    if (!p.billing) continue; // ways to pay only from pricing / plans / billing / FAQ pages
    for (const [method, words] of Object.entries(PAY_TERMS)) {
      if (facts.payment_methods.some((x) => x.method === method)) continue;
      for (const w of words) { const q = affirmedQuote(t, wordRe(w)); if (q) { facts.payment_methods.push({ method, note: `"${q}"`, url: p.url }); break; } }
    }
  }
  return facts;
}
// Apple's own app page: "In-App Purchases" and the plans listed there (name and price). Paying for them goes through
// the App Store, so it's an official "app store billing" fact, quoted from the listing.
export function inAppPurchases(text) {
  const t = String(text || '');
  const at = t.search(/In-App Purchases/i);
  if (at < 0) return null;
  const tail = t.slice(at + 'In-App Purchases'.length, at + 1500).replace(/^\s*:?\s*Yes\b\s*/i, ''); // Apple writes "In-App Purchases Yes"
  const items = [...tail.matchAll(/([A-Z][\w+&' .-]{2,40}?)\s+((?:US)?\$|€|£|₹|R\$|Rp|KSh|₦)\s?(\d[\d.,]*)/g)].slice(0, 6).map((m) => `${m[1].trim()} ${m[2]}${m[3]}`);
  return { quote: items.length ? `In-App Purchases: ${items.join(', ')}` : 'Offers In-App Purchases', items };
}

// A page belongs to the app when it is on the app's own site; on a shared host (github.com, huggingface.co, …) it must
// also be under the app's own project path, so github.com/pricing is never read as a GitHub-hosted app's prices.
export function ownPage(u, base) {
  if (!(domainOf(base) in SHARED_SITE)) return !!domainOf(u) && registrableDomain(domainOf(u)) === registrableDomain(domainOf(base));
  if (domainOf(u) !== domainOf(base)) return false;
  const k = siteKey(base);
  return k !== domainOf(base) && siteKey(u) === k;
}

// Links on the home page to its pricing / plans / FAQ pages (same site only).
export function billingLinks(html, base) {
  const out = [];
  for (const [, href, label] of String(html).matchAll(/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    let u; try { u = new URL(href, base); } catch { continue; }
    if (u.hostname !== new URL(base).hostname) continue;
    if (!ownPage(u.href, base)) continue; // on a shared host (GitHub, Hugging Face …) only the app's own project pages
    const key = `${u.pathname} ${visibleText(label)}`.toLowerCase();
    if (/pric|plans?\b|premium|subscri|upgrade|billing|payment|faq|help/.test(key) && !out.includes(u.href)) out.push(u.href);
  }
  return out.sort((a, b) => (/pric|plan/.test(b) - /pric|plan/.test(a))).slice(0, RULES.pagesPerApp - 1);
}

// Records fit the catalog's identity rules (decision 112): an app without a website names its App Store page as its
// official URL; a name with no Latin letters (百度文库) gets its App Store id instead of the slug "x"; one record per id.
// Access facts whose source is another site's page (github.com/pricing for a GitHub-hosted app) are that
// site's facts, not the listing's: reset to unknown. Used here before saving and by the build for older data.
export function resetForeignFacts(records) {
  let n = 0;
  for (const r of records) {
    const base = (r.official_urls || [])[0]; if (!r.access || !base) continue;
    for (const [k, c] of Object.entries(r.access)) {
      const u = c && typeof c === 'object' ? c.source_url : null;
      if (!u || ownPage(u, base) || /apps\.apple\.com|play\.google\.com/.test(u)) continue;
      r.access[k] = { value: 'unknown', source_url: null, source_type: null, observed_at: c.observed_at || null }; n++;
    }
    // The free-limits note (plain text, no source of its own) belongs to the free fact: with free unknown (or just reset
    // as another site's), the note goes too, e.g. GitHub Copilot's "2,000 completions per month" on GitHub-hosted apps.
    if (typeof r.access.free_limits === 'string' && (r.access.free?.value ?? 'unknown') === 'unknown') { r.access.free_limits = null; n++; }
    // Older records read "no credit card required" as card support (the negation rule came later): a card method
    // whose only quote is such a sentence is dropped; with nothing left, ways to pay are unknown.
    const pm = r.access.payment_methods; const NOCARD = /\b(?:no|without|not|never)\b[^.|]{0,25}\b(?:credit[- ]?)?cards?\b/i;
    if (Array.isArray(pm?.value)) {
      const keep = pm.value.filter((m) => !(/^card_/.test(m.method) && NOCARD.test(String(m.note || ''))));
      if (keep.length !== pm.value.length) { n++; r.access.payment_methods = keep.length ? { ...pm, value: keep } : { value: 'unknown', source_url: null, source_type: null, observed_at: pm.observed_at || null }; }
    }
  }
  return n;
}

export function tidyRecords(records) {
  const seen = new Set(); const out = [];
  for (const r of records) {
    if (!r.official_urls?.length && r.app_store_urls?.length) r.official_urls = [r.app_store_urls[0]];
    const appId = String(r.app_store_urls?.[0] || '').match(/\/id(\d+)/)?.[1];
    if (/\/x$/.test(r.id) && appId) r.id = r.id.replace(/\/x$/, `/app-${appId}`);
    if (seen.has(r.id)) continue; seen.add(r.id); out.push(r);
  }
  return out;
}
const slug = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9.]+/g, '-').replace(/^[-.]+|[-.]+$/g, '') || 'x';
const day = (iso) => iso.slice(0, 10) + 'T00:00:00Z';
const claim = (value, url, type = 'official', at) => (value === 'unknown' || value == null) ? { value: 'unknown', source_url: null, source_type: null, observed_at: at } : { value, source_url: url, source_type: type, observed_at: at };
const words = (s, n) => { const w = String(s || '').replace(/\s+/g, ' ').trim().split(' '); return w.slice(0, n).join(' ').replace(/[.,;:]$/, '') + (w.length > n ? '…' : ''); };

// Categories from the publisher's own words (App Store description, Product Hunt tagline, home page opening),
// by whole-word rules; "other" when nothing matches.
export const CATEGORY_RULES = [['chat', /\b(chat|chatbot|assistant|ask anything|conversation)/i], ['writing', /\b(writ(e|ing|er)|essay|grammar|copywrit)/i], ['image', /\b(image|photo|picture|art generator|avatar|headshot)/i],
  ['audio', /\b(voice|speech|transcri|audio|dictat)/i], ['video', /\bvideo/i], ['music', /\b(music|song)/i], ['coding', /\b(code|coding|programming|developer)/i],
  ['translation', /\btranslat/i], ['search', /\b(search|answer engine)/i], ['research', /\bresearch/i]];
export const categoriesOf = (text) => { const c = CATEGORY_RULES.filter(([, re]) => re.test(text)).map(([k]) => k); return c.length ? c.slice(0, 4) : ['other']; };

// One listing from what was read. Only stated facts; the rest stays unknown.
// Where a queued app came from -> discovered_via.source (shown on the listing and on New this week).
export const SAYS_AI = /(^|[^A-Za-z])(AI|LLMs?|GPT|GenAI)([^A-Za-z]|$)|artificial intelligence|machine learning|language models?|neural|人工智能|大模型|ذكاء اصطناعي/;
export const SOURCE_TAG = { app_store: 'app-store', product_hunt: 'product-hunt', app_store_charts: 'app-store-charts', cac: 'cac', model_maker: 'model-maker', same_developer: 'same-developer', hf_spaces: 'hf-spaces', homebrew: 'homebrew', fdroid: 'fdroid', wikidata: 'wikidata', awesome_list: 'awesome-list' };
export function appRecord({ app, store, site, pages, facts, now }) {
  const at = day(now);
  const name = String(store?.trackName || app.name).replace(/\s*[-–:|].*$/, '').trim() || app.name;
  // Without a stated seller (a Product Hunt launch with no App Store listing), the app is named by its own website.
  let host = null; try { host = site ? new URL(site).hostname.replace(/^www\./, '') : null; } catch {}
  // A website on GitHub or GitLab names its owner, not the code host.
  const owner = /^(github\.com|gitlab\.com|codeberg\.org)$/.test(host || '') ? (() => { try { return new URL(site).pathname.split('/')[1] || null; } catch { return null; } })() : null;
  const seller = store?.sellerName || app.seller || app.maker || owner || host || 'unknown';
  const by = store?.sellerName || app.seller || app.maker || owner ? `by ${seller}` : `from ${seller}`;
  const about = app.tagline || String(store?.description || '').split(/(?<=[.!?])\s/)[0];
  const pm = facts.payment_methods.map((m) => ({ method: m.method, note: m.note }));
  const pmUrl = facts.payment_methods[0]?.url;
  return {
    schema_version: 1, id: `cf:app:${slug(seller).replace(/\./g, '-')}/${slug(name)}`, type: 'app', name,
    description: (() => { const head = `AI app ${by}`; const room = Math.max(4, 28 - head.split(/\s+/).length); const tail = about ? words(about, room) : ''; return `${head}${tail ? `: ${tail}` : ''}${/[.…!?]$/.test(tail) ? '' : '.'}`; })(),
    publisher: seller, publisher_region: claim('unknown', null, null, at),
    official_urls: [site].filter(Boolean), documentation_urls: pages.filter((p) => p.url !== site).map((p) => p.url),
    evidence_urls: [...new Set([store?.lookup, ...pages.map((p) => p.url)].filter(Boolean))],
    verification_status: 'candidate', warning: 'none', first_seen_at: at, last_content_change_at: at, relations: [],
    url: site || store?.url || null, app_store_urls: store?.url ? [store.url] : [], categories: categoriesOf([store?.trackName || name, app.tagline, String(store?.description || '').slice(0, 600), String(pages[0]?.text || '').slice(0, 600)].join(' ')), models_used: [],
    interface_languages: store?.languages?.length ? claim(store.languages, store.lookup, 'official', at) : claim('unknown', null, null, at),
    access: {
      free: facts.free ? claim(facts.free.value, facts.free.url, 'official', at) : claim('unknown', null, null, at),
      free_limits: facts.free ? `"${facts.free.quote}"` : null,
      payment_methods: pm.length ? claim(pm, pmUrl, 'official', at) : claim('unknown', null, null, at),
      countries_available: claim('unknown', null, null, at), countries_unavailable: claim('unknown', null, null, at),
      signup_requirements: facts.signup ? claim(facts.signup.value, facts.signup.url, 'official', at) : claim('unknown', null, null, at),
      local_currency_pricing: claim('unknown', null, null, at),
    },
    store_price: store ? { free_download: store.price === 0, price: store.formattedPrice || null, source_url: store.lookup, observed_at: at } : undefined,
    research: { method: 'rules', at: now, from: app.from, pages: pages.map((p) => p.url), quotes: [facts.free && { field: 'free', quote: facts.free.quote, url: facts.free.url }, facts.signup && { field: 'signup_requirements', quote: facts.signup.value, url: facts.signup.url }, ...facts.payment_methods.map((m) => ({ field: `payment:${m.method}`, quote: m.note.slice(1, -1), url: m.url }))].filter(Boolean) },
    discovered_via: { source: SOURCE_TAG[app.from] || 'app-store', url: app.source_url, created_at: app.created_at || now, ...(app.from === 'cac' ? { filed_name: app.filed_name, company: app.company } : {}) },
  };
}

// ---- fetching (honest, robots.txt respected, refusals left alone) ----
export async function fetchPage(url, fetchImpl, robotsCache) {
  const u = new URL(url);
  robotsCache[u.origin] ??= await fetchImpl(`${u.origin}/robots.txt`, { headers: { 'user-agent': UA } }).then((r) => (r.ok ? r.text() : '')).catch(() => '');
  if (!robotsAllows(robotsCache[u.origin], u.pathname)) return { url, skipped: 'robots.txt' };
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), RULES.timeoutMs);
  try {
    const res = await fetchImpl(url, { headers: { 'user-agent': UA, accept: 'text/html' }, signal: ctl.signal, redirect: 'follow' });
    if (!res.ok) return { url, skipped: `HTTP ${res.status}` };
    return { url: res.url || url, html: await res.text() };
  } catch (e) { return { url, skipped: `failed: ${String(e.message || e).slice(0, 40)}` }; } finally { clearTimeout(t); }
}

// The App Store storefronts to look an app up in: where it was found (a CAC app's China store, the chart or search
// country, the storefront in its store link), at most RULES.storefronts of them, then the US store as the fallback.
export function storefronts(a = {}) {
  const out = []; const add = (c) => { c = String(c || '').toLowerCase(); if (/^[a-z]{2}$/.test(c) && !out.includes(c)) out.push(c); };
  add(a.country);
  for (const c of a.countries || []) add(c);
  for (const c of a.charts || []) add(String(c).split(/\s/)[0]);
  add(String(a.source_url || '').match(/apps\.apple\.com\/([a-z]{2})\//i)?.[1]);
  return [...out.slice(0, RULES.storefronts).filter((c) => c !== 'us'), 'us'];
}
// A refresh keeps what doesn't change with it: the stable id, the first-seen day and the first discovery date; the
// content-change date moves only when the content did.
const DATE_KEYS = new Set(['first_seen_at', 'last_content_change_at', 'observed_at', 'at', 'created_at', 'verification_status', 'check_failed']);
export const contentKey = (r) => JSON.stringify(r, (k, v) => (DATE_KEYS.has(k) ? undefined : v));
export function carryOver(rec, old) {
  if (!old) return rec;
  rec.id = old.id || rec.id;
  rec.first_seen_at = old.first_seen_at || rec.first_seen_at;
  if (rec.discovered_via && old.discovered_via?.created_at) rec.discovered_via.created_at = old.discovered_via.created_at;
  if (old.last_content_change_at && contentKey(rec) === contentKey(old)) rec.last_content_change_at = old.last_content_change_at;
  return rec;
}
// A refresh that couldn't read the sources keeps the last good record, marked "the last check failed", for a retry.
export function keepFailed(prevState, now, reason, version) {
  const since = prevState.check_failed?.since || now;
  const check_failed = { at: now, since, reason };
  return { ...prevState, at: now, v: version, check_failed, record: { ...prevState.record, verification_status: 'check_failed', research: { ...prevState.record.research, check_failed } } };
}
export const isDue = (s, now, rules) => !s || s.v !== rules.version || (Date.parse(now) - Date.parse(s.at)) / 86400000 >= (s.check_failed ? rules.retryDays : rules.refreshDays);

export async function research({ queue, known, prev = {}, fetchImpl = fetch, now = new Date().toISOString(), log = console.log } = {}) {
  const state = { ...(prev.apps || {}) };
  const robotsCache = {};
  const due = queue.filter((a) => !known(a) && isDue(state[a.key], now, RULES)).slice(0, RULES.newPerRun);
  // App Store details for the ones with an id: first in the storefront each app was found in (an India-only or
  // China-only app isn't in the US store), then the US store; one lookup per storefront and round.
  const store = {}; const lookupFailed = new Set();
  const tries = new Map(due.filter((a) => a.apple_id).map((a) => [String(a.apple_id), storefronts(a)]));
  for (let round = 0; ; round++) {
    const byCountry = {}; for (const [id, cs] of tries) if (!store[id] && cs[round]) (byCountry[cs[round]] ||= []).push(id);
    if (!Object.keys(byCountry).length) break;
    for (const [cc, ids] of Object.entries(byCountry)) {
      try {
        const lookup = `https://itunes.apple.com/lookup?id=${ids.join(',')}&country=${cc}&entity=software`;
        const res = await fetchImpl(lookup, { headers: { 'user-agent': UA } });
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        for (const x of (await res.json()).results || []) store[String(x.trackId)] = { trackName: x.trackName, sellerName: x.sellerName || x.artistName, url: String(x.trackViewUrl || '').split('?')[0], website: x.sellerUrl || null, price: x.price ?? null, formattedPrice: x.formattedPrice || null, description: x.description || '', languages: (x.languageCodesISO2A || []).map((l) => String(l).toLowerCase()), lookup: `https://itunes.apple.com/lookup?id=${x.trackId}${cc === 'us' ? '' : `&country=${cc}`}` };
      } catch (e) { log(`Auto-research: App Store lookup failed in ${cc} (${e.message})`); for (const id of ids) lookupFailed.add(id); }
    }
  }
  // The same app can come from several sources: one listing per App Store id and per website. Each id and website
  // belongs to the queue entry that listed it, so an app refreshing is never a duplicate of itself.
  const norm = (u) => u.replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
  const idOwner = new Map(); const siteOwner = new Map();
  for (const [k, s] of Object.entries(state)) if (s.record) {
    for (const u of s.record.app_store_urls || []) { const id = String(u).match(/id(\d{6,})/)?.[1]; if (id && !idOwner.has(id)) idOwner.set(id, k); }
    if (s.site && !siteOwner.has(norm(s.site))) siteOwner.set(norm(s.site), k);
  }
  const takenBy = (map, v, key) => map.has(v) && map.get(v) !== key;
  for (const app of due) {
    const before = state[app.key]?.record ? state[app.key] : null;
    // A failed read keeps the last good record (flagged, retried); with nothing to keep, the app is skipped for now.
    const fail = (reason) => { state[app.key] = before ? keepFailed(before, now, reason, RULES.version) : { at: now, v: RULES.version, skipped: reason }; };
    const skip = (reason) => { state[app.key] = { at: now, v: RULES.version, skipped: reason }; };
    if (app.apple_id && takenBy(idOwner, String(app.apple_id), app.key)) { skip('already researched from another source'); continue; }
    const st = app.apple_id ? store[String(app.apple_id)] : null;
    if (!st && app.apple_id && lookupFailed.has(String(app.apple_id)) && before) { fail('App Store lookup failed'); continue; }
    let site = st?.website || app.website || null;
    if (site && takenBy(siteOwner, norm(site), app.key)) { skip('already researched from another source'); continue; }
    if (site && known.site?.(site)) { skip('already listed (same website)'); continue; }
    const pages = [];
    if (site) {
      const home = await fetchPage(site, fetchImpl, robotsCache);
      if (home.html) {
        site = home.url.replace(/\/$/, '/');
        if (known.site?.(site)) { skip('already listed (same website)'); continue; }
        pages.push({ url: home.url, text: visibleText(home.html), billing: /pric|plan|billing|faq/i.test(new URL(home.url).pathname) });
        for (const link of billingLinks(home.html, home.url)) { const p = await fetchPage(link, fetchImpl, robotsCache); if (p.html) pages.push({ url: p.url, text: visibleText(p.html), billing: true }); }
      } else if (before?.pages_read) { fail(`website not readable (${home.skipped || 'failed'})`); continue; } // its facts came from the website
    }
    if (!st && !pages.length) { fail(site ? 'website not readable' : app.apple_id ? 'not found in the App Store' : 'no website'); continue; }
    // Without an App Store listing, the app's own pages must say it is an AI app (lists and registers can be wide).
    if (!st && !SAYS_AI.test(pages.map((p) => p.text.slice(0, 20000)).join(' '))) { fail('its pages don\'t say AI'); continue; }
    const facts = extractFacts(pages);
    // Apple's app page (official): in-app purchases mean paying through the App Store.
    if (st?.url) {
      const ap = await fetchPage(st.url, fetchImpl, robotsCache);
      const iap = ap.html ? inAppPurchases(visibleText(ap.html)) : null;
      if (iap && !facts.payment_methods.some((m) => m.method === 'app_store_billing')) facts.payment_methods.push({ method: 'app_store_billing', note: `"${iap.quote}" (App Store listing)`, url: st.url });
      if (iap?.items.length) facts.iap = iap.items;
    }
    const rec = carryOver(appRecord({ app, store: st, site: pages[0]?.url || site, pages, facts, now }), before?.record);
    if (st?.url) idOwner.set(String(app.apple_id), app.key); if (site) siteOwner.set(norm(site), app.key);
    state[app.key] = { at: now, v: RULES.version, id: rec.id, pages_read: pages.length, site, record: rec };
  }
  const records = Object.values(state).map((s) => s.record).filter(Boolean);
  const run = due.map((a) => state[a.key]).filter(Boolean);
  log(`Auto-research: this run ${run.filter((s) => s.record && !s.check_failed).length} listed, ${run.filter((s) => s.check_failed?.at === now).length} kept after a failed check (${[...new Set(run.map((s) => s.check_failed?.at === now && s.check_failed.reason).filter(Boolean))].join('; ') || 'none'}), ${run.filter((s) => s.skipped).length} skipped (${[...new Set(run.map((s) => s.skipped).filter(Boolean))].join('; ') || 'none'}), websites read for ${run.filter((s) => s.pages_read).length}, ${run.reduce((n, s) => n + (s.pages_read || 0), 0)} pages`);
  log(`Auto-research: ${due.length} researched this run, ${records.length} listings in all (${records.filter((r) => r.access.free.value !== 'unknown').length} with a free plan stated, ${records.filter((r) => Array.isArray(r.access.payment_methods.value)).length} with ways to pay)`);
  return { state: { checked_at: now, apps: state }, records };
}

// The queue: popular App Store apps not yet listed, Product Hunt launches, and the nine app sources of decision 108
// (tools/appsources.mjs), taken in turn from each source so no single source fills a run.
export const PH_REDIRECT = /^https?:\/\/(www\.)?producthunt\.com\/r\//;
export function queueFrom(disc, sources = {}) {
  const lists = [];
  lists.push((disc.app_store?.apps || []).map((a) => ({ key: `apple:${a.id}`, from: 'app_store', apple_id: a.id, name: a.name, seller: a.seller, source_url: a.url, countries: a.countries || [], created_at: disc.app_store.checked_at })));
  // Product Hunt gives websites only as its own /r/ redirect links, which its robots.txt closes: those can't be read.
  lists.push((disc.product_hunt?.launches || []).filter((l) => l.website && !PH_REDIRECT.test(l.website)).map((l) => ({ key: `ph:${l.url}`, from: 'product_hunt', name: l.name, tagline: l.tagline, website: l.website, source_url: l.url, created_at: l.created_at })));
  for (const s of Object.values(sources.sources || {})) lists.push((s.candidates || []).map((c) => ({ ...c, created_at: c.created_at || s.checked_at })));
  const q = []; const seen = new Set();
  for (let i = 0; lists.some((l) => i < l.length); i++) for (const l of lists) { const c = l[i]; if (c && !seen.has(c.key)) { seen.add(c.key); q.push(c); } }
  return q;
}
// Already listed (hand-researched): by App Store id or name.
// The registrable domain of a host name (alpha.co.za, not co.za), with no dependency: a two-letter country code under
// a generic second level (co, com, net, org, ac, gov, edu, ...) is a public suffix, and so are a few shared hosting
// domains whose subdomains belong to different people (user.github.io).
const SECOND_LEVEL = new Set(['co', 'com', 'net', 'org', 'ac', 'gov', 'edu', 'or', 'ne', 'go', 'gob', 'gen', 'ltd', 'plc', 'nic', 'mil', 'sch', 'biz', 'info', 'nom', 'web', 'gv', 'per']);
const SHARED = new Set(['github.io', 'gitlab.io', 'vercel.app', 'netlify.app', 'pages.dev', 'workers.dev', 'herokuapp.com', 'hf.space', 'web.app', 'firebaseapp.com', 'azurewebsites.net', 'onrender.com', 'fly.dev', 'replit.app', 'streamlit.app', 'blogspot.com', 'wordpress.com', 'notion.site', 'framer.website', 'webflow.io', 'carrd.co']);
export function registrableDomain(host) {
  const l = String(host || '').toLowerCase().replace(/\.$/, '').replace(/^www\./, '').split('.').filter(Boolean);
  if (l.length <= 2) return l.join('.') || null;
  const two = l.slice(-2).join('.');
  const n = SHARED.has(two) || (l.at(-1).length === 2 && SECOND_LEVEL.has(l.at(-2))) ? 3 : 2;
  return l.slice(-n).join('.');
}
const siteOf = (u) => { try { return registrableDomain(new URL(u).hostname); } catch { return null; } };
export function knownCheck(dir = join(root, 'data')) {
  const ids = new Set(); const names = new Set(); const sites = new Set(); const owner = new Map();
  for (const f of readdirSync(join(dir, 'seed')).filter((x) => x.endsWith('.json'))) for (const r of JSON.parse(readFileSync(join(dir, 'seed', f), 'utf8'))) {
    if (r.type !== 'app') continue; names.add(String(r.name).toLowerCase().replace(/\s*\(.*?\)/g, '').trim());
    for (const u of r.app_store_urls || []) { const id = String(u).match(/id(\d{6,})/)?.[1]; if (id) { ids.add(id); if (!owner.has(id)) owner.set(id, r.id); } }
    for (const u of [r.url, ...(r.official_urls || [])]) { const s = siteOf(u); if (s && !/^(apple|github|gitlab|huggingface|google)\.com$|^huggingface\.co$/.test(s)) sites.add(s); }
  }
  // The official store ids of hand-researched apps (data/app-stores.json): the seed records often carry none themselves.
  const stores = existsSync(join(dir, 'app-stores.json')) ? JSON.parse(readFileSync(join(dir, 'app-stores.json'), 'utf8')) : {};
  for (const [id, e] of Object.entries(stores)) if (id.startsWith('cf:app:') && e?.apple_id) { const k = String(e.apple_id); ids.add(k); if (!owner.has(k)) owner.set(k, id); }
  const check = (a) => (a.apple_id && ids.has(String(a.apple_id))) || names.has(String(a.name).toLowerCase().replace(/\s*\(.*?\)/g, '').trim());
  check.site = (u) => { const s = siteOf(u); return !!s && sites.has(s); };
  check.appleOwner = owner;
  return check;
}
// Listings researched before their App Store id was known to belong to a hand-researched app (DeepSeek, Kimi) are
// kept, never dropped (their pages and links stay), and marked `duplicate_of` that app, so the build groups them under
// it instead of publishing a second listing with different facts.
export function markDuplicates(records, appleOwner) {
  let n = 0;
  for (const r of records) {
    const id = (r.app_store_urls || []).map((u) => String(u).match(/\/id(\d{6,})/)?.[1]).find((x) => x && appleOwner.has(x));
    if (id && appleOwner.get(id) !== r.id) { r.duplicate_of = appleOwner.get(id); n++; } else delete r.duplicate_of;
  }
  return n;
}

async function main() {
  mkdirSync(outDir, { recursive: true });
  const disc = existsSync(join(outDir, 'discover.json')) ? JSON.parse(readFileSync(join(outDir, 'discover.json'), 'utf8')) : {};
  const prev = existsSync(STATE) ? JSON.parse(readFileSync(STATE, 'utf8')) : {};
  const sources = existsSync(join(outDir, 'app-sources.json')) ? JSON.parse(readFileSync(join(outDir, 'app-sources.json'), 'utf8')) : {};
  const queue = queueFrom(disc, sources);
  // Product Hunt launches whose website was only a redirect were never listed: forget them (they weren't apps we had).
  for (const [k, s] of Object.entries(prev.apps || {})) if (k.startsWith('ph:') && !s.record && s.skipped === 'website not readable') delete prev.apps[k];
  const known = knownCheck();
  const { state, records: raw } = await research({ queue, known, prev });
  const records = tidyRecords(raw);
  const dups = markDuplicates(records, known.appleOwner);
  if (dups) console.log(`Auto-research: ${dups} listings share an App Store id with a hand-researched app (marked duplicate_of)`);
  // Records are never silently lost: earlier listings stay unless researched again.
  writeFileSync(STATE, JSON.stringify(state, null, 1) + '\n');
  resetForeignFacts(records);
  writeFileSync(OUT, JSON.stringify(records, null, 1) + '\n');
}
if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(`Auto-research failed: ${e.message}`); process.exit(0); });
