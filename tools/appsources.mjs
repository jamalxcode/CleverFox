// More AI apps for the research queue (decision 108). Nine sources, each turned into candidates that
// tools/autoresearch.mjs then researches from official pages only (App Store listing, the app's own website), exactly
// like the App Store searches and Product Hunt launches before them. No source here lists an app by itself.
//  1. charts      Apple's top free charts (Productivity, Utilities, Education, Photo & Video) in the 20 App Store
//                 countries, AI apps only (by name).
//  2. china       China's official register of generative AI services (Cyberspace Administration of China, CAC): each
//                 filed service is looked up in the China App Store and kept only when an app's name is exactly the
//                 filed service's name (Apple shows Chinese sellers in English, so the filing company can't be matched). Needs `pdftotext` (poppler-utils) to read the CAC's PDF tables.
//  3. makers      The model makers in the catalog: their own apps in the App Store (seller matches the maker).
//  4. developers  Other AI apps by the developers of apps already listed (Apple's lookup by developer).
//  5. spaces      The most-liked and trending Hugging Face Spaces (free apps in the browser).
//  6. homebrew    Mac and cross-platform desktop apps in Homebrew's cask list whose description says AI.
//  7. fdroid      Open-source Android apps in F-Droid whose name or summary says AI.
//  8. wikidata    Software Wikidata classes as a chatbot, with an official website.
//  9. awesome     Hand-picked "awesome" lists of AI apps on GitHub (links outside GitHub only).
// Each source keeps its last results when it fails, and runs at most every `everyHours`. robots.txt is respected.
// Usage: node tools/appsources.mjs     Output: data/imported/app-sources.json
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { APP_COUNTRIES } from './discover.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(root, 'data', 'imported', 'app-sources.json');
const UA = 'CleverFox/1.0 (+https://cleverfox.sala.company/)';
export const RULES = {
  everyHours: { charts: 20, china: 20, makers: 70, developers: 70, spaces: 20, homebrew: 70, fdroid: 160, wikidata: 160, awesome: 160 },
  chartGenres: { 6007: 'Productivity', 6002: 'Utilities', 6017: 'Education', 6008: 'Photo & Video', 6011: 'Music', 6016: 'Entertainment' },
  chinaLookupsPerRun: 60, chinaRetryDays: 60, makersTop: 40, developersPerRun: 40, spacesMinLikes: 300, perSource: 150, pause: 1500,
};
export const AWESOME = [
  'https://raw.githubusercontent.com/steven2358/awesome-generative-ai/master/README.md',
  'https://raw.githubusercontent.com/mahseema/awesome-ai-tools/main/README.md',
  'https://raw.githubusercontent.com/janhq/awesome-local-ai/main/README.md',
  'https://raw.githubusercontent.com/vince-lam/awesome-local-llms/main/README.md',
];
// An app name that says AI (several languages). "Chat" alone is too wide (messengers).
// Also the names of well-known AI assistants, which often don't say "AI" in the store (Claude, Gemini, Kimi, 豆包…).
export const AI_NAME = /(^|[^a-z])(ai|a\.i\.|ia|llm|chatbot|genai)([^a-z]|$)|gpt|copilot|claude|gemini|deepseek|kimi|qwen|grok|perplexity|(^|[^a-z])le chat|mistral|doubao|豆包|元宝|通义|文心|千问|assistant|asistente|assistente|asisten|智能|大模型|ذكاء|kecerdasan|yapay zeka/i;
// Managed copies for company IT (Intune, MDM) are the same app.
export const NOT_APP = /intune|(^|[^a-z])mdm([^a-z]|$)|\b(summit|conference|congress|expo)\b/i; // event apps aren't AI apps (decision 112)
// The AI words without "assistant": F-Droid and Homebrew call many plain tools assistants (a drill-press assistant).
export const AI_NAME_STRICT = new RegExp(AI_NAME.source.replace('|assistant|asistente|assistente|asisten', ''), 'i');
// Universities publish models, but their store apps are campus apps (decision 112).
export const ACADEMIC = /universit|college|school|academy|institute|hochschule|大学/i;
// A description that says the app is an AI app (Homebrew, F-Droid).
export const AI_DESC = /\b(LLMs?|large language models?|AI[- ](assistant|chat|chatbot|models?|agents?|powered|image|writing|transcription)|ChatGPT|chatbots?|local AI|Ollama|Stable Diffusion|GPT|generative AI|on-device AI|speech[- ]to[- ]text|Whisper)\b/i;

