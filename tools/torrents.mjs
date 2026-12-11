// Official torrents (decision 99): reads each maker's own page listed in data/official-torrents.json and keeps the
// magnet links found there, into data/imported/torrents.json. Only those pages count; no torrent index or search is
// ever read. A page that fails keeps the last magnets (marked with when it last answered). A magnet seen for the
// first time is dated, so the site can show it as new (that's how updates arrive).
// Usage: node tools/torrents.mjs
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(root, 'data', 'imported', 'torrents.json');
// A magnet with a BitTorrent info hash (40 hex or 32 base32 characters), up to the first space, quote or bracket.
const MAGNET = /magnet:\?xt=urn:btih:([0-9a-fA-F]{40}|[A-Z2-7]{32})[^\s"'<>`)\]]*/g;
export function magnetsIn(text) {
  const out = new Map();
  for (const m of String(text || '').matchAll(MAGNET)) {
    const hash = m[1].toLowerCase(); if (out.has(hash)) continue;
    const dn = (() => { try { return new URLSearchParams(m[0].slice('magnet:?'.length)).get('dn') || null; } catch { return null; } })();
    out.set(hash, { magnet: m[0], btih: hash, name: dn });
  }
  return [...out.values()];
}
// Merge a page's magnets with what was kept before: first_seen stays, new ones get today.
export function merge(prev = [], found = [], now) {
  return found.map((t) => ({ ...t, first_seen: prev.find((p) => p.btih === t.btih)?.first_seen || now }));
}
export async function run({ watch = [], prev = {}, fetchImpl = fetch, now = new Date().toISOString() } = {}) {
  const out = { checked_at: now, models: {}, pages: {} };
  for (const w of watch) {
    const before = prev.models?.[w.model] || [];
    try {
      const res = await fetchImpl(w.url, { headers: { 'User-Agent': 'CleverFox catalog (official torrents)' } });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const found = magnetsIn(await res.text()).map((t) => ({ ...t, page: w.page || w.url, maker: w.maker, checked_at: now }));
      out.models[w.model] = merge(before, found, now);
      out.pages[w.url] = { ok: true, at: now, found: found.length };
    } catch (e) {
      out.models[w.model] = before; // keep what we had
      out.pages[w.url] = { ok: false, at: prev.pages?.[w.url]?.at || null, error: String(e.message || e).slice(0, 120) };
    }
  }
  return out;
}
async function main() {
  const cfg = JSON.parse(readFileSync(join(root, 'data', 'official-torrents.json'), 'utf8'));
  const prev = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {};
  const out = await run({ watch: cfg.watch || [], prev });
  mkdirSync(dirname(OUT), { recursive: true });
  writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
  const n = Object.values(out.models).flat().length; const bad = Object.values(out.pages).filter((p) => !p.ok).length;
  console.log(`Official torrents: ${n} magnet link(s) from ${Object.keys(out.pages).length} official page(s)${bad ? `, ${bad} page(s) failed (kept the last ones)` : ''}`);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) main();
