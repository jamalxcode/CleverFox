// Free launch sources (decision 121): new AI launches found without X, so X is needed only to confirm them.
// Run by tools/discover.mjs every scan; each source writes its own key in data/imported/discover.json and keeps its
// last data when it fails (discover.mjs keeps the previous value on a throw, and each source keeps per-page results).
//  1. modelLists:  API providers' public models documentation pages (no keyless lists exist besides OpenRouter's,
//                  which discover.mjs already reads): a model name not seen before is a launch signal.
//  2. hfMakers:    the newest models of ~300 makers' Hugging Face organisations (data/hf-makers.json), in batches.
//  3. bluesky:     AI makers' and researchers' Bluesky accounts (public AppView, no sign-in), links and counts only.
//  4. changelogs:  makers' changelog and release-notes pages and docs sitemaps, fingerprinted like the access re-check.
//  5. techmeme:    Techmeme's RSS feed, AI launch stories matched to makers by name.
//  6. googleNews:  Google News RSS searches, only where news.google.com's robots.txt allows /rss/search.
//  7. labGithub:   new repositories and releases of Chinese labs' (and other makers') GitHub accounts.
// launchSignals() merges them (plus OpenRouter's and Hugging Face's new models from known makers) into one list that
// tools/x.mjs uses for its single targeted look-up per launch (decision 121, "X only to confirm").
// Post and page text is read only to find names and launch words; nothing but titles of news items (as for makers'
// news and Hacker News), links, names and counts is stored.
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { linksIn } from './x.mjs';
import { fingerprint } from './recheck.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const UA = 'CleverFox/1.0 (+https://jamalxcode.github.io/CleverFox/)';
const HF = 'https://huggingface.co';
export const RULES = {
  // Google News is off until the owner reviews Google's terms for its news feeds (robots.txt alone isn't enough).
  googleNews: false,
  newDays: 14, keepDays: 14, signalDays: 14, maxSignals: 400,
  hfBatch: 150, hfPerOrg: 20, hfGapMs: 150, hfStopAfter429: 3, hfMinLikes: 5,
  bskyPerAccount: 30, bskyMinLikes: 25, bskyMaxPosts: 200,
  newsDays: 3, googleGapMs: 2000, labNewDays: 14, labReleaseDays: 14, labPushedDays: 7, labMinStars: 100, labReleaseRepos: 3,
  maxWaitSec: 60, tries: 3, timeoutMs: 20000, pageGapMs: 500,
};
const TASKS = ['text-generation', 'image-text-to-text', 'text-to-image', 'automatic-speech-recognition', 'text-to-speech', 'feature-extraction', 'sentence-similarity', 'translation', 'image-to-text', 'text-to-video', 'image-to-video', 'image-to-image', 'audio-text-to-text', 'any-to-any', 'summarization', 'text-classification'];
const readData = (f, fallback) => { try { return JSON.parse(readFileSync(join(root, 'data', f), 'utf8')); } catch { return fallback; } };
export const loadMakers = () => readData('launch-makers.json', { makers: [] }).makers || [];
const daysAgo = (iso, now) => (now - new Date(iso)) / 86400000;
const sleep = (ms) => (ms > 0 ? new Promise((r) => setTimeout(r, ms)) : Promise.resolve());
const iso = (d) => new Date(d).toISOString();

// One request with a timeout, retried on HTTP 429 (Retry-After or rate-limit reset, at most maxWaitSec) and 5xx.
// Returns the Response (also for 4xx), or throws after the last try.
export async function request(url, { fetchImpl = fetch, headers = {}, tries = RULES.tries, wait = sleep } = {}) {
  let last = null;
  for (let i = 0; i < tries; i++) {
    const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), RULES.timeoutMs);
    try {
      const res = await fetchImpl(url, { headers: { 'user-agent': UA, ...headers }, signal: ctl.signal, redirect: 'follow' });
      if (res.status === 429 || res.status >= 500) {
        last = res;
        const ra = +(res.headers?.get?.('retry-after') || 0); const reset = +(res.headers?.get?.('ratelimit-reset') || res.headers?.get?.('x-ratelimit-reset') || 0);
        const secs = ra || (reset > 1e9 ? reset - Math.floor(Date.now() / 1000) : reset) || 2 ** i * 2;
        if (i < tries - 1) { await wait(Math.min(RULES.maxWaitSec, Math.max(1, secs)) * 1000); continue; }
        return res;
      }
      return res;
    } catch (e) { last = e; if (i < tries - 1) await wait(2 ** i * 1000); }
    finally { clearTimeout(t); }
  }
  if (last instanceof Error) throw last;
  return last;
}

