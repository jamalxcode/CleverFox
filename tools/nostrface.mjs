// NostrFace (decision 109): an open index of torrent archives of Hugging Face models and datasets, published as signed
// Nostr kind:2003 events (nostrface.co, MIT-licensed code, robots.txt allows all, a documented catalog API). Most of its
// torrents are OpenFace's (the same info hashes); it adds datasets, Pirate Face archives and a few of its own.
// Used like OpenFace (decision 100): a torrent is shown on a CleverFox model or dataset only when CleverFox has checked
// it itself: an open licence (both on the listing and in the archive), not gated, the event's id matching its content,
// and every file the same as the maker's original on Hugging Face at the archive's revision (SHA-256 for large files,
// size for small ones). A torrent OpenFace already has, checked, isn't fetched again. Open-licence models and datasets
// CleverFox lacks become import candidates (as in decision 101). Results go to data/imported/nostrface.json; a failed
// fetch keeps the last results. Usage: node tools/nostrface.mjs [--max 60]
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { compareFiles, OPEN } from './mirrors.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(root, 'data', 'imported', 'nostrface.json');
export const SOURCE = { name: 'NostrFace', catalog: 'https://nostrface.co/api/catalog.json', site: 'https://nostrface.co/' };
export const RULES = { recheckDays: 7, maxChecksPerRun: 100, candidates: 2000 };
const HF = 'https://huggingface.co';
const HF_HEADERS = process.env.HF_TOKEN ? { Authorization: `Bearer ${process.env.HF_TOKEN}` } : {};
const lic = (v) => String(v || '').toLowerCase().trim();

// NIP-01: an event's id is the SHA-256 of [0, pubkey, created_at, kind, tags, content]. A mismatch means the record
// was changed after it was made, so it isn't used. (The Schnorr signature isn't checked: Node has no BIP-340.)
export const idMatches = (e) => createHash('sha256').update(JSON.stringify([0, e.pubkey, e.created_at, e.kind, e.tags, e.content])).digest('hex') === e.id;

