// Pirate Face (decision 105): a community torrent index for open-weight models (pirateface.co) that pairs Hugging Face
// repos with magnet links and the original SHA-256 checksums. CleverFox reads only what its robots.txt allows: the
// sitemaps (which repos it has) and each model's own page (whether it has a magnet, the size, licence and seeders).
// Its /api, where the magnets and checksums are, is closed to programs, so CleverFox can't check its copies itself:
// listings show a labelled link to its page, never a magnet, and only for open-licence, ungated models.
// The repo list is refreshed once a day; each page is re-read after 7 days, up to 60 a run, one a second. When the
// site answers with an empty page (it does when busy or limiting), the last result is kept and the run stops reading.
// Results go to data/imported/pirateface.json; a failed source keeps the last results.
// Usage: node tools/pirateface.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { OPEN } from './mirrors.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(root, 'data', 'imported', 'pirateface.json');
export const SITE = 'https://pirateface.co';
export const RULES = { indexHours: 20, recheckDays: 7, pagesPerRun: 60, delayMs: 1000 };

export const parseIndex = (xml) => [...String(xml).matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)].map((m) => m[1]).filter((u) => /\/models\/sitemap\/\d+\.xml$/.test(u));
// Model pages: https://pirateface.co/<owner>/<repo> (the /zh/ copies are skipped).
export function parseSitemap(xml) {
  const out = [];
  for (const [, u] of String(xml).matchAll(/<loc>\s*([^<\s]+)\s*<\/loc>/g)) {
    const m = u.match(/^https:\/\/pirateface\.co\/(?!zh\/|models\/)([^/]+)\/([^/?#]+)$/); if (m) out.push(`${decodeURIComponent(m[1])}/${decodeURIComponent(m[2])}`);
  }
  return out;
}
// "Download a/b by magnet: 15 GiB safetensors, apache-2.0 license. 6 seeders now." and og:image …status=magnet
export function parsePage(html) {
  const s = String(html);
  const desc = (s.match(/<meta name="description" content="([^"]*)"/) || [])[1] || '';
  const status = (s.match(/og\/model\?[^"]*status=([a-z_]+)/) || [])[1] || null;
  if (!desc && !status) return null; // an empty page: the site is busy or limiting
  const m = desc.match(/by magnet:\s*([\d.]+\s*[KMGT]i?B)\s+([\w.-]+),\s*([^\s,]+)\s+license\.\s*(\d+)\s+seeders?/i);
  return { status, size: m ? m[1].replace(/iB$/, 'B') : null, format: m ? m[2] : null, license: m ? m[3].toLowerCase() : null, seeders: m ? +m[4] : null };
}
const lic = (v) => String(v || '').toLowerCase().trim();
export function eligible(r) {
  if (!r) return 'not in CleverFox';
  if (!OPEN.has(lic(r.license?.value))) return 'not an open licence';
  if (r.availability?.value === 'gated' || (r.distributions || []).some((d) => d.availability === 'gated')) return 'gated by its maker';
  return null;
}
export async function run({ listings, prev = {}, getText, now = new Date(), sleep = () => Promise.resolve() }) {
  const out = { checked_at: now.toISOString(), source: { name: 'Pirate Face', site: SITE }, index_at: prev.index_at || null, listed: prev.listed || [], models: {}, skipped: {}, counts: {}, errors: [] };
  const skip = (why) => { out.skipped[why] = (out.skipped[why] || 0) + 1; };
  // Which CleverFox models Pirate Face has: from its sitemaps, once a day.
  if (!out.index_at || (now - new Date(out.index_at)) / 3600000 >= RULES.indexHours) {
    try {
      const maps = parseIndex(await getText(`${SITE}/sitemap-index.xml`)); let repos = 0; const have = new Set();
      for (const u of maps) { for (const id of parseSitemap(await getText(u))) { repos++; if (listings.has(id.toLowerCase())) have.add(id); } await sleep(RULES.delayMs); }
      if (repos) { out.listed = [...have]; out.index_at = now.toISOString(); out.counts.repos = repos; }
    } catch (e) { out.errors.push(`sitemaps: ${e.message} (kept the last list)`); }
  }
  let pages = 0; let busy = false;
  for (const repo of out.listed) {
    const r = listings.get(repo.toLowerCase()); const why = eligible(r);
    if (why) { skip(why); continue; }
    const before = prev.models?.[r.id];
    if (before && (now - new Date(before.checked_at)) / 86400000 < RULES.recheckDays) { out.models[r.id] = before; continue; }
    if (busy || pages >= RULES.pagesPerRun) { if (before) out.models[r.id] = before; skip('waiting for its check (next run)'); continue; }
    pages++;
    try {
      const p = parsePage(await getText(`${SITE}/${repo}`));
      if (!p) { busy = true; if (before) out.models[r.id] = before; skip('waiting for its check (next run)'); out.errors.push('the site answered with empty pages; stopped reading until the next run'); continue; }
      out.models[r.id] = { repo, url: `${SITE}/${repo}`, ...p, checked_at: now.toISOString() };
    }
    catch (e) { if (before) out.models[r.id] = before; skip('page failed (kept the last result)'); }
    await sleep(RULES.delayMs);
  }
  const vals = Object.values(out.models);
  Object.assign(out.counts, { listed: out.listed.length, checked_this_run: pages, with_magnet: vals.filter((v) => v.status === 'magnet').length });
  return out;
}
function listingsByHf() {
  const read = (p) => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : []);
  const map = new Map();
  for (const r of [...read(join(root, 'data', 'imported', 'models.json')), ...read(join(root, 'data', 'seed', 'models.json'))]) for (const d of r.distributions || []) if (d.source === 'huggingface' && d.native_id) map.set(String(d.native_id).toLowerCase(), r);
  return map;
}
async function main() {
  const prev = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {};
  const getText = async (url) => {
    for (let i = 0; i < 3; i++) {
      const res = await fetch(url, { headers: { 'User-Agent': 'CleverFox catalog (cleverfox model directory)' } });
      if (res.status === 429 || res.status >= 500) { await new Promise((r) => setTimeout(r, 3000 * 2 ** i)); continue; }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return res.text();
    }
    throw new Error('too many retries');
  };
  const out = await run({ listings: listingsByHf(), prev, getText, sleep: (ms) => new Promise((r) => setTimeout(r, ms)) });
  writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
  console.log(`Pirate Face: ${out.counts.listed} CleverFox models there${out.counts.repos ? ` (of ${out.counts.repos} repos)` : ''}, ${out.counts.with_magnet} open-licence ones with a magnet, ${out.counts.checked_this_run} pages read this run; skipped: ${Object.entries(out.skipped).map(([k, n]) => `${n} ${k}`).join('; ') || 'none'}${out.errors.length ? `; problems: ${out.errors.join('; ')}` : ''}`);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) main();