// robots.txt: the same reading as discover.mjs (rules for "*" or for us; the longest matching rule wins).
export function robotsAllows(txt, path = '/') {
  let applies = false; const rules = [];
  for (const raw of String(txt || '').split('\n')) {
    const line = raw.replace(/#.*/, '').trim(); if (!line) continue;
    const [k, ...v] = line.split(':'); const key = k.trim().toLowerCase(); const val = v.join(':').trim();
    if (key === 'user-agent') applies = val === '*' || /cleverfox/i.test(val);
    else if (applies && (key === 'disallow' || key === 'allow')) rules.push([key, val]);
  }
  const hits = rules.filter(([, p]) => p && (p.includes('*') ? new RegExp('^' + p.split('*').map((s) => s.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('.*')).test(path) : path.startsWith(p))).sort((a, b) => b[1].length - a[1].length);
  return !hits.length || hits[0][0] === 'allow';
}
export function robotsChecker(fetchImpl) {
  const cache = {};
  return async (u) => {
    const x = new URL(u);
    // A missing robots.txt (an HTTP error) allows everything; one that can't be reached at all stops the read.
    if (!(x.origin in cache)) cache[x.origin] = await request(`${x.origin}/robots.txt`, { fetchImpl, tries: 2 }).then((r) => (r.ok ? r.text() : '')).catch(() => null);
    if (cache[x.origin] === null) throw new Error('robots.txt could not be reached');
    return robotsAllows(cache[x.origin], x.pathname + x.search);
  };
}

const unesc = (t) => String(t).replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(+n)).replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16))).replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
// The words a reader sees: no scripts, styles, tags or attribute values (links and image names aren't model names).
export const visibleText = (html) => unesc(String(html).replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ');

// Words that make a matched token a page name, an anchor or a guide rather than a model ("kimi-k3-quickstart",
// "claude-opus-5-6-system-card").
const NOISE = new Set(['quickstart', 'system', 'card', 'guide', 'guides', 'setup', 'overview', 'svg', 'png', 'jpg', 'webp', 'and', 'vs', 'pricing', 'docs', 'api', 'apis', 'integration', 'social', 'linkedin', 'migration', 'migrate', 'release', 'notes', 'deprecated', 'deprecation', 'faq', 'blog', 'ai', 'to', 'in', 'for', 'with', 'the', 'how', 'use', 'using', 'support', 'announcement', 'news', 'html', 'md', 'json']);
const TRAIL = /-(launch|launches|launched|released|release|announcement|announced|news|today|is|now)$/;
export function makerPattern(makers = loadMakers()) {
  const orgs = [...new Set(makers.flatMap((m) => m.hf || []))].map((o) => o.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return `(?:${orgs.join('|')})/[a-z0-9][a-z0-9._-]*\\d[a-z0-9._-]*`;
}
// Model names on a page by a provider's pattern (case-insensitive; a capture group, when given, is the name).
export function namesIn(text, pattern, makers) {
  if (!pattern) return [];
  const src = pattern === '@makers' ? makerPattern(makers) : pattern;
  const re = new RegExp(`(?<![a-z0-9_/.-])${src}(?![a-z0-9_])`, 'gi');
  const out = new Set();
  for (const m of String(text).matchAll(re)) {
    // Words of a page address after the name ("acme-7-launch") are cut; other page words reject the match.
    let name = String(m[1] || m[0]).toLowerCase().replace(/[.-]+$/, '');
    while (TRAIL.test(name)) name = name.replace(TRAIL, '');
    if (name.length < 4 || name.split(/[-/]/).some((w) => NOISE.has(w))) continue;
    out.add(name);
  }
  return [...out].sort();
}

// ---- 1. API providers' model lists (data/model-lists.json) ----
export async function modelLists({ now = new Date(), prev = {}, fetchImpl = fetch, providers = readData('model-lists.json', {}).providers || [], makers = loadMakers(), wait = sleep } = {}) {
  const allowed = robotsChecker(fetchImpl);
  const pages = { ...(prev.pages || {}) }; const fresh = [];
  for (const p of providers) {
    const old = pages[p.name] || {};
    const keep = (status) => { pages[p.name] = { ...old, url: p.url, status, tried_at: iso(now) }; };
    try {
      if (!(await allowed(p.url))) { keep('robots.txt disallows it'); continue; }
      const res = await request(p.url, { fetchImpl, headers: { accept: 'text/html,application/xhtml+xml,*/*' }, wait });
      if (!res.ok) { keep(`HTTP ${res.status}`); continue; }
      const html = await res.text();
      const names = namesIn(visibleText(html), p.pattern, makers);
      if (!names.length) { keep(`no model names found (${html.length} characters; drawn by scripts?)`); continue; }
      const baseline = !(old.names || []).length;
      const before = new Set(old.names || []);
      const added = baseline ? [] : names.filter((n) => !before.has(n));
      // Names that leave the page are kept in the list (a page can show a subset); they never count as new again.
      pages[p.name] = { url: p.url, status: 'ok', checked_at: iso(now), count: names.length, names: [...new Set([...names, ...(old.names || [])])].sort().slice(0, 800), new_names: added, baseline, hash: fingerprint(html).hash };
      for (const n of added) fresh.push({ provider: p.name, maker: p.maker || null, host: !!p.host, name: n, url: p.url, found_at: iso(now) });
    } catch (e) { keep(`failed: ${String(e.message || e).slice(0, 80)}`); }
    await wait(RULES.pageGapMs);
  }
  const signals = [...fresh, ...(prev.signals || []).filter((s) => daysAgo(s.found_at, now) <= RULES.keepDays && !fresh.some((f) => f.provider === s.provider && f.name === s.name))];
  return { checked_at: iso(now), providers: providers.length, ok: Object.values(pages).filter((x) => x.status === 'ok').length, pages, signals };
}

// ---- 4. Changelog and release-notes pages, and docs sitemaps (data/changelogs.json) ----
export async function changelogs({ now = new Date(), prev = {}, fetchImpl = fetch, pages: list = readData('changelogs.json', {}).pages || [], providers = readData('model-lists.json', {}).providers || [], listNames = {}, makers = loadMakers(), wait = sleep } = {}) {
  const allowed = robotsChecker(fetchImpl);
  const pages = { ...(prev.pages || {}) }; const fresh = [];
  for (const c of list) {
    const old = pages[c.name] || {};
    const url = c.sitemap || c.url;
    const keep = (status) => { pages[c.name] = { ...old, url, status, tried_at: iso(now) }; };
    const pattern = providers.find((p) => p.name === c.provider)?.pattern;
    const known = new Set(listNames[c.provider] || []);
    try {
      if (!(await allowed(url))) { keep('robots.txt disallows it'); continue; }
      const res = await request(url, { fetchImpl, headers: { accept: c.sitemap ? 'application/xml,text/xml,*/*' : 'text/html,*/*' }, wait });
      if (!res.ok) { keep(`HTTP ${res.status}`); continue; }
      const body = await res.text();
      if (c.sitemap) {
        const urls = [...body.matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/gi)].map((m) => unesc(m[1])).filter((u) => !c.match || u.includes(c.match));
        if (!urls.length) { keep('no matching pages in the sitemap'); continue; }
        const baseline = !(old.urls || []).length; const before = new Set(old.urls || []);
        const added = baseline ? [] : urls.filter((u) => !before.has(u));
        pages[c.name] = { url, status: 'ok', checked_at: iso(now), count: urls.length, urls: [...new Set([...urls, ...(old.urls || [])])].slice(0, 3000), new_pages: added.slice(0, 20), baseline, changed_at: added.length ? iso(now) : old.changed_at || null };
        for (const u of added.slice(0, 20)) fresh.push({ page: c.name, maker: c.maker || null, url: u, new_names: namesIn(u.split('/').pop().replace(/[_]/g, '-'), pattern, makers).filter((n) => !known.has(n)), found_at: iso(now) });
      } else {
        const fp = fingerprint(body);
        if (fp.length < 400) { keep(`page too short (${fp.length} characters; a bot wall or drawn by scripts)`); continue; }
        const names = namesIn(visibleText(body), pattern, makers);
        const baseline = !old.hash;
        const changed = !baseline && old.hash !== fp.hash;
        const before = new Set(old.names || []);
        const added = changed ? names.filter((n) => !before.has(n) && !known.has(n)) : [];
        pages[c.name] = { url, status: 'ok', checked_at: iso(now), hash: fp.hash, length: fp.length, names: [...new Set([...names, ...(old.names || [])])].sort().slice(0, 800), baseline, changed, new_names: added, changed_at: changed ? iso(now) : old.changed_at || null };
        if (changed) fresh.push({ page: c.name, maker: c.maker || null, url, new_names: added, found_at: iso(now) });
      }
    } catch (e) { keep(`failed: ${String(e.message || e).slice(0, 80)}`); }
    await wait(RULES.pageGapMs);
  }
  const signals = [...fresh, ...(prev.signals || []).filter((s) => daysAgo(s.found_at, now) <= RULES.keepDays && !fresh.some((f) => f.url === s.url && f.page === s.page))];
  return { checked_at: iso(now), pages, signals };
}

// ---- 2. Makers' Hugging Face organisations (data/hf-makers.json) ----
const isCopy = (name) => /(^|[-_.])(fp8|fp4|mxfp4|nvfp4|int4|int8|w4a16|w8a8|awq|gptq|gguf|bnb|4bit|8bit|mlx|exl2|onnx)([-_.]|$)/i.test(name);
const isCheckpoint = (name) => /(^|[-_.])(step_?\d+|midtrain|pretrain|stage_?\d+|checkpoint|ckpt|iter_?\d+)([-_.]|$)/i.test(name);
const isDerived = (name) => /abliterat|ablit|obliterat|uncensor|heretic|derisk|(^|[-_.])(lora|merge|merged|unbound)([-_.]|$)/i.test(name);
// orgs: names, or { org, core } objects. Models of core makers count at once; others need hfMinLikes likes.
export async function hfMakers({ now = new Date(), prev = {}, fetchImpl = fetch, orgs: orgList = readData('hf-makers.json', {}).orgs || [], token = process.env.HF_TOKEN, batch = RULES.hfBatch, wait = sleep } = {}) {
  const orgs = orgList.map((o) => (typeof o === 'string' ? o : o.org));
  const core = new Set(orgList.map((o) => (typeof o === 'string' ? o : o.core ? o.org : null)).filter(Boolean));
  const h = token ? { authorization: `Bearer ${token}` } : {};
  const total = orgs.length; let cursor = (prev.cursor || 0) % Math.max(1, total);
  const models = new Map((prev.models || []).filter((m) => daysAgo(m.created_at, now) <= RULES.newDays).map((m) => [m.id, m]));
  const failed = []; let read = 0; let limited = 0; let streak = 0; let stopped = false;
  const ex = ['createdAt', 'likes', 'downloads', 'pipeline_tag', 'gated'].map((e) => `expand[]=${e}`).join('&');
  for (let i = 0; i < Math.min(batch, total); i++) {
    const org = orgs[(cursor + i) % total];
    let res = null;
    try { res = await request(`${HF}/api/models?author=${encodeURIComponent(org)}&sort=createdAt&direction=-1&limit=${RULES.hfPerOrg}&${ex}`, { fetchImpl, headers: { accept: 'application/json', ...h }, wait, tries: 2 }); }
    catch (e) { failed.push(`${org} (${String(e.message || e).slice(0, 40)})`); continue; }
    if (res.status === 429) { limited++; streak++; if (streak >= RULES.hfStopAfter429) { cursor = (cursor + i) % total; stopped = true; break; } continue; }
    streak = 0;
    if (!res.ok) { failed.push(`${org} (HTTP ${res.status})`); continue; }
    read++;
    for (const m of (await res.json()) || []) {
      const name = String(m.id || '').split('/')[1] || '';
      if (!m.id || !m.createdAt || daysAgo(m.createdAt, now) > RULES.newDays || m.private) continue;
      if ((m.pipeline_tag && !TASKS.includes(m.pipeline_tag)) || isCopy(name) || isCheckpoint(name) || isDerived(name)) continue;
      if (!core.has(org) && (m.likes || 0) < RULES.hfMinLikes) { models.delete(m.id); continue; }
      models.set(m.id, { id: m.id, org, likes: m.likes || 0, downloads: m.downloads || 0, created_at: m.createdAt, task: m.pipeline_tag || null, gated: !!m.gated, why: 'watched maker' });
    }
    await wait(RULES.hfGapMs);
  }
  // A run cut short by rate limits resumes where it stopped; otherwise the next batch follows this one.
  if (!stopped) cursor = (cursor + Math.min(batch, total)) % Math.max(1, total);
  if (!read && total) throw new Error(limited ? 'rate limited by Hugging Face (HTTP 429)' : 'no organisation could be read');
  return { checked_at: iso(now), orgs: total, read, cursor, rate_limited: limited, stopped_early: stopped, failed: failed.slice(0, 30),
    models: [...models.values()].sort((a, b) => b.created_at.localeCompare(a.created_at)), hf_models: [...models.keys()] };
}

// ---- 3. Bluesky (data/bluesky-accounts.json): public AppView author feeds ----
export const LAUNCH_WORDS = /\b(introducing|announcing|launch(?:ing|ed|es)?|releas(?:e|ed|ing)|now available|now live|open[- ]sourc(?:e|ed|ing)|open[- ]weights?|unveil(?:s|ed)?|debut(?:s|ed)?|rolls? out|ships?|new model|available today)\b|发布|开源|推出|上线/i;
const trustedHandle = (a) => a.kind === 'maker' && !/\.bsky\.social$/i.test(a.handle);
export async function bluesky({ now = new Date(), prev = {}, fetchImpl = fetch, accounts = readData('bluesky-accounts.json', {}).accounts || [], wait = sleep } = {}) {
  const API = 'https://public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed';
  const posts = new Map((prev.posts || []).filter((p) => daysAgo(p.created_at, now) <= RULES.newDays).map((p) => [p.url, p]));
  const diag = {}; let ok = 0;
  for (const a of accounts) {
    try {
      const res = await request(`${API}?actor=${encodeURIComponent(a.handle)}&limit=${RULES.bskyPerAccount}&filter=posts_no_replies`, { fetchImpl, headers: { accept: 'application/json' }, wait });
      if (!res.ok) { let why = `HTTP ${res.status}`; try { const b = await res.json(); if (b?.message) why = `${why}: ${String(b.message).slice(0, 60)}`; } catch {} diag[a.handle] = why; continue; }
      ok++;
      const d = await res.json(); let recent = 0; let kept = 0;
      for (const it of d.feed || []) {
        if (it.reason) continue; // a repost of someone else's post
        const p = it.post || {}; const rec = p.record || {}; const at = rec.createdAt || p.indexedAt;
        if (!at || daysAgo(at, now) > RULES.newDays) continue;
        recent++;
        const urls = [...(rec.facets || []).flatMap((f) => (f.features || []).map((x) => x.uri)), rec.embed?.external?.uri, rec.embed?.media?.external?.uri, p.embed?.external?.uri].filter((u) => typeof u === 'string' && /^https?:/.test(u));
        const links = linksIn(urls);
        if (!links.models.length && !links.datasets.length && !links.ollama.length && !links.sites.length) continue;
        const rkey = String(p.uri || '').split('/').pop();
        const handle = p.author?.handle || a.handle;
        if (!rkey) continue;
        kept++;
        // The text is read here only for launch words; it isn't stored.
        posts.set(`https://bsky.app/profile/${handle}/post/${rkey}`, { url: `https://bsky.app/profile/${handle}/post/${rkey}`, author: handle, name: a.name, kind: a.kind, trusted: trustedHandle(a), created_at: iso(at), likes: p.likeCount || 0, reposts: p.repostCount || 0, quotes: p.quoteCount || 0, launch: LAUNCH_WORDS.test(String(rec.text || '')), links });
      }
      diag[a.handle] = { items: (d.feed || []).length, recent, kept };
    } catch (e) { diag[a.handle] = `failed: ${String(e.message || e).slice(0, 60)}`; }
    await wait(200);
  }
  if (accounts.length && !ok) throw new Error('no Bluesky account could be read');
  const list = [...posts.values()].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, RULES.bskyMaxPosts);
  const counts = (p) => p.trusted || p.likes >= RULES.bskyMinLikes;
  return { checked_at: iso(now), source_url: API, accounts: accounts.length, read: ok, diag, posts: list,
    hf_models: [...new Set(list.filter(counts).flatMap((p) => p.links.models))], hf_datasets: [...new Set(list.filter(counts).flatMap((p) => p.links.datasets))] };
}

