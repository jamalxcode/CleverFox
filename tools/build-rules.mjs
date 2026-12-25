// Pure rules used by tools/build.mjs, kept apart so they can be tested offline (tools/test-review-build.mjs).
// ---- hardware estimates (spec section 12; rough, labeled as estimates) ----
// Memory to run a model locally ~ download size x 1.2 + 0.5 GB (weights plus working memory for an
// ordinary conversation length). Without a download size, from the parameter count: about 0.6 GB per
// billion parameters at 4-bit, 2 GB per billion at 16-bit. Never shown as a publisher's requirement.
export const HW = { overhead: 1.2, extraGb: 0.5, q4PerB: 0.6, f16PerB: 2.0 };
export const roundUp = (gb) => Math.max(1, Math.ceil(gb * 2) / 2);
// Recommended: the smallest standard memory size with ~25% headroom over the need (room for the
// operating system and longer conversations).
export const MEMORY_SIZES = [4, 8, 16, 24, 32, 48, 64, 96, 128, 192, 256, 384, 512, 768, 1024];
export const recommend = (need) => MEMORY_SIZES.find((m) => m >= need * 1.25) || Math.ceil(need * 1.25 / 256) * 256;
// The sizes a parameter claim names ("7B, 13B, 70B"). A mixture-of-experts count like "30B total, 2.4B active" is ONE
// size: every expert has to be in memory, so the total drives memory; the active count is not a size to download.
export function paramSizes(v) {
  if (!v || v === 'unknown') return [];
  return String(v).split(/,\s*/).map((x) => x.trim()).filter((x) => x && !/\bactiv(e|ated)\b|\bper token\b/i.test(x));
}
export function paramsInB(v) {
  return paramSizes(v).map((x) => { const m = x.match(/^([\d.]+)\s*([tbm])\b/i); return m ? +m[1] * { t: 1000, b: 1, m: 0.001 }[m[2].toLowerCase()] : null; }).filter((x) => x && x > 0);
}
// Withdrawn (decision 86): the listing is marked removed at its source or withdrawn, or every download is withdrawn.
// A withdrawn download never counts for memory estimates; withdrawn listings stay out of guides and picks.
export const liveDist = (d) => d.availability !== 'withdrawn';
export const isWithdrawn = (r) => r.listing_status?.value === 'removed_at_source' || r.availability?.value === 'withdrawn' || (!!(r.distributions || []).length && !r.distributions.some(liveDist));
export function hardware(r) {
  if (r.type !== 'model' || isWithdrawn(r)) return null;
  const local = (r.distributions || []).filter((d) => d.file_size_bytes && liveDist(d));
  let options = local.map((d) => ({ label: d.native_id?.split(':')[1] || d.native_id, download_gb: +(d.file_size_bytes / 1e9).toFixed(1), memory_gb: roundUp(d.file_size_bytes / 1e9 * HW.overhead + HW.extraGb), basis: 'download size', source_url: d.url, ...(d.context && { context_tokens: d.context }) }));
  if (!options.length && (r.distributions || []).some((d) => ['downloadable', 'gated'].includes(d.availability))) {
    options = paramsInB(r.parameters?.value).flatMap((b) => [
      { label: `${b >= 1 ? +b.toFixed(1) + 'B' : Math.round(b * 1000) + 'M'} at 4-bit`, download_gb: null, memory_gb: roundUp(b * HW.q4PerB + HW.extraGb), basis: 'parameter count (4-bit quantized copy)', source_url: r.parameters?.source_url || null },
      { label: `${b >= 1 ? +b.toFixed(1) + 'B' : Math.round(b * 1000) + 'M'} at 16-bit`, download_gb: null, memory_gb: roundUp(b * HW.f16PerB + 1), basis: 'parameter count (full precision)', source_url: r.parameters?.source_url || null },
    ]);
  }
  // A quantized runtime copy (Ollama, GGUF) with no recorded size: add the 4-bit estimate too, so a full-precision file
  // from another source (e.g. ModelScope safetensors) is never the smallest need shown (second review, issue 20).
  const quantNoSize = (r.distributions || []).some((d) => liveDist(d) && !d.file_size_bytes && (d.source === 'ollama' || (d.formats || []).includes('gguf')));
  if (options.length && quantNoSize && options.every((o) => o.basis === 'download size' && !/ollama\.com/.test(o.source_url || ''))) {
    for (const b of paramsInB(r.parameters?.value)) options.push({ label: `${b >= 1 ? +b.toFixed(1) + 'B' : Math.round(b * 1000) + 'M'} at 4-bit`, download_gb: null, memory_gb: roundUp(b * HW.q4PerB + HW.extraGb), basis: 'parameter count (4-bit quantized copy)', source_url: r.parameters?.source_url || null });
  }
  if (!options.length) return null;
  for (const o of options) o.recommended_gb = recommend(o.memory_gb);
  options.sort((a, b) => a.memory_gb - b.memory_gb);
  return { min_memory_gb: options[0].memory_gb, recommended_gb: options[0].recommended_gb, options: options.slice(0, 8), moe: /\bA\d+(\.\d+)?B\b/.test(r.name) || (r.tags_seen || []).includes('moe') };
}
// ---- where it runs: from each runtime's documented platform support ----
// Platforms: windows, macos, linux, phone, cloud (a rented server, or the provider's own cloud for APIs and web apps).
export const RUNTIMES = {
  ollama: { name: 'Ollama', platforms: ['windows', 'macos', 'linux'], docs: 'https://ollama.com/download' },
  'llama.cpp': { name: 'llama.cpp', platforms: ['windows', 'macos', 'linux'], docs: 'https://github.com/ggml-org/llama.cpp' },
  'onnx-runtime': { name: 'ONNX Runtime', platforms: ['windows', 'macos', 'linux', 'phone'], docs: 'https://onnxruntime.ai/' },
  mlx: { name: 'MLX', platforms: ['macos'], docs: 'https://github.com/ml-explore/mlx' },
  coreml: { name: 'Core ML', platforms: ['macos', 'phone'], docs: 'https://developer.apple.com/machine-learning/core-ml/' },
  tflite: { name: 'TensorFlow Lite', platforms: ['phone'], docs: 'https://ai.google.dev/edge/litert' },
  transformers: { name: 'Transformers (Python)', platforms: ['windows', 'macos', 'linux'], docs: 'https://huggingface.co/docs/transformers/installation' },
};
export function platformsOf(r) {
  const via = new Set(r.local_runtimes || []);
  const formats = new Set([...(r.formats || []), ...(r.distributions || []).flatMap((d) => d.formats || [])]);
  if (formats.has('gguf')) via.add('llama.cpp');
  if (formats.has('mlx')) via.add('mlx');
  if (formats.has('onnx')) via.add('onnx-runtime');
  if (formats.has('tflite')) via.add('tflite');
  if (/coreml/i.test(r.name)) via.add('coreml');
  if (formats.has('safetensors') || formats.has('pytorch')) via.add('transformers');
  const downloadable = (r.distributions || []).some((d) => ['downloadable', 'gated'].includes(d.availability));
  const out = { windows: [], macos: [], linux: [], phone: [], cloud: [] };
  for (const v of via) for (const p of RUNTIMES[v]?.platforms || []) out[p].push(v);
  if (r.type === 'model' && downloadable) out.cloud.push('rented server');
  if ((r.distributions || []).some((d) => ['api', 'aggregator'].includes(d.source))) out.cloud.push('API');
  if (r.type === 'app') { out.cloud.push('web'); if (r.app_store_urls?.length) out.phone.push('app store'); }
  const list = Object.fromEntries(Object.entries(out).filter(([, v]) => v.length));
  return Object.keys(list).length ? list : null;
}

