// ModelScope (decision 105): Alibaba's model hub (modelscope.cn for mainland China, modelscope.ai elsewhere), where
// Chinese open-weight makers (Qwen, DeepSeek, GLM, MiniMax…) often publish first. Read through its public OpenAPI
// (no sign-up; ModelScope's llms.txt asks programs to use it instead of the web pages), every scan:
// the 1,000 most downloaded models and the 50 newest from each account in data/modelscope-watch.json.
// Results go to data/imported/modelscope.json. The build attaches a ModelScope download to listings it matches;
// tools/import.mjs adds models CleverFox doesn't list yet (from Hugging Face when they're there too).
// A failed source keeps the last results.
// Usage: node tools/modelscope.mjs
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(root, 'data', 'imported', 'modelscope.json');
export const API = 'https://modelscope.cn/openapi/v1';
export const RULES = { topPages: 20, pageSize: 50, perOwner: 50, newPerRun: 25, retryDays: 30, delayMs: 250, newDays: 21, minDownloadsNew: 100, minDownloads: 1000 };
export const WATCH = existsSync(join(root, 'data', 'modelscope-watch.json')) ? JSON.parse(readFileSync(join(root, 'data', 'modelscope-watch.json'), 'utf8')).owners : [];

// ModelScope's task names -> CleverFox's (Hugging Face's). Tasks not listed here don't make a listing.
export const TASK_MAP = {
  'text-generation': 'text-generation', chat: 'text-generation', chatbot: 'text-generation', 'image-text-to-text': 'image-text-to-text', 'visual-question-answering': 'image-text-to-text',
  'text-to-image-synthesis': 'text-to-image', 'text-to-image': 'text-to-image', 'auto-speech-recognition': 'automatic-speech-recognition', 'automatic-speech-recognition': 'automatic-speech-recognition',
  'text-to-speech': 'text-to-speech', 'sentence-embedding': 'sentence-similarity', 'sentence-similarity': 'sentence-similarity', 'feature-extraction': 'feature-extraction', 'multi-modal-embedding': 'feature-extraction',
  translation: 'translation', 'image-captioning': 'image-to-text', 'image-to-text': 'image-to-text', 'text-to-video-synthesis': 'text-to-video', 'text-to-video': 'text-to-video',
  'image-to-video': 'image-to-video', 'image-to-image': 'image-to-image', 'any-to-any': 'any-to-any', 'audio-text-to-text': 'audio-text-to-text', summarization: 'summarization', 'text-classification': 'text-classification',
};
export const mapTask = (tasks = []) => tasks.map((t) => TASK_MAP[t]).find(Boolean) || null;
// Quantized or converted copies (FP8, GGUF, AWQ…) are downloads of a model, not a model of their own.
// Training snapshots (step 1300000, midtrain, stage 2…) aren't models people use.
export const isCheckpointName = (name) => /(^|[-_.])(step_?\d+|midtrain|pretrain|stage_?\d+|checkpoint|ckpt|archpreview|iter_?\d+)([-_.]|$)/i.test(String(name));
export const isCopyName = (name) => /(^|[-_.])(fp8|fp4|mxfp8|mxfp4|nvfp4|int4|int8|w4a16|w8a8|w4a8|awq|gptq|gguf|bnb|4bit|8bit|mlx|exl2|q4_k_m|q8_0)([-_.]|$)/i.test(String(name));
export function normLicense(v) {
  const s = String(v || '').trim();
  if (!s) return 'unknown';
  if (/^apache(?: license)?[ -]?(?:version )?2\.0$/i.test(s)) return 'apache-2.0';
  if (/^mit(?: license)?$/i.test(s)) return 'mit';
  if (/^bsd[- ]3/i.test(s)) return 'bsd-3-clause';
  if (/^cc[- ]by[- ]4\.0$/i.test(s)) return 'cc-by-4.0';
  if (/^cc[- ]by[- ]nc[- ]4\.0$/i.test(s)) return 'cc-by-nc-4.0';
  return s.toLowerCase().replace(/\s+license$/, '').replace(/\s+/g, '-');
}
const formatsOf = (tags = []) => [...new Set(tags.filter((t) => t.startsWith('library:')).map((t) => t.slice(8).toLowerCase()).map((f) => (f === 'transformers' || f === 'pytorch' ? 'safetensors' : f)).filter((f) => ['gguf', 'mlx', 'onnx', 'safetensors'].includes(f)))];
export function normalize(m, watchOwner = null) {
  const [owner, ...rest] = String(m.id).split('/');
  return {
    id: m.id, owner, name: rest.join('/'), display_name: m.display_name || null, description: m.description || null,
    downloads: m.downloads ?? null, likes: m.likes ?? null, license: normLicense(m.license), task: mapTask(m.tasks), tasks_ms: m.tasks || [],
    params: m.params || null, file_size: m.file_size || null, gated: !!m.gated, private: !!m.private, formats: formatsOf(m.tags),
    created_at: m.created_at || null, last_modified: m.last_modified || null, watched: !!watchOwner,
  };
}
// The page people open: modelscope.cn in mainland China, modelscope.ai elsewhere (ModelScope's own advice).
export const msUrl = (id, country) => `https://www.modelscope.${country === 'CN' ? 'cn' : 'ai'}/models/${id}`;

