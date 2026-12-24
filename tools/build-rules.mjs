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
  let options = local.map((d) => ({ label: d.native_id?.split(':')[1] || d.native_id, download_gb: +(d.file_size_bytes / 1e9).toFixed(1), memory_gb: roundUp(d.file_size_bytes / 1e9 * HW.overhead + HW.extraGb), basis: 'download size', source_url: d.url }));
  if (!options.length && (r.distributions || []).some((d) => ['downloadable', 'gated'].includes(d.availability))) {
    options = paramsInB(r.parameters?.value).flatMap((b) => [
      { label: `${b >= 1 ? +b.toFixed(1) + 'B' : Math.round(b * 1000) + 'M'} at 4-bit`, download_gb: null, memory_gb: roundUp(b * HW.q4PerB + HW.extraGb), basis: 'parameter count (4-bit quantized copy)', source_url: r.parameters?.source_url || null },
      { label: `${b >= 1 ? +b.toFixed(1) + 'B' : Math.round(b * 1000) + 'M'} at 16-bit`, download_gb: null, memory_gb: roundUp(b * HW.f16PerB + 1), basis: 'parameter count (full precision)', source_url: r.parameters?.source_url || null },
    ]);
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
  return { seller: a.seller, url: a.url, rating: a.rating, ratings: a.ratings, checked_at: a.checked_at, lookup: { ok, at: a.checked_at, confirmed_at: confirmedAt || null } };
}
// Countries whose App Store was looked up (found or not) and those that carry the app.
export function storeCountries(e) {
  const cs = Object.entries(e?.countries || {});
  if (!cs.length) return null;
  return { value: cs.filter(([, v]) => v).map(([c]) => c).sort(), checked_countries: cs.map(([c]) => c).sort(), checked: cs.length };
}