// ---- 5 and 6. News: Techmeme's feed and Google News searches, matched to makers by name ----
export const AI_WORDS = /\b(ai|a\.i\.|llms?|gpt|models?|agents?|chatbot|machine learning|neural|diffusion|open[- ]weights?|reasoning|multimodal|text-to-\w+|generative)\b|人工智能|大模型/i;
export function makersIn(title, makers = loadMakers()) {
  const t = ` ${String(title)} `;
  return makers.filter((m) => [m.name, ...(m.aliases || [])].some((a) => a && new RegExp(`(^|[^\\p{L}\\p{N}])${a.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^\\p{L}\\p{N}]|$)`, 'iu').test(t))).map((m) => m.name);
}
export function rssItems(xml) {
  const tag = (b, t) => { const m = b.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`, 'i')); return m ? m[1].replace(/^<!\[CDATA\[|\]\]>$/g, '').trim() : ''; };
  return [...String(xml).matchAll(/<item\b[\s\S]*?<\/item>|<entry\b[\s\S]*?<\/entry>/gi)].map(([b]) => {
    const when = Date.parse(tag(b, 'pubDate') || tag(b, 'published') || tag(b, 'updated') || tag(b, 'dc:date'));
    const link = tag(b, 'link') || b.match(/<link[^>]*href="([^"]+)"/i)?.[1] || '';
    return { title: unesc(unesc(tag(b, 'title')).replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim().slice(0, 220), url: unesc(link.trim()), published_at: Number.isFinite(when) ? iso(when) : null, source: unesc(tag(b, 'source')).slice(0, 80) || null };
  }).filter((x) => x.title && /^https?:/.test(x.url));
}
const newsItem = (it, makers) => ({ ...it, makers: makersIn(it.title, makers), launch: LAUNCH_WORDS.test(it.title) });
export async function techmeme({ now = new Date(), prev = {}, fetchImpl = fetch, makers = loadMakers(), url = 'https://www.techmeme.com/feed.xml', wait = sleep } = {}) {
  if (!(await robotsChecker(fetchImpl)(url))) return { ...prev, checked_at: iso(now), allowed: false, skipped: 'robots.txt disallows the feed' };
  const res = await request(url, { fetchImpl, headers: { accept: 'application/rss+xml,application/xml,text/xml' }, wait });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const all = rssItems(await res.text());
  const items = new Map((prev.items || []).filter((x) => daysAgo(x.published_at, now) <= RULES.keepDays).map((x) => [x.url, x]));
  let ai = 0;
  for (const it of all) {
    if (!it.published_at || daysAgo(it.published_at, now) > RULES.keepDays) continue;
    const x = newsItem(it, makers);
    if (!AI_WORDS.test(it.title) && !x.makers.length) continue;
    ai++; items.set(it.url, x);
  }
  return { checked_at: iso(now), allowed: true, source_url: url, in_feed: all.length, ai_now: ai, items: [...items.values()].sort((a, b) => b.published_at.localeCompare(a.published_at)).slice(0, 80) };
}
export const GOOGLE_NEWS_QUERIES = ['"open-source" AI model released', 'open-weight model release', 'new LLM launch', 'Chinese AI model launch', 'AI lab releases new model'];
export async function googleNews({ now = new Date(), prev = {}, fetchImpl = fetch, makers = loadMakers(), queries = GOOGLE_NEWS_QUERIES, wait = sleep } = {}) {
  const base = 'https://news.google.com/rss/search';
  if (!RULES.googleNews) return { ...prev, checked_at: iso(now), skipped: 'off until Google\'s terms for its news feeds are reviewed (decision 121)' };
  if (!(await robotsChecker(fetchImpl)(`${base}?q=ai`))) return { ...prev, checked_at: iso(now), allowed: false, skipped: "news.google.com's robots.txt disallows /rss/search, so Google News isn't read" };
  const items = new Map((prev.items || []).filter((x) => daysAgo(x.published_at, now) <= RULES.keepDays).map((x) => [x.title.toLowerCase(), x]));
  let ok = 0; const diag = {};
  for (const q of queries) {
    try {
      const res = await request(`${base}?q=${encodeURIComponent(`${q} when:${RULES.newsDays}d`)}&hl=en-US&gl=US&ceid=US:en`, { fetchImpl, headers: { accept: 'application/rss+xml,application/xml' }, wait });
      if (!res.ok) { diag[q] = `HTTP ${res.status}`; continue; }
      ok++; const list = rssItems(await res.text()); let kept = 0;
      for (const it of list) {
        if (!it.published_at || daysAgo(it.published_at, now) > RULES.keepDays) continue;
        const x = { ...newsItem(it, makers), query: q };
        if (!AI_WORDS.test(it.title) || !x.makers.length) continue; // only stories that name a known maker
        const k = it.title.toLowerCase(); if (!items.has(k)) { items.set(k, x); kept++; }
      }
      diag[q] = { items: list.length, kept };
    } catch (e) { diag[q] = `failed: ${String(e.message || e).slice(0, 60)}`; }
    await wait(RULES.googleGapMs);
  }
  if (!ok) throw new Error('every Google News search failed');
  return { checked_at: iso(now), allowed: true, source_url: base, queries, diag, items: [...items.values()].sort((a, b) => b.published_at.localeCompare(a.published_at)).slice(0, 80) };
}

// ---- 7. Chinese labs' (and other makers') GitHub accounts (github in data/launch-makers.json) ----
export async function labGithub({ now = new Date(), prev = {}, fetchImpl = fetch, makers = loadMakers(), token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN, wait = sleep } = {}) {
  const h = { accept: 'application/vnd.github+json', ...(token ? { authorization: `Bearer ${token}`, 'x-github-api-version': '2022-11-28' } : {}) };
  const accounts = makers.flatMap((m) => (m.github || []).map((org) => ({ org, maker: m.name })));
  const repos = new Map((prev.new_repos || []).filter((r) => daysAgo(r.created_at, now) <= RULES.labNewDays).map((r) => [r.full_name, r]));
  const releases = new Map((prev.releases || []).filter((r) => daysAgo(r.published_at, now) <= RULES.labReleaseDays).map((r) => [r.url, r]));
  const diag = {}; let ok = 0;
  const get = async (path) => { const res = await request(`https://api.github.com${path}`, { fetchImpl, headers: h, wait }); if (!res.ok) { const e = new Error(`HTTP ${res.status}`); e.status = res.status; throw e; } return res.json(); };
  for (const { org, maker } of accounts) {
    try {
      const created = await get(`/users/${encodeURIComponent(org)}/repos?sort=created&direction=desc&per_page=10`); ok++;
      let n = 0;
      for (const r of created || []) if (!r.fork && !r.archived && !r.private && r.created_at && daysAgo(r.created_at, now) <= RULES.labNewDays) { n++; repos.set(r.full_name, { full_name: r.full_name, url: r.html_url, description: String(r.description || '').slice(0, 200), stars: r.stargazers_count || 0, created_at: r.created_at, maker, org }); }
      const pushed = await get(`/users/${encodeURIComponent(org)}/repos?sort=pushed&direction=desc&per_page=10`);
      const busy = (pushed || []).filter((r) => !r.fork && !r.archived && r.pushed_at && daysAgo(r.pushed_at, now) <= RULES.labPushedDays && (r.stargazers_count || 0) >= RULES.labMinStars).slice(0, RULES.labReleaseRepos);
      let rel = 0;
      for (const r of busy) {
        try {
          for (const x of (await get(`/repos/${r.full_name}/releases?per_page=2`)) || []) if (!x.draft && x.published_at && daysAgo(x.published_at, now) <= RULES.labReleaseDays) { rel++; releases.set(x.html_url, { repo: r.full_name, tag: x.tag_name, name: String(x.name || x.tag_name || '').slice(0, 120), url: x.html_url, published_at: x.published_at, maker }); }
        } catch { /* no releases */ }
      }
      diag[org] = { new_repos: n, releases: rel };
    } catch (e) { diag[org] = e.status === 404 ? 'not found on GitHub' : `failed: ${String(e.message || e).slice(0, 60)}`; }
  }
  if (accounts.length && !ok) throw new Error('no GitHub account could be read');
  return { checked_at: iso(now), accounts: accounts.length, read: ok, diag,
    new_repos: [...repos.values()].sort((a, b) => b.created_at.localeCompare(a.created_at)), releases: [...releases.values()].sort((a, b) => b.published_at.localeCompare(a.published_at)) };
}

// ---- Launch signals: one list from every free source, each launch once (newest first) ----
export function makerByHf(makers = loadMakers()) {
  const m = new Map(); for (const x of makers) for (const o of x.hf || []) m.set(o.toLowerCase(), x.name); return m;
}
const norm = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '');
export function launchSignals(disc = {}, prev = [], now = new Date(), makers = loadMakers()) {
  const byHf = makerByHf(makers);
  const out = [];
  const add = (s) => { if (!s.at || !Number.isFinite(Date.parse(s.at))) return; out.push({ ...s, at: iso(s.at) }); };
  for (const s of disc.model_lists?.signals || []) add({ source: 'model-list', via: s.provider, maker: s.maker, name: s.name, url: s.url, at: s.found_at, host: s.host || undefined });
  for (const s of disc.changelogs?.signals || []) { if (s.new_names?.length) for (const n of s.new_names) add({ source: 'changelog', via: s.page, maker: s.maker, name: n, url: s.url, at: s.found_at }); else add({ source: 'changelog', via: s.page, maker: s.maker, name: null, url: s.url, at: s.found_at }); }
  for (const m of disc.hf_makers?.models || []) add({ source: 'hf-maker', via: m.org, maker: byHf.get(m.org.toLowerCase()) || m.org, name: m.id.split('/')[1], hf_id: m.id, url: `${HF}/${m.id}`, at: m.created_at });
  for (const p of disc.bluesky?.posts || []) if ((p.trusted || p.likes >= RULES.bskyMinLikes) && (p.launch || p.links.models.length)) add({ source: 'bluesky', via: p.author, maker: p.kind === 'maker' ? p.name : null, name: p.links.models[0]?.split('/')[1] || null, hf_id: p.links.models[0] || undefined, url: p.url, at: p.created_at });
  for (const r of disc.lab_github?.new_repos || []) add({ source: 'github-lab', via: r.org, maker: r.maker, name: r.full_name.split('/')[1], url: r.url, at: r.created_at });
  for (const r of disc.lab_github?.releases || []) add({ source: 'github-lab', via: r.repo, maker: r.maker, name: `${r.repo.split('/')[1]} ${r.tag}`, url: r.url, at: r.published_at });
  for (const k of ['techmeme', 'google_news']) for (const it of disc[k]?.items || []) if (it.launch && it.makers?.length) add({ source: k === 'techmeme' ? 'techmeme' : 'google-news', via: it.source || null, maker: it.makers[0], name: null, title: it.title, url: it.url, at: it.published_at });
  for (const m of disc.openrouter?.models || []) add({ source: 'openrouter', via: 'OpenRouter', maker: byHf.get(String(m.owner).toLowerCase()) || makers.find((x) => norm(x.name) === norm(m.owner))?.name || m.owner, name: m.name, hf_id: m.hf_id || undefined, url: m.url, at: m.created });
  for (const m of disc.huggingface?.models || []) { const mk = byHf.get(m.id.split('/')[0].toLowerCase()); if (mk) add({ source: 'hf-new', via: 'Hugging Face', maker: mk, name: m.id.split('/')[1], hf_id: m.id, url: `${HF}/${m.id}`, at: m.created_at }); }
  // One signal per launch: the same maker and name (or Hugging Face id, or address) from several sources merge,
  // keeping the earliest time and every source that saw it. Earlier signals keep their first time.
  const key = (s) => s.hf_id ? `hf:${s.hf_id.toLowerCase()}` : s.name ? `${norm(s.maker)}:${norm(s.name)}` : `url:${s.url}`;
  const merged = new Map();
  for (const s of [...prev, ...out]) {
    if (daysAgo(s.at, now) > RULES.signalDays || daysAgo(s.at, now) < -1) continue;
    const k = key(s); const m = merged.get(k);
    if (!m) { merged.set(k, { ...s, key: k, sources: [...new Set(s.sources || [s.source])] }); continue; }
    for (const x of s.sources || [s.source]) if (!m.sources.includes(x)) m.sources.push(x);
    if (s.at < m.at) m.at = s.at;
    if (!m.hf_id && s.hf_id) m.hf_id = s.hf_id;
    if (!m.maker && s.maker) m.maker = s.maker;
  }
  return [...merged.values()].sort((a, b) => b.at.localeCompare(a.at)).slice(0, RULES.maxSignals);
}
