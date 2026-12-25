// Re-checks the source pages behind access facts (free, payments, countries, sign-up, local pricing)
// for apps, hosting and API distributions. Each page's visible text is fingerprinted; the build warns
// when a page changed after its facts were checked, or when a source link keeps failing.
// It never edits facts itself: a changed page means "check again", not a new value.
//
// Usage: node tools/recheck.mjs      Writes data/imported/recheck.json (kept on the data branch).
import { readFileSync, writeFileSync, readdirSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(root, 'data', 'imported', 'recheck.json');
// maxUrls: pages per run; when there are more, the ones checked longest ago (or never) go first, so every page
// comes round within a few runs. perHostGapMs: pages on one site are read at least this far apart. budgetMs: no new
// page is started after this, so the re-check never holds up the deploy (the rest go first next run).
export const RULES = { perListing: 6, concurrency: 6, timeoutMs: 20000, brokenAfter: 2, maxUrls: 800, perHostGapMs: 1000, budgetMs: 12 * 60000 };
const ACCESS_FIELDS = ['free', 'payment_methods', 'countries_available', 'countries_unavailable', 'signup_requirements', 'local_currency_pricing'];

// web.archive.org/web/<timestamp>/<url> -> <url>; any other address unchanged.
export const liveUrl = (u) => String(u || '').replace(/^https?:\/\/web\.archive\.org\/web\/\d{4,14}[a-z_]*\/(?=https?:\/\/)/, '') || u;
// The URLs worth watching for one record: where its access facts came from.
export function watchUrls(r) {
  const accs = r.access ? [r.access] : (r.distributions || []).map((d) => d.access).filter(Boolean);
  const urls = [];
  // A fact read from an archived copy (decision 127) is re-checked on the live page it copied.
  for (const a of accs) for (const f of ACCESS_FIELDS) { const u = liveUrl(a[f]?.source_url); if (u && /^https?:\/\//.test(u)) urls.push(u); }
  // The app's or provider's own homepage too: if it's gone, the listing may be discontinued.
  if (r.url && /^https?:\/\//.test(r.url)) urls.unshift(r.url);
  return [...new Set(urls)].slice(0, RULES.perListing + 1);
}

// Words that show a fact is stated on a page, per payment method and for "free". Many languages.
// A method is confirmed when any of its words appears on the source page. "other" can't be checked.
export const TERMS = {
  paypal: ['paypal'], crypto: ['crypto', 'bitcoin', 'usdc', 'usdt', 'stablecoin', 'cryptocurrenc', 'criptomoeda', 'криптовалют'],
  mobile_money: ['m-pesa', 'mpesa', 'mobile money', 'momo', 'airtel money', 'mtn money', 'orange money', 'telebirr', 'wave', 'ecocash', 'vodafone cash', 'tigo pesa'],
  upi: ['upi', 'unified payments interface'], pix: ['pix'], alipay: ['alipay', '支付宝'], wechat_pay: ['wechat pay', 'weixin pay', '微信支付'],
  bank_transfer: ['bank transfer', 'wire transfer', 'wire', 'sepa', 'ach', 'virtual account', 'transferencia', 'transferência', 'chuyển khoản', 'перевод', '銀行振込', 'تحويل بنكي', 'transfer bank'],
  app_store_billing: ['app store', 'google play', 'in-app purchase', 'apple id', 'play store'],
  prepaid_or_gift_card: ['gift card', 'prepaid', 'voucher', 'redeem code'], carrier_billing: ['carrier billing', 'phone bill', 'mobile billing', 'operator billing', 'carrier'],
  card_international: ['visa', 'mastercard', 'american express', 'amex', 'credit card', 'debit card', 'card'], card_local: ['card', 'debit', 'rupay', 'elo', 'verve', 'mir', 'unionpay', 'jcb', 'kartu', 'cartão', 'thẻ', '카드'],
  free: ['free', 'trial', '$0', 'gratis', 'grátis', 'gratuit', 'kostenlos', 'бесплатно', 'مجاني', 'مجانا', '免费', '無料', '무료', 'miễn phí', 'ฟรี', 'bure', 'मुफ़्त', 'मुफ्त', 'rp0', 'rm 0', 'rm0'],
};
const has = (text, w) => (/^[a-z$]/.test(w) && w.length <= 5) ? new RegExp(`(^|[^a-z0-9])${w.replace(/[$.*+?^{}()|[\]\\]/g, '\\$&')}([^a-z0-9]|$)`).test(text) : text.includes(w);
export function termsIn(text) { return Object.entries(TERMS).filter(([, ws]) => ws.some((w) => has(text, w))).map(([k]) => k); }

// Visible text only, without things that change on every load (tokens, nonces, long ids, times).
export function fingerprint(html) {
  const text = String(html)
    .replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<noscript[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ').replace(/<[^>]+>/g, ' ')
    .replace(/&[a-z#0-9]+;/gi, ' ')
    .replace(/[A-Za-z0-9_+/=-]{24,}/g, ' ')
    .replace(/\b\d{1,2}:\d{2}(:\d{2})?\b/g, ' ')
    .replace(/\s+/g, ' ').trim().toLowerCase();
  return { hash: createHash('sha256').update(text).digest('hex').slice(0, 16), length: text.length, terms: termsIn(text) };
}

export async function checkUrl(url, fetchImpl = fetch) {
  const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), RULES.timeoutMs);
  try {
    const res = await fetchImpl(url, { redirect: 'follow', signal: ctl.signal, headers: { 'user-agent': 'CleverFox-recheck/1.0 (+https://cleverfox.sala.company/)', accept: 'text/html,*/*' } });
    if (!res.ok) return { status: res.status };
    const { hash, length, terms } = fingerprint(await res.text());
    return { status: res.status, hash, length, terms };
  } catch (e) { return { status: 0, error: e.name === 'AbortError' ? 'timeout' : String(e.message || e).slice(0, 80) }; } finally { clearTimeout(t); }
}

// Consecutive "not found" answers. Data saved before `gone` existed counts as at most one (its `fails` may mix in
// bot walls and network errors), so a page needs one more 404 or 410 before it is called broken.
export function goneCount(s) { return s?.gone != null ? s.gone : [404, 410].includes(s?.status) ? Math.min(1, s.fails || 0) : 0; }

// Merge one check into the stored state for that URL. `checked_at` is the latest attempt, `ok_at` the latest
// time the page loaded, `read_at` the latest time its text was read (hash and terms); evidence is dated by the last two.
export function update(prev, res, now) {
  const s = { ...(prev || {}), checked_at: now };
  if (res.hash) {
    // Very short pages are usually bot walls or JavaScript shells: don't treat them as content changes.
    const usable = res.length >= 400;
    if (usable && s.hash && s.hash !== res.hash) s.changed_at = now;
    if (usable) { s.hash = res.hash; s.length = res.length; s.terms = res.terms || []; s.read_at = now; }
    s.ok_at = now; s.fails = 0; s.gone = 0; s.status = res.status;
  } else {
    // gone: consecutive "page not found" answers (404, 410) only; a bot wall, rate limit or network error between
    // them starts the count again, so a 403 then one 404 is not "broken".
    const gone = [404, 410].includes(res.status);
    s.gone = gone ? goneCount(prev) + 1 : 0;
    s.fails = (s.fails || 0) + 1; s.status = res.status; s.error = res.error;
  }
  return s;
}

// Every listing whose access facts are published: hand-researched records and the automatically researched apps
// and hosts (restored from the data branch), whose pricing and payment pages need the same daily check.
export function watchedRecords(dir = join(root, 'data')) {
  const seed = readdirSync(join(dir, 'seed')).filter((f) => f.endsWith('.json')).flatMap((f) => JSON.parse(readFileSync(join(dir, 'seed', f), 'utf8')));
  const imported = ['apps-researched.json', 'hosts-researched.json'].flatMap((f) => existsSync(join(dir, 'imported', f)) ? JSON.parse(readFileSync(join(dir, 'imported', f), 'utf8')) : []);
  return [...seed, ...imported];
}
// This run's pages: never checked first, then the longest since the last try; at most `max`.
export function pickUrls(all, state, max = RULES.maxUrls) {
  const at = (u) => state[u]?.checked_at || '';
  return all.map((u, i) => [u, i]).sort(([a, i], [b, j]) => at(a).localeCompare(at(b)) || i - j).slice(0, max).map(([u]) => u);
}
const hostOf = (u) => { try { return new URL(u).hostname; } catch { return ''; } };

export async function run({ records = watchedRecords(), prev = {}, fetchImpl = fetch, now = new Date().toISOString().replace(/\.\d+Z$/, 'Z'), log = console.log, gapMs = RULES.perHostGapMs, max = RULES.maxUrls, budgetMs = RULES.budgetMs } = {}) {
  const started = Date.now();
  const all = [...new Set(records.flatMap(watchUrls))];
  const state = { ...(prev.urls || {}) };
  const urls = pickUrls(all, state, max);
  const lastHit = new Map();
  let i = 0; let changed = 0; let failed = 0;
  await Promise.all(Array.from({ length: RULES.concurrency }, async () => {
    while (i < urls.length && Date.now() - started < budgetMs) {
      const u = urls[i++];
      // Be polite to each site: pages on the same host are read at least gapMs apart.
      const h = hostOf(u); const wait = (lastHit.get(h) || 0) + gapMs - Date.now();
      lastHit.set(h, Math.max(Date.now(), (lastHit.get(h) || 0) + gapMs));
      if (wait > 0) await new Promise((r) => setTimeout(r, wait));
      const res = await checkUrl(u, fetchImpl);
      const s = update(state[u], res, now);
      if (s.changed_at === now) changed++;
      if (!res.hash) failed++;
      state[u] = s;
    }
  }));
  log(`Re-check: ${Math.min(i, urls.length)} of ${all.length} source pages this run, ${changed} changed since last time, ${failed} could not be read`);
  return { checked_at: now, urls: state };
}

// What the build shows for one record: changes after its facts were checked, and links that keep failing.
export function accessCheck(r, data) {
  if (!data?.urls) return null;
  const accs = r.access ? [r.access] : (r.distributions || []).map((d) => d.access).filter(Boolean);
  const seen = new Map();
  for (const a of accs) for (const f of ACCESS_FIELDS) { const c = a[f]; if (c?.source_url) seen.set(c.source_url, [...(seen.get(c.source_url) || []), { field: f, observed_at: c.observed_at }]); }
  if (!seen.size) return null;
  // checked_at: the latest time a source page actually loaded; attempted_at: the latest try, loaded or not.
  const changed = []; const broken = []; const facts = []; let checked = null; let attempted = null;
  for (const [u, facts] of seen) {
    const s = data.urls[u]; if (!s) continue;
    if (s.checked_at && (!attempted || s.checked_at > attempted)) attempted = s.checked_at;
    if (s.ok_at && (!checked || s.ok_at > checked)) checked = s.ok_at;
    const oldest = facts.map((x) => x.observed_at).filter(Boolean).sort()[0];
    if (s.changed_at && oldest && s.changed_at > oldest) changed.push({ url: u, changed_at: s.changed_at, fields: facts.map((x) => x.field) });
    // Only a page that is really gone counts; bot walls (401/403/429) and network errors don't.
    if (goneCount(s) >= RULES.brokenAfter) broken.push({ url: u, status: s.status || null, since: s.ok_at || null });
  }
  // Fact checks: is each stated payment method, and "free", written on its source page?
  for (const a of accs) {
    const pm = a.payment_methods; const s = pm?.source_url && data.urls[pm.source_url];
    if (Array.isArray(pm?.value) && s?.terms) {
      const want = [...new Set(pm.value.map((m) => m.method).filter((m) => TERMS[m]))];
      if (want.length) facts.push(factResult('payment_methods', pm.source_url, want, s));
    }
    const fr = a.free; const f = fr?.source_url && data.urls[fr.source_url];
    if (['free', 'free_tier', 'trial'].includes(fr?.value) && f?.terms) facts.push(factResult('free', fr.source_url, ['free'], f));
  }
  return attempted ? { checked_at: checked, attempted_at: attempted, changed, broken, facts } : null;
}
// A fact's checked_at is when its words were last read on the page (read_at; ok_at for data saved before read_at
// existed), never a later failed attempt; attempted_at is the latest try, and failing is set while the page won't load.
function factResult(field, url, want, s) {
  const found = want.filter((w) => s.terms.includes(w));
  const out = { field, url, want, found, missing: want.filter((w) => !found.includes(w)), status: found.length === want.length ? 'confirmed' : found.length ? 'partly' : 'not_found', checked_at: s.read_at || s.ok_at || null, attempted_at: s.checked_at || null };
  if (s.fails > 0) out.failing = true;
  return out;
}

async function main() {
  mkdirSync(dirname(OUT), { recursive: true });
  const prev = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {};
  try {
    const out = await run({ prev });
    writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
  } catch (e) { console.warn(`Re-check failed, keeping the last results: ${e.message}`); }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main();
