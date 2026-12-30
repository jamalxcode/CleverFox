// Applies a verification review after checking every quote against the fetched pages.
// A listing with any quote that isn't on its page is rejected whole (nothing changes for it).
// Review files: arrays of { id, file, verdict, confirmed: [{field, url, quote}], set: {path: value},
// set_quotes: {path: {url, quote}}, unconfirmed: [paths], notes }.
//
// Hand-researched listings (data/seed/*.json) are edited in place. Imported listings (apps-researched.json,
// hosts-researched.json) are rewritten every scan, so their review is kept in data/reviews/verifications.json (keyed by id,
// committed) and the build applies it with applyVerifications() while the reviewed facts are unchanged.
//
// "verified" needs evidence (evidenceProblems): at least one fetched page for the listing, at least one quote that is
// on it, nothing left unconfirmed, and every stated material fact (free, ways to pay) confirmed or corrected with a
// quote. A "verified" verdict without that is applied as "candidate". A "candidate" verdict on a verified listing
// takes the verification away (status, verified_by).
//
// Usage: node tools/apply-verification.mjs --pages <pages-cache dir> --date 2026-11-16 [--report out.json] <review.json>...
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const arg = (k, d) => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : d; };
const norm = (s) => String(s || '').normalize('NFKC').replace(/[‘’]/g, "'").replace(/[“”]/g, '"').replace(/\s+/g, ' ').trim().toLowerCase();
export const IMPORTED_FILES = ['apps-researched.json', 'hosts-researched.json'];
// Facts a "verified" listing must have confirmed (or corrected) with a quote whenever the listing states them.
export const MATERIAL = ['access.free', 'access.payment_methods'];

