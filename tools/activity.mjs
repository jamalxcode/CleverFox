// Admin page: where every feed comes from and how it is doing, plus a reverse-chronological timeline of what the
// pipeline picked up (X posts, YouTube videos, makers' news, new listings, researched apps and hosts, torrents and
// mirrors, Hugging Face, GitHub and other launches), from today back RULES.days days, grouped by UTC day.
// Reads only local files (data/imported/*, data/catalog.json, data/announce-feeds.json, data/youtube-channels.json);
// a missing or malformed file just means fewer rows. Writes admin/index.html and admin/activity.json (not indexed:
// noindex here, Disallow in robots.txt). X data holds links and counts only: post text is never read or shown.
// Usage: node tools/activity.mjs
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { junkReason, reach, pricingPageFound } from './priority.mjs';
import { SHARED_SITE, domainOf } from './sitekey.mjs';

export const RULES = {
  days: 30, // the timeline covers today and the 30 UTC days before it
  foldAfter: 8, // more than this many items of one kind on one day fold into one entry naming the first 8
  maxEntries: 1500, // entries on the page (after folding), newest first
  staleHours: { scan: 12, daily: 30, weekly: 24 * 8 }, // a sub-source not checked for this long needs a look
  recheckFailShare: 0.25, // access re-check needs a look when more than this share of pages don't answer
  quietChannelDays: 60, // a watched YouTube channel with no video for this long is noted (not flagged)
};

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const HF = 'https://huggingface.co';

