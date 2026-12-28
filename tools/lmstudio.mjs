// LM Studio (decision 130): the models LM Studio's own catalog offers (lmstudio.ai/models), every scan.
// lmstudio.ai's robots.txt allows programs; its sitemap (hub-sitemap.xml) lists each model family with the date it
// last changed, so only new or changed pages are read. A family page lists its versions (publisher/name), downloads,
// the memory the smallest needs, capabilities and licence; a version page names the files it uses on Hugging Face
// (lmstudio-community copies), whose model cards state the original model (base_model).
// Results go to data/imported/lmstudio.json: the build attaches "Open in LM Studio" and `lms get` to the listings
// they match, tools/import.mjs adds originals CleverFox doesn't list yet (25 a run), and New this week shows
// families new to LM Studio. A failed source keeps the last results.
// Usage: node tools/lmstudio.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(root, 'data', 'imported', 'lmstudio.json');
export const SITE = 'https://lmstudio.ai';
const UA = { 'User-Agent': 'CleverFox/1.0 (+https://cleverfox.sala.company/; catalog of AI models)' };
export const RULES = { maxFamilyPages: 80, maxVersionPages: 150, maxHfLookups: 150, delayMs: 400, candidatesPerRun: 25 };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const lc = (s) => String(s || '').toLowerCase();

const decode = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&nbsp;/g, ' ');
// The page's visible text as lines (scripts and styles dropped).
export function textLines(html) {
  const t = decode(String(html).replace(/<script[\s\S]*?<\/script>|<style[\s\S]*?<\/style>/gi, '').replace(/<[^>]+>/g, '\n'));
  return t.split('\n').map((l) => l.trim()).filter(Boolean);
}
const after = (L, label, n = 1) => { const i = L.indexOf(label); return i >= 0 ? L.slice(i + 1, i + 1 + n) : []; };
export function parseCount(s) {
  const m = String(s || '').trim().match(/^([\d.,]+)\s*([KMB])?$/i); if (!m) return null;
  const n = parseFloat(m[1].replace(/,/g, '')); return Math.round(n * ({ k: 1e3, m: 1e6, b: 1e9 }[lc(m[2])] || 1));
}

// hub-sitemap.xml -> [{slug, url, lastmod}] for model families (/models/<slug>).
export function parseSitemap(xml) {
  const out = [];
  for (const m of String(xml).matchAll(/<url>\s*<loc>([^<]+)<\/loc>(?:\s*<lastmod>([^<]+)<\/lastmod>)?/g)) {
    const u = m[1].trim(); const p = u.match(/^https:\/\/lmstudio\.ai\/models\/([a-z0-9][a-z0-9._-]*)\/?$/i);
    if (p) out.push({ slug: p[1], url: u, lastmod: m[2] || null });
  }
  return out;
}

// A family page: versions, downloads, smallest memory, capabilities, formats, licence sentence, description.
export function parseFamily(html, slug) {
  const s = String(html); const L = textLines(s);
  const versions = [...new Set([...s.matchAll(/href="\/models\/([a-z0-9][\w.-]*\/[\w.-]+)"/gi)].map((m) => m[1]))];
  const di = L.indexOf('Downloads');
  const downloads = di > 0 ? parseCount(L[di - 1]) : null;
  const need = L.indexOf('you need at least'); const minMem = need >= 0 ? parseFloat(L[need + 1]) : null;
  const ci = L.indexOf('Capabilities'); const capText = ci >= 0 ? L.slice(ci + 1, ci + 4).join(' ') : '';
  const caps = [];
  if (/tool use/i.test(capText)) caps.push('tool_use');
  if (/reasoning/i.test(capText)) caps.push('reasoning');
  if (/vision|image input/i.test(capText)) caps.push('vision');
  const formats = ['gguf', 'mlx'].filter((f) => new RegExp(`\\b${f}\\b`, 'i').test((capText.match(/available in ([^.]+)/i) || [])[1] || ''));
  const li = L.lastIndexOf('License'); const license = li >= 0 && L[li + 1] && !/^(👾|Element Labs)/.test(L[li + 1]) ? L[li + 1].slice(0, 300) : null;
  const desc = (s.match(/<meta name="description" content="([^"]*)"/) || [])[1];
  return { slug, versions, downloads, min_memory_gb: Number.isFinite(minMem) ? minMem : null, capabilities: caps, formats, license_text: license, description: desc ? decode(desc).slice(0, 400) : null };
}

