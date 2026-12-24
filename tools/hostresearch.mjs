// Hosting providers, found automatically (decision 102), with Asia, the Middle East and North Africa, and China first.
// Candidates come from three places: the regional watch list (data/host-watch.json, makers' own sites), OpenRouter's
// public list of API providers, and hosting launches spotted on X. Each candidate's own website is read (home page,
// then its pricing / GPU / regions pages), by rules only, the same way apps are (decision 85):
//  - GPU types named on the page; data-center cities, only next to words like "region" or "data center";
//  - the kind (GPU cloud, bare metal, virtual machines, API priced per token); free tier or trial; ways to pay
//    (including regional ones such as mada, KNET, Benefit, UnionPay, Alipay, WeChat Pay and UPI).
// Every fact keeps a quote and its page. A site becomes a listing only when its pages show AI hosting (GPU types or
// per-token API pricing). Listings are "not yet verified" until reviewed (decision 67). robots.txt is respected.
// Usage: node tools/hostresearch.mjs     Output: data/imported/hosts-researched.json (+ hostresearch-state.json)
import { readFileSync, writeFileSync, existsSync, readdirSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { fetchPage, visibleText, quoteAround, affirmedQuote, PAY_TERMS, registrableDomain, carryOver, keepFailed, isDue } from './autoresearch.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = join(root, 'data', 'imported');
const OUT = join(outDir, 'hosts-researched.json');
const STATE = join(outDir, 'hostresearch-state.json');
// retryDays: a refresh that failed (site down) is tried again after this many days, the last good record kept.
export const RULES = { version: 2, newPerRun: 10, refreshDays: 14, retryDays: 1, pagesPerHost: 4 };

// GPU and accelerator names, longest first so "RTX PRO 6000" wins over "RTX 6000".
export const GPUS = ['GB300', 'GB200', 'B300', 'B200', 'H200', 'H100', 'H800', 'H20', 'A800', 'A100', 'A40', 'A30', 'A10G', 'A10', 'L40S', 'L40', 'L20', 'L4', 'T4', 'V100',
  'RTX PRO 6000', 'RTX 6000 Ada', 'RTX A6000', 'RTX 5090', 'RTX 4090', 'RTX 3090', 'MI355X', 'MI325X', 'MI300X', 'MI250', 'Ascend 910C', 'Ascend 910B', 'Ascend 910', 'Ascend', 'M60', 'P100', 'P40', 'Gaudi 3', 'Gaudi 2', 'TPU v5e', 'TPU v6e', 'Trainium2', 'Inferentia2'];
const gpuRe = (g) => new RegExp(`(^|[^A-Za-z0-9])${g.replace(/ /g, '[ -]?')}([^A-Za-z0-9]|$)`, 'i');
// Data-center cities -> country (ISO). Asia, MENA and China first, then the usual cloud hubs.
export const CITIES = {
  Riyadh: 'SA', Jeddah: 'SA', Dammam: 'SA', NEOM: 'SA', Dubai: 'AE', 'Abu Dhabi': 'AE', Fujairah: 'AE', Doha: 'QA', Kuwait: 'KW', Manama: 'BH', Bahrain: 'BH', Muscat: 'OM', Amman: 'JO', Beirut: 'LB',
  Istanbul: 'TR', Cairo: 'EG', Casablanca: 'MA', Rabat: 'MA', Tunis: 'TN', Algiers: 'DZ', Lagos: 'NG', Nairobi: 'KE', Johannesburg: 'ZA', 'Cape Town': 'ZA', Accra: 'GH', Kigali: 'RW',
  Mumbai: 'IN', 'Navi Mumbai': 'IN', Chennai: 'IN', Hyderabad: 'IN', Delhi: 'IN', Noida: 'IN', Pune: 'IN', Bengaluru: 'IN', Bangalore: 'IN', Karachi: 'PK', Dhaka: 'BD', Colombo: 'LK',
  Singapore: 'SG', Jakarta: 'ID', Batam: 'ID', 'Kuala Lumpur': 'MY', Johor: 'MY', Bangkok: 'TH', 'Ho Chi Minh': 'VN', Hanoi: 'VN', Manila: 'PH',
  Tokyo: 'JP', Osaka: 'JP', Ishikari: 'JP', Seoul: 'KR', Busan: 'KR', 'Hong Kong': 'HK', Taipei: 'TW', Beijing: 'CN', Shanghai: 'CN', Shenzhen: 'CN', Hangzhou: 'CN', Guangzhou: 'CN',
  Chengdu: 'CN', Ulanqab: 'CN', Zhangjiakou: 'CN', Guiyang: 'CN', Wuhu: 'CN', Qingyang: 'CN', 'Hohhot': 'CN', Sydney: 'AU', Melbourne: 'AU',
  Frankfurt: 'DE', London: 'GB', Amsterdam: 'NL', Paris: 'FR', Stockholm: 'SE', Helsinki: 'FI', Warsaw: 'PL', 'São Paulo': 'BR', 'Sao Paulo': 'BR', 'Mexico City': 'MX', Toronto: 'CA', Montreal: 'CA',
  Virginia: 'US', Oregon: 'US', Ohio: 'US', Texas: 'US', 'Silicon Valley': 'US', Chicago: 'US', Dallas: 'US',
};
const DC_CONTEXT = /\b(region|regions|data ?cent(er|re)s?|availability zones?|located in|locations?|nodes? in|zones?|机房|数据中心|地域|区域)\b/i;
// Regional ways to pay, on top of the app research's list (methods in CleverFox's vocabulary).
export const PAY_MORE = { card_local: ['mada', 'knet', 'benefit pay', 'benefitpay', 'meeza', 'rupay', 'unionpay', '银联'], mobile_money: ['stc pay', 'stcpay', 'fawry', 'paytm', 'gcash', 'gopay', 'ovo', 'dana', 'momo'] };
// The provider says in its own words that it rents GPUs, even without naming a model (decision 107).
export const GPU_SERVICE = /\b(GPU[- ]as[- ]a[- ]Service|GPUaaS|GPU[- ](accelerated )?cloud servers?|cloud GPUs?|GPU instances?|GPU servers? (rental|for rent))\b|GPU ?(租用|云服务器|云主机)|租GPU/i;
const FREE_TIER = /\b(free tier|free credits?|free plan|start for free|free trial|\$\d+ (in )?free credits?|trial credits?)\b/i;

const esc = (s) => s.replace(/[$.*+?^{}()|[\]\\]/g, '\\$&');
const wordRe = (w) => (/^[a-z]/i.test(w) && w.length <= 5) ? new RegExp(`(^|[^a-z0-9])${esc(w)}([^a-z0-9]|$)`, 'i') : new RegExp(esc(w), 'i');

export const STORY_URL = /\/(blog|news|newsroom|press|media|insights?|stories|articles?)(\/|$)|media-and-news/i;
export const BENCHMARK = /\bbenchmark|\bvs\.?\s|\bversus\b|compared (to|with)|throughput of/i;
export function hostFacts(pages) {
  const f = { gpus: [], gpuService: null, dcs: [], kinds: new Set(), free: null, payment_methods: [], quotes: [] };
  for (const p of pages) {
    const t = p.text;
    // Blog, news and press pages name GPUs in stories and benchmark charts, not as something rented (decision 112:
    // MiniMax was listed for a rival's GB300 in its own blog post). They still count for cities, prices and payments.
    const story = STORY_URL.test(p.url);
    for (const g of story ? [] : GPUS) {
      // Whole product names only (gpuRe): A10 is not A10G, L4 is not L40S. A bare family name (Ascend) is left out
      // once one of its models (Ascend 910B) was found.
      if (f.gpus.some((x) => x.name === g || x.name.startsWith(g + ' '))) continue;
      const q = quoteAround(t, gpuRe(g)); if (q && !BENCHMARK.test(q)) { f.gpus.push({ name: g, quote: q, url: p.url }); }
    }
    if (!f.gpuService && !story) { const q = quoteAround(t, GPU_SERVICE); if (q) f.gpuService = { quote: q, url: p.url }; }
    for (const [city, cc] of Object.entries(CITIES)) {
      if (f.dcs.some((d) => d.city_or_region === city)) continue;
      const re = new RegExp(`(^|[^A-Za-z])${esc(city)}([^A-Za-z]|$)`); const m = re.exec(t); if (!m) continue;
      const around = t.slice(Math.max(0, m.index - 160), m.index + 160);
      if (DC_CONTEXT.test(around)) f.dcs.push({ country: cc, city_or_region: city, quote: quoteAround(t, re), url: p.url });
    }
    if (/per (gpu[- ])?hour|\/ ?(gpu[- ])?h(ou)?r\b|\/hr\b|按小时|每小时/i.test(t) && f.gpus.length) f.kinds.add('gpu_cloud');
    if (f.gpuService) f.kinds.add('gpu_cloud');
    if (/bare[- ]metal/i.test(t)) f.kinds.add('bare_metal');
    if (/per (1m|1 ?million|million) (input |output )?tokens|\/ ?(1m|m) tokens|per mtok|\/ ?mtok|tokens? per million|百万tokens|千tokens/i.test(t)) f.kinds.add('inference_endpoint');
    if (/virtual machines?|cloud servers?|\bvps\b/i.test(t) && f.gpus.length) f.kinds.add('vm');
    if (!f.free) { const q = affirmedQuote(t, FREE_TIER); if (q) f.free = { value: /trial/i.test(q) ? 'trial' : 'free_tier', quote: q, url: p.url }; }
    if (p.billing) for (const [method, words] of Object.entries({ ...PAY_TERMS, ...Object.fromEntries(Object.entries(PAY_MORE).map(([k, v]) => [k, [...(PAY_TERMS[k] || []), ...v]])) })) {
      if (f.payment_methods.some((x) => x.method === method) || method === 'app_store_billing') continue;
      for (const w of words) { const q = affirmedQuote(t, wordRe(w)); if (q) { f.payment_methods.push({ method, note: `"${q}"`, url: p.url }); break; } }
    }
  }
  return f;
}
// Is this AI hosting? GPU types named, or API prices per token. A stated GPU rental service without named models counts
// only for the hand-picked watch list: elsewhere "cloud GPUs" is too often just a phrase in a blog post (decision 107).
export const isHosting = (f, c = {}) => f.gpus.length > 0 || f.kinds.has('inference_endpoint') || (!!f.gpuService && c.from === 'host-watch');

// Same-site links to pricing, GPU, regions, products and docs pages.
export function hostLinks(html, base) {
  const out = [];
  for (const [, href, label] of String(html).matchAll(/<a\b[^>]*href=["']([^"'#]+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    let u; try { u = new URL(href, base); } catch { continue; }
    if (u.hostname.replace(/^www\./, '') !== new URL(base).hostname.replace(/^www\./, '')) continue;
    const key = `${u.pathname} ${visibleText(label)}`.toLowerCase();
    if (/pric|gpu|region|location|data-?cent|compute|instance|bare-?metal|billing|payment|价格|计费|算力|地域/.test(key) && !out.includes(u.href)) out.push(u.href);
  }
  return out.sort((a, b) => (/pric|gpu/.test(b) - /pric|gpu/.test(a))).slice(0, RULES.pagesPerHost - 1);
}

const slug = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[^a-z0-9.]+/g, '-').replace(/^[-.]+|[-.]+$/g, '') || 'x';
const day = (iso) => iso.slice(0, 10) + 'T00:00:00Z';
const claim = (value, url, at, type = 'official') => (value === 'unknown' || value == null) ? { value: 'unknown', source_url: null, source_type: null, observed_at: at } : { value, source_url: url, source_type: type, observed_at: at };
export function hostRecord({ cand, site, pages, f, now }) {
  const at = day(now); let host = ''; try { host = new URL(site).hostname.replace(/^www\./, ''); } catch {}
  const name = cand.name || host; const kinds = [...f.kinds]; if (!kinds.length) kinds.push(f.gpus.length ? 'gpu_cloud' : 'inference_endpoint');
  const what = [f.gpus.length ? `GPUs: ${f.gpus.slice(0, 4).map((g) => g.name).join(', ')}` : f.gpuService ? 'Rents GPUs (models not named on its pages)' : '', f.kinds.has('inference_endpoint') ? 'API priced per token' : '', f.dcs.length ? `data centers: ${[...new Set(f.dcs.map((d) => d.city_or_region))].slice(0, 4).join(', ')}` : ''].filter(Boolean).join('; ');
  return {
    schema_version: 1, id: `cf:host:${slug(host || name).replace(/\./g, '-')}`, type: 'host', name,
    description: `AI hosting from ${host || name}${what ? `. ${what}` : ''}.`, publisher: cand.publisher || name, publisher_region: claim('unknown', null, at),
    official_urls: [site], documentation_urls: pages.filter((p) => p.url !== site).map((p) => p.url), evidence_urls: pages.map((p) => p.url),
    verification_status: 'candidate', warning: 'none', first_seen_at: at, last_content_change_at: at, relations: [],
    provider_region: claim('unknown', null, at), kinds,
    data_centers: f.dcs.length ? claim(f.dcs.map(({ country, city_or_region }) => ({ country, city_or_region })), f.dcs[0].url, at) : claim('unknown', null, at),
    gpu_types: f.gpus.length ? claim(f.gpus.map((g) => g.name), f.gpus[0].url, at) : claim('unknown', null, at),
    data_residency: claim('unknown', null, at), launch_url: site,
    access: {
      free: f.free ? claim(f.free.value, f.free.url, at) : claim('unknown', null, at), free_limits: f.free ? `"${f.free.quote}"` : null,
      payment_methods: f.payment_methods.length ? claim(f.payment_methods.map(({ method, note }) => ({ method, note })), f.payment_methods[0].url, at) : claim('unknown', null, at),
      countries_available: claim('unknown', null, at), countries_unavailable: claim('unknown', null, at), signup_requirements: claim('unknown', null, at), local_currency_pricing: claim('unknown', null, at),
    },
    research: { method: 'rules', at: now, from: cand.from, pages: pages.map((p) => p.url), quotes: [...f.gpus.map((g) => ({ field: 'gpu_types', quote: g.quote, url: g.url })), f.gpuService && { field: 'kinds', quote: f.gpuService.quote, url: f.gpuService.url }, ...f.dcs.map((d) => ({ field: 'data_centers', quote: d.quote, url: d.url })), f.free && { field: 'free', quote: f.free.quote, url: f.free.url }, ...f.payment_methods.map((m) => ({ field: 'payment_methods', quote: m.note, url: m.url }))].filter(Boolean) },
    discovered_via: { source: cand.from, url: cand.source_url || site, created_at: cand.created_at || now },
  };
}

export async function research({ queue, known, prev = {}, fetchImpl = fetch, now = new Date().toISOString(), log = console.log } = {}) {
  const state = { ...(prev.hosts || {}) }; const robots = {};
  const due = queue.filter((c) => !known(c) && isDue(state[c.key], now, RULES))
    .sort((a, b) => (a.from === 'host-watch' ? 0 : 1) - (b.from === 'host-watch' ? 0 : 1)).slice(0, RULES.newPerRun);
  for (const c of due) {
    // A failed read (site down, HTTP 503) keeps the last good record, flagged and retried; with nothing to keep, skipped.
    const before = state[c.key]?.record ? state[c.key] : null;
    const fail = (reason) => { state[c.key] = before ? keepFailed(before, now, reason, RULES.version) : { at: now, v: RULES.version, skipped: reason }; };
    const home = await fetchPage(c.site, fetchImpl, robots);
    if (!home.html) { fail(home.skipped || 'not readable'); continue; }
    const pages = [{ url: home.url, text: visibleText(home.html), billing: /pric|billing|pay/i.test(home.url) }];
    // Product pages named in the watch list come first: big clouds and telcos rarely show AI hosting on their home page.
    const extra = [...(c.pages || []), ...hostLinks(home.html, home.url)].filter((u, i, a) => a.indexOf(u) === i).slice(0, RULES.pagesPerHost - 1 + (c.pages || []).length);
    for (const l of extra) { const p = await fetchPage(l, fetchImpl, robots); if (p.html) pages.push({ url: p.url, text: visibleText(p.html), billing: true }); }
    const f = hostFacts(pages);
    if (!isHosting(f, c)) { fail('no AI hosting found on its pages'); continue; }
    const rec = carryOver(hostRecord({ cand: c, site: home.url, pages, f, now }), before?.record);
    state[c.key] = { at: now, v: RULES.version, id: rec.id, record: rec };
  }
  const records = Object.values(state).map((s) => s.record).filter(Boolean);
  const run = due.map((c) => state[c.key]);
  log(`Host research: ${due.length} read this run, ${run.filter((s) => s.record && !s.check_failed).length} listed, ${run.filter((s) => s.check_failed).length} kept after a failed check, ${run.filter((s) => s.skipped).length} skipped (${[...new Set(run.map((s) => s.skipped).filter(Boolean))].join('; ') || 'none'}); ${records.length} researched hosts in all`);
  return { state: { checked_at: now, hosts: state }, records };
}

// The queue: the regional watch list, OpenRouter's API providers, and hosting launches spotted on X.
export function queueFrom({ watch = [], openrouter = [], x = [] }) {
  const q = [];
  for (const w of watch) q.push({ key: `watch:${w.site}${w.pages?.length ? '|' + w.pages.join(',') : ''}`, from: 'host-watch', name: w.name, publisher: w.publisher, site: w.site, pages: w.pages || [], region: w.region });
  for (const p of openrouter) { const u = p.website || p.privacy_policy_url || p.terms_of_service_url; if (!u) continue; let site; try { site = new URL(u).origin + '/'; } catch { continue; } q.push({ key: `openrouter:${p.slug || p.name}`, from: 'openrouter', name: p.name, site, source_url: 'https://openrouter.ai/' }); }
  for (const a of x) for (const h of a.links?.sites || []) q.push({ key: `x:${h}`, from: 'x', name: null, site: `https://${h}/`, source_url: a.url, created_at: a.created_at });
  return q;
}
const siteOf = (u) => { try { return registrableDomain(new URL(u).hostname); } catch { return null; } };
// Already listed: a hosting provider by its name or site (registrable domain); an app only by its exact host name,
// so a company's cloud (intl.cloud.baidu.com) isn't mistaken for its chat app (yiyan.baidu.com).
const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return null; } };
export function knownCheck(dir = join(root, 'data')) {
  const hostSites = new Set(); const appHosts = new Set(); const names = new Set();
  for (const f of readdirSync(join(dir, 'seed')).filter((x) => x.endsWith('.json'))) for (const r of JSON.parse(readFileSync(join(dir, 'seed', f), 'utf8'))) {
    const urls = [r.url, r.launch_url, ...(r.official_urls || [])];
    if (r.type === 'host') { names.add(String(r.name).toLowerCase()); for (const u of urls) { const s = siteOf(u); if (s && !/^(github|apple|google)\.com$/.test(s)) hostSites.add(s); } }
    else if (r.type === 'app') for (const u of urls) { const h = hostOf(u); if (h) appHosts.add(h); }
  }
  return (c) => (c.name && names.has(String(c.name).toLowerCase())) || hostSites.has(siteOf(c.site)) || appHosts.has(hostOf(c.site));
}