export const COMPANY = /\b(co|ltd|inc|llc|limited|corp|corporation|company|gmbh|group|technolog(y|ies)|network|information|intelligen(t|ce)|software|holdings?|pte|plc|s\.?a|sas|bv|ag)\b|有限公司|科技|集团/i;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
// Network failures and 5xx/429 answers are retried twice with a growing pause (far sites like cac.gov.cn time out now
// and then); other HTTP errors are final.
async function get(url, opts = {}) {
  const tries = opts.tries ?? 3; let last;
  for (let i = 0; i < tries; i++) {
    try { return await getOnce(url, opts); } catch (e) {
      last = e; const status = +(String(e.message).match(/^HTTP (\d+)/)?.[1] || 0);
      if (status && status !== 429 && status < 500) throw e;
      if (i < tries - 1) await new Promise((r) => setTimeout(r, (opts.retryPause ?? 5000) * (i + 1)));
    }
  }
  throw last;
}
async function getOnce(url, { fetchImpl = fetch, json = true, headers = {}, timeout = 60000 } = {}) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), timeout);
  try {
    const res = await fetchImpl(url, { headers: { 'user-agent': UA, accept: json ? 'application/json' : '*/*', ...headers }, signal: ctl.signal });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return json ? await res.json() : res;
  } finally { clearTimeout(t); }
}
const norm = (s) => String(s || '').toLowerCase().replace(/[\s()（）·.,，、'"-]/g, '').replace(/(co|company|inc|ltd|llc|limited|corp|corporation|gmbh|pbc|opco)$/g, '');
const words = (s) => String(s || '').toLowerCase().split(/[^a-z0-9一-鿿]+/).filter((w) => w.length >= 3 && !['inc', 'ltd', 'llc', 'the', 'and', 'technology', 'technologies', 'group', 'limited', 'company', 'corp', 'corporation', 'platforms', 'opco', 'pbc', 'labs', 'cloud', 'software'].includes(w));
const appleCand = (from, a, extra = {}) => ({ key: `apple:${a.trackId}`, from, apple_id: String(a.trackId), name: a.trackName, seller: a.sellerName || a.artistName, source_url: String(a.trackViewUrl || '').split('?')[0], ...extra });

// ---- 1. App Store top charts (Apple's public RSS feeds) ----
export async function charts({ fetchImpl = fetch, countries = APP_COUNTRIES, pause = RULES.pause } = {}) {
  const out = new Map(); let ok = 0;
  for (const cc of countries) for (const [genre, gname] of Object.entries(RULES.chartGenres)) {
    try {
      const d = await get(`https://itunes.apple.com/${cc.toLowerCase()}/rss/topfreeapplications/limit=100/genre=${genre}/json`, { fetchImpl }); ok++;
      for (const e of [].concat(d.feed?.entry || [])) {
        const name = e['im:name']?.label; const id = e.id?.attributes?.['im:id'];
        if (!id || !AI_NAME.test(name || '') || NOT_APP.test(name)) continue;
        const c = out.get(id) || { key: `apple:${id}`, from: 'app_store_charts', apple_id: String(id), name, seller: e['im:artist']?.label, source_url: String(e.link?.attributes?.href || e.id?.label || '').split('?')[0], charts: [] };
        c.charts.push(`${cc} ${gname}`); out.set(id, c);
      }
    } catch { /* one country or genre failed */ }
    if (pause) await sleep(pause);
  }
  if (!ok) throw new Error('every chart failed');
  return [...out.values()].sort((a, b) => b.charts.length - a.charts.length);
}

// ---- 2. China's register of generative AI services (CAC) ----
export const CAC_PAGE = 'https://www.cac.gov.cn/2024-04/02/c_1713729983803145.htm';
export function cacAttachments(html, base = CAC_PAGE) {
  const out = [];
  for (const m of String(html).matchAll(/href="(\/cms\/pub\/interact\/downloadfile\.jsp\?[^"]+)"/g)) {
    const u = new URL(m[1].replace(/&amp;/g, '&'), base).href; if (!out.includes(u)) out.push(u);
  }
  return out.reverse(); // newest first
}
// Rows from `pdftotext -tsv` output: columns found from each table's header words, rows anchored on the 序号 numbers
// (wrapped cells sit above and below the number's line, so a row spans from midway to the previous number to midway
// to the next).
export function cacRows(tsv) {
  const ws = String(tsv).split('\n').slice(1).map((l) => l.split('\t')).filter((c) => c.length >= 12 && c[11] && c[11] !== '###PAGE###' && c[11] !== '###FLOW###' && c[11] !== '###LINE###')
    .map((c) => ({ page: +c[1], left: +c[6], top: +c[7], w: +c[8], h: +c[9], text: c[11] }));
  const rows = [];
  for (const page of [...new Set(ws.map((w) => w.page))]) {
    const pw = ws.filter((w) => w.page === page);
    const hdr = (re) => pw.find((w) => re.test(w.text));
    const cols = [/^序号/, /^属地/, /^(大)?模型名称|^(应用|功能|服务)名称/, /^(备案|登记)(单位|主体)/, /^(备案|登记)(编)?号/].map(hdr);
    let edges;
    if (cols.every(Boolean)) edges = cols.map((w) => w.left);
    else edges = cacRows.lastEdges; // a page without a header continues the table above
    if (!edges) continue; cacRows.lastEdges = edges;
    const headTop = cols[0] ? cols[0].top + cols[0].h : 0;
    const anchors = pw.filter((w) => /^\d{1,5}$/.test(w.text) && w.left < edges[1] - 5 && w.top > headTop).sort((a, b) => a.top - b.top);
    anchors.forEach((a, i) => {
      const lo = i ? (anchors[i - 1].top + a.top) / 2 : headTop; const hi = i < anchors.length - 1 ? (a.top + anchors[i + 1].top) / 2 : Infinity;
      const cell = (k) => pw.filter((w) => !/^第\d+页|^共\d+页/.test(w.text) && w.top >= lo && w.top < hi && w.left + w.w / 2 >= edges[k] - 8 && (k === 4 || w.left + w.w / 2 < edges[k + 1] - 8)).sort((x, y) => x.top - y.top || x.left - y.left).map((w) => w.text).join('');
      // Filing codes (e.g. "Fujian-HeTuYingXiang -") can spill into the next column: drop Latin words with a hyphen.
      const clean = (t) => t.split(/(?<=[\u4e00-\u9fff）)])(?=[A-Za-z])|(?<=[A-Za-z0-9-])(?=[\u4e00-\u9fff])/).filter((x) => !/^[A-Za-z0-9]+(-[A-Za-z0-9]*)+-?$/.test(x)).join('');
      const name = clean(cell(2)); const company = clean(cell(3));
      if (name && company && !/大模型名称|备案单位/.test(name)) rows.push({ no: +a.text, region: cell(1), name: name.replace(/\s+/g, ''), company: company.replace(/\s+/g, ''), filing: cell(4).replace(/\s+/g, '') || null });
    });
  }
  cacRows.lastEdges = null;
  return rows;
}
export async function china({ fetchImpl = fetch, prev = {}, now = new Date(), pdftotext = 'pdftotext', pause = RULES.pause } = {}) {
  const state = { files: { ...(prev.files || {}) }, tried: { ...(prev.tried || {}) } };
  const html = await get(CAC_PAGE, { fetchImpl, json: false }).then((r) => r.text());
  const files = cacAttachments(html);
  if (!files.length) throw new Error('no attachments found on the CAC page');
  // Read the attachments not read before (newest first); each is read once.
  for (const f of files.slice(0, 16)) {
    if (state.files[f]) continue;
    const res = await get(f, { fetchImpl, json: false });
    const dir = mkdtempSync(join(tmpdir(), 'cac-')); const pdf = join(dir, 'a.pdf');
    try {
      writeFileSync(pdf, Buffer.from(await res.arrayBuffer()));
      const tsv = execFileSync(pdftotext, ['-tsv', pdf, '-'], { maxBuffer: 64 << 20 }).toString();
      state.files[f] = { at: now.toISOString(), rows: cacRows(tsv).map(({ name, company, region }) => [name, company, region]) };
    } catch (e) { if (e.code === 'ENOENT') throw new Error('pdftotext is not installed'); state.files[f] = { at: now.toISOString(), rows: [], error: String(e.message).slice(0, 80) }; }
    finally { rmSync(dir, { recursive: true, force: true }); }
  }
  // Look filed services up in the China App Store, oldest attachments first (the big consumer apps were filed first), a few a run; keep a match only when the
  // app's name (before any " - tagline") is exactly the filed name. Too-short or generic names aren't looked up.
  const seen = new Set(); const todo = [];
  for (const f of [...files].reverse()) for (const [name, company, region] of state.files[f]?.rows || []) {
    const k = `${name}|${company}`; if (seen.has(k)) continue; seen.add(k);
    const t = state.tried[k]; if (t && (t.found || (now - new Date(t.at)) / 86400000 < RULES.chinaRetryDays)) continue;
    const short = name.replace(/[（(][^）)]*[）)]/g, '').replace(/(大模型|大語言模型|大语言模型)$/, '') || name;
    if (!(/[\u4e00-\u9fff]{2}/.test(short) || /[A-Za-z]{4}/.test(short)) || /^(AI|智能|助手|客服|大模型)+$/.test(short)) continue;
    todo.push({ k, name: short, company, region });
  }
  for (const c of todo.slice(0, RULES.chinaLookupsPerRun)) {
    try {
      const d = await get(`https://itunes.apple.com/search?term=${encodeURIComponent(c.name)}&country=cn&entity=software&limit=10`, { fetchImpl });
      const first = (t) => String(t || '').split(/\s*[-–—:：|｜(（]\s*/)[0].trim().toLowerCase();
      // Filings come from companies: an app sold by a person ("Jakub Drozd", "文吉 李") is someone else's app.
      // The app must also say AI in its name or description: a filed name can be an ordinary word (日日新 is also a health app).
      const hit = (d.results || []).find((a) => first(a.trackName) === c.name.toLowerCase() && COMPANY.test(a.sellerName || a.artistName || '') && (AI_NAME.test(a.trackName) || /AI|人工智能|大模型|大语言模型|智能/.test(String(a.description || '').slice(0, 600))));
      state.tried[c.k] = { at: now.toISOString(), found: hit ? appleCand('cac', hit, { country: 'cn', company: c.company, filed_name: c.name, region: c.region, source_url: CAC_PAGE }) : null };
    } catch { state.tried[c.k] = { at: now.toISOString(), found: null, failed: true }; }
    if (pause) await sleep(pause);
  }
  return { state, candidates: Object.values(state.tried).map((t) => t.found).filter(Boolean), filed: seen.size, looked_up: Object.keys(state.tried).length };
}