// ---------- helpers ----------
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const arr = (x) => (Array.isArray(x) ? x : []);
const obj = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});
const str = (x) => (typeof x === 'string' ? x : x == null ? '' : String(x));
const num = (x) => (typeof x === 'number' && Number.isFinite(x) ? x : null);
const safeUrl = (u) => (typeof u === 'string' && /^https?:\/\//i.test(u) ? u : '');
const fmtN = (n) => Number(n || 0).toLocaleString('en');
// Every collector runs on its own: one bad file never stops the page.
const safe = (fn, fallback) => { try { return fn(); } catch { return fallback; } };
const listingPath = (id) => `l/${String(id).replace(/^cf:/, '').replace(':', '/')}/`;
const DAY = 86400000;
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
// A date with no time of day: "2026-12-14" or midnight UTC exactly, as the importers write first_seen_at.
const isDateOnly = (s) => typeof s === 'string' && (/^\d{4}-\d{2}-\d{2}$/.test(s) || /T00:00:00(\.0+)?Z$/.test(s));
const toDate = (s) => { if (!s) return null; const d = new Date(/^\d{4}-\d{2}-\d{2}$/.test(s) ? `${s}T00:00:00Z` : s); return Number.isNaN(+d) ? null : d; };
const dayKey = (d) => d.toISOString().slice(0, 10);
const longDate = (d) => `${WEEKDAYS[d.getUTCDay()]}, ${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]} ${d.getUTCFullYear()}`;
const utc = (d) => `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()].slice(0, 3)} ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')} UTC`;
const hhmm = (d) => `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
const ago = (now, d) => { if (!d) return 'never'; const h = (now - d) / 3600000; return h < 0 ? 'just now' : h < 1 ? 'under an hour ago' : h < 48 ? `${Math.round(h)} h ago` : `${Math.round(h / 24)} days ago`; };
const isNumericId = (a) => /^\d+$/.test(str(a));
const host = (u) => safe(() => new URL(u).hostname.replace(/^www\./, ''), '');

// ---------- inputs ----------
export function loadInputs(dir = root) {
  const rd = (...p) => { try { return JSON.parse(readFileSync(join(dir, ...p), 'utf8')); } catch { return null; } };
  const imp = (f) => rd('data', 'imported', f);
  return {
    health: imp('health.json'), disc: imp('discover.json'), x: imp('x.json'), xState: imp('x-state.json'),
    catalog: rd('data', 'catalog.json'), announceFeeds: rd('data', 'announce-feeds.json'), ytChannels: rd('data', 'youtube-channels.json'),
    appSources: imp('app-sources.json'), appsResearched: imp('apps-researched.json'), hostsResearched: imp('hosts-researched.json'),
    torrents: imp('torrents.json'), mirrors: imp('mirrors.json'), nostrface: imp('nostrface.json'), modelscope: imp('modelscope.json'),
    recheck: imp('recheck.json'), appstore: imp('appstore.json'), benchmarks: imp('benchmarks.json'),
    autoverify: imp('autoverify.json'), suggested: imp('suggested-pages.json'),
  };
}

// ---------- sources ----------
// What each source on the status page is, and where it is read from.
const ABOUT = {
  'Hugging Face models (import)': ['Models imported in bulk under the inclusion and gap rules', 'huggingface.co API (tools/import.mjs)'],
  'Hugging Face datasets (import)': ['Datasets imported in bulk above the quality bar', 'huggingface.co API (tools/import.mjs)'],
  'Ollama (import)': ['Models in the Ollama library', 'ollama.com/library (tools/import.mjs)'],
  X: ['Announcements and reactions to listings (links and counts only)', 'X API v2 search (tools/x.mjs)'],
  'Hugging Face new releases': ['Trending and newly created models and datasets', 'huggingface.co API (tools/discover.mjs)'],
  'llm-releases.com': ['Model release tracker (robots.txt respected)', 'llm-releases.com pages'],
  GitHub: ['New AI projects and releases of watched repositories', 'api.github.com search and releases'],
  YouTube: ["Makers' official channels and keyword search", 'YouTube Data API, channel RSS as fallback'],
  OpenRouter: ['Models offered through OpenRouter; new ones become candidates', 'openrouter.ai/api/v1/models'],
  "Makers' news feeds": ["AI makers' official news feeds", 'feeds in data/announce-feeds.json'],
  'Hugging Face Daily Papers': ['Papers of the day and the models they name', 'huggingface.co/papers'],
  'Hacker News': ['AI launches with many points (often quiet)', 'hn.algolia.com search API'],
  'App Store searches': ['AI apps found by App Store searches in 20 countries', 'itunes.apple.com search'],
  'Product Hunt': ['AI launches of the day', 'api.producthunt.com (needs PRODUCT_HUNT_TOKEN)'],
  Replicate: ['New models on Replicate', 'api.replicate.com (needs REPLICATE_API_TOKEN)'],
  'Auto-research': ['Queued apps researched by rules from their own pages', "App Store listings and the apps' own sites"],
  'App sources': ['Nine more places apps are found (rows below)', 'tools/appsources.mjs'],
  'Quarantined records': ['Imported records left out by validation', 'build checks (tools/build.mjs)'],
  'Host research': ['Hosting providers researched by rules from their own pages', 'data/host-watch.json, OpenRouter providers, X'],
  'Official torrents': ["Magnet links on makers' own pages", 'pages in data/official-torrents.json'],
  ModelScope: ["Most downloaded models and watched makers' newest", 'modelscope.cn OpenAPI'],
  'Pirate Face': ['Labelled links for open-licence, ungated models', 'pirateface.co sitemaps and model pages'],
  'LM Studio': ["Models in LM Studio's catalog: Open in LM Studio, `lms get`, and new originals", 'lmstudio.ai sitemap and model pages'],
  'Verified mirrors (OpenFace)': ["Community torrents checked against the maker's files", 'openface.co catalog'],
  'Verified mirrors (NostrFace)': ["Signed torrent index, checked against the maker's files", 'nostrface.co/api/catalog.json'],
  Catalog: ['All published listings after the build', 'data/catalog.json (tools/build.mjs)'],
  // Decision 121: free launch sources (tools/launches.mjs).
  'API model lists': ["API providers' public models pages; a new model name is a launch", 'pages in data/model-lists.json'],
  Changelogs: ["Makers' changelogs, release notes and docs sitemaps; a change is a launch signal", 'pages in data/changelogs.json'],
  "Makers' Hugging Face": ["Newest models of ~300 makers' Hugging Face organisations, 150 a scan", 'huggingface.co API (data/hf-makers.json)'],
  Bluesky: ["AI makers' and researchers' posts (links and counts only)", 'public.api.bsky.app (data/bluesky-accounts.json)'],
  Techmeme: ['AI launch stories, matched to makers', 'techmeme.com/feed.xml'],
  'Google News': ['AI launch stories naming a known maker (only if robots.txt allows)', 'news.google.com/rss/search'],
  "Labs' GitHub": ["New repositories and releases of Chinese labs' GitHub accounts", 'api.github.com (data/launch-makers.json)'],
  'Launch signals (free sources)': ['Every launch the free sources found, merged; X looks each up once', 'discover.json launch_signals'],
};
const APP_SOURCES = {
  charts: ['App Store top charts', 'Top charts in 20 countries', 'itunes.apple.com charts'],
  china: ["China's register of generative AI services", 'CAC register, matched to China App Store apps', 'cac.gov.cn PDFs (pdftotext)'],
  makers: ["Model makers' own apps", 'Apps published by listed model makers', 'itunes.apple.com search'],
  developers: ['Other apps by listed developers', 'Same-developer apps on the App Store', 'itunes.apple.com lookup'],
  spaces: ['Hugging Face Spaces', 'Most liked AI Spaces', 'huggingface.co/api/spaces'],
  homebrew: ['Homebrew casks', 'Desktop AI apps in Homebrew', 'formulae.brew.sh'],
  fdroid: ['F-Droid', 'Open-source Android AI apps', 'f-droid.org index'],
  wikidata: ['Wikidata chatbots', 'Chatbots and AI assistants on Wikidata', 'query.wikidata.org'],
  awesome: ['Awesome lists', 'Four curated awesome lists', 'github.com READMEs'],
};

const STATUS_LABEL = { ok: 'ok', look: 'needs a look', failed: 'failed', skipped: 'skipped' };
const stale = (now, at, hours) => !at || (now - at) / 3600000 > hours;

export function sourceRows(inp = {}, now = new Date()) {
  const rows = [];
  const health = obj(inp.health); const hRows = obj(health.rows); const flagged = obj(health.flagged);
  const disc = obj(inp.disc);
  const sub = { "Makers' news feeds": [], YouTube: [], 'App sources': [], 'API model lists': [], Changelogs: [], Bluesky: [], "Labs' GitHub": [] };
  safe(() => { // decision 121: one row per watched page, Bluesky account and GitHub account
    for (const [key, parent, about] of [['model_lists', 'API model lists', 'Models page'], ['changelogs', 'Changelogs', 'Changelog or sitemap']]) {
      const m = obj(disc[key]);
      for (const [name, pg] of Object.entries(obj(m.pages))) {
        const ok = pg?.status === 'ok';
        sub[parent].push({ name, about: `${about}${pg?.baseline ? ' (first read: a baseline)' : ''}`, from: host(pg?.url) || str(pg?.url), at: toDate(pg?.checked_at || pg?.tried_at), count: ok ? num(pg.count) ?? arr(pg.names).length : null, status: ok ? 'ok' : /robots/.test(str(pg?.status)) ? 'skipped' : 'failed', reason: ok ? [arr(pg.new_names).length ? `new: ${arr(pg.new_names).join(', ')}` : '', arr(pg.new_pages).length ? `${arr(pg.new_pages).length} new page(s)` : '', pg.changed ? 'changed this scan' : ''].filter(Boolean).join(' · ') : str(pg?.status), sub: true });
      }
    }
    for (const [key, parent, about, from] of [['bluesky', 'Bluesky', 'Bluesky account', (k) => `bsky.app/profile/${k}`], ['lab_github', "Labs' GitHub", 'GitHub account', (k) => `github.com/${k}`]]) {
      const b = obj(disc[key]); const at = toDate(b.checked_at);
      for (const [k, v] of Object.entries(obj(b.diag))) {
        const bad = typeof v === 'string';
        sub[parent].push({ name: k, about, from: from(k), at, count: bad ? null : num(v?.kept ?? v?.new_repos), status: bad ? 'failed' : 'ok', reason: bad ? str(v) : key === 'bluesky' ? `${num(v?.recent) ?? 0} recent, ${num(v?.kept) ?? 0} with links` : `${num(v?.new_repos) ?? 0} new repos, ${num(v?.releases) ?? 0} releases`, sub: true });
      }
    }
  });

  safe(() => { // makers' news feeds, one row each
    const mf = obj(disc.maker_feeds); const diag = obj(mf.diag); const at = toDate(mf.checked_at);
    const names = [...arr(obj(inp.announceFeeds).feeds).map((f) => [str(f?.name), str(f?.feed)]).filter(([n]) => n)];
    for (const k of Object.keys(diag)) if (!names.some(([n]) => n === k)) names.push([k, '']);
    for (const [name, feed] of names) {
      const d = diag[name];
      let status = 'ok'; let reason = ''; let count = null;
      if (typeof d === 'string') { status = /^skipped/i.test(d) ? 'skipped' : 'failed'; reason = d; }
      else if (d && typeof d === 'object') { count = num(d.items); reason = d.recent != null ? `${d.recent} recent` : ''; if (!count) { status = 'look'; reason = 'the feed was read but held no items'; } }
      else { status = mf.checked_at ? 'look' : 'failed'; reason = 'not read in the last scan'; }
      sub["Makers' news feeds"].push({ name, about: `${name}'s official news feed`, from: feed ? host(feed) || feed : 'data/announce-feeds.json', at, count, status, reason, sub: true });
    }
  });
  safe(() => { // YouTube channels, one row each
    const yt = obj(disc.youtube); const feeds = obj(yt.feeds); const skipped = arr(yt.skipped).map((s) => str(s?.handle ?? s)); const at = toDate(yt.checked_at);
    const chans = arr(obj(inp.ytChannels).channels).map((c) => [str(c?.handle), str(c?.name)]).filter(([h]) => h);
    for (const h of Object.keys(feeds)) if (!chans.some(([c]) => c === h)) chans.push([h, '']);
    for (const [handle, name] of chans) {
      const f = feeds[handle]; const skip = skipped.find((s) => s === handle || s.startsWith(`${handle} `) || s.startsWith(`${handle}:`));
      let status = 'ok'; let reason = ''; let count = null;
      if (skip) { status = 'skipped'; reason = skip === handle ? "channel id couldn't be confirmed" : skip; }
      else if (f && typeof f === 'object') {
        count = num(f.entries); const newest = toDate(f.newest);
        reason = [f.via ? `via ${f.via === 'api' ? 'Data API' : f.via}` : '', newest ? `newest video ${ago(now, newest)}` : '', newest && (now - newest) / DAY > RULES.quietChannelDays ? 'quiet channel' : ''].filter(Boolean).join(' · ');
        if (f.error) { status = 'failed'; reason = str(f.error); }
      } else { status = yt.checked_at ? 'look' : 'failed'; reason = 'not read in the last scan'; }
      sub.YouTube.push({ name: name ? `${name} (${handle})` : handle, about: 'Official channel of an AI maker', from: `youtube.com/${handle}`, at, count, status, reason, sub: true });
    }
  });
  safe(() => { // app sources, one row each
    const ss = obj(obj(inp.appSources).sources);
    const keys = [...Object.keys(APP_SOURCES), ...Object.keys(ss).filter((k) => !APP_SOURCES[k])];
    for (const k of keys) {
      const s = ss[k]; const [name, about, from] = APP_SOURCES[k] || [k, 'App source', 'tools/appsources.mjs'];
      if (!s) { sub['App sources'].push({ name, about, from, at: null, count: null, status: inp.appSources ? 'look' : 'failed', reason: 'no result recorded', sub: true }); continue; }
      const at = toDate(s.checked_at); let status = 'ok'; let reason = '';
      if (s.skipped) { status = 'skipped'; reason = str(s.skipped); }
      else if (s.error) { status = 'failed'; reason = str(s.error); }
      else if (stale(now, at, RULES.staleHours.weekly)) { status = 'look'; reason = at ? `not checked for ${Math.round((now - at) / DAY)} days` : 'never checked'; }
      else if (!num(s.count)) { status = 'look'; reason = 'found nothing'; }
      sub['App sources'].push({ name, about, from, at, count: num(s.count) ?? arr(s.candidates).length, status, reason, sub: true });
    }
  });

  // The status page's sources, in its order, each followed by its own sub-rows.
  for (const [name, r0] of Object.entries(hRows)) {
    const r = obj(r0); const f = arr(flagged[name]).map(str);
    const real = f.filter((x) => !x.startsWith('skipped') && !x.startsWith('paused'));
    let status = 'ok';
    if (f.length && !real.length) status = 'skipped';
    else if (real.length) status = !r.at || /last error|never refreshed/.test(`${real.join(' ')} ${str(r.note)}`) ? 'failed' : 'look';
    const [about, from] = ABOUT[name] || ['', ''];
    rows.push({ name, about, note: str(r.note), from, at: toDate(r.at), count: num(r.count), status, reason: f.map((x) => x.replace(/^(skipped|paused): /, '')).join('; '), sub: false });
    for (const s of sub[name] || []) rows.push({ ...s, parent: name });
    delete sub[name];
  }
  // Sub-rows whose parent isn't on the status page (no health.json yet) still show.
  for (const [parent, list] of Object.entries(sub)) if (list.length) { rows.push({ name: parent, about: (ABOUT[parent] || [''])[0], from: (ABOUT[parent] || ['', ''])[1], at: null, count: null, status: 'look', reason: 'not on the status page yet (health.json missing)', sub: false }); for (const s of list) rows.push({ ...s, parent }); }

  // Daily checks the status page doesn't list.
  safe(() => {
    const rc = inp.recheck; const urls = Object.values(obj(rc?.urls)); const at = toDate(rc?.checked_at);
    const bad = urls.filter((u) => u && (num(u.fails) || 0) > 0 && u.status !== 200).length;
    let status = rc ? 'ok' : 'failed'; let reason = rc ? `${bad} of ${urls.length} pages not answering` : 'no recheck.json';
    if (rc && stale(now, at, RULES.staleHours.daily)) { status = 'look'; reason = `not run for ${at ? Math.round((now - at) / 3600000) + ' h' : 'ever'}; ${reason}`; }
    else if (rc && urls.length && bad / urls.length > RULES.recheckFailShare) status = 'look';
    rows.push({ name: 'Access re-check', about: "Daily re-check of the official pages behind free plans and ways to pay", from: "the listings' official pages (tools/recheck.mjs)", at, count: rc ? urls.length : null, status, reason, sub: false });
  });
  safe(() => {
    const a = inp.appstore; const at = toDate(a?.checked_at); const n = Object.keys(obj(a?.apps)).length;
    rows.push({ name: 'App Store check', about: 'Official App Store ids, countries per storefront and look-alikes', from: 'itunes.apple.com lookup and search (tools/appstore.mjs)', at, count: a ? n : null, status: !a ? 'failed' : stale(now, at, RULES.staleHours.daily) ? 'look' : 'ok', reason: !a ? 'no appstore.json' : stale(now, at, RULES.staleHours.daily) ? `not run for ${at ? Math.round((now - at) / 3600000) + ' h' : 'ever'}` : '', sub: false });
  });
  safe(() => {
    const b = inp.benchmarks; const at = toDate(b?.observed_at ?? b?.checked_at); const n = Object.keys(obj(b?.models)).length;
    const names = Object.values(obj(b?.sources)).map((s) => str(s?.name)).filter(Boolean).join(', ');
    rows.push({ name: 'Benchmarks', about: `Independent benchmark results${names ? ` (${names})` : ''}`, from: 'epoch.ai data; artificialanalysis.ai with AA_API_KEY', at, count: b ? n : null, status: !b ? 'failed' : stale(now, at, RULES.staleHours.daily) ? 'look' : 'ok', reason: !b ? 'no benchmarks.json' : stale(now, at, RULES.staleHours.daily) ? `not run for ${at ? Math.round((now - at) / 3600000) + ' h' : 'ever'}` : '', sub: false });
  });
  return rows;
}

