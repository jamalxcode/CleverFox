// Verified community mirrors (decision 100): torrent mirrors kept by OpenFace (openface.co), listed on a CleverFox model
// only when CleverFox has checked them itself: an open licence (both on the listing and on the mirror), not gated, and
// every file the same as the maker's original on Hugging Face at the mirror's revision (SHA-256 for large files,
// size for small ones). Anything else is skipped with its reason. Results go to data/imported/mirrors.json.
// A mirror stays checked until its revision changes (re-checked weekly); a failed source keeps the last results.
// Usage: node tools/mirrors.mjs [--max 60]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(root, 'data', 'imported', 'mirrors.json');
export const SOURCE = { name: 'OpenFace', catalog: 'https://openface.co/api/v1/snapshot/catalog.jsonl', site: 'https://openface.co/' };
export const OPEN = new Set(['apache-2.0', 'mit', 'bsd-2-clause', 'bsd-3-clause', 'cc0-1.0', 'cc-by-4.0', 'cc-by-sa-4.0', 'unlicense', 'isc', 'zlib']);
export const RULES = { recheckDays: 7, maxChecksPerRun: 150, candidates: 2000 }; // candidates: all of them, so models the import turns away (and that wait 30 days) never block the rest of the queue
const HF = 'https://huggingface.co';
const HF_HEADERS = process.env.HF_TOKEN ? { Authorization: `Bearer ${process.env.HF_TOKEN}` } : {};