// ---- 3. Model makers' own apps (App Store, seller matches the maker) ----
const BIG = new Set(['google', 'microsoft', 'meta platforms', 'apple', 'amazon', 'nvidia', 'ibm', 'samsung', 'tencent', 'alibaba group', 'alibaba cloud', 'baidu', 'bytedance', 'xiaomi']);
export function makerNames(dir = join(root, 'data')) {
  const c = {};
  const read = (f) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return []; } };
  for (const r of [...read(join(dir, 'imported', 'models.json')), ...readdirSync(join(dir, 'seed')).filter((f) => f.endsWith('.json')).flatMap((f) => read(join(dir, 'seed', f)))]) {
    if (r.type && r.type !== 'model') continue; const p = r.publisher_name || r.publisher;
    if (!p || /^listed by|^\w+[-_]\w+$/i.test(p) || /^[a-z0-9]+$/.test(p) || ACADEMIC.test(p)) continue; // skip "Listed by Ollama" and plain user accounts
    c[p] = (c[p] || 0) + 1;
  }
  return Object.entries(c).sort((a, b) => b[1] - a[1]).slice(0, RULES.makersTop).map(([p]) => p);
}
export const sellerMatches = (seller, maker) => { const m = words(maker); const s = new Set(words(seller)); return m.length > 0 && m.some((w) => s.has(w)); };
export async function makers({ fetchImpl = fetch, names = makerNames(), pause = RULES.pause } = {}) {
  const out = new Map(); let ok = 0;
  for (const maker of names) {
    try {
      const d = await get(`https://itunes.apple.com/search?term=${encodeURIComponent(maker)}&entity=software&limit=25&country=us`, { fetchImpl }); ok++;
      for (const a of d.results || []) {
        if (!sellerMatches(a.sellerName || a.artistName, maker) || NOT_APP.test(a.trackName || '')) continue;
        // Big companies sell many non-AI apps: their apps must say AI in the name; others in the name or description.
        if (BIG.has(maker.toLowerCase()) ? !AI_NAME.test(a.trackName) : !(AI_NAME_STRICT.test(a.trackName || '') || AI_DESC.test(String(a.description || '').slice(0, 600)))) continue;
        if (!out.has(String(a.trackId))) out.set(String(a.trackId), appleCand('model_maker', a, { maker }));
      }
    } catch { /* this maker failed */ }
    if (pause) await sleep(pause);
  }
  if (!ok) throw new Error('every maker search failed');
  return [...out.values()];
}