// Sign-up barrier (answers.barriers "Sign-up needs phone or ID verification"). A clause of the sign-up text counts
// when it names phone verification (a code by SMS, a one-time code, a SIM) or an identity check (KYC, passport,
// government-issued ID, identity verification; "ID" as a standalone capitalised word in an ID-check phrase, never
// inside "Android" or "paid", and not an account name like "Apple ID"), AND says it is required (required, must,
// needs, mandatory, may require) or is the text's first, only way in. A clause offering it as one of several ways to
// log in ("email, Google or phone"), or tying it to a payment method (KYC before a crypto payment), doesn't count.
const ID_CHECK_I = /\b(kyc|identity (verification|check|document)|verify (your |their )?identity|passports?|government[- ]issued|national id(entity)? card)\b/i;
const ID_CHECK = /\b(ID (verification|check|card|document)s?|photo ID|(verify|upload|copy of|valid)( \w+){0,3} ID)\b/;
const PHONE_CHECK = /\b(verify|verification of|confirm)\b[^.;]{0,30}\bphone\b|\bphone( number)?\b[^.;]{0,40}\b(sms|one-time|otp|activation code|verification|verify|code)\b|\bSIM\b/i;
const REQUIRED = /\b(required|requires?|must|needs?|needed|mandatory|may require|only with)\b/i;
const ALTERNATIVES = /\bor\b[^.;]*\b(e-?mail|google|apple|microsoft|github|log ?in|account)\b|\b(e-?mail|google|apple|microsoft|github)\b[^.;]*\bor\b/i;
const PAYMENT = /\b(payments?|pay|deposit|debit|crypto|credits?|billing|sepa|invoice|top[- ]?up)\b/i;
export function signupNeedsVerification(text) {
  if (!text || text === 'unknown') return false;
  const clauses = String(text).split(/[;.]\s+|[;.]$/).map((c) => c.trim()).filter(Boolean);
  return clauses.some((c, i) => (ID_CHECK_I.test(c) || ID_CHECK.test(c) || PHONE_CHECK.test(c))
    && (REQUIRED.test(c) || i === 0) && !ALTERNATIVES.test(c) && !PAYMENT.test(c));
}