export function parseCatalog(text) {
  return String(text || '').split('\n').filter((l) => l.trim()).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter((r) => r?.manifest?.repo_id && r.manifest.magnet_uri);
}
// The maker's files at a revision (Hugging Face tree) against the mirror's file list.
export function compareFiles(manifestFiles = [], hfTree = []) {
  const hf = new Map(hfTree.filter((f) => f.type === 'file').map((f) => [f.path, f]));
  const problems = []; let lfs = 0;
  for (const f of manifestFiles) {
    const h = hf.get(f.path);
    if (!h) { problems.push(`${f.path}: not in the original`); continue; }
    if (h.lfs) { lfs++; if (h.lfs.oid !== f.sha256 || h.size !== f.size_bytes) problems.push(`${f.path}: hash differs`); }
    else if (h.size !== f.size_bytes) problems.push(`${f.path}: size differs`);
  }
  for (const [p, h] of hf) if (h.lfs && !manifestFiles.some((f) => f.path === p)) problems.push(`${p}: missing from the mirror`);
  return { ok: problems.length === 0 && manifestFiles.length > 0, large_files_checked: lfs, files: manifestFiles.length, problems: problems.slice(0, 5) };
}
const lic = (v) => String(v || '').toLowerCase().trim();
export function eligible(entry, listing) {
  const m = entry.manifest;
  if (m.repo_type !== 'model') return 'not a model';
  if (!listing) return 'not in CleverFox';
  if (!OPEN.has(lic(m.license))) return `licence "${m.license}" is not an open licence`;
  if (listing.license?.value && !OPEN.has(lic(listing.license.value))) return `listing licence "${listing.license.value}" is not an open licence`;
  if (listing.availability?.value === 'gated' || (listing.distributions || []).some((d) => d.availability === 'gated')) return 'gated by its maker';
  return null;
}
export async function run({ catalogText, listings, prev = {}, fetchTree, now = new Date(), max = RULES.maxChecksPerRun }) {
  const entries = parseCatalog(catalogText);
  const out = { checked_at: now.toISOString(), source: SOURCE, models: {}, skipped: {}, candidates: [], counts: { mirror_entries: entries.length } };
  // Models OpenFace archives that CleverFox doesn't list yet, with an open licence: tools/import.mjs adds them from
  // Hugging Face (with its usual checks), and the next mirror check attaches their verified mirror (decision 101).
  out.candidates = entries.filter((e) => e.manifest.repo_type === 'model' && !listings.has(e.manifest.repo_id.toLowerCase()) && OPEN.has(lic(e.manifest.license)))
    .sort((a, b) => (b.seeder_count || 0) - (a.seeder_count || 0)).slice(0, RULES.candidates)
    .map((e) => ({ repo_id: e.manifest.repo_id, upstream_url: e.manifest.upstream_url, license: e.manifest.license, archived_at: e.manifest.created_at || null }));
  let checks = 0;
  for (const e of entries) {
    const m = e.manifest; const listing = listings.get(m.repo_id.toLowerCase());
    const why = eligible(e, listing);
    if (why) { out.skipped[why] = (out.skipped[why] || 0) + 1; continue; }
    const before = prev.models?.[listing.id];
    const fresh = before && before.revision === m.revision && (now - new Date(before.verified_at || 0)) / 86400000 < RULES.recheckDays;
    let verdict = fresh ? before.check : null;
    if (!verdict) {
      if (checks >= max) { if (before) out.models[listing.id] = before; out.skipped['waiting for its check (next run)'] = (out.skipped['waiting for its check (next run)'] || 0) + 1; continue; }
      checks++;
      try { verdict = compareFiles(m.files, await fetchTree(m.repo_id, m.revision)); }
      catch (err) { if (before) out.models[listing.id] = before; out.skipped['Hugging Face check failed (kept the last result)'] = (out.skipped['Hugging Face check failed (kept the last result)'] || 0) + 1; continue; }
    }
    if (!verdict.ok) { out.skipped['files differ from the original'] = (out.skipped['files differ from the original'] || 0) + 1; continue; }
    out.models[listing.id] = {
      repo_id: m.repo_id, revision: m.revision, magnet: m.magnet_uri, infohash_v1: m.infohash_v1, infohash_v2: m.infohash_v2, size_bytes: m.total_size_bytes,
      license: m.license, snapshot_at: m.created_at || null, seeders: Math.max(e.tracker_seeders ?? 0, e.seeder_count ?? 0, e.slice_health?.full_seeders ?? 0), health: e.health || null,
      pickle: !!m.security?.has_pickle_files, check: verdict, verified_at: fresh ? before.verified_at : now.toISOString(),
    };
  }
  out.counts.listed = Object.keys(out.models).length; out.counts.checked_this_run = checks; out.counts.candidates = out.candidates.length;
  return out;
}
function listingsByHf() {
  const read = (p) => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : []);
  const recs = [...read(join(root, 'data', 'imported', 'models.json')), ...read(join(root, 'data', 'seed', 'models.json'))];
  const map = new Map();
  for (const r of recs) for (const d of r.distributions || []) if (d.source === 'huggingface' && d.native_id) map.set(String(d.native_id).toLowerCase(), r);
  return map;
}
async function main() {
  const maxArg = process.argv.indexOf('--max'); const max = maxArg > 0 ? +process.argv[maxArg + 1] : RULES.maxChecksPerRun;
  const prev = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {};
  let catalogText;
  try { const res = await fetch(SOURCE.catalog, { headers: { 'User-Agent': 'CleverFox catalog (mirror check)' } }); if (!res.ok) throw new Error(`HTTP ${res.status}`); catalogText = await res.text(); }
  catch (e) { console.warn(`Mirrors: OpenFace catalog failed (${e.message}); keeping the last results`); if (existsSync(OUT)) { prev.error = { at: new Date().toISOString(), message: String(e.message) }; writeFileSync(OUT, JSON.stringify(prev, null, 1) + '\n'); } return; }
  const fetchTree = async (id, rev) => { const r = await fetch(`${HF}/api/models/${id}/tree/${rev}?recursive=true`, { headers: HF_HEADERS }); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); };
  const out = await run({ catalogText, listings: listingsByHf(), prev, fetchTree, max });
  writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
  console.log(`Mirrors (OpenFace): ${out.counts.listed} verified on CleverFox listings, ${out.counts.checked_this_run} checked this run, ${out.counts.candidates} open-licence models to add; skipped: ${Object.entries(out.skipped).map(([k, n]) => `${n} ${k}`).join('; ') || 'none'}`);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) main();