async function main() {
  mkdirSync(outDir, { recursive: true });
  const watch = (() => { try { return JSON.parse(readFileSync(join(root, 'data', 'host-watch.json'), 'utf8')).watch || []; } catch { return []; } })();
  let openrouter = [];
  try { const r = await fetch('https://openrouter.ai/api/v1/providers', { headers: { 'user-agent': 'CleverFox/1.0' } }); if (r.ok) { const j = await r.json(); openrouter = Array.isArray(j) ? j : j.data || []; } } catch (e) { console.log(`Host research: OpenRouter providers unavailable (${e.message})`); }
  const xj = (() => { try { return JSON.parse(readFileSync(join(outDir, 'x.json'), 'utf8')); } catch { return {}; } })();
  const x = (xj.announcements || []).filter((a) => a.kind === 'launch');
  const prev = existsSync(STATE) ? JSON.parse(readFileSync(STATE, 'utf8')) : {};
  const known = knownCheck();
  const { state, records: raw } = await research({ queue: queueFrom({ watch, openrouter, x }), known, prev });
  // Decision 112: one record per id (the watch list's first), and none for a provider a seed record now covers
  // (records researched before the seed existed stayed in the state).
  const seen = new Set(); const records = raw.filter((r) => { if (seen.has(r.id) || known({ name: r.name, site: r.launch_url || r.official_urls?.[0] })) return false; seen.add(r.id); return true; });
  writeFileSync(STATE, JSON.stringify(state, null, 1) + '\n');
  (await import('./autoresearch.mjs')).resetForeignFacts(records);
  writeFileSync(OUT, JSON.stringify(records, null, 1) + '\n');
}
if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch((e) => { console.error(`Host research failed: ${e.message}`); process.exit(0); });