// How a verified listing was verified (shown so an automatic import is never presented as a hand check):
// 'manual' for hand-researched seed records and listings that passed a verification review (verified_by);
// 'automated' for listings an importer read from the source's own API or page. null when not verified.
export function verificationMethod(r, imported) {
  if (r.verification_status !== 'verified') return null;
  if (r.verified_by) return 'manual';
  // Verified by rules from official data (tools/autoverify.mjs, decision 127): never "checked by hand".
  if (r.verified_by_rules) return 'automated';
  return imported ? 'automated' : 'manual';
}

// OpenRouter prices: today's full price list wins over the prices cached when a model was first seen as new.
export function openrouterPrices(openrouter) {
  return new Map([...(openrouter?.models || []), ...(openrouter?.all || [])].filter((m) => m?.id).map((m) => [m.id, m]));
}

// App Store check result for a listing (tools/appstore.mjs entry): the historical confirmation is kept apart from the
// latest lookup. lookup.ok is false when the latest completed lookup didn't find the app or the seller didn't match;
// confirmed_at is when the seller was last confirmed.
export function storeInfo(e) {
  const a = e?.apple;
  if (!a || !(a.confirmed || a.ever_confirmed)) return null;
  const ok = a.found !== false && !!a.confirmed;
  const confirmedAt = a.confirmed_at || (ok ? a.checked_at : null);
  // icon: the app's own icon on Apple's servers (linked, never stored; decision 123); size_bytes: its App Store download size.
  const icon = /^https:\/\/is\d+-ssl\.mzstatic\.com\//.test(a.icon || '') ? a.icon : undefined;
  return { seller: a.seller, url: a.url, rating: a.rating, ratings: a.ratings, ...(icon && { icon }), ...(a.size_bytes > 0 && { size_bytes: a.size_bytes }), checked_at: a.checked_at, lookup: { ok, at: a.checked_at, confirmed_at: confirmedAt || null } };
}
// Countries whose App Store was looked up (found or not) and those that carry the app.
export function storeCountries(e) {
  const cs = Object.entries(e?.countries || {});
  if (!cs.length) return null;
  return { value: cs.filter(([, v]) => v).map(([c]) => c).sort(), checked_countries: cs.map(([c]) => c).sort(), checked: cs.length };
}