// One kind:2003 event as a manifest. File sizes come from "file" tags, SHA-256 digests from "sha256" tags (a "file"
// tag's last field is the BitTorrent v2 piece root, which equals the SHA-256 only for small files).
export function manifest(e) {
  const tags = e.tags || []; const one = (k) => tags.find((t) => t[0] === k)?.[1] ?? null; const all = (k) => tags.filter((t) => t[0] === k);
  const repo = one('d'); const btih = String(one('x') || '').toLowerCase();
  if (!repo || !/^[0-9a-f]{40}$/.test(btih)) return null;
  const sha = new Map(all('sha256').map((t) => [t[1], t[2]]));
  const files = all('file').map((t) => ({ path: t[1], size_bytes: Number(t[2]), sha256: sha.get(t[1]) || null }));
  const btmh = (one('i') || '').startsWith('btmh:') ? one('i').slice(5) : null;
  const trackers = all('tracker').map((t) => t[1]).filter((u) => /^(udp|https?):\/\//.test(u));
  const seeds = all('webseed').map((t) => t[1]).filter((u) => u.startsWith(`${HF}/`)); // only the maker's own files as web seeds
  const magnet = `magnet:?xt=urn:btih:${btih}${btmh ? `&xt=urn:btmh:${btmh}` : ''}&dn=${encodeURIComponent(one('title') || repo)}${trackers.map((u) => `&tr=${encodeURIComponent(u)}`).join('')}${seeds.map((u) => `&ws=${encodeURIComponent(u)}`).join('')}`;
  return { repo_id: repo, repo_type: one('type') === 'dataset' ? 'dataset' : 'model', license: one('license'), revision: one('revision'), files, infohash_v1: btih, infohash_v2: btmh ? btmh.replace(/^1220/, '') : null,
    magnet, total_size_bytes: Number(one('size')) || files.reduce((n, f) => n + (f.size_bytes || 0), 0), seeders: Number(one('seeders')) || 0, created_at: e.created_at ? new Date(e.created_at * 1000).toISOString() : null,
    page: `${SOURCE.site}model/${btih}`, event_id: e.id, pubkey: e.pubkey, pickle: files.some((f) => /\.(bin|pt|pth|ckpt|pkl)$/i.test(f.path)), id_ok: idMatches(e) };
}
// Tracker counts (kind:2005 health events) are newer than the counts in the archive event.
function seedersFrom(health = []) {
  const m = new Map();
  for (const h of health) { const x = h.tags?.find((t) => t[0] === 'x')?.[1]; const s = Number(h.tags?.find((t) => t[0] === 'seeders')?.[1]); if (x && Number.isFinite(s)) m.set(x, Math.max(m.get(x) || 0, s)); }
  return m;
}
export function eligible(m, listing) {
  if (!m.id_ok) return 'record changed after it was signed';
  if (!listing) return 'not in CleverFox';
  if (!OPEN.has(lic(m.license))) return `licence "${m.license}" is not an open licence`;
  if (listing.license?.value && !OPEN.has(lic(listing.license.value))) return `listing licence "${listing.license.value}" is not an open licence`;
  if (listing.availability?.value === 'gated' || (listing.gate && listing.gate !== 'none') || (listing.distributions || []).some((d) => d.availability === 'gated')) return 'gated by its maker';
  return null;
}
const key = (type, repo) => `${type}:${String(repo).toLowerCase()}`;
export async function run({ catalog, listings, prev = {}, openface = {}, fetchTree, now = new Date(), max = RULES.maxChecksPerRun }) {
  const health = seedersFrom(catalog.health);
  const all = (catalog.models || []).filter((e) => e.kind === 2003).map(manifest).filter(Boolean);
  const out = { checked_at: now.toISOString(), source: SOURCE, listings: {}, skipped: {}, candidates: [], counts: { archives: all.length, models: all.filter((m) => m.repo_type === 'model').length, datasets: all.filter((m) => m.repo_type === 'dataset').length } };
  const skip = (why) => { out.skipped[why] = (out.skipped[why] || 0) + 1; };
  const ofChecked = new Map(Object.values(openface.models || {}).filter((m) => m.check?.ok).map((m) => [`${m.infohash_v1}|${m.revision}`, m]));
  // Per repo, the archive with the most seeders (several archives of one repo exist).
  const best = new Map();
  for (const m of all) { m.seeders = Math.max(m.seeders, health.get(m.infohash_v1) || 0); const k = key(m.repo_type, m.repo_id); if (!best.has(k) || best.get(k).seeders < m.seeders) best.set(k, m); }
  out.candidates = [...best.values()].filter((m) => m.id_ok && !listings.has(key(m.repo_type, m.repo_id)) && OPEN.has(lic(m.license)))
    .sort((a, b) => b.seeders - a.seeders).slice(0, RULES.candidates)
    .map((m) => ({ repo_id: m.repo_id, type: m.repo_type, upstream_url: `${HF}/${m.repo_type === 'dataset' ? 'datasets/' : ''}${m.repo_id}`, license: m.license, archived_at: m.created_at }));
  let checks = 0, reused = 0;
  for (const m of best.values()) {
    const listing = listings.get(key(m.repo_type, m.repo_id));
    const why = eligible(m, listing); if (why) { skip(why); continue; }
    const before = prev.listings?.[listing.id];
    const fresh = before && before.revision === m.revision && before.infohash_v1 === m.infohash_v1 && (now - new Date(before.verified_at || 0)) / 86400000 < RULES.recheckDays;
    const of = ofChecked.get(`${m.infohash_v1}|${m.revision}`); // the same torrent, already checked against Hugging Face for OpenFace
    let verdict = fresh ? before.check : of ? of.check : null; if (of && !fresh) reused++;
    if (!verdict) {
      if (checks >= max) { if (before) out.listings[listing.id] = before; skip('waiting for its check (next run)'); continue; }
      checks++;
      try { verdict = compareFiles(m.files, await fetchTree(m.repo_type, m.repo_id, m.revision)); }
      catch { if (before) out.listings[listing.id] = before; skip('Hugging Face check failed (kept the last result)'); continue; }
    }
    if (!verdict.ok) { skip('files differ from the original'); continue; }
    out.listings[listing.id] = { repo_id: m.repo_id, type: m.repo_type, revision: m.revision, magnet: m.magnet, infohash_v1: m.infohash_v1, infohash_v2: m.infohash_v2, size_bytes: m.total_size_bytes,
      license: m.license, snapshot_at: m.created_at, seeders: m.seeders, page: m.page, event_id: m.event_id, pubkey: m.pubkey, pickle: m.pickle, also_openface: !!of,
      check: verdict, verified_at: fresh ? before.verified_at : now.toISOString() };
  }
  Object.assign(out.counts, { listed: Object.keys(out.listings).length, checked_this_run: checks, reused_openface_checks: reused, candidates: out.candidates.length });
  return out;
}
// CleverFox listings by Hugging Face id: models by their distributions, datasets by their Hugging Face page.
export function listingsByHf(models, datasets) {
  const map = new Map();
  for (const r of models) for (const d of r.distributions || []) if (d.source === 'huggingface' && d.native_id) map.set(key('model', d.native_id), r);
  for (const r of datasets) for (const u of [...(r.official_urls || []), r.availability?.source_url]) { const m = /^https:\/\/huggingface\.co\/datasets\/([^/?#]+\/[^/?#]+)/.exec(u || ''); if (m) map.set(key('dataset', m[1]), r); }
  return map;
}
async function main() {
  const maxArg = process.argv.indexOf('--max'); const max = maxArg > 0 ? +process.argv[maxArg + 1] : RULES.maxChecksPerRun;
  const read = (p) => (existsSync(p) ? JSON.parse(readFileSync(p, 'utf8')) : null);
  const prev = read(OUT) || {};
  let catalog;
  try { const res = await fetch(SOURCE.catalog, { headers: { 'User-Agent': 'CleverFox catalog (mirror check)' } }); if (!res.ok) throw new Error(`HTTP ${res.status}`); catalog = await res.json(); if (!Array.isArray(catalog.models)) throw new Error('no archives in the catalog'); }
  catch (e) { console.warn(`NostrFace: catalog failed (${e.message}); keeping the last results`); if (existsSync(OUT)) { prev.error = { at: new Date().toISOString(), message: String(e.message) }; writeFileSync(OUT, JSON.stringify(prev, null, 1) + '\n'); } return; }
  const dir = join(root, 'data');
  const listings = listingsByHf([...(read(join(dir, 'imported', 'models.json')) || []), ...(read(join(dir, 'seed', 'models.json')) || [])], [...(read(join(dir, 'imported', 'datasets.json')) || []), ...(read(join(dir, 'seed', 'datasets.json')) || [])]);
  const fetchTree = async (type, id, rev) => { const r = await fetch(`${HF}/api/${type}s/${id}/tree/${rev}?recursive=true`, { headers: HF_HEADERS }); if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); };
  const out = await run({ catalog, listings, prev, openface: read(join(dir, 'imported', 'mirrors.json')) || {}, fetchTree, max });
  writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
  console.log(`NostrFace: ${out.counts.archives} archives (${out.counts.models} models, ${out.counts.datasets} datasets); ${out.counts.listed} verified on CleverFox listings (${out.counts.reused_openface_checks} via OpenFace's check, ${out.counts.checked_this_run} checked this run); ${out.counts.candidates} open-licence ones to add; skipped: ${Object.entries(out.skipped).map(([k, n]) => `${n} ${k}`).join('; ') || 'none'}`);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) main();