// ---- 4. Other AI apps by developers already listed ----
export function listedAppleIds(dir = join(root, 'data')) {
  const ids = new Set();
  const read = (f) => { try { return JSON.parse(readFileSync(f, 'utf8')); } catch { return null; } };
  for (const f of readdirSync(join(dir, 'seed')).filter((x) => x.endsWith('.json'))) for (const r of read(join(dir, 'seed', f)) || []) for (const u of r.app_store_urls || []) { const id = String(u).match(/id(\d{6,})/)?.[1]; if (id) ids.add(id); }
  for (const v of Object.values(read(join(dir, 'imported', 'appstore.json'))?.apps || {})) if (v?.apple?.found && v.apple.id) ids.add(String(v.apple.id));
  for (const r of read(join(dir, 'imported', 'apps-researched.json')) || []) for (const u of r.app_store_urls || []) { const id = String(u).match(/id(\d{6,})/)?.[1]; if (id) ids.add(id); }
  return [...ids];
}
export async function developers({ fetchImpl = fetch, ids = listedAppleIds(), prev = [], pause = RULES.pause } = {}) {
  const out = new Map((prev || []).map((c) => [c.apple_id, c])); const known = new Set(ids);
  // Developer ids, 100 apps a lookup.
  const artists = new Set();
  for (let i = 0; i < ids.length; i += 100) {
    const d = await get(`https://itunes.apple.com/lookup?id=${ids.slice(i, i + 100).join(',')}&country=us`, { fetchImpl });
    for (const a of d.results || []) if (a.artistId) artists.add(String(a.artistId));
    if (pause) await sleep(pause);
  }
  for (const id of [...artists].slice(0, RULES.developersPerRun)) {
    try {
      const d = await get(`https://itunes.apple.com/lookup?id=${id}&entity=software&limit=50&country=us`, { fetchImpl });
      for (const a of d.results || []) if (a.wrapperType === 'software' && a.trackId && !known.has(String(a.trackId)) && AI_NAME.test(a.trackName || '') && !NOT_APP.test(a.trackName)) out.set(String(a.trackId), appleCand('same_developer', a));
    } catch { /* this developer failed */ }
    if (pause) await sleep(pause);
  }
  return [...out.values()];
}