// A version page: memory, capabilities, model type, size tag, last update, and the Hugging Face files it uses.
export function parseVersion(html, id) {
  const s = String(html); const L = textLines(s);
  const mi = L.indexOf('Minimum system memory'); const mem = mi >= 0 ? parseFloat(L[mi + 1]) : null;
  const ci = L.indexOf('Capabilities'); const caps = [];
  if (ci >= 0) for (const l of L.slice(ci + 1, mi > ci ? mi : ci + 6)) {
    if (/tool use/i.test(l)) caps.push('tool_use'); if (/reasoning/i.test(l)) caps.push('reasoning'); if (/vision|image input/i.test(l)) caps.push('vision');
  }
  const ti = L.indexOf('Model type'); const type = ti >= 0 ? L[ti + 1] : null;
  const gi = L.indexOf('Tags'); const tags = gi >= 0 ? L.slice(gi + 1, gi + 6).filter((t) => /^[\w.-]{1,24}$/.test(t) && !/^(Report|Last)$/.test(t)) : [];
  const ui = L.findIndex((l) => /^Updated on /.test(l)); const updated = ui >= 0 ? new Date(L[ui].replace(/^Updated on /, '') + ' UTC') : null;
  const di = L.indexOf('Downloads'); const downloads = di > 0 ? parseCount(L[di - 1]) : null;
  const sources = [...new Set([...s.matchAll(/https:\/\/huggingface\.co\/([\w.-]+\/[\w.-]+)/g)].map((m) => m[1]).filter((x) => !/^(datasets|spaces|docs|blog|papers|collections)\//.test(x)))];
  return {
    id, url: `${SITE}/models/${id}`, model_type: type, min_memory_gb: Number.isFinite(mem) ? mem : null, capabilities: [...new Set(caps)],
    size: tags.find((t) => /^\d+(\.\d+)?[BM]$/i.test(t)) || null, downloads,
    updated_at: updated && !isNaN(updated) ? updated.toISOString().slice(0, 10) : null, sources,
  };
}

// The original model behind a copy: base_model in its Hugging Face model card (first one, not another copy).
export const baseModelsOf = (card) => { const b = card?.base_model; return (Array.isArray(b) ? b : b ? [b] : []).filter((x) => typeof x === 'string' && /^[\w.-]+\/[\w.-]+$/.test(x)); };

// The Hugging Face ids a version stands for: its originals first, then its own files.
export const hfIdsOfVersion = (v) => [...(v.base_models || []), ...(v.sources || [])];
// Listings it matches: by Hugging Face id (lowercase) of any original or file. byHf: Map(lower id -> listing).
export function matchVersion(v, byHf) {
  for (const id of hfIdsOfVersion(v)) { const r = byHf.get(lc(id)); if (r) return r; }
  return null;
}
export const lmsCommand = (id) => `lms get ${id}`;

async function get(url, { json = false, tries = 3 } = {}) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, { headers: UA, signal: AbortSignal.timeout(30000) });
      if (res.status === 429 || res.status >= 500) { await sleep(2000 * 2 ** i); continue; }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return json ? res.json() : res.text();
    } catch (e) { if (i === tries - 1) throw e; await sleep(1500 * 2 ** i); }
  }
  throw new Error('gave up');
}