// ---------- activity ----------
export const KINDS = {
  x: { label: 'X posts', one: 'X post', icon: '📣' },
  youtube: { label: 'YouTube', one: 'YouTube video', icon: '▶️' },
  news: { label: "Makers' news", one: "Maker's news", icon: '📰' },
  listing: { label: 'New listings', one: 'New listing', icon: '🆕' },
  researched: { label: 'Researched apps and hosts', one: 'Researched', icon: '🔎' },
  torrent: { label: 'Torrents and mirrors', one: 'Torrent', icon: '🧲' },
  huggingface: { label: 'Hugging Face', one: 'Hugging Face', icon: '🤗' },
  github: { label: 'GitHub', one: 'GitHub', icon: '🐙' },
  launch: { label: 'Other launches', one: 'Launch', icon: '🚀' },
};
const FOUND_BY = { bluesky: 'Bluesky', 'huggingface-new': 'Hugging Face new releases', 'hf-papers': 'Hugging Face Daily Papers', nostrface: 'NostrFace', openface: 'OpenFace', 'llm-releases': 'llm-releases.com', replicate: 'Replicate', openrouter: 'OpenRouter', modelscope: 'ModelScope', x: 'X', youtube: 'YouTube', 'maker-blog': "its maker's news", hackernews: 'Hacker News', 'product-hunt': 'Product Hunt', 'ollama-new': 'Ollama', lmstudio: 'LM Studio', 'app-store': 'App Store searches', 'app-store-charts': 'App Store charts', cac: "China's AI register", 'model-maker': "its maker's own apps", 'same-developer': 'a listed developer', 'hf-spaces': 'Hugging Face Spaces', homebrew: 'Homebrew', fdroid: 'F-Droid', wikidata: 'Wikidata', 'awesome-list': 'an awesome list', 'host-watch': 'the host watch list' };
const IMPORTED = { huggingface: 'Hugging Face import', ollama: 'Ollama import', modelscope: 'ModelScope', replicate: 'Replicate', openrouter: 'OpenRouter' };