export function pageTexts(pagesDir, id) {
  const idx = JSON.parse(readFileSync(join(pagesDir, 'index.json'), 'utf8')).index[id];
  const out = new Map();
  for (const p of idx?.pages || []) if (p.file && existsSync(join(pagesDir, p.file))) out.set(p.url, norm(readFileSync(join(pagesDir, p.file), 'utf8')));
  return out;
}
// A quote counts if it appears on the named page (or, failing that, on any of the listing's fetched pages).
export function quoteOk(texts, url, quote) {
  const q = norm(quote);
  if (q.length < 6) return false;
  if (texts.get(url)?.includes(q)) return true;
  return [...texts.values()].some((t) => t.includes(q));
}
function getPath(obj, path) { return path.split('.').reduce((o, k) => (o == null ? undefined : o[k]), obj); }
function setPath(obj, path, value) {
  const keys = path.split('.'); let o = obj;
  for (const k of keys.slice(0, -1)) o = (o[k] ??= {});
  o[keys.at(-1)] = value;
}
// A correction to a fact's value takes its source from the review's quote (official page, review date), so the
// corrected fact keeps the catalog's provenance rule (a value always has a source).
function applySet(obj, path, value, sq, date) {
  setPath(obj, path, value);
  if (!/\.value$/.test(path)) return;
  const claim = getPath(obj, path.replace(/\.value$/, ''));
  // Set to unknown: no source, and the free-limits note goes with the free fact.
  if (value === 'unknown') {
    if (claim && typeof claim === 'object') Object.assign(claim, { source_url: null, source_type: null, quote: undefined });
    if (path === 'access.free.value' && typeof obj.access?.free_limits === 'string') obj.access.free_limits = null;
    return;
  }
  if (!sq?.url) return;
  // A fact read from an archived copy (Wayback Machine, decision 127) is dated by the copy, not the review.
  const arch = archivedAt(sq.url);
  if (claim && typeof claim === 'object') Object.assign(claim, { source_url: sq.url, source_type: 'official', observed_at: arch || (date ? `${date}T00:00:00Z` : claim.observed_at), quote: sq.quote });
}
// The date of a Wayback Machine copy (web.archive.org/web/<YYYYMMDDhhmmss>/<url>), or null.
export function archivedAt(url) {
  const m = String(url || '').match(/^https?:\/\/web\.archive\.org\/web\/(\d{4})(\d{2})(\d{2})(\d{2})?(\d{2})?(\d{2})?[a-z_]*\//);
  return m ? `${m[1]}-${m[2]}-${m[3]}T${m[4] || '00'}:${m[5] || '00'}:${m[6] || '00'}Z` : null;
}
// Per-fact checks (decision 127): each material fact a review confirmed or corrected with a quote, so a listing shows
// which facts were checked even when it isn't verified as a whole.
export function reviewChecks(rv) {
  const out = {};
  for (const p of MATERIAL) {
    const sq = Object.entries(rv.set_quotes || {}).find(([k]) => k === p || k.startsWith(p + '.'))?.[1];
    const c = sq || (rv.confirmed || []).find((x) => covers(x.field, p));
    if (c?.url && c.quote) out[p] = { url: c.url, quote: String(c.quote).slice(0, 300), ...(archivedAt(c.url) ? { archived: archivedAt(c.url) } : {}) };
  }
  return out;
}
export function applyChecks(rec, checks, date) {
  for (const [p, c] of Object.entries(checks || {})) {
    const claim = getPath(rec, p);
    if (claim && typeof claim === 'object' && !Array.isArray(claim) && stated(claim)) claim.check = { by: 'review', at: date ? `${String(date).slice(0, 10)}T00:00:00Z` : null, url: c.url, quote: c.quote, ...(c.archived ? { archived: c.archived } : {}) };
  }
}
const stated = (c) => c != null && !(typeof c === 'object' && !Array.isArray(c) && (c.value === 'unknown' || c.value == null)) && c !== 'unknown';
// Field names in reviews may be "access.free", "access.free.value" or just "free".
const covers = (field, path) => { const f = String(field || '').replace(/\.value$/, ''); return f === path || f === path.split('.').at(-1); };

// Why a review can't make a listing "verified" (empty: it can). texts = the listing's fetched pages.
export function evidenceProblems(rv, rec, texts, quotes) {
  const out = [];
  if (!texts.size) out.push('no official page was fetched for it');
  if (!quotes.length) out.push('no quoted confirmation');
  if (rv.unconfirmed?.length) out.push(`not confirmed on the pages: ${rv.unconfirmed.join(', ')}`);
  // Verified means the access facts were checked: at least one price or payment fact must be stated and quoted.
  if (!MATERIAL.some((p) => stated(rv.set && p in rv.set ? rv.set[p] : getPath(rec, p)))) out.push('no price or payment fact is stated to confirm');
  for (const p of MATERIAL) {
    const now = rv.set && p in rv.set ? rv.set[p] : getPath(rec, p);
    if (!stated(now)) continue;
    const quoted = quotes.some(([f]) => covers(f, p)) || Object.keys(rv.set_quotes || {}).some((k) => k === p || k.startsWith(p + '.'));
    if (!quoted) out.push(`${p} is stated but has no quote`);
  }
  return out;
}

// What a review leaves on the listing: status and attribution. A non-verified outcome clears old verification.
function setStatus(rec, verified, date) {
  if (verified) { rec.verification_status = 'verified'; rec.verified_by = `official pages read, ${date}`; }
  else { if (rec.verification_status === 'verified') rec.verification_status = 'candidate'; delete rec.verified_by; }
}

// The reviewed facts of an imported listing: a hash of its address and access block without observation dates.
// When a later scan reads different facts, the stored review no longer applies.
// The facts a review confirms, without their wording: the address, the free value and the ways to pay (method and where
// it applies). Automatic research refreshes every listing every 14 days and re-quotes its pages, so a hash of the whole
// access block (factsHash, kept for reviews stored before 30 Dec) went stale on reworded notes; this one only on changed facts.
export function factsKey(r) {
  const a = r.access || {};
  const pm = Array.isArray(a.payment_methods?.value) ? a.payment_methods.value.map((m) => [m.method, !!m.business_only, [...(m.countries || [])].sort(), [...(m.except_countries || [])].sort(), m.needs_card ?? null]).map((x) => JSON.stringify(x)).sort() : a.payment_methods?.value ?? null;
  return createHash('sha256').update(JSON.stringify({ url: r.url || null, free: a.free?.value ?? null, pay: pm })).digest('hex').slice(0, 16);
}
// Whether a stored review no longer fits the listing (its facts changed since, after the review's corrections).
export function reviewStale(r, v) {
  if (!v || (!v.facts_key && !v.facts_hash)) return false;
  const copy = structuredClone(r);
  for (const [p, val] of Object.entries(v.set || {})) applySet(copy, p, val, v.set_quotes?.[p], v.reviewed_at);
  return v.facts_key ? factsKey(copy) !== v.facts_key : factsHash(copy) !== v.facts_hash;
}

export function factsHash(r) {
  const strip = (v) => Array.isArray(v) ? v.map(strip) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).filter(([k]) => k !== 'observed_at').sort(([a], [b]) => a.localeCompare(b)).map(([k, x]) => [k, strip(x)])) : v;
  return createHash('sha256').update(JSON.stringify(strip({ url: r.url || null, access: r.access || null }))).digest('hex').slice(0, 16);
}