// ---- 5. Hugging Face Spaces ----
export async function spaces({ fetchImpl = fetch } = {}) {
  const lists = await Promise.all(['likes', 'trendingScore'].map((s) => get(`https://huggingface.co/api/spaces?sort=${s}&direction=-1&limit=100`, { fetchImpl })));
  const out = new Map();
  for (const s of lists.flat()) {
    if (!s?.id || (s.likes || 0) < RULES.spacesMinLikes || out.has(s.id) || /leaderboard|arena|benchmark/i.test(s.id)) continue;
    const [author, slug] = s.id.split('/');
    out.set(s.id, { key: `space:${s.id}`, from: 'hf_spaces', name: slug.replace(/[-_]+/g, ' '), maker: author, website: `https://huggingface.co/spaces/${s.id}`, source_url: `https://huggingface.co/spaces/${s.id}`, likes: s.likes });
  }
  return [...out.values()].sort((a, b) => b.likes - a.likes);
}

// ---- 6. Homebrew casks ----
export async function homebrew({ fetchImpl = fetch } = {}) {
  const casks = await get('https://formulae.brew.sh/api/cask.json', { fetchImpl, timeout: 120000 });
  return casks.filter((c) => c.homepage && !c.deprecated && !c.disabled && AI_DESC.test(`${c.desc || ''} ${(c.name || []).join(' ')}`))
    .map((c) => ({ key: `brew:${c.token}`, from: 'homebrew', name: (c.name || [])[0] || c.token, tagline: c.desc || null, website: c.homepage, source_url: `https://formulae.brew.sh/cask/${c.token}`, desktop: true }));
}