// ---- curation: which listing a format re-upload is grouped under (review 2, issues 2 and 23) ----
export const FORMAT_TAG = /^(fp8|fp16|bf16|fp4|nvfp4|mxfp4|int4|int8|w4a16|w8a8|gguf|awq|gptq|exl2|exl3|mlx|onnx|openvino|ov|\d+bit|q\d\w*|iq\d\w*|dynamic|quantized|quant)$/i;
export const normName = (n) => n.toLowerCase().split(/[-_\s.]+/).filter(Boolean);
export const DERIVED_REL = new Set(['finetune_of', 'uncensored_variant_of', 'quantization_of', 'adapter_of', 'merge_of']);
const pubOf = (r) => String(r.id || '').split(':')[2]?.split('/')[0] || String(r.publisher || '').toLowerCase();
// The listing a model is grouped under (curation), or null. Tested by tools/test-review2-build.mjs.
export function groupParent(r, { byId, byName, merge = new Map() }) {
  if (merge.has(r.id)) { const p = byId.get(merge.get(r.id).into); return p && p !== r ? p : null; }
  if (r.duplicate_of && r.duplicate_of !== r.id && byId.has(r.duplicate_of)) return byId.get(r.duplicate_of);
  if (r.type !== 'model' || !r.import_source) return null;
  const q = (r.relations || []).find((x) => x.type === 'quantization_of' && x.target !== r.id && byId.has(x.target));
  if (q) return byId.get(q.target);
  const t = normName(r.name); let cut = t.length;
  while (cut > 1 && FORMAT_TAG.test(t[cut - 1])) cut--;
  if (cut === t.length) return null;
  const cands = (byName.get(t.slice(0, cut).join(' ')) || []).filter((p) => p !== r && p.id !== r.id);
  const same = cands.find((p) => pubOf(p) === pubOf(r));
  if (same) return same;
  // Another publisher's listing that is itself made from this publisher's work is never its original.
  const ok = cands.filter((p) => !(p.relations || []).some((x) => DERIVED_REL.has(x.type) && String(x.target || '').startsWith(`cf:model:${pubOf(r)}/`)));
  // One candidate left: it. Several: an original (no derived-from relation), else none (unknown beats wrong).
  return ok.length === 1 ? ok[0] : ok.find((p) => !(p.relations || []).some((x) => DERIVED_REL.has(x.type))) || null;
}

// ---- review 2, issue 16: which version an independent score applies to ----
// The score measured the listing's own model (its stated size), not a smaller version offered under the same name.
// applies_to = { parameters: the listing's size or null, memory_gb: the memory need of the download options of that
// size (null when no option is that size, or the listing names several sizes), options: their labels }.
export function benchAppliesTo(r) {
  if (r.type !== 'model') return null;
  const p = r.parameters?.value && r.parameters.value !== 'unknown' ? r.parameters.value : null;
  const sizes = paramsInB(p);
  const own = new Set((r.distributions || []).filter((d) => ['huggingface', 'modelscope', 'kaggle'].includes(d.source)).map((d) => String(d.native_id).toLowerCase()));
  const opts = (r.hardware?.options || []).filter((o) => {
    if (/^parameter/i.test(o.basis || '')) return sizes.length === 1;
    if (own.has(String(o.label).toLowerCase())) return true;
    const b = paramsInB(o.label); return sizes.length === 1 && b.length === 1 && Math.abs(b[0] - sizes[0]) <= 0.15 * sizes[0];
  });
  return { parameters: p, memory_gb: sizes.length > 1 || !opts.length ? null : Math.min(...opts.map((o) => o.memory_gb)), options: opts.map((o) => o.label) };
}
// ---- review 2, issue 22: a listing's context length is its own version's ----
// From its own Ollama downloads (each tag records its own); several different lengths -> the smallest (true of every
// version listed). None recorded -> null (never another family member's).
export function ownContext(r) {
  const toN = (c) => { const m = String(c).match(/^([\d.]+)\s*([KM]?)$/i); return m ? +m[1] * ({ K: 1e3, M: 1e6 }[m[2].toUpperCase()] || 1) : NaN; };
  const cs = [...new Set((r.distributions || []).filter((d) => d.source === 'ollama' && d.context && liveDist(d)).map((d) => d.context))];
  if (!cs.length) return null;
  return cs.sort((a, b) => toN(a) - toN(b))[0];
}

// ---- review 2, issue 25: the GPU hosting guide lists only providers with evidence of rentable GPUs ----
// A GPU cloud, or a server/VM provider with GPU types on record. An inference API alone rents no GPU.
export function rentsGpus(r) {
  const kinds = r.kinds || []; const gpus = r.gpu_types?.value;
  return kinds.includes('gpu_cloud') || (Array.isArray(gpus) && gpus.length > 0 && kinds.some((k) => ['vm', 'bare_metal'].includes(k)));
}

// ---- review 2, issue 15: made by someone else from another publisher's model ----
// True when the listing declares it was made (finetune, quantization, merge, adapter) from a model by another
// publisher: it is a different model, so the original's independent scores don't belong to it.
const ownerKey = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
export function derivedElsewhere(r) {
  const own = ownerKey(String(r.id || '').split(':')[2]?.split('/')[0]);
  return (r.relations || []).some((x) => {
    if (!DERIVED_REL.has(x.type)) return false;
    const t = String(x.target || ''); const owner = t.startsWith('cf:') ? t.split(':')[2]?.split('/')[0] : t.replace(/^https:\/\/huggingface\.co\//, '').split('/')[0];
    return !owner || ownerKey(owner) !== own;
  });
}