// Build step for imported listings: apply each stored review (corrections, status, note) while the listing's facts
// still match what was reviewed (checked after the corrections). Returns counts. Seed records are left alone.
export function applyVerifications(records, verifs, isImported = () => true) {
  const n = { applied: 0, stale: 0 };
  for (const r of records) {
    const v = verifs?.[r.id]; if (!v || !isImported(r)) continue;
    if (reviewStale(r, v)) { n.stale++; r.verification_status = r.verification_status === 'verified' ? 'candidate' : r.verification_status; delete r.verified_by; continue; }
    for (const [p, val] of Object.entries(v.set || {})) applySet(r, p, val, v.set_quotes?.[p], v.reviewed_at);
    applyChecks(r, v.checks, v.reviewed_at);
    if (v.verification_status === 'verified') { r.verification_status = 'verified'; r.verified_by = v.verified_by; }
    else { if (r.verification_status === 'verified') r.verification_status = 'candidate'; delete r.verified_by; }
    if (v.note) r.research_notes = `${r.research_notes ? r.research_notes + ' ' : ''}${v.note}`;
    n.applied++;
  }
  return n;
}

// Applies reviews to the given records. findRecord(rv) -> { rec, kind: 'seed' | 'imported' } or null.
export function applyReviews(reviews, { pagesDir, date, findRecord, texts: textsOf = (id) => pageTexts(pagesDir, id), verifs = {} }) {
  const report = { verified: [], candidate: [], downgraded: [], rejected: [], corrections: 0, imported: 0 };
  for (const rv of reviews) {
    const texts = textsOf(rv.id);
    const quotes = [...(rv.confirmed || []).map((c) => [c.field, c.url, c.quote]), ...Object.entries(rv.set_quotes || {}).map(([p, q]) => [p, q.url, q.quote])];
    const missingQuote = Object.keys(rv.set || {}).filter((p) => !rv.set_quotes?.[p]);
    const bad = quotes.filter(([, url, q]) => !quoteOk(texts, url, q));
    if (bad.length || missingQuote.length) { report.rejected.push({ id: rv.id, bad: bad.map(([f, , q]) => `${f}: "${String(q).slice(0, 60)}"`), missing_quotes: missingQuote }); continue; }
    const found = findRecord(rv);
    if (!found) { report.rejected.push({ id: rv.id, bad: [`not found in ${rv.file}`] }); continue; }
    const { rec, kind } = found;
    const problems = rv.verdict === 'verified' ? evidenceProblems(rv, rec, texts, quotes) : [];
    const verified = rv.verdict === 'verified' && !problems.length;
    const was = rec.verification_status;
    const used = [...new Set(quotes.map(([, u]) => u))];
    const summary = `Verification review ${date}: compared with the official pages fetched that day (${texts.size} fetched, ${used.length} quoted); ${quotes.length} quoted confirmations${Object.keys(rv.set || {}).length ? `, corrected or added: ${Object.keys(rv.set).join(', ')}` : ''}${rv.unconfirmed?.length ? `; not found on the pages: ${rv.unconfirmed.join(', ')}` : ''}${problems.length ? `; not verified: ${problems.join('; ')}` : ''}. ${rv.notes || ''}`.trim();
    if (kind === 'seed') {
      for (const [p, v] of Object.entries(rv.set || {})) { applySet(rec, p, v, rv.set_quotes?.[p], date); report.corrections++; }
      rec.research_notes = `${rec.research_notes ? rec.research_notes + ' ' : ''}${summary}`;
      applyChecks(rec, reviewChecks(rv), date);
      setStatus(rec, verified, date);
    } else {
      const after = structuredClone(rec);
      for (const [p, v] of Object.entries(rv.set || {})) { applySet(after, p, v, rv.set_quotes?.[p], date); report.corrections++; }
      verifs[rv.id] = { verification_status: verified ? 'verified' : 'candidate', ...(verified ? { verified_by: `official pages read, ${date}` } : {}), reviewed_at: date, set: rv.set || {}, set_quotes: rv.set_quotes || {}, facts_hash: factsHash(after), facts_key: factsKey(after), checks: reviewChecks(rv), note: summary };
      report.imported++;
    }
    if (verified) report.verified.push(rv.id);
    else {
      report.candidate.push({ id: rv.id, unconfirmed: rv.unconfirmed || [], ...(problems.length ? { not_verified: problems } : {}) });
      if (was === 'verified') report.downgraded.push(rv.id);
    }
  }
  return { report, verifs };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const pagesDir = arg('--pages'); const date = arg('--date', new Date().toISOString().slice(0, 10));
  const files = process.argv.slice(2).filter((a, i, all) => !a.startsWith('--') && !['--pages', '--date', '--report'].includes(all[i - 1]));
  const reviews = files.flatMap((f) => JSON.parse(readFileSync(f, 'utf8')));
  // Reviewers' everyday words for the free vocabulary (build.mjs VOCAB.free) are mapped, never stored as written.
  const FREE_WORDS = { paid: 'paid_only', free_trial: 'trial' };
  for (const rv of reviews) if (FREE_WORDS[rv.set?.['access.free.value']]) rv.set['access.free.value'] = FREE_WORDS[rv.set['access.free.value']];
  const seeds = new Map();
  const load = (f) => { if (!seeds.has(f)) seeds.set(f, JSON.parse(readFileSync(join(root, 'data', 'seed', f), 'utf8'))); return seeds.get(f); };
  const imported = new Map(IMPORTED_FILES.map((f) => [f, existsSync(join(root, 'data', 'imported', f)) ? JSON.parse(readFileSync(join(root, 'data', 'imported', f), 'utf8')) : []]));
  { const { resetForeignFacts } = await import('./autoresearch.mjs'); for (const recs of imported.values()) resetForeignFacts(recs); } // same facts the build publishes (decision 118)
  const findRecord = (rv) => {
    const name = String(rv.file || '').replace(/^.*\//, '');
    if (!String(rv.file || '').includes('imported') && existsSync(join(root, 'data', 'seed', name))) { const rec = load(name).find((r) => r.id === rv.id); if (rec) return { rec, kind: 'seed' }; }
    for (const list of imported.values()) { const rec = list.find((r) => r.id === rv.id); if (rec) return { rec, kind: 'imported' }; }
    return null;
  };
  const VPATH = join(root, 'data', 'reviews', 'verifications.json'); mkdirSync(dirname(VPATH), { recursive: true });
  const verifs = existsSync(VPATH) ? JSON.parse(readFileSync(VPATH, 'utf8')) : {};
  const { report } = applyReviews(reviews, { pagesDir, date, findRecord, verifs });
  for (const [f, list] of seeds) writeFileSync(join(root, 'data', 'seed', f), JSON.stringify(list, null, 1) + '\n');
  if (report.imported) writeFileSync(VPATH, JSON.stringify(Object.fromEntries(Object.entries(verifs).sort(([a], [b]) => a.localeCompare(b))), null, 1) + '\n');
  console.log(JSON.stringify({ verified: report.verified.length, candidate: report.candidate.length, downgraded: report.downgraded.length, rejected: report.rejected.length, corrections: report.corrections, imported: report.imported }, null, 1));
  if (report.rejected.length) console.log('Rejected:\n' + report.rejected.map((r) => `- ${r.id}: ${[...(r.bad || []), ...(r.missing_quotes || []).map((p) => `no quote for ${p}`)].join('; ')}`).join('\n'));
  const nv = report.candidate.filter((c) => c.not_verified);
  if (nv.length) console.log('Verified verdicts without enough evidence (applied as candidate):\n' + nv.map((c) => `- ${c.id}: ${c.not_verified.join('; ')}`).join('\n'));
  writeFileSync(arg('--report', '/dev/null'), JSON.stringify(report, null, 1));
}