async function main() {
  const prev = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {};
  const families = prev.families || {}; const versions = prev.versions || {}; const errors = [];
  let fams;
  try { fams = parseSitemap(await get(`${SITE}/hub-sitemap.xml`)); if (!fams.length) throw new Error('no models in the sitemap'); }
  catch (e) { console.log(`LM Studio: sitemap failed (${e.message}); kept the last results.`); if (existsSync(OUT)) { prev.error = { message: e.message, at: new Date().toISOString() }; writeFileSync(OUT, JSON.stringify(prev, null, 1) + '\n'); } return; }
  const now = new Date().toISOString();
  // Families new or changed since they were read.
  const due = fams.filter((f) => !families[f.slug] || (f.lastmod && f.lastmod !== families[f.slug].lastmod)).slice(0, RULES.maxFamilyPages);
  for (const f of due) {
    try {
      const p = parseFamily(await get(f.url), f.slug);
      families[f.slug] = { ...p, url: f.url, lastmod: f.lastmod, first_seen: families[f.slug]?.first_seen || (prev.checked_at ? now : 'baseline'), read_at: now };
    } catch (e) { errors.push(`${f.url}: ${e.message}`); }
    await sleep(RULES.delayMs);
  }
  for (const f of fams) if (families[f.slug]) families[f.slug].in_sitemap = true;
  for (const [slug, f] of Object.entries(families)) if (!fams.some((x) => x.slug === slug)) f.in_sitemap = false;
  // Versions not read yet, or whose family changed.
  const changed = new Set(due.map((f) => f.slug)); let vRead = 0;
  for (const [slug, f] of Object.entries(families)) for (const id of f.versions || []) {
    if (vRead >= RULES.maxVersionPages) break;
    if (versions[id] && !changed.has(slug)) continue;
    try { versions[id] = { ...versions[id], ...parseVersion(await get(`${SITE}/models/${id}`), id), family: slug, read_at: now }; vRead++; }
    catch (e) { errors.push(`${id}: ${e.message}`); }
    await sleep(RULES.delayMs);
  }
  // Originals from the Hugging Face model cards of the files (once per version).
  let hfRead = 0;
  for (const v of Object.values(versions)) {
    if (v.base_models || hfRead >= RULES.maxHfLookups || !v.sources?.length) continue;
    const bases = new Set();
    for (const src of v.sources.slice(0, 2)) {
      try { const m = await get(`https://huggingface.co/api/models/${src}?expand[]=cardData`, { json: true }); for (const b of baseModelsOf(m.cardData)) bases.add(b); hfRead++; }
      catch (e) { if (!/HTTP 404/.test(e.message)) errors.push(`huggingface ${src}: ${e.message}`); }
      await sleep(200);
    }
    // A base that is itself a copy by a quantizer is followed one more step.
    v.base_models = [...bases].filter((b) => !/^(lmstudio-community|mlx-community|bartowski|unsloth)\//i.test(b) || bases.size === 1);
  }
  // Import candidates: originals CleverFox doesn't list (from data/imported/models.json and seeds).
  const have = new Set();
  for (const f of ['models.json']) { const p = join(root, 'data', 'imported', f); if (existsSync(p)) for (const r of JSON.parse(readFileSync(p, 'utf8')).records || []) for (const d of r.distributions || []) if (d.source === 'huggingface') have.add(lc(d.native_id)); }
  const candidates = [];
  for (const v of Object.values(versions)) {
    if (v.model_type && !/language|vision|embedding|image/i.test(v.model_type)) continue;
    for (const b of v.base_models || []) if (!have.has(lc(b)) && !candidates.some((c) => lc(c.repo_id) === lc(b)) && !/^(lmstudio-community|mlx-community)\//i.test(b))
      candidates.push({ repo_id: b, upstream_url: `https://huggingface.co/${b}`, lmstudio_url: v.url, lmstudio_id: v.id, updated_at: v.updated_at });
  }
  candidates.sort((a, b) => String(b.updated_at || '').localeCompare(String(a.updated_at || '')));
  const out = {
    checked_at: now, source: `${SITE}/models`,
    counts: { families: Object.values(families).filter((f) => f.in_sitemap !== false).length, versions: Object.keys(versions).length, families_read_this_run: due.length, versions_read_this_run: vRead, candidates: candidates.length },
    errors: errors.slice(0, 20), families, versions, candidates,
  };
  writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
  console.log(`LM Studio: ${out.counts.families} model families, ${out.counts.versions} versions (${due.length} families and ${vRead} versions read this run), ${candidates.length} originals not in CleverFox${errors.length ? `; ${errors.length} errors, first: ${errors[0]}` : ''}`);
}
if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) main().catch((e) => { console.error(e); process.exit(1); });