// Items: { kind, at: Date, dateOnly, seen, title, url, listing: {path, name}, meta: [strings], key }
export function collect(inp = {}, now = new Date()) {
  const items = [];
  const recs = arr(obj(inp.catalog).records).filter((r) => r && typeof r.id === 'string');
  const byId = new Map(recs.map((r) => [r.id, r]));
  const byNorm = new Map(recs.map((r) => [r.id.toLowerCase().replace(/\./g, '-'), r]));
  const byHf = new Map(); const byOllama = new Map(); const byRepl = new Map();
  for (const r of recs) for (const d of arr(r.distributions)) {
    const id = str(d?.native_id).toLowerCase(); if (!id) continue;
    if (d.source === 'huggingface' && !byHf.has(id)) byHf.set(id, r);
    if (d.source === 'ollama' && !byOllama.has(id.split(':')[0])) byOllama.set(id.split(':')[0], r);
    if (d.source === 'replicate' && !byRepl.has(id)) byRepl.set(id, r);
  }
  const lk = (r) => (r ? { path: listingPath(r.id), name: str(r.name) || r.id } : null);
  const recFor = (id) => byId.get(id) || byNorm.get(str(id).toLowerCase().replace(/\./g, '-')) || null;
  const add = (kind, when, x, seenAt) => {
    let d = toDate(when); let seen = false; let dateOnly = isDateOnly(when);
    if (!d) { d = toDate(seenAt); seen = true; dateOnly = isDateOnly(seenAt); }
    if (!d) return;
    items.push({ kind, at: d, dateOnly, seen: seen || !!x.seen, title: str(x.title) || 'untitled', url: safeUrl(x.url), listings: arr(x.listings).filter(Boolean), meta: arr(x.meta).filter(Boolean).map(str), key: x.key || `${kind}:${x.url || x.title}` });
  };
  const disc = obj(inp.disc);

  // X: reactions to listings (handles are public names) and announcements (numeric author ids, never shown as handles).
  safe(() => {
    const seen = new Map();
    const post = (p, r) => {
      const url = safeUrl(p?.url); if (!url) return;
      if (seen.has(url)) { const it = seen.get(url); if (r && !it.listings.some((l) => l.path === listingPath(r.id))) it.listings.push(lk(r)); return; }
      const author = str(p.author);
      const x = { title: author && !isNumericId(author) ? `Post by @${author}` : 'Post on X', url, listings: r ? [lk(r)] : [], key: `x:${url}`,
        meta: [num(p.likes) != null ? `❤️ ${fmtN(p.likes)}` : '', num(p.reposts) != null ? `🔁 ${fmtN(p.reposts)}` : '', p.tone ? `tone: ${str(p.tone)}` : '', p.lang ? `lang: ${str(p.lang)}` : ''] };
      seen.set(url, x); add('x', p.created_at, x, p.found_at || p.observed_at);
    };
    const buzz = obj(obj(inp.x).buzz);
    const fromBuzz = (b, r) => { const top = obj(obj(b).top); for (const k of ['all', 'positive', 'critical', 'general']) for (const p of arr(top[k])) post({ ...p, observed_at: b.observed_at }, r); };
    for (const [k, b] of Object.entries(buzz)) fromBuzz(b, recFor(k));
    for (const r of recs) if (r.x_buzz) fromBuzz(r.x_buzz, r);
    for (const a of arr(obj(inp.x).announcements)) {
      const L = obj(a?.links);
      const listings = [...arr(L.models).map((m) => byHf.get(str(m).toLowerCase())), ...arr(L.datasets).map((m) => byHf.get(str(m).toLowerCase())), ...arr(L.ollama).map((m) => byOllama.get(str(m).toLowerCase()))].filter(Boolean);
      const uniq = [...new Map(listings.map((r) => [r.id, r])).values()];
      const links = [arr(L.models).length ? `${arr(L.models).length} Hugging Face model link(s)` : '', arr(L.datasets).length ? `${arr(L.datasets).length} dataset link(s)` : '', arr(L.ollama).length ? `${arr(L.ollama).length} Ollama link(s)` : ''].filter(Boolean).join(', ');
      const url = safeUrl(a?.url); if (!url || seen.has(url)) continue;
      const x = { title: 'Announcement on X', url, listings: uniq.map(lk), key: `x:${url}`, meta: [num(a.likes) != null ? `❤️ ${fmtN(a.likes)}` : '', num(a.reposts) != null ? `🔁 ${fmtN(a.reposts)}` : '', links, a.lang ? `lang: ${str(a.lang)}` : ''] };
      seen.set(url, x); add('x', a.created_at, x, a.found_at);
    }
  });

  // YouTube: official channels, keyword search and per-listing reviews, matched to listings where the build did.
  safe(() => {
    const yt = obj(disc.youtube); const byUrl = new Map();
    for (const r of recs) for (const v of arr(r.yt_videos)) { const u = safeUrl(v?.url); if (u) byUrl.set(u, [...(byUrl.get(u) || []), r]); }
    for (const [id, rv] of Object.entries(obj(yt.reviews))) for (const v of arr(rv?.videos)) { const u = safeUrl(v?.url); const r = byId.get(id); if (u && r) byUrl.set(u, [...(byUrl.get(u) || []), r]); }
    const done = new Set();
    const vid = (v, how, seenAt) => {
      const url = safeUrl(v?.url); if (!url || done.has(url)) return; done.add(url);
      const ls = [...new Map((byUrl.get(url) || []).map((r) => [r.id, r])).values()].map(lk);
      add('youtube', v.published_at, { title: str(v.title) || 'Video', url, listings: ls, key: `yt:${url}`, meta: [v.channel ? str(v.channel) : '', how] }, seenAt);
    };
    for (const v of arr(yt.videos)) vid(v, 'official channel', yt.checked_at);
    for (const v of arr(yt.search)) vid(v, v.query ? `search: ${str(v.query)}` : 'search', yt.checked_at);
    for (const rv of Object.values(obj(yt.reviews))) for (const v of arr(rv?.videos)) vid(v, rv.query ? `review search: ${str(rv.query)}` : 'review search', rv.checked_at || yt.checked_at);
  });

  // Makers' news feeds.
  safe(() => {
    const mf = obj(disc.maker_feeds); const byUrl = new Map();
    for (const r of recs) for (const n of arr(r.maker_news)) { const u = safeUrl(n?.url); if (u) byUrl.set(u, [...(byUrl.get(u) || []), r]); }
    const done = new Set();
    for (const p of arr(mf.posts)) {
      const url = safeUrl(p?.url); if (!url || done.has(url)) continue; done.add(url);
      add('news', p.published_at, { title: str(p.title) || url, url, listings: (byUrl.get(url) || []).map(lk), key: `news:${url}`, meta: [p.source ? str(p.source) : ''] }, mf.checked_at);
    }
  });

  // New listings: first listed on that day, with the source that found them.
  safe(() => {
    for (const r of recs) {
      if (!r.first_seen_at) continue;
      const by = FOUND_BY[r.discovered_via?.source] || IMPORTED[r.import_source] || (r.discovered_via?.source ? str(r.discovered_via.source) : 'hand-researched seed');
      add('listing', r.first_seen_at, { title: str(r.name) || r.id, url: '', listings: [lk(r)], key: `listing:${r.id}`, by, meta: [`${str(r.type)}${r.publisher_name || r.publisher ? ` by ${str(r.publisher_name || r.publisher)}` : ''}`, `found by ${by}`] });
    }
  });

  // Researched apps and hosts ("not yet verified" listings with a quote for every fact).
  safe(() => {
    for (const r of [...arr(inp.appsResearched), ...arr(inp.hostsResearched)]) {
      if (!r || typeof r.id !== 'string') continue;
      const site = safeUrl(r.url || r.launch_url || arr(r.official_urls)[0]);
      const pub = byId.get(r.id);
      add('researched', r.research?.at || r.first_seen_at, { title: str(r.name) || r.id, url: site, listings: pub ? [lk(pub)] : [], key: `res:${r.id}`,
        meta: [r.type === 'host' ? 'host' : 'app', site ? host(site) : '', `${arr(r.research?.quotes).length} quote(s)`, pub ? '' : 'not published (hidden or grouped)', r.discovered_via?.source ? `found by ${FOUND_BY[r.discovered_via.source] || str(r.discovered_via.source)}` : ''] });
    }
  });

  // Torrents: official magnets from makers' pages, and community mirrors checked against the maker's files.
  safe(() => {
    for (const [id, list] of Object.entries(obj(inp.torrents?.models))) for (const t of arr(list)) {
      const r = byId.get(id);
      add('torrent', t?.first_seen, { title: `Official torrent: ${r ? r.name : id}`, url: safeUrl(t?.page), listings: r ? [lk(r)] : [], key: `tor:${id}:${str(t?.btih)}`, meta: [t?.maker ? `from ${str(t.maker)}'s own page` : "from the maker's own page"] }, t?.checked_at);
    }
    for (const [src, data, field] of [['OpenFace', inp.mirrors, 'models'], ['NostrFace', inp.nostrface, 'listings']]) for (const [id, m] of Object.entries(obj(data?.[field]))) {
      if (!m || m.check?.ok === false) continue;
      const r = byId.get(id);
      add('torrent', m.verified_at, { title: `${src} mirror: ${r ? r.name : str(m.repo_id) || id}`, url: safeUrl(m.page) || safeUrl(data?.source?.site), listings: r ? [lk(r)] : [], key: `mir:${src}:${id}`, meta: ["checked against the maker's files", num(m.size_bytes) ? `${(m.size_bytes / 1e9).toFixed(1)} GB` : '', m.license ? str(m.license) : ''] }, data?.checked_at);
    }
  });

  // Hugging Face new and trending releases.
  safe(() => {
    const hf = obj(disc.huggingface);
    for (const [k, list] of [['models', hf.models], ['datasets', hf.datasets]]) for (const m of arr(list)) {
      const id = str(m?.id); if (!id) continue;
      add('huggingface', m.created_at, { title: id, url: `${HF}/${k === 'datasets' ? 'datasets/' : ''}${id}`, listings: [lk(byHf.get(id.toLowerCase()))], key: `hf:${k}:${id}`, meta: [k === 'datasets' ? 'dataset' : 'model', m.why ? str(m.why) : '', num(m.likes) != null ? `❤️ ${fmtN(m.likes)}` : ''] }, hf.checked_at);
    }
  });

  // GitHub new projects and releases.
  safe(() => {
    const gh = obj(disc.github);
    for (const g of arr(gh.new_repos)) add('github', g?.created_at, { title: str(g?.full_name) || 'repository', url: g?.url, key: `gh:${g?.full_name}`, meta: ['new project', num(g?.stars) != null ? `⭐ ${fmtN(g.stars)}` : '', g?.query ? `search: ${str(g.query)}` : ''] }, g?.first_seen || gh.checked_at);
    for (const g of arr(gh.releases)) add('github', g?.published_at, { title: `${str(g?.repo)} ${str(g?.tag)}`.trim() || 'release', url: g?.url, key: `ghr:${g?.repo}:${g?.tag}`, meta: ['release', g?.name && g.name !== g.tag ? str(g.name) : ''] }, gh.checked_at);
  });

  // Other launches.
  safe(() => {
    const or = obj(disc.openrouter);
    for (const m of arr(or.models)) add('launch', m?.created, { title: str(m?.name) || str(m?.id), url: m?.url, listings: [lk(byHf.get(str(m?.hf_id).toLowerCase()))], key: `or:${m?.id}`, meta: ['OpenRouter', m?.id ? str(m.id) : ''] }, or.checked_at);
  });
  safe(() => {
    const rp = obj(disc.replicate);
    for (const m of arr(rp.models)) {
      if (!m || m.first_seen === 'baseline' || !m.first_seen) continue;
      // Replicate gives no launch date: first_seen is when the scan first saw it.
      add('launch', null, { title: str(m.id), url: m.url, listings: [lk(byRepl.get(str(m.id).toLowerCase()))], key: `rep:${m.id}`, meta: ['Replicate', m.official ? 'official' : '', num(m.runs) != null ? `${fmtN(m.runs)} runs` : ''] }, m.first_seen);
    }
  });
  safe(() => {
    const hn = obj(disc.hacker_news);
    for (const l of arr(hn.launches)) add('launch', l?.created_at, { title: str(l?.title) || 'Hacker News', url: l?.hn_url || l?.url, key: `hn:${l?.hn_url || l?.url}`, meta: ['Hacker News', num(l?.points) != null ? `${fmtN(l.points)} points` : '', num(l?.comments) != null ? `${fmtN(l.comments)} comments` : '', l?.site ? str(l.site) : ''] }, hn.checked_at);
  });
  safe(() => {
    const ph = obj(disc.product_hunt);
    for (const l of arr(ph.launches)) add('launch', l?.created_at, { title: `${str(l?.name)}${l?.tagline ? `: ${str(l.tagline)}` : ''}`, url: l?.url, key: `ph:${l?.url}`, meta: ['Product Hunt', num(l?.votes) != null ? `${fmtN(l.votes)} votes` : ''] }, ph.checked_at);
  });
  safe(() => {
    const as = obj(disc.app_store);
    for (const a of arr(as.apps)) add('launch', a?.released, { title: str(a?.name) || 'App', url: a?.url, key: `as:${a?.id}`, meta: ['App Store', a?.seller ? str(a.seller) : '', num(a?.rating) != null ? `★ ${a.rating}` : ''] }, as.checked_at);
  });
  safe(() => {
    const ms = obj(inp.modelscope);
    for (const m of arr(ms.models)) { const id = str(m?.id); if (!id) continue; add('launch', m.created_at, { title: id, url: `https://www.modelscope.cn/models/${id}`, listings: [lk(byHf.get(id.toLowerCase()))], key: `ms:${id}`, meta: ['ModelScope', m.watched ? 'watched maker' : '', num(m.downloads) != null ? `${fmtN(m.downloads)} downloads` : ''] }, ms.checked_at); }
  });
  safe(() => {
    const hp = obj(disc.hf_papers);
    for (const p of arr(hp.papers)) add('launch', null, { title: str(p?.title) || str(p?.id), url: p?.url, key: `pap:${p?.id}`, meta: ['Hugging Face Daily Papers', num(p?.upvotes) != null ? `${fmtN(p.upvotes)} upvotes` : '', arr(p?.models).length ? `${arr(p.models).length} model(s)` : ''] }, hp.checked_at);
  });
  safe(() => {
    const lr = obj(disc.llm_releases);
    for (const a of arr(lr.announcements)) { const u = safeUrl(a?.url); if (u) add('launch', null, { title: `${host(u)}${safe(() => new URL(u).pathname, '')}`.replace(/\/$/, ''), url: u, key: `llr:${u}`, meta: ['llm-releases.com'] }, lr.checked_at); }
    for (const id of arr(lr.hf_models)) { const s = str(id); if (s) add('launch', null, { title: s, url: `${HF}/${s}`, listings: [lk(byHf.get(s.toLowerCase()))], key: `llrm:${s}`, meta: ['llm-releases.com', 'Hugging Face model'] }, lr.checked_at); }
  });

  // Decision 121: launches found by the free sources (one per launch, with every source that saw it).
  safe(() => {
    for (const sg of arr(disc.launch_signals)) {
      const url = safeUrl(sg?.url); const hfId = str(sg?.hf_id);
      const title = sg?.title ? str(sg.title) : [sg?.maker ? str(sg.maker) : '', sg?.name ? str(sg.name) : 'page changed'].filter(Boolean).join(': ');
      add('launch', sg?.at, { title, url, listings: hfId ? [lk(byHf.get(hfId.toLowerCase()))] : [], key: `sig:${str(sg?.key) || url}`, meta: [`found by ${arr(sg?.sources).length ? arr(sg.sources).join(', ') : str(sg?.source)}`, sg?.via ? `via ${str(sg.via)}` : ''] });
    }
  });

  // One item per key (the newest wins), and only days in range.
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  const first = today - RULES.days * DAY;
  const uniq = new Map();
  for (const it of items) {
    const day = Date.UTC(it.at.getUTCFullYear(), it.at.getUTCMonth(), it.at.getUTCDate());
    if (day < first || day > today) continue;
    if (!uniq.has(it.key) || uniq.get(it.key).at < it.at) uniq.set(it.key, it);
  }
  return [...uniq.values()].sort((a, b) => b.at - a.at || a.title.localeCompare(b.title));
}