// ---- 7. F-Droid ----
export async function fdroid({ fetchImpl = fetch } = {}) {
  const d = await get('https://f-droid.org/repo/index-v1.json', { fetchImpl, timeout: 300000 });
  const out = [];
  for (const a of d.apps || []) {
    const loc = a.localized?.['en-US'] || Object.values(a.localized || {})[0] || {};
    const name = a.name || loc.name; const summary = a.summary || loc.summary || '';
    if (!name || !AI_DESC.test(`${name} ${summary}`) && !AI_NAME_STRICT.test(name)) continue;
    const site = a.webSite || a.sourceCode; if (!site) continue;
    out.push({ key: `fdroid:${a.packageName}`, from: 'fdroid', name, tagline: summary || null, website: site, maker: a.authorName || null, source_url: `https://f-droid.org/packages/${a.packageName}/`, android: true,
      // F-Droid's stated licence (SPDX), the evidence tools/autoverify.mjs uses for the free fact (decision 127).
      ...(a.license ? { license: String(a.license).slice(0, 80) } : {}) });
  }
  return out;
}

// ---- 8. Wikidata ----
export const WD_QUERY = 'SELECT ?item ?itemLabel ?site ?countryLabel WHERE { ?item wdt:P31 wd:Q870780; wdt:P856 ?site. OPTIONAL { ?item wdt:P495 ?country } SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } } LIMIT 1000';
export async function wikidata({ fetchImpl = fetch } = {}) {
  const d = await get(`https://query.wikidata.org/sparql?query=${encodeURIComponent(WD_QUERY)}`, { fetchImpl, headers: { accept: 'application/sparql-results+json' } });
  const out = new Map();
  for (const b of d.results?.bindings || []) {
    const qid = b.item.value.split('/').pop(); const name = b.itemLabel?.value; const site = b.site?.value;
    if (!site || !name || /^Q\d+$/.test(name) || /\/(docs|blog|models?|api)\b/i.test(site) || out.has(qid)) continue;
    out.set(qid, { key: `wd:${qid}`, from: 'wikidata', name, website: site, source_url: b.item.value, country: b.countryLabel?.value || null });
  }
  return [...out.values()];
}