const lc = (s) => String(s || '').toLowerCase();
const nm = (s) => lc(s).replace(/[^a-z0-9]/g, '');
// Listings by Hugging Face id (lowercase), and the Hugging Face ids a ModelScope model could be: its own id, then the
// same name under the maker's Hugging Face account names.
export function hfIdsFor(m, watch = WATCH) {
  const w = watch.find((o) => lc(o.owner) === lc(m.owner));
  return [...new Set([m.id, ...(w?.aliases || []).map((a) => `${a}/${m.name}`)])];
}
export function matchListing(m, byHf, watch = WATCH) {
  for (const id of hfIdsFor(m, watch)) { const r = byHf.get(lc(id)); if (r) return r; }
  return null;
}
// Models CleverFox doesn't list yet, for tools/import.mjs: a supported task, not a copy, not a copy uploader's,
// not a training snapshot, not gated or private, not tried in the last 30 days, and some use: 100+ downloads when
// published in the last 3 weeks, 1,000+ otherwise. Newest from watched makers first, then the most downloaded.
export function candidates(models, byHf, { watch = WATCH, tried = {}, now = Date.now(), n = RULES.newPerRun } = {}) {
  const copies = new Set(watch.filter((o) => o.copies).map((o) => lc(o.owner)));
  const used = (m) => (m.downloads || 0) >= ((now - new Date(m.created_at || 0)) / 86400000 <= RULES.newDays ? RULES.minDownloadsNew : RULES.minDownloads);
  const ok = models.filter((m) => m.task && !m.gated && !m.private && !isCopyName(m.name) && !isCheckpointName(m.name) && used(m) && !copies.has(lc(m.owner)) && !matchListing(m, byHf, watch)
    && (!tried[m.id] || (now - new Date(tried[m.id])) / 86400000 > RULES.retryDays));
  const watched = ok.filter((m) => m.watched).sort((a, b) => String(b.created_at).localeCompare(String(a.created_at)));
  const popular = ok.filter((m) => !m.watched).sort((a, b) => (b.downloads || 0) - (a.downloads || 0));
  return [...watched, ...popular].slice(0, n);
}

export async function collect({ getJson, watch = WATCH, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) }) {
  const all = new Map(); const owners = {}; let top = 0; const errors = [];
  for (let p = 1; p <= RULES.topPages; p++) {
    try { const j = await getJson(`${API}/models?sort=downloads&page_size=${RULES.pageSize}&page_number=${p}`); for (const m of j.models || []) if (!all.has(m.id)) { all.set(m.id, normalize(m)); top++; } }
    catch (e) { errors.push(`most downloaded, page ${p}: ${e.message}`); break; }
    await sleep(RULES.delayMs);
  }
  for (const o of watch) {
    try {
      const j = await getJson(`${API}/models?owner=${encodeURIComponent(o.owner)}&sort=last_modified&page_size=${RULES.perOwner}`);
      owners[o.owner] = j.total_count ?? (j.models || []).length;
      for (const m of j.models || []) all.set(m.id, normalize(m, o.owner));
    } catch (e) { owners[o.owner] = `failed: ${e.message}`; errors.push(`${o.owner}: ${e.message}`); }
    await sleep(RULES.delayMs);
  }
  return { models: [...all.values()], owners, top, errors };
}

async function main() {
  const prev = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : null;
  const getJson = async (url) => {
    for (let i = 0; i < 4; i++) {
      const res = await fetch(url, { headers: { 'User-Agent': 'CleverFox catalog (cleverfox model directory)', Accept: 'application/json' } });
      if (res.status === 429 || res.status >= 500) { await new Promise((r) => setTimeout(r, 2000 * 2 ** i)); continue; }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const j = await res.json(); if (!j.success) throw new Error(j.message || 'not successful'); return j.data;
    }
    throw new Error('too many retries');
  };
  let got;
  try { got = await collect({ getJson }); } catch (e) { got = { models: [], owners: {}, top: 0, errors: [e.message] }; }
  // Never shrink: a run that read less than half of the last one keeps the last results.
  if (prev && got.models.length < (prev.models?.length || 0) / 2) {
    prev.error = { at: new Date().toISOString(), message: `read only ${got.models.length} models (${got.errors.slice(0, 3).join('; ') || 'no error'}); kept the last results` };
    writeFileSync(OUT, JSON.stringify(prev, null, 1) + '\n'); console.warn(`ModelScope: ${prev.error.message}`); return;
  }
  const out = { checked_at: new Date().toISOString(), source: { name: 'ModelScope', api: API, site: 'https://www.modelscope.ai/' }, counts: { models: got.models.length, most_downloaded: got.top, watched: got.models.filter((m) => m.watched).length }, owners: got.owners, errors: got.errors, models: got.models };
  writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
  console.log(`ModelScope: ${out.counts.models} models (${out.counts.most_downloaded} most downloaded, ${out.counts.watched} from ${Object.keys(got.owners).length} watched makers)${got.errors.length ? `; problems: ${got.errors.join('; ')}` : ''}`);
}
if (process.argv[1] === fileURLToPath(import.meta.url)) main();