// Fold: more than RULES.foldAfter items of one kind on one day become one entry. Then cap, then group by day.
export function timeline(items, now = new Date()) {
  const groups = new Map();
  for (const it of items) { const k = `${dayKey(it.at)}|${it.kind}`; if (!groups.has(k)) groups.set(k, []); groups.get(k).push(it); }
  let entries = [];
  for (const [k, list] of groups) {
    const day = k.split('|')[0];
    if (list.length > RULES.foldAfter) entries.push({ kind: list[0].kind, day, at: list[0].at, dateOnly: list.every((x) => x.dateOnly), seen: list.every((x) => x.seen), folded: true, count: list.length, items: list.slice(0, RULES.foldAfter), more: list.length - RULES.foldAfter,
      by: list[0].kind === 'listing' ? Object.entries(list.reduce((m, x) => { const b = str(x.meta[1]).replace(/^found by /, ''); m[b] = (m[b] || 0) + 1; return m; }, {})).sort((a, b) => b[1] - a[1]) : undefined });
    else for (const it of list) entries.push({ ...it, day, folded: false, count: 1 });
  }
  entries.sort((a, b) => (a.day === b.day ? b.at - a.at : b.day.localeCompare(a.day)));
  const total = entries.length;
  entries = entries.slice(0, RULES.maxEntries);
  const today = dayKey(now); const yesterday = dayKey(new Date(+now - DAY));
  const days = [];
  for (const e of entries) {
    if (!days.length || days.at(-1).day !== e.day) {
      const d = new Date(`${e.day}T00:00:00Z`);
      days.push({ day: e.day, label: `${e.day === today ? 'Today · ' : e.day === yesterday ? 'Yesterday · ' : ''}${longDate(d)}`, count: 0, kinds: {}, entries: [] });
    }
    const g = days.at(-1); g.entries.push(e); g.count += e.count; g.kinds[e.kind] = (g.kinds[e.kind] || 0) + e.count;
  }
  const counts = {}; for (const it of items) counts[it.kind] = (counts[it.kind] || 0) + 1;
  return { days, counts, items: items.length, entries: entries.length, truncated: total - entries.length };
}