// ---- 9. Awesome lists on GitHub ----
export function awesomeLinks(md, list) {
  const out = []; let section = '';
  for (const line of String(md).split('\n')) {
    const h = line.match(/^#{1,4}\s+(.*)/); if (h) { section = h[1].toLowerCase(); continue; }
    // Only sections about apps and tools; never reading lists, papers, models, courses or news.
    if (!APP_SECTION.test(section) || NOT_APP_SECTION.test(section)) continue;
    const m = line.match(/^\s*[-*]\s*\[([^\]]{2,60})\]\((https?:\/\/[^)\s]+)\)\s*[-–:]?\s*(.*)$/); if (!m) continue;
    let host; try { host = new URL(m[2]).hostname; } catch { continue; }
    if (/\/(blog|news|article|articles|story|stories|press|posts?)\//i.test(m[2])) continue;
    if (/(^|\.)(github\.com|githubusercontent\.com|arxiv\.org|huggingface\.co|youtube\.com|twitter\.com|x\.com|reddit\.com|medium\.com|wikipedia\.org|discord\.(gg|com)|linkedin\.com)$/.test(host)) continue;
    out.push({ key: `awesome:${host}`, from: 'awesome_list', name: m[1].trim(), tagline: m[3].replace(/\[([^\]]*)\]\([^)]*\)/g, '$1').trim().slice(0, 200) || null, website: m[2], source_url: list.replace('raw.githubusercontent.com', 'github.com').replace(/\/(master|main)\//, '/blob/$1/') });
  }
  return out;
}
export const APP_SECTION = /app|tool|product|chat|assistant|platform|interface|\bui\b|desktop|mobile|search|writing|image|video|audio|voice|music|code|coding|productivity|agent|inference|run(ning)? locally|local/;
export const NOT_APP_SECTION = /article|reading|paper|research|news|course|learn|tutorial|book|model|dataset|benchmark|communit|video tutorials|podcast|newsletter|contribut|license|table of contents|resources|prompt/;
export async function awesome({ fetchImpl = fetch, lists = AWESOME } = {}) {
  const out = new Map(); let ok = 0;
  for (const l of lists) {
    try { const md = await (await get(l, { fetchImpl, json: false })).text(); ok++; for (const c of awesomeLinks(md, l)) if (!out.has(c.key)) out.set(c.key, c); } catch { /* this list failed */ }
  }
  if (!ok) throw new Error('every list failed');
  return [...out.values()];
}

// ---- run ----
export const SOURCES = ['charts', 'china', 'makers', 'developers', 'spaces', 'homebrew', 'fdroid', 'wikidata', 'awesome'];
export async function collect({ prev = {}, now = new Date(), fns = { charts, china, makers, developers, spaces, homebrew, fdroid, wikidata, awesome }, log = console.log } = {}) {
  const out = { checked_at: now.toISOString(), sources: { ...(prev.sources || {}) } };
  for (const s of SOURCES) {
    const p = out.sources[s] || {};
    if (p.checked_at && (now - new Date(p.checked_at)) / 3600000 < RULES.everyHours[s]) continue;
    try {
      const r = s === 'china' ? await fns.china({ prev: p.state, now }) : s === 'developers' ? await fns.developers({ prev: p.candidates }) : await fns[s]();
      const cands = (Array.isArray(r) ? r : r.candidates).slice(0, RULES.perSource);
      out.sources[s] = { checked_at: now.toISOString(), count: cands.length, candidates: cands, ...(r.state ? { state: r.state, filed: r.filed, looked_up: r.looked_up } : {}) };
      log(`App sources ${s}: ${cands.length} candidates${r.filed ? ` (${r.filed} filed services, ${r.looked_up} looked up)` : ''}`);
    } catch (e) { out.sources[s] = { ...p, error: String(e.message || e).slice(0, 120), failed_at: now.toISOString() }; log(`App sources ${s} failed (${e.message}); keeping the last data`); }
  }
  return out;
}
async function main() {
  mkdirSync(dirname(OUT), { recursive: true });
  const prev = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {};
  const only = process.argv.slice(2).filter((a) => SOURCES.includes(a));
  const out = await collect({ prev: only.length ? { ...prev, sources: Object.fromEntries(Object.entries(prev.sources || {}).map(([k, v]) => [k, only.includes(k) ? {} : v])) } : prev });
  writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
}
if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(`App sources failed: ${e.message}`); process.exit(0); });