// ---------- page ----------
const link = (url, text) => (safeUrl(url) ? `<a href="${esc(url)}" rel="nofollow noopener">${esc(text)}</a>` : esc(text));
const lkHtml = (l) => `<a href="../${esc(l.path)}">${esc(l.name)}</a>`;
function whenHtml(e) {
  return e.dateOnly ? '<span class="ev-time ev-dateonly" title="date only">·</span>' : `<time class="ev-time" datetime="${esc(e.at.toISOString())}">${hhmm(e.at)}</time>`;
}
const seenHtml = (e) => (e.seen ? ' <span class="ev-seen" title="no date of its own: shown when the scan saw it">seen</span>' : '');
function itemInner(it, short = false) {
  const ls = arr(it.listings);
  // When the title names its one listing (new listings, mirrors, researched apps), the title links to the listing
  // and the source page follows as a small link, instead of the same name twice.
  const own = ls.length === 1 && (it.kind === 'listing' || it.title === ls[0].name || it.title.endsWith(`: ${ls[0].name}`));
  const title = own ? `<a href="../${esc(ls[0].path)}">${esc(it.title)}</a>` : link(it.url, it.title);
  const src = own && safeUrl(it.url) ? ` <span class="muted">(</span>${link(it.url, host(it.url) || 'source')}<span class="muted">)</span>` : '';
  const meta = (short ? (it.kind === 'listing' ? [it.meta[1]] : []) : it.meta).filter(Boolean);
  const to = !own && ls.length ? ` → ${ls.slice(0, 3).map(lkHtml).join(', ')}${ls.length > 3 ? ` and ${ls.length - 3} more` : ''}` : '';
  return `${title}${src}${meta.length ? ` <span class="muted">· ${meta.map(esc).join(' · ')}</span>` : ''}${to}`;
}
function entryHtml(e) {
  const K = KINDS[e.kind];
  const badge = `<span class="ev-kind"><span aria-hidden="true">${K.icon}</span> ${esc(e.folded ? K.label : K.one)}</span>`;
  if (!e.folded) return `<li class="ev" data-kind="${e.kind}">${whenHtml(e)}<div class="ev-body">${badge} ${itemInner(e)}${seenHtml(e)}</div></li>`;
  const extra = e.by ? ` <span class="muted">· found by ${e.by.map(([b, c]) => `${esc(b)} ${fmtN(c)}`).join(', ')}</span>` : '';
  return `<li class="ev ev-fold" data-kind="${e.kind}">${whenHtml(e)}<div class="ev-body">${badge} <strong>${fmtN(e.count)}</strong>${seenHtml(e)}${extra}<ul class="ev-list">${e.items.map((it) => `<li>${itemInner(it, true)}</li>`).join('')}</ul><span class="muted">and ${fmtN(e.more)} more</span></div></li>`;
}
function sourcesHtml(rows, now) {
  const tr = (r) => `<tr class="st-${r.status}${r.sub ? ' sub' : ''}"><th scope="row">${r.sub ? '<span aria-hidden="true">↳ </span>' : ''}${esc(r.name)}</th><td>${esc(r.about)}${r.note ? `<br><span class="muted small">${esc(r.note)}</span>` : ''}</td><td class="muted">${esc(r.from)}</td><td>${r.at ? `${esc(ago(now, r.at))}<br><span class="muted small">${esc(utc(r.at))}</span>` : '<span class="muted">never</span>'}</td><td class="num">${r.count == null ? '<span class="muted">–</span>' : esc(fmtN(r.count))}</td><td><span class="pill pill-${r.status}">${esc(STATUS_LABEL[r.status])}</span>${r.reason ? `<br><span class="small">${esc(r.reason)}</span>` : ''}</td></tr>`;
  return `<div class="cmp-scroll adm-scroll"><table class="cmp adm-table"><thead><tr><th scope="col">Source</th><th scope="col">What it is</th><th scope="col">Read from</th><th scope="col">Last checked</th><th scope="col">Items</th><th scope="col">Status</th></tr></thead><tbody>${rows.map(tr).join('')}</tbody></table></div>`;
}
export function adminPage({ rows, tl, now = new Date(), ver = null }) {
  const n = (s) => rows.filter((r) => r.status === s).length;
  const failed = n('failed'); const look = n('look'); const skipped = n('skipped');
  const head = failed || look ? `⚠️ ${failed} failed · ${look} need${look === 1 ? 's' : ''} a look` : '✅ Every source answered';
  const kinds = Object.keys(KINDS).filter((k) => tl.counts[k]);
  const chips = `<div class="adm-chips" id="adm-chips" role="group" aria-label="Show only one kind" hidden><button type="button" class="adm-chip" data-kind="all" aria-pressed="true">All <span class="cnt">${fmtN(tl.items)}</span></button>${kinds.map((k) => `<button type="button" class="adm-chip" data-kind="${k}" aria-pressed="false"><span aria-hidden="true">${KINDS[k].icon}</span> ${esc(KINDS[k].label)} <span class="cnt">${fmtN(tl.counts[k])}</span></button>`).join('')}</div>`;
  const days = tl.days.map((d) => `<section class="adm-day" data-day="${d.day}" aria-labelledby="d-${d.day}"><h3 id="d-${d.day}">${esc(d.label)} <span class="muted small">· ${fmtN(d.count)} update${d.count === 1 ? '' : 's'}</span></h3><p class="muted small adm-daykinds">${Object.entries(d.kinds).map(([k, c]) => `${esc(KINDS[k].label)} ${fmtN(c)}`).join(' · ')}</p><ol class="adm-events">${d.entries.map(entryHtml).join('')}</ol></section>`).join('');
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex, nofollow">
<title>Admin: sources and activity · CleverFox</title>
<link rel="icon" type="image/png" sizes="32x32" href="../img/favicon-32.png?v=__BUILD__"><link rel="stylesheet" href="../style.css?v=__BUILD__">
<script>try { var l = localStorage.getItem('look'); if (l === 'light' || l === 'dim') document.documentElement.dataset.theme = l; } catch (e) {}</script>
<style>
.small { font-size: .82rem; }
.adm-sum { font-size: 1.05rem; }
.adm-table { min-width: 860px; }
.adm-table td, .adm-table th { vertical-align: top; }
.adm-table th[scope="row"] { min-width: 11rem; white-space: normal; color: var(--text); }
.adm-table tr.sub th[scope="row"] { padding-left: 22px; font-weight: 400; color: var(--muted); }
.adm-table td.num { text-align: right; font-variant-numeric: tabular-nums; white-space: nowrap; }
.adm-table td:nth-child(2) { min-width: 13rem; }
.adm-table td:nth-child(3) { min-width: 9rem; overflow-wrap: normal; word-break: normal; }
.adm-table td:nth-child(4) { white-space: nowrap; }
.adm-table td:nth-child(6) { min-width: 10rem; overflow-wrap: anywhere; }
.pill { display: inline-block; font-size: .8rem; font-weight: 700; border-radius: 999px; padding: 1px 8px; white-space: nowrap; border: 1px solid transparent; }
.pill-ok { background: var(--ok-bg); color: var(--ok); }
.pill-look { background: var(--warn-bg); color: var(--warn); }
.pill-failed { background: var(--no-bg); color: var(--no); }
.pill-skipped { background: var(--unk-bg); color: var(--unk); border-color: var(--line); }
.adm-chips { display: flex; flex-wrap: wrap; gap: 6px; margin: 10px 0 14px; }
.adm-chips[hidden] { display: none; }
.adm-chip { font: inherit; font-size: .85rem; background: var(--surface); color: var(--text); border: 1px solid var(--line); border-radius: 999px; padding: 4px 10px; min-height: 34px; cursor: pointer; }
.adm-chip[aria-pressed="true"] { background: var(--text); color: var(--bg); border-color: var(--text); }
.adm-chip .cnt { font-variant-numeric: tabular-nums; opacity: 1; }
.adm-day h3 { font-size: 1.05rem; margin: 22px 0 2px; }
.adm-list { padding-left: 22px; overflow-wrap: anywhere; }
.adm-list li { margin: 3px 0; }
.adm-daykinds { margin: 0 0 8px; }
.adm-events { list-style: none; margin: 0; padding: 0; border-left: 2px solid var(--line); }
.ev { display: flex; gap: 10px; padding: 6px 0 6px 10px; border-bottom: 1px solid var(--line); min-width: 0; }
.ev[hidden], .adm-day[hidden] { display: none; }
.ev-time { flex: 0 0 3.2rem; font-family: var(--mono); font-size: .85rem; color: var(--muted); padding-top: 2px; }
.ev-body { flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere; }
.ev-kind { display: inline-block; font-size: .8rem; background: var(--chip); color: var(--text); border-radius: 6px; padding: 0 6px; margin-right: 2px; }
.ev-seen { display: inline-block; font-size: .75rem; border: 1px dashed var(--muted); color: var(--muted); border-radius: 6px; padding: 0 5px; }
.ev-list { margin: 4px 0 2px; padding-left: 18px; }
.ev-list li { margin: 2px 0; }
@media (max-width: 480px) { .ev { flex-direction: column; gap: 2px; } .ev-time { flex: none; } }
</style>
</head><body>
<header class="top"><div class="wrap top-row"><a class="brand" href="../"><img src="../img/fox-logo.webp?v=__BUILD__" alt="" width="40" height="40"><span class="brand-txt"><span class="brand-name">CleverFox</span><span class="brand-domain">cleverfox.sala.company</span></span></a><nav class="page-nav" aria-label="Sections"><a href="../#start-h">Find</a><a href="../#browse">Browse</a><a href="../new/">New this week</a><a href="../status/">Status</a></nav></div><div class="wrap"><p><a href="../status/">← Status</a></p></div></header>
<main class="wrap listing">
<h1>🛠️ Admin: sources and activity</h1>
<p class="adm-sum"><strong>${head}</strong> <span class="muted">· ${rows.length} sources and feeds${skipped ? `, ${skipped} skipped` : ''} · made ${esc(utc(now))}</span></p>
<p class="muted">Not for the public: where every feed comes from, and what each one brought, newest first. X posts show links and counts only, never their text.</p>
<p><a href="#sources-h">Sources</a> · ${ver ? '<a href="#verify-h">Verification</a> · ' : ''}<a href="#activity-h">Activity</a> · <a href="activity.json">activity.json</a></p>
<h2 id="sources-h">📡 Sources</h2>
<p class="muted">Every source on the <a href="../status/">status page</a>, with each makers' news feed, YouTube channel and app source on its own row, plus the daily access re-check, App Store check and benchmarks.</p>
${sourcesHtml(rows, now)}
${ver ? verifyHtml(ver) : ''}
<h2 id="activity-h">🗓️ Activity</h2>
<p class="muted">Today back ${RULES.days} days (UTC), newest first: ${fmtN(tl.items)} updates in ${fmtN(tl.entries)} entries${tl.truncated ? ` (the oldest ${fmtN(tl.truncated)} entries left out)` : ''}. Each item sits at its own date (posted, published or first listed); items with no date of their own sit at the time a scan saw them and are marked <span class="ev-seen">seen</span>. A dot instead of a time means a date only. More than ${RULES.foldAfter} items of one kind on one day are folded into one entry.</p>
${chips}
<div id="adm-days">${days || '<p class="muted">Nothing in the last days.</p>'}</div>
</main>
<footer class="wrap foot"><p><a href="../">CleverFox</a> · <a href="../status/">Status</a> · <a href="../new/">New this week</a></p></footer>
<script>
(function () {
  var box = document.getElementById('adm-chips'); if (!box) return;
  box.hidden = false;
  box.addEventListener('click', function (ev) {
    var b = ev.target.closest('button[data-kind]'); if (!b) return;
    var k = b.getAttribute('data-kind');
    box.querySelectorAll('button[data-kind]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
    document.querySelectorAll('.adm-day').forEach(function (d) {
      var any = false;
      d.querySelectorAll('.ev').forEach(function (e) { var show = k === 'all' || e.getAttribute('data-kind') === k; e.hidden = !show; if (show) any = true; });
      d.hidden = !any;
    });
  });
})();
</script>
<!-- GoatCounter analytics (not loaded on localhost; paths are prefixed with the host so all *.sala.company apps share one dashboard) -->
<script>
  (function () {
    if (/^(localhost|127\\.0\\.0\\.1|\\[::1\\])$/.test(location.hostname)) return;
    window.goatcounter = { endpoint: 'https://salacompany.goatcounter.com/count', path: function (p) { return location.host + p; } };
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://gc.zgo.at/count.js';
    s.setAttribute('data-goatcounter', 'https://salacompany.goatcounter.com/count');
    document.body.appendChild(s);
  })();
</script>
</body></html>
`;
}

// ---------- verification (decision 127) ----------
// Where verification stands, the "Check before review" list (likely junk, set aside before pages are fetched; item 17)
// and "Needs a URL" (the unverified listings with the most reach whose pricing page wasn't found; item 20).
export const VERIFY_LISTS = { needsUrl: 30, junk: 60 };
export function verification(inp = {}, now = new Date()) {
  const recs = arr(inp.catalog?.records).filter((r) => r.type === 'app' || r.type === 'host');
  const appstore = inp.appstore?.apps || {}; const xbuzz = inp.x?.buzz || {}; const sugg = inp.suggested?.listings || {};
  const un = recs.filter((r) => r.verification_status !== 'verified');
  const ver = recs.filter((r) => r.verification_status === 'verified');
  const byRules = {}; for (const r of ver.filter((x) => x.verified_by_rules)) { const k = String(r.verified_by_rules).replace(/, \d{4}-.*$/, ''); byRules[k] = (byRules[k] || 0) + 1; }
  const partly = un.filter((r) => r.access?.free?.check || r.access?.payment_methods?.check).length;
  const junk = un.map((r) => ({ r, why: junkReason(r, { appstore }) })).filter((x) => x.why).slice(0, VERIFY_LISTS.junk);
  const own = (r) => { const d = domainOf(r.url || r.official_urls?.[0]); return d && !(d in SHARED_SITE); };
  const needsUrl = un.filter((r) => own(r) && !pricingPageFound(r) && !junkReason(r, { appstore }) && !sugg[r.id]?.length)
    .map((r) => ({ r, reach: reach(r, { appstore, xbuzz, seed: !r.research }) })).sort((a, b) => b.reach - a.reach || a.r.id.localeCompare(b.r.id)).slice(0, VERIFY_LISTS.needsUrl);
  return { total: recs.length, verified: ver.length, manual: ver.filter((r) => r.verification_method === 'manual').length, byRules, partly, junk, needsUrl, suggested: Object.values(sugg).flat().length, checkedAt: inp.autoverify?.checked_at || null };
}
const listingLink = (r) => { const p = r.id.replace(/^cf:/, '').replace(/:/, '/'); return `<a href="../l/${esc(p)}/">${esc(r.name)}</a>`; };
function verifyHtml(v) {
  const rules = Object.entries(v.byRules).map(([k, n]) => `${esc(k)} ${fmtN(n)}`).join(' · ') || 'none yet';
  return `<h2 id="verify-h">✅ Verification</h2>
<p><strong>${fmtN(v.verified)} of ${fmtN(v.total)}</strong> apps and hosts verified: ${fmtN(v.manual)} by reading their official pages, ${fmtN(v.verified - v.manual)} from official data by rules (${rules}). ${fmtN(v.partly)} more have some facts checked. ${v.suggested ? `${fmtN(v.suggested)} pricing pages suggested by makers are on the fetch list.` : ''}</p>
<h3 id="needs-url-h">🔗 Needs a URL</h3>
<p class="muted">The unverified listings with the most reach whose pricing or plans page wasn't found on their own site. Paste the address into the listing's seed record (or its <code>official_urls</code>) so the next page fetch reads it.</p>
${v.needsUrl.length ? `<ol class="adm-list">${v.needsUrl.map(({ r }) => `<li>${listingLink(r)} <span class="muted small">· ${esc(r.publisher_name || r.publisher || '')} · <a href="${esc(r.url || r.official_urls?.[0] || '')}" rel="noopener">${esc(domainOf(r.url || r.official_urls?.[0]) || '')}</a> · <code>${esc(r.id)}</code></span></li>`).join('')}</ol>` : '<p class="muted">None.</p>'}
<h3 id="junk-h">🧐 Check before review</h3>
<p class="muted">Likely not an AI app, or a look-alike (the rules of decision 112). Their pages are not fetched for review. Nothing is hidden automatically: to hide one, add it to <code>data/corrections.json</code> with a reason.</p>
${v.junk.length ? `<ul class="adm-list">${v.junk.map(({ r, why }) => `<li>${listingLink(r)} <span class="muted small">· ${esc(why)} · <code>${esc(r.id)}</code></span></li>`).join('')}</ul>` : '<p class="muted">None.</p>'}`;
}

// activity.json: the same as the page, as data (no X post text: it is never collected).
export function toJson({ rows, tl, now }) {
  const it = (x) => ({ kind: x.kind, at: x.dateOnly ? dayKey(x.at) : x.at.toISOString(), seen: x.seen || undefined, title: x.title, url: x.url || undefined, listings: arr(x.listings).length ? x.listings : undefined, meta: arr(x.meta).filter(Boolean) });
  return {
    generated_at: now.toISOString(), rules: RULES,
    summary: { failed: rows.filter((r) => r.status === 'failed').length, needs_a_look: rows.filter((r) => r.status === 'look').length, skipped: rows.filter((r) => r.status === 'skipped').length, sources: rows.length, items: tl.items, entries: tl.entries, truncated: tl.truncated, by_kind: tl.counts },
    sources: rows.map((r) => ({ name: r.name, parent: r.parent, about: r.about, note: r.note || undefined, from: r.from, checked_at: r.at ? r.at.toISOString() : null, count: r.count, status: STATUS_LABEL[r.status], reason: r.reason || undefined })),
    days: tl.days.map((d) => ({ day: d.day, label: d.label, count: d.count, kinds: d.kinds, entries: d.entries.map((e) => (e.folded ? { kind: e.kind, folded: true, count: e.count, at: e.dateOnly ? e.day : e.at.toISOString(), seen: e.seen || undefined, first: e.items.map(it), more: e.more, by: e.by ? Object.fromEntries(e.by) : undefined } : it(e))) })),
  };
}

export function build(inp, now = new Date()) {
  const rows = safe(() => sourceRows(inp, now), []);
  const tl = safe(() => timeline(collect(inp, now), now), { days: [], counts: {}, items: 0, entries: 0, truncated: 0 });
  const ver = safe(() => verification(inp, now), null);
  const json = toJson({ rows, tl, now });
  if (ver) json.verification = { verified: ver.verified, total: ver.total, manual: ver.manual, by_rules: ver.byRules, partly: ver.partly, needs_url: ver.needsUrl.map(({ r, reach: n }) => ({ id: r.id, name: r.name, url: r.url || null, reach: n })), check_before_review: ver.junk.map(({ r, why }) => ({ id: r.id, name: r.name, reason: why })) };
  return { rows, tl, ver, html: adminPage({ rows, tl, now, ver }), json };
}

async function main() {
  const now = new Date();
  const inp = loadInputs(root);
  // Without health.json (status page not made yet), work the status page's rows out the same way it does.
  if (!inp.health?.rows) {
    try { const h = await import('./health.mjs'); const read = (f) => { try { return JSON.parse(readFileSync(join(root, 'data', 'imported', f), 'utf8')); } catch { return null; } }; const meta = (() => { try { return JSON.parse(readFileSync(join(root, 'data', 'meta.json'), 'utf8')); } catch { return {}; } })();
      inp.health = h.report({ now, history: [], rows: h.measure({ disc: read('discover.json') || {}, importState: read('import-state.json') || {}, xState: read('x-state.json') || {}, models: read('models.json') || [], datasets: read('datasets.json') || [], research: read('autoresearch-state.json') || {}, quarantine: read('quarantine.json') || {}, meta }) });
    } catch {}
  }
  const out = build(inp, now);
  mkdirSync(join(root, 'admin'), { recursive: true });
  writeFileSync(join(root, 'admin', 'index.html'), out.html);
  writeFileSync(join(root, 'admin', 'activity.json'), JSON.stringify(out.json, null, 1) + '\n');
  const s = out.json.summary;
  console.log(`Admin page: ${s.sources} sources (${s.failed} failed, ${s.needs_a_look} need a look, ${s.skipped} skipped); ${s.items} updates in ${s.entries} entries over ${out.tl.days.length} days${s.truncated ? `, ${s.truncated} left out` : ''}: ${Object.entries(s.by_kind).map(([k, n]) => `${k} ${n}`).join(', ')}`);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) main();
