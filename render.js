// CleverFox shared rendering: used by the main page (app.js) and the build (tools/build.mjs),
// which writes a static page for every listing. Pure string functions, no DOM.
export const view = { country: '', mem: 0, ram: 0, vram: 0, gpu: '', os: '', ulang: '', data: 0, site: '', base: '', runtimes: {}, storePayments: null, common: [] }; // common: verdicts every card in view shares, said once above the list (decision 113) // visitor's choices; site = absolute site URL; base = relative path to the site root
// Your setup -> the view (issue 25): one calculation for the main page and every listing page. The memory a model can
// use: a Mac's memory serves its chip; an NVIDIA or AMD card has its own (vram); otherwise ordinary memory.
export const effectiveMem = ({ mem = 0, os = '', gpu = '', vram = 0 } = {}) => (os === 'macos' || gpu === 'apple') ? +mem || 0 : Math.max(+mem || 0, ['nvidia', 'amd'].includes(gpu) ? +vram || 0 : 0);
export function setupView(s = {}) {
  Object.assign(view, { country: s.country || '', ulang: s.ulang || '', ram: +s.mem || 0, vram: +s.vram || 0, gpu: s.gpu || '', os: s.os || '', data: dataBudget(s.data_gb) });
  view.mem = effectiveMem(s);
  return view;
}
// The same choices as app.js keeps them in this browser (localStorage keys mem, os, gpu, vram, country, ulang, data_gb).
export const SETUP_KEYS = ['mem', 'os', 'gpu', 'vram', 'country', 'ulang', 'data_gb'];
// My data budget (decision 123): GB a visitor is happy to download on their connection, kept only in this browser
// ("data_gb": a number, or "u" for unlimited). 0 = not set; Infinity = unlimited.
export const DATA_CHOICES = [1, 2, 5, 10, 20, 50];
export const dataBudget = (v) => v === 'u' ? Infinity : DATA_CHOICES.includes(+v) ? +v : 0;
// The smallest download a listing states, in GB, or null when no size is known (never guessed): a model's own download
// sizes (its sizes table, its files at the sources; the list records carry it as dl_gb), an app's App Store size.
export function downloadGb(r) {
  if (Number.isFinite(r?.dl_gb)) return r.dl_gb;
  const xs = [...(r?.hardware?.options || []).map((o) => o?.download_gb), ...(r?.distributions || []).map((d) => d?.file_size_bytes ? d.file_size_bytes / 1e9 : null), r?.official_store?.size_bytes ? r.official_store.size_bytes / 1e9 : null].filter((x) => Number.isFinite(x) && x > 0);
  return xs.length ? +Math.min(...xs).toFixed(2) : null;
}
export const fmtGb = (g) => g < 1 ? `${Math.round(g * 1000)} MB` : `${+g.toFixed(1)} GB`;
// "⚠ 4.7 GB download, more than your data budget": only when a size is stated and a budget is set and smaller.
export function dataNote(r, cls = 'data-note') {
  const g = downloadGb(r); const b = view.data;
  if (!b || !Number.isFinite(b) || g == null || g <= b) return '';
  return `<p class="${cls}"><span aria-hidden="true">⚠</span> ${esc(fmtGb(g))} download, more than your ${esc(String(b))} GB data budget<span class="muted"> · use Wi-Fi</span></p>`;
}
let countryNames = new Map();
export const setCountries = (list) => { countryNames = new Map(list); };
export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const METHOD_LABELS = {
  card_international: 'International card', card_local: 'Local card', paypal: 'PayPal', crypto: 'Crypto',
  mobile_money: 'Mobile money', upi: 'UPI', pix: 'Pix', alipay: 'Alipay', wechat_pay: 'WeChat Pay',
  bank_transfer: 'Bank transfer', app_store_billing: 'App store billing', prepaid_or_gift_card: 'Prepaid / gift card',
  carrier_billing: 'Phone bill', other: 'Other',
};
export const FREE_LABELS = { free: 'Free', free_tier: 'Free tier', trial: 'Free trial', paid_only: 'Paid only' };
export const KIND_LABELS = { gpu_cloud: 'GPU cloud', vm: 'Virtual machines', bare_metal: 'Bare metal', managed_hosting: 'Managed hosting', inference_endpoint: 'Inference endpoints' };
export const AVAIL_LABELS = { downloadable: 'Downloadable', gated: 'Gated download', api_only: 'API only', announced: 'Announced only', withdrawn: 'Withdrawn' };
export const SOURCE_LABELS = { huggingface: 'Hugging Face', ollama: 'Ollama', api: 'Official API', aggregator: 'API aggregator', github: 'GitHub', kaggle: 'Kaggle', modelscope: 'ModelScope', replicate: 'Replicate' };
export const langNames = (() => { try { return new Intl.DisplayNames(['en'], { type: 'language' }); } catch { return null; } })();
const langNameCache = new Map();
export const langName = (c) => { if (langNameCache.has(c)) return langNameCache.get(c); let n; try { n = langNames?.of(c) || c; } catch { n = c; } langNameCache.set(c, n); return n; };
export const countryName = (c) => countryNames.get(c) || c;
export const flag = (c) => /^[A-Z]{2}$/.test(c || '') ? String.fromCodePoint(...[...c].map((x) => 0x1f1a5 + x.charCodeAt(0))) : '';
export const fmtDate = (ts) => { try { return new Date(ts).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }); } catch { return ts; } };
export const known = (c) => c && c.value !== 'unknown' && c.value !== null && c.value !== undefined;
export const CAPS = { chat: '💬 Chat', writing: '✍️ Writing', coding: '💻 Coding', reasoning: '🧠 Reasoning', math: '➗ Math', analytics: '📊 Analytics', images: '🎨 Images', vision: '👁️ Vision', speech: '🎙️ Speech', video: '🎬 Video', music: '🎵 Music', movies: '🎞️ Movies', translation: '🌐 Translation', search: '🔎 Search', tools: '🛠️ Tools & agents' };
// What each "What do you need?" choice means, in plain words: shown as a call-out when the pointer rests on a chip.
export const CAP_TIPS = {
  chat: 'Talk with an AI assistant: ask questions, get help, have a conversation.',
  writing: 'AI that drafts, rewrites, summarises and fixes text for you.',
  coding: 'AI that writes, explains and fixes computer code.',
  reasoning: 'AI that thinks step by step through hard problems before it answers.',
  math: 'AI that solves maths problems and shows its working.',
  analytics: 'AI that reads tables and numbers and explains what they show.',
  images: 'AI that makes or edits pictures from a description you type.',
  vision: 'AI that can see: it describes photos and reads screenshots and documents.',
  speech: 'AI that hears and speaks: it turns your voice into text, or reads text out loud.',
  video: 'AI that makes or edits short videos from a description or a picture.',
  music: 'AI that makes songs and music from a description or lyrics, or works with music you have (stems, covers, transcription).',
  movies: 'AI for films and animation: cinematic scenes, animated characters, storyboards and scripts, or help finding a movie to watch.',
  translation: 'AI that translates text from one language to another.',
  search: 'Building blocks for search tools: they find text with similar meaning (embeddings and rerankers). Mostly for developers.',
  tools: 'AI that can use tools and take actions for you: call apps, browse and carry out steps (agents).',
  uncensored: 'Safety filters removed by someone other than the maker, so it answers things the original refuses. Use at your own risk, and follow the law.',
};
// "73M", "7b", "1.5B", "8x7B" → a number of parameters (the first size listed), for size classes.
// Decision 108: where automatically researched apps were found.
const FOUND_APP = {"app-store-charts": "from the App Store's top charts", "cac": "on China's official register of generative AI services, then found in the App Store", "model-maker": "its maker's own app, found in the App Store", "same-developer": "by the developer of an app already listed, found in the App Store", "hf-spaces": "a popular Hugging Face Space", "homebrew": "in Homebrew's list of Mac apps", "fdroid": "in F-Droid, the open-source Android app store", "wikidata": "classed as a chatbot on Wikidata", "awesome-list": "in a hand-picked list of AI tools on GitHub"};
export function paramsNum(p) { const m = String(p || '').match(/(?:(\d+)x)?([\d.]+)\s*([kmbt])/i); if (!m) return NaN; return (+m[1] || 1) * +m[2] * { k: 1e3, m: 1e6, b: 1e9, t: 1e12 }[m[3].toLowerCase()]; }
// The power line (decision 96): an independent score in plain words, or a size class said to be a rough guide.
const TIER = { light: ['Light', 'quick, best for simple tasks'], mid: ['Mid-size', 'good for everyday tasks'], large: ['Large', 'handles harder tasks; needs a strong computer'], xl: ['Very large', 'for the hardest tasks; usually runs on servers'] };
// An independent score measured on one size (applies_to: {parameters, memory_gb, options}): said when the listing has
// several sizes, so it isn't read as the score of the size you'd run.
export function scoreSize(r, at) {
  if (!at || !((r.hardware?.options?.length || 0) > 1 || (r.distributions || []).filter((d) => d.source === 'ollama').length > 1)) return '';
  const size = at.parameters ? String(at.parameters).replace(/^(\d+(?:\.\d+)?)\s*([kmbt])$/i, (m, n, u) => `${n}${u.toUpperCase()}`) : at.options?.[0] || (at.memory_gb ? `${at.memory_gb} GB` : '');
  return size ? `score for the ${size} version` : '';
}
export function powerLine(r) {
  const p = r.power; if (!p) return '';
  if (p.eci) { const on = scoreSize(r, p.applies_to || (r.independent_benchmarks || []).find((x) => x.applies_to)?.applies_to); return `<p class="power" data-tip="Epoch Capabilities Index: an independent score from Epoch AI, compared with the other models here that have one." aria-description="Epoch Capabilities Index: an independent score from Epoch AI."><span class="pw-ic" aria-hidden="true">🧠</span> Smarter than ${p.pct}% of the scored models ${p.local ? 'you can run yourself' : 'here'} <span class="muted">(ECI ${esc(p.eci)}, Epoch AI${on ? `; ${esc(on)}` : ''})</span></p>`; }
  const tip = 'Judged by its size (number of parameters): a rough guide, not a test score.';
  if (p.tier) { const [n, w] = TIER[p.tier]; return `<p class="power" data-tip="${tip}" aria-description="${tip}"><span class="pw-ic" aria-hidden="true">⚡</span> ${n}: ${w} <span class="muted">(by size)</span></p>`; }
  const tip2 = `Sizes from ${TIER[p.from][0].toLowerCase()} to ${TIER[p.to][0].toLowerCase()}: small ones are quick, big ones handle harder tasks. ${tip}`;
  return `<p class="power" data-tip="${tip2}" aria-description="${tip2}"><span class="pw-ic" aria-hidden="true">⚡</span> Several sizes, ${TIER[p.from][0].toLowerCase()} to ${TIER[p.to][0].toLowerCase()} <span class="muted">(by size)</span></p>`;
}
// The power line folded into the card's first line (decision 120): "⚡ Light", "⚡ Light to large", "🧠 Smarter than 80%";
// the full wording is the tooltip and is read by screen readers.
export function powerShort(r) {
  const p = r.power; if (!p) return '';
  let ic = '⚡'; let short; let full;
  if (p.eci) { const on = scoreSize(r, p.applies_to || (r.independent_benchmarks || []).find((x) => x.applies_to)?.applies_to); ic = '🧠'; short = `Smarter than ${p.pct}%`; full = `Smarter than ${p.pct}% of the scored models ${p.local ? 'you can run yourself' : 'here'} (ECI ${p.eci}, Epoch AI${on ? `; ${on}` : ''}): an independent score.`; }
  else if (p.tier) { const [n, w] = TIER[p.tier]; short = n; full = `${n}: ${w}. Judged by its size (number of parameters): a rough guide, not a test score.`; }
  else { short = `${TIER[p.from][0]} to ${TIER[p.to][0].toLowerCase()}`; full = `Several sizes, ${TIER[p.from][0].toLowerCase()} to ${TIER[p.to][0].toLowerCase()}: small ones are quick, big ones handle harder tasks. Judged by size: a rough guide, not a test score.`; }
  return `<span class="pw" title="${esc(full)}"><span aria-hidden="true">${ic} ${esc(short)}</span><span class="vh">${esc(full)}</span></span>`;
}
export const FREE_TEXT = { free_download: 'Free download', free: 'Free', free_tier: 'Free tier', trial: 'Free trial', paid: 'Paid', unknown: 'Price unknown' };
export const DEVICES = [[4, 'a phone or Raspberry Pi (4 GB)'], [8, 'a basic laptop with 8 GB'], [16, 'a 16 GB laptop or Mac, or a 12–16 GB graphics card'], [24, 'a 24 GB graphics card (e.g. RTX 3090/4090) or a 32 GB Mac'], [48, 'a 48 GB graphics card or a 64 GB Mac or PC'], [96, 'a 128 GB Mac or several graphics cards'], [Infinity, 'a server with several data-center GPUs']];
export const deviceFor = (gb) => DEVICES.find(([m]) => gb <= m)[1];
export const GATE_TEXT = { none: 'No sign-in needed', login_and_terms: 'Log in and accept terms', approval: 'Needs approval' };
// popularity: a sorting score only (likes weigh in). Issue 17 (review 2): any text that says "downloads" or "pulls" uses
// downloadCount, the real numbers (downloads in the last 30 days plus Ollama pulls), never likes.
export const downloadCount = (r) => (r.popularity || []).reduce((n, p) => n + (p.downloads_30d || 0) + pullsNum(p.pulls), 0);
export const popularity = (r) => (r.popularity || []).reduce((n, p) => n + (p.downloads_30d || 0) + (p.likes || 0) * 50 + pullsNum(p.pulls) + (p.runs || 0) / 10, 0);
export const pullsNum = (s) => { const m = String(s || '').match(/^([\d.]+)([KMB]?)$/); return m ? +m[1] * ({ K: 1e3, M: 1e6, B: 1e9 }[m[2]] || 1) : 0; };
export const fmtNum = (n) => n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${+(n / 1e3).toFixed(1)}K` : String(n);
// Friendly names (decision 113): model ids that look like ids ("llama3.2", "Qwen2.5-7B-Instruct") read as names
// ("Llama 3.2", "Qwen 2.5 7B Instruct"); the source id stays underneath. Rules only; names with spaces are left alone.
const FAMILY = { gpt: 'GPT', llama: 'Llama', qwen: 'Qwen', gemma: 'Gemma', phi: 'Phi', mistral: 'Mistral', mixtral: 'Mixtral', deepseek: 'DeepSeek', glm: 'GLM', yi: 'Yi', falcon: 'Falcon', olmo: 'OLMo', smollm: 'SmolLM', tinyllama: 'TinyLlama', codellama: 'Code Llama', starcoder: 'StarCoder', internlm: 'InternLM', minicpm: 'MiniCPM', bert: 'BERT', roberta: 'RoBERTa', t5: 'T5', flan: 'Flan', bge: 'BGE', e5: 'E5', clip: 'CLIP', whisper: 'Whisper', llava: 'LLaVA', granite: 'Granite', command: 'Command', aya: 'Aya', jais: 'Jais', nemotron: 'Nemotron', kimi: 'Kimi', ernie: 'ERNIE', baichuan: 'Baichuan', vicuna: 'Vicuna', zephyr: 'Zephyr', hermes: 'Hermes', dolphin: 'Dolphin', openchat: 'OpenChat', stablelm: 'StableLM', sdxl: 'SDXL', flux: 'FLUX' };
const UPPER = new Set(['it', 'gguf', 'awq', 'gptq', 'moe', 'vl', 'tts', 'asr', 'ocr', 'rag', 'sft', 'dpo', 'rlhf', 'fp8', 'fp16', 'bf16', 'int4', 'int8', 'mlx', 'onnx', 'hf', 'ai', 'llm', 'xl', 'r1', 'v2', 'v3', 'oss']);
function nameTok(t) {
  const l = t.toLowerCase();
  if (FAMILY[l]) return FAMILY[l];
  if (/^v\d/.test(l)) return l; // versions stay lowercase: v0.1
  if (/^\d+(?:\.\d+)?[kmbt]$/i.test(t) || /^\d+x\d+(?:\.\d+)?[kmbt]$/i.test(t) || /^a\d+(?:\.\d+)?b$/i.test(t)) return t.toUpperCase().replace(/X/, 'x'); // 7B, 8x7B, A3B
  if (UPPER.has(l)) return l.toUpperCase();
  if (/^\d/.test(t) || /[A-Z].*[A-Z]/.test(t)) return t; // numbers and mixed-case words as given
  return t[0].toUpperCase() + t.slice(1);
}
export function displayName(r) {
  const n = String(r?.name || '');
  if (r?.type !== 'model' || /\s/.test(n) || !/[-_.:\d]/.test(n)) return n;
  let t = n.replace(/[-_:]+/g, ' ').replace(/\b(gpt)(\d)/i, '$1-$2');
  t = t.replace(/(?<=\b[a-z]{2,})(?=\d)/gi, (m, off, str) => /^gpt$/i.test(str.slice(0, off).split(' ').pop()) ? '' : ' '); // llama3.2 → llama 3.2 (not bge-m3, L6, e5)
  const out = t.split(' ').filter(Boolean).map((w) => w.includes('-') ? w.split('-').map(nameTok).join('-') : nameTok(w)).join(' ');
  return out.length >= 2 ? out : n;
}
export const nameIdLine = (r) => displayName(r) !== r.name ? `<span class="rid" title="Its name at the source">${esc(r.name)}</span>` : '';
// Cards show the source id only when it says something the name doesn't (decision 120): "llama3.2" is "Llama 3.2"
// once case, spaces, dots and dashes are set aside, so it stays in Details; "gemma-3-27b-it-qat" vs a shorter name shows.
export const sameName = (a, b) => String(a || '').toLowerCase().replace(/[\s._\-:/]+/g, '') === String(b || '').toLowerCase().replace(/[\s._\-:/]+/g, '');
export const cardIdLine = (r) => sameName(displayName(r), r.name) ? '' : `<span class="rid" title="Its name at the source">${esc(r.name)}</span>`;
// Jargon explained where it appears (decision 113): a short meaning on hover, and a link to the glossary.
const TERMS = {
  'custom license': ['open-weights', 'The maker wrote its own terms: read them before using it for work'],
  'open license': ['open-weights', 'A standard licence that lets anyone use, change and share it'],
  tokens: ['tokens', 'Pieces of words: 1,000 tokens is about 750 English words'],
  parameters: ['params', 'Its size: more parameters usually means smarter, but slower and bigger to run'],
  memory: ['memory', 'Your computer\'s RAM, or a graphics card\'s own memory'],
  'no card': ['no-card', 'A way to pay without a credit or debit card'],
  api: ['api', 'A way for programs to use it over the internet, usually paid per use'],
};
const termKey = (w) => { const l = w.toLowerCase(); return TERMS[l] ? l : l === 'parameter' ? 'parameters' : l === 'token' ? 'tokens' : null; };
export const termTip = (w) => TERMS[termKey(w)]?.[1] || '';
export const term = (word, key = termKey(word)) => TERMS[key] ? `<a class="term" href="${esc(view.base)}glossary/#${TERMS[key][0]}" data-tip="${esc(TERMS[key][1])}" title="${esc(TERMS[key][1])}">${esc(word)}</a>` : esc(word);
const TERM_RE = /\b(custom license|open license|parameters?|tokens?|memory|no card|API)\b/i;
export function withTerms(t) { // escapes the text and links its first piece of jargon
  const s = String(t ?? ''); const m = s.match(TERM_RE); if (!m) return esc(s);
  return esc(s.slice(0, m.index)) + term(m[0]) + esc(s.slice(m.index + m[0].length));
}
// How a verified listing was checked (issue 3): 'manual' (a person compared its facts with the official pages),
// 'automated' (read automatically from its official source, e.g. the Hugging Face or Ollama import), 'unknown' (older
// data that doesn't say), or null when it isn't verified. Never claim a check by hand without a record of one.
export function verifiedHow(r) {
  if (r?.verification_status !== 'verified') return null;
  if (r.verification_method === 'manual' || r.verification_method === 'automated') return r.verification_method;
  if (r.verified_by) return 'manual';
  return r.type === 'model' || r.type === 'dataset' ? 'automated' : 'unknown'; // models and datasets come from automatic imports
}
// Confidence marks (decision 113): ✔ checked at an official or independent source, ~ collected or read automatically
// (not checked by hand), ? not stated. ✔ needs a verified listing not known to be automatic.
export const ctx = { verified: false };
const setCtx = (r) => { const how = verifiedHow(r); ctx.verified = how === 'manual' || how === 'unknown'; };
export const LEGEND = '<p class="legend muted"><span class="src-ok">✔</span> checked at an official source · <span class="src-auto">~</span> read automatically, not checked by hand · <span class="unknown">?</span> not stated</p>';

// ---- access logic ----
export function availableIn(access, country) {
  if (!access || !country) return 'unknown';
  const un = access.countries_unavailable?.value;
  const av = access.countries_available?.value;
  if (Array.isArray(un) && un.includes(country)) return 'no';
  if (Array.isArray(av)) return av.includes(country) ? 'yes' : 'no';
  if (av === 'all_except_listed' && Array.isArray(un)) return 'yes';
  // Apple's own storefront data: in that country's App Store means available there. Absent doesn't mean unavailable (the web may work).
  if (Array.isArray(access.app_store_countries?.value) && access.app_store_countries.value.includes(country)) return 'yes';
  return 'unknown';
}
export const methodsOf = (access) => Array.isArray(access?.payment_methods?.value) ? access.payment_methods.value : [];
export function recordAccesses(r) {
  if (r.type !== 'model') return r.access ? [r.access] : [];
  return (r.distributions || []).map((d) => d.access).filter(Boolean);
}
export function modelCountryStatus(r, country) {
  if ((r.distributions || []).some((d) => d.availability === 'downloadable')) return 'download';
  const s = recordAccesses(r).map((a) => availableIn(a, country));
  return s.includes('yes') ? 'yes' : s.includes('unknown') || !s.length ? 'unknown' : 'no';
}
export const anyNoCard = (r) => recordAccesses(r).some((a) => a.no_card_needed === true);
export const CARDS = ['card_international', 'card_local'];
// A way to pay that isn't a card and doesn't need one on file (decision 111: some say "a card is required even so").
// A way to pay offered only to invoiced, enterprise or sales-arranged business accounts isn't a way for an ordinary
// person to pay without a card (Anthropic's ACH "only for API accounts on monthly invoicing", RunPod's invoicing
// "arranged with sales"). `business_only: true` on a method says so explicitly; otherwise its note decides.
export const BUSINESS_ONLY_RE = /\b(?:only|exclusively)\b[^.;]{0,60}\b(?:invoic\w*|enterprise|business(?:es)?|organi[sz]ations?|credit[- ]control)\b|\b(?:enterprise|business|invoic\w*)\b[^.;]{0,40}\b(?:only|customers? only)\b|\barranged with (?:our )?sales\b|\bcontact (?:our )?sales\b|\bby contract\b|\bbusiness accounts?\b/i;
export const businessOnly = (m) => m?.business_only === true || (m?.business_only !== false && BUSINESS_ONLY_RE.test(m?.note || ''));
export const cardFree = (m) => !CARDS.includes(m.method) && !m.needs_card && !businessOnly(m);
// With a country, only ways to pay that apply there count (see methodFor).
export const payNoCard = (a, c) => methodsOf(a).some((m) => cardFree(m) && methodFor(m, c));
// Issue 8: the one answer to "can I pay without a card here?", used by the verdicts, "In short", "Using it in" and
// the Google Play line (and app.js). direct: card-free ways the maker takes itself that apply in that country (without
// a country, those that apply everywhere); play: card-free ways Google Play takes there, for apps sold in the Android
// app; unsure: card-free ways limited to places the note doesn't name (not known for that country); elsewhere: the
// maker's card-free ways that are for other countries only. Only r.access gets the Google Play route.
export function noCardRoutes(r, country = view.country, a = r?.access) {
  const free = methodsOf(a).filter(cardFree);
  const direct = free.filter((m) => methodFor(m, country || 'ZZ'));
  // unsure (issue 12, review 2): with a country, card-free ways limited to places the note doesn't name: not known there.
  const unsure = country ? free.filter((m) => methodWhere(m, country) === 'unknown') : [];
  return { direct, play: a && a === r?.access ? playNoCard(r, country) : [], unsure, elsewhere: free.filter((m) => !direct.includes(m) && !unsure.includes(m)) };
}
export const canPayNoCard = (r, country = view.country, a = r?.access) => { const x = noCardRoutes(r, country, a); return x.direct.length > 0 || x.play.length > 0; };
const payNames = (ms, n = 3) => [...new Set(ms.map(shortPay))].slice(0, n).join(', ');
export const anyFree = (r) => recordAccesses(r).some((a) => ['free', 'free_tier'].includes(a.free?.value));

// ---- rendering ----
export const badge = (text, cls = '') => `<span class="badge ${cls}">${esc(text)}</span>`;
export function countryBadge(r) {
  const c = view.country;
  if (!c) return '';
  const name = countryName(c);
  if (r.type === 'dataset') return '';
  if (r.type === 'model') {
    const s = modelCountryStatus(r, c);
    if (s === 'download') return '';
    return s === 'yes' ? badge(`API available in ${name}`, 'b-ok') : s === 'no' ? badge(`API not available in ${name}`, 'b-no') : badge(`${name}: availability unknown`, 'b-unk');
  }
  if (r.type === 'host') {
    const dcs = Array.isArray(r.data_centers?.value) ? r.data_centers.value.map((d) => d.country) : null;
    const dcBadge = dcs ? (dcs.includes(c) ? badge(`Data center in ${name}`, 'b-ok') : '') : '';
    const s = availableIn(r.access, c);
    return dcBadge + (s === 'no' ? badge(`Not offered in ${name}`, 'b-no') : '');
  }
  const s = availableIn(r.access, c);
  return s === 'yes' ? badge(`Available in ${name}`, 'b-ok') : s === 'no' ? badge(`Not available in ${name}`, 'b-no') : badge(`${name}: unknown`, 'b-unk');
}
export function goodForLine(r) {
  const g = r.answers?.good_for || [];
  return g.length ? `<p class="goodfor"><span class="muted">Good for:</span> ${g.map((c) => esc(CAPS[c] || c)).join(' · ')}</p>` : '';
}
// ---- the verdict strip: what this listing means for *you*, in plain words (✓ yes · ✗ no · ! maybe · ? unknown) ----
// Built only from stated facts (memory needed, country lists, ways to pay, free status, gates, licenses).
const V = (state, text, title = '') => ({ state, text, title });
// Above this, a model needs server hardware: no home computer or laptop has that much memory (the biggest desktops have 128 GB+).
export const HOME_MAX_GB = 128;
// How a model would run on the visitor's computer: on the graphics card (fast), on a Mac's shared memory (fast), or
// from ordinary memory on the processor (slower). From Your setup: memory, graphics card and its memory, system.
export function fitVerdict(need, est) {
  const ram = view.ram || view.mem; const gpu = view.gpu || ''; const mac = view.os === 'macos' || gpu === 'apple';
  const fast = mac ? ram : (gpu === 'nvidia' || gpu === 'amd') ? (view.vram || 0) : 0;
  const most = Math.max(ram, fast);
  if (need > most) return V('no', `Needs ~${need} GB, more than your ${most} GB`);
  if (est) return V('maybe', `May fit your ${most} GB (rough estimate)`);
  if (fast && need <= fast * 0.9) return V('yes', mac ? `Fits your Mac's ${ram} GB (fast)` : `Fits your ${view.vram} GB graphics card (fast)`);
  if (need <= ram * 0.8) return (gpu === 'nvidia' || gpu === 'amd') ? V('maybe', `Too big for your graphics card; runs slower from your ${ram} GB memory`) : gpu === 'none' ? V('yes', `Fits your ${ram} GB (runs on the processor, slower)`) : V('yes', `Fits your ${ram} GB`);
  return V('maybe', `Tight on your ${most} GB`);
}
// A payment method whose note names other countries, but not the chosen one, doesn't count for that country
// ("Pix · Brazil" isn't a way to pay in Kenya). Without a chosen country, or with no country in the note, it counts.
const EEA = ['AT', 'BE', 'BG', 'HR', 'CY', 'CZ', 'DK', 'EE', 'FI', 'FR', 'DE', 'GR', 'HU', 'IE', 'IT', 'LV', 'LT', 'LU', 'MT', 'NL', 'PL', 'PT', 'RO', 'SK', 'SI', 'ES', 'SE', 'IS', 'LI', 'NO'];
const PAY_ALIASES = [[/\bUK\b|\bU\.K\./, ['GB']], [/\bUSA?\b|\bU\.S\./, ['US']], [/\bUAE\b/, ['AE']], [/\bEEA\b|\bEU\b|\bEurope(an)?\b|\bSEPA\b/, EEA]];
// Decision 111: a method can say exactly where it applies, by the payer's country of residence: "countries" (only these)
// or "except_countries" (everywhere but these; [] = everywhere). Then the note is only words and isn't read for countries
// ("Singapore entity" is the company that bills most of the world, not a payer in Singapore).
// National payment systems: without countries stated, they apply only at home (UPI is India's, Pix is Brazil's).
const HOME = { upi: ['IN'], pix: ['BR'] };
// Issue 12 (review 2): a note that says the method is limited to some places without naming them ("in some regions
// only", "not available in every country") leaves every country unknown: never "yes".
const LIMITED_RE = /\b(?:some|certain|select(?:ed)?|specific|eligible|limited)\s+(?:regions?|countries|markets|locations)\b|\bnot (?:available )?in (?:every|all) (?:countr|region)|\bdepend(?:s|ing)? on (?:the |your |account )?(?:region|country|location)|\bvar(?:y|ies) by (?:country|region|location)|\b(?:countries|regions)\b[^.;]{0,20}\bnot stated\b|\bregion(?:ally)?[- ]limited\b/i;
// Where a payment method applies, for a payer in country c: 'yes', 'no' or 'unknown'.
export function methodWhere(m, c) {
  if (!c) return 'yes';
  if (Array.isArray(m.countries)) return m.countries.includes(c) ? 'yes' : 'no';
  if (Array.isArray(m.except_countries)) return m.except_countries.includes(c) ? 'no' : 'yes';
  if (!m.note) return !HOME[m.method] || HOME[m.method].includes(c) ? 'yes' : 'no';
  const named = [...countryNames.entries()].filter(([, n]) => new RegExp(`\\b${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`, 'i').test(m.note)).map(([k]) => k);
  for (const [re, codes] of PAY_ALIASES) if (re.test(m.note)) named.push(...codes);
  if (!named.length && HOME[m.method]) named.push(...HOME[m.method]);
  if (named.length) return named.includes(c) ? 'yes' : 'no';
  return LIMITED_RE.test(m.note) ? 'unknown' : 'yes';
}
// True only when the method is known to apply there (unknown counts as no).
export const methodFor = (m, c) => methodWhere(m, c) === 'yes';
const isEstimate = (h) => h?.estimate ?? (h?.options?.length && h.options.every((o) => /^parameter/i.test(o.basis || '')));
// A route is free only when it says so, or when both its input and output prices are 0 (review 2, issue 1). Otherwise
// the lowest output price among priced routes; official APIs without stated prices (null) don't count.
export const routeFree = (p) => p?.free === true || (p?.input === 0 && p?.output === 0);
export const onlineFrom = (r) => r.online_from ?? (r.online?.length ? (r.online.some(routeFree) ? 0 : (() => { const xs = r.online.filter((p) => !routeFree(p) && Number.isFinite(p.output) && p.output > 0).map((p) => p.output); return xs.length ? Math.min(...xs) : null; })()) : null);
export function verdicts(r) {
  const out = []; const a = r.answers || {}; const c = view.country; const cn = c ? countryName(c) : '';
  const lang = view.ulang ? langName(view.ulang) : '';
  if (r.type === 'model') {
    const h = r.hardware; const f = onlineFrom(r);
    if (h) {
      const need = h.min_memory_gb; const est = isEstimate(h);
      if (view.mem) out.push({ ...fitVerdict(need, est), fit: true });
      else if (need > HOME_MAX_GB) out.push(V('no', `Too big to run at home: needs ~${need} GB (server hardware)${est ? ', estimate' : ''}`));
      else out.push(V('info', `Runs on your own device, ${h.recommended_gb || need} GB memory or more${est ? ' (estimate)' : ''}`));
    } else if (r.local_ready) out.push(V('yes', 'Runs on your own device'));
    else if (a.online) out.push(V('info', 'Online only: no download'));
    else if ((r.distributions || []).some((d) => d.availability === 'downloadable')) out.push(V('info', r.platforms ? 'Runs on a computer with Python tools (no one-click app)' : 'Downloadable, but needs some setup to run'));
    else out.push(V('unk', 'No version to run yourself found'));
    // "Free online" only for a route that is free both ways (online_free; review 2 issue 1): $0 output with a paid input isn't free.
    const freeOn = r.online_free === true || a.online_free === true || (r.online || []).some(routeFree);
    if (a.online) out.push(freeOn ? V('yes', r.local_ready ? 'Also free online' : 'Free online') : V('info', `${r.local_ready ? 'Also online' : 'Online'}${Number.isFinite(f) && f > 0 ? ` from $${f} per million tokens (${priceScale(f)})` : ''}`));
    if (a.free === 'free_download') out.push(V('yes', 'Free to download'));
    else if (a.free === 'paid') out.push(V('no', 'Paid'));
    if (c && !r.local_ready && (r.distributions || []).some((d) => d.access)) { const s = modelCountryStatus(r, c); out.push(s === 'yes' ? V('yes', `API works in ${cn}`) : s === 'no' ? V('no', `API not available in ${cn}`) : V('unk', `${cn}: not stated`)); }
    if (a.no_barriers) out.push(V('yes', 'No sign-up, open license'));
    else if (a.barriers?.length) out.push(V('maybe', a.barriers[0]));
  } else if (r.type === 'dataset') {
    out.push(a.gate && a.gate !== 'none' ? V('maybe', GATE_TEXT[a.gate] || 'Sign-in needed') : V('yes', 'Download without signing in'));
    out.push(a.license_kind === 'open' ? V('yes', 'Commercial use allowed') : a.license_kind === 'non_commercial' ? V('no', 'No commercial use') : V('unk', 'License terms unclear'));
  } else {
    const acc = r.access;
    if (c) {
      const dcHere = r.type === 'host' && Array.isArray(r.data_centers?.value) && r.data_centers.value.some((d) => d.country === c);
      const s = availableIn(acc, c);
      out.push(s === 'no' ? V('no', `Not available in ${cn}`) : dcHere ? V('yes', `Data center in ${cn}`) : s === 'yes' ? V('yes', `Works in ${cn}`) : V('unk', `${cn}: not stated`));
    } else out.push(V('ask', 'Choose your country to check where it works'));
    const fv = acc?.free?.value;
    out.push(fv === 'free' ? V('yes', 'Free') : fv === 'free_tier' ? V('yes', 'Free plan') : fv === 'trial' ? V('maybe', 'Free trial only') : fv === 'paid_only' ? V('no', 'Paid only') : r.store_price?.free_download ? V('info', 'Free to download (App Store); plans not stated') : V('unk', 'Price not stated'));
    const nc = noCardRoutes(r, c);
    if (nc.direct.length) out.push(V('yes', `Pay without a card: ${payNames(nc.direct)}`));
    else if (nc.play.length) out.push(V('yes', `Pay without a card via Google Play: ${payNames(nc.play)}`, 'In the Android app, through Google Play; paying the maker directly takes cards only'));
    else if (nc.unsure.length) out.push(V('unk', `Card-free ways to pay (${payNames(nc.unsure)}) only in some places: not stated for ${cn}`));
    else if (nc.elsewhere.length && c) out.push(V('maybe', `Card-free ways to pay are for other countries, not ${cn}`));
    else if (nc.elsewhere.length) out.push(V('maybe', 'Card-free ways to pay in some countries: choose yours'));
    else if (methodsOf(acc).length && fv !== 'free') out.push(V('no', 'Paid plans take cards only'));
    if (r.on_device) out.push(V('yes', 'Works offline on your phone'));
  }
  if (lang && r.type !== 'host') {
    const list = r.type === 'app' ? r.interface_languages : r.languages;
    out.push(speaks(r, view.ulang) ? V('yes', `Speaks ${lang}`) : Array.isArray(list?.value) ? V('no', `No ${lang} listed`) : V('unk', `${lang}: not stated`));
  }
  return out.slice(0, 6);
}
const V_ICON = { yes: '✓', no: '✗', maybe: '!', unk: '?', info: '•', ask: '→' };
// $ / $$ / $$$ for online prices (per million output tokens): up to $0.50, up to $3, more.
export const priceScale = (f) => !Number.isFinite(f) || f <= 0 ? '' : f <= 0.5 ? '$' : f <= 3 ? '$$' : '$$$';
const SHORT = [
  [/^Fits your (\d+) GB$/, 'Fits $1 GB'], [/^Fits your Mac's (\d+) GB.*/, 'Fits your Mac'], [/^Fits your (\d+) GB graphics card.*/, 'Fits GPU (fast)'], [/^Fits your (\d+) GB \(runs on the processor.*/, 'Fits $1 GB (slow)'], [/^Too big for your graphics card.*/, 'Slow: not on GPU'], [/^Needs ~([\d.]+) GB, more than your .*/, 'Needs $1 GB'], [/^May fit your .*/, 'May fit'], [/^Tight on your .*/, 'Tight fit'],
  [/^Too big to run at home: needs ~([\d.]+) GB.*/, 'Server only ($1 GB)'], [/^Runs on your own device, ([\d.]+) GB memory or more.*/, 'Runs at home, $1 GB+'], [/^Runs on your own device$/, 'Runs at home'],
  [/^Online only: no download$/, 'Online only'], [/^Runs on a computer with Python.*/, 'Python setup'], [/^Downloadable, but needs.*/, 'Needs setup'], [/^No version to run yourself found$/, 'No download'],
  [/^(?:Also )?[Ff]ree online$/, 'Free online'], [/^(?:Also online|Online) from \$[\d.]+ per million tokens \((\$+)\)$/, 'Online $1'], [/^(?:Also online|Online)$/, 'Online'],
  [/^Free to download$/, 'Free'], [/^API works in (.+)$/, 'API in $1'], [/^API not available in (.+)$/, 'No API in $1'], [/^(.+): not stated$/, '$1 ?'],
  [/^No sign-up, open license$/, 'Open license'], [/^Download without signing in$/, 'No sign-in'], [/^Commercial use allowed$/, 'Commercial OK'], [/^No commercial use$/, 'Non-commercial'],
  [/^License terms unclear$/, 'License ?'], [/^Not available in (.+)$/, 'Not in $1'], [/^Choose your country.*/, 'Your country?'], [/^Free trial only$/, 'Trial only'],
  [/^Free to download \(App Store\).*/, 'Free app'], [/^Price not stated$/, 'Price ?'], [/^Pay without a card.*/, 'No card needed'], [/^Card-free ways to pay \(.*\) only in some places.*/, 'No card: ?'], [/^Card-free ways to pay are for other countries.*/, 'Cards only here'], [/^Card-free ways to pay in some countries.*/, 'No card: some countries'],
  [/^Paid plans take cards only$/, 'Cards only'], [/^Custom license.*/, 'Custom license'], [/^Gated: .*|^Sign-in needed.*/, 'Sign-in needed'], [/^Works offline on your phone$/, 'Offline'], [/^No (.+) listed$/, 'No $1'],
];
export const shortVerdict = (t) => { for (const [re, s] of SHORT) if (re.test(t)) return t.replace(re, s); return t.length > 26 ? `${t.slice(0, 24).trim()}…` : t; };
// Wordier chips get shorter words or an icon on cards (decision 120); the full sentence stays in the tooltip and for screen readers.
const CHIP_SHORT = [[/^Custom license$/, 'License'], [/^Python setup$/, 'Python']];
const CHIP_ICON = { Python: '🐍' };
const chipShort = (t) => { let s2 = shortVerdict(t); for (const [re, x] of CHIP_SHORT) if (re.test(s2)) s2 = s2.replace(re, x); return s2; };
// The fit chip carries the memory bar (decision 120): "✓ Fits · 2.5 of 32 GB" with a thin bar inside the chip.
function fitChip(r, x) {
  const need = r.hardware?.min_memory_gb; if (!need || !view.mem) return null;
  const pct = Math.max(3, Math.min(100, Math.round((need / view.mem) * 100)));
  const bar = need <= view.mem * 0.8 ? 'ok' : need <= view.mem ? 'tight' : 'no';
  const sh = shortVerdict(x.text).replace(/^Fits [\d.]+ GB/, 'Fits').replace(/^Needs [\d.]+ GB$/, 'Too big');
  return `<li class="vc v-${x.state} vc-fit bar-${bar}" style="--pct:${pct}%" title="${esc(`${x.text}. Needs about ${need} GB of your ${view.mem} GB`)}"><span aria-hidden="true"><span class="v-ic">${V_ICON[x.state]}</span> ${esc(sh)} <span class="fit-n">· ${esc(need)} of ${esc(view.mem)} GB</span></span><span class="vh">${esc(`${x.text}. Needs about ${need} GB of your ${view.mem} GB.`)}</span></li>`;
}
// Picks in the Find pane use still shorter words (decision 122): "✓ Kuwait · ✓ Free · ✓ No card"; the full sentence stays.
const PICK_SHORT = [[/^Works in (.+)$/, '$1'], [/^Free plan$/, 'Free'], [/^Free online$/, 'Free'], [/^Free app$/, 'Free'], [/^No card needed$/, 'No card'], [/^Speaks (.+)$/, '$1']];
const pickShort = (t) => { let s2 = chipShort(t); for (const [re, x] of PICK_SHORT) if (re.test(s2)) s2 = s2.replace(re, x); return s2; };
// opts.tight: the pick words above; opts.inline: spans instead of a list (inside a pick row's summary); opts.skip: verdicts to leave out.
export function verdictChips(r, max = 5, opts = {}) {
  // The fit chip stays even when every card shares its verdict: its numbers are this listing's own.
  let all = verdicts(r).filter((x) => x.fit || !view.common.includes(x.text));
  if (opts.skip) all = all.filter((x) => !opts.skip(x));
  // "Free" is said once: free to download and also free online make one chip.
  const fd = all.find((x) => x.text === 'Free to download'); const fo = all.find((x) => /^Also free online$/.test(x.text));
  if (fd && fo) { all = all.filter((x) => x !== fo); fd.text = 'Free to download, and also free online'; fd.short = 'Free'; }
  const v = all.slice(0, max);
  const [wrap, item] = opts.inline ? ['span', 'span'] : ['ul', 'li'];
  return v.length ? `<${wrap} class="vchips${opts.tight ? ' vchips-tight' : ''}">${v.map((x) => (!opts.inline && x.fit && fitChip(r, x)) || (() => { const sh = x.short && !opts.tight ? x.short : (opts.tight ? pickShort : chipShort)(x.short && opts.tight ? x.short : x.text); const ic = CHIP_ICON[sh] || V_ICON[x.state]; return `<${item} class="vc v-${x.state}" title="${esc(x.text + (termTip(x.text.match(TERM_RE)?.[0] || '') ? `: ${termTip(x.text.match(TERM_RE)[0])}` : ''))}"><span aria-hidden="true"><span class="v-ic">${ic}</span> ${esc(sh)}</span><span class="vh">${esc(x.text)}</span></${item}>`; })()).join('')}</${wrap}>` : '';
}
// A small coloured circle with the maker's initials, built here (no outside images), so long lists are easier to scan.
// Apps (decision 123): the app's own icon from its official App Store listing, linked (never stored here), lazy, decorative
// (the name is next to it); it covers the monogram, which shows again if the image fails (the image removes itself).
const ICON_OK = /^https:\/\/is\d+-ssl\.mzstatic\.com\//;
export const appIcon = (r) => r?.type === 'app' && ICON_OK.test(r.official_store?.icon || '') ? r.official_store.icon : '';
export function monogram(r) {
  const who = String(r.publisher_name || r.publisher || '?');
  const words = who.replace(/[^\p{L}\p{N} ]+/gu, ' ').trim().split(/\s+/).filter(Boolean);
  const ini = (words.length > 1 ? words[0][0] + words[1][0] : (words[0] || '?').slice(0, 2)).toUpperCase();
  let h = 0; for (const ch of who.toLowerCase()) h = (h * 31 + ch.codePointAt(0)) >>> 0;
  const ic = appIcon(r);
  return `<span class="mono mono-${h % 8}${ic ? ' has-ic' : ''}" aria-hidden="true">${esc(ini)}${ic ? `<img class="app-ic" src="${esc(ic)}" alt="" width="40" height="40" loading="lazy" decoding="async" referrerpolicy="no-referrer" onerror="this.parentNode.classList.remove('has-ic');this.remove()">` : ''}</span>`;
}
// What makes a listing interesting right now: new this week, trending, talked about on X, reviewed on YouTube, verified.
// Small icons in the card's name line (decision 120); each says what it means as a tooltip and to screen readers.
const sig = (icon, label, cls = '', count = '') => `<span class="sig${cls}" role="img" aria-label="${esc(label)}" title="${esc(label)}">${icon}${count ? `<span class="sig-n" aria-hidden="true">${esc(count)}</span>` : ''}</span>`;
export function signals(r, now = Date.now()) {
  const s = r.signals || {}; const out = [];
  if (s.new_at) { const d = Math.max(0, Math.floor((now - new Date(s.new_at)) / 86400000)); if (d <= 7) out.push(sig('🆕', `New: added to CleverFox ${d ? `${d} day${d > 1 ? 's' : ''} ago` : 'today'}`, ' sig-new')); }
  if (s.trending) out.push(sig('🔥', 'Trending on Hugging Face when we found it'));
  if (s.x) out.push(sig('💬', `${s.x} recent post${s.x > 1 ? 's' : ''} on X${s.xl ? `, ${s.xl} likes` : ''}`, '', fmtK(s.x)));
  if (s.torrent === 1) out.push(sig('🧲', 'Official torrent: the maker publishes a torrent for the weights'));
  else if (s.torrent === 2) out.push(sig('🧲', 'Community torrent mirror whose files CleverFox checked against the maker\'s original'));
  if (s.yt) out.push(sig('▶️', `${s.yt} YouTube video${s.yt > 1 ? 's' : ''} about it`, '', String(s.yt)));
  if ((r.type === 'app' || r.type === 'host') && r.verification_status === 'verified') out.push(sig('✓', `Verified: ${verifiedHow(r) === 'automated' ? 'facts read automatically from the official pages; not checked by hand' : 'facts checked at the official pages, with quotes'}`, ' sig-ok'));
  return out.length ? `<span class="sigs">${out.join('')}</span>` : '';
}
export function verdictStrip(r, max = 6) {
  const v = verdicts(r).slice(0, max);
  return v.length ? `<ul class="verdicts">${v.map((x) => `<li class="v v-${x.state}"${x.title ? ` title="${esc(x.title)}"` : ''}><span class="v-ic" aria-hidden="true">${V_ICON[x.state]}</span> ${withTerms(x.text)}</li>`).join('')}</ul>` : '';
}

// A plain sentence of what it is, for imported listings whose description is only a template ("… published by X on Hugging Face").
const TEMPLATED = /^(?:[\w-]+ )?model published by .+ on Hugging Face|^Local model in the Ollama library|^(?:[\w-]+ )?model (?:run by its maker|published by .+) on Replicate|^(?:[\w-]+ )?model by .+, available through OpenRouter/;
// Datasets with only a template description: what the data is for, its languages and its size, in plain words.
const DS_FOR = { 'text-generation': 'chat and writing', 'question-answering': 'answering questions', robotics: 'robots', 'automatic-speech-recognition': 'speech recognition', 'text-to-speech': 'making speech',
  translation: 'translation', summarization: 'summaries', 'text-classification': 'sorting text', 'token-classification': 'finding names and places in text', 'image-classification': 'recognising pictures', 'object-detection': 'finding objects in pictures',
  'text-to-image': 'making pictures', 'image-to-text': 'describing pictures', 'image-text-to-text': 'chatting about pictures', 'visual-question-answering': 'questions about pictures', 'image-to-3d': '3D', 'text-to-3d': '3D', 'text-to-video': 'making videos',
  'video-text-to-text': 'understanding videos', 'table-question-answering': 'questions about tables', 'feature-extraction': 'search', 'sentence-similarity': 'search', 'text-retrieval': 'search', 'reinforcement-learning': 'reinforcement learning',
  'audio-classification': 'recognising sounds', 'fill-mask': 'language models', 'zero-shot-classification': 'sorting text', 'image-segmentation': 'cutting out objects in pictures', 'depth-estimation': 'depth in pictures' };
export const DS_TEMPLATE = /^Dataset published by .+ on Hugging Face/;
function datasetWhat(r) {
  const fors = [...new Set((r.tasks || []).filter((t) => t !== 'other').map((t) => DS_FOR[t] || t.replace(/-/g, ' ')))].slice(0, 3);
  const langs = Array.isArray(r.languages?.value) ? r.languages.value : [];
  const lang = langs.length > 3 ? `in ${langs.length} languages` : langs.length ? `in ${langs.map((c) => langName(c)).join(langs.length === 2 ? ' and ' : ', ')}` : '';
  const size = r.size_category ? r.size_category.replace(/^n</, 'under ').replace(/^(\S+)<n<(\S+)$/, '$1–$2').replace(/^n>/, 'over ') + ' examples' : '';
  const list = (xs) => xs.length > 1 ? `${xs.slice(0, -1).join(', ')}${xs.some((x) => / and /.test(x)) ? ',' : ''} and ${xs.at(-1)}` : xs[0];
  return `Data for training and testing AI${fors.length ? ` for ${list(fors)}` : ''}${lang ? `, ${lang}` : ''}${size ? ` (${size})` : ''}.`;
}
export function plainWhat(r, brief = false) {
  if (r.type === 'dataset' && DS_TEMPLATE.test(r.description || '')) return datasetWhat(r);
  if (r.type !== 'model' || !TEMPLATED.test(r.description || '')) return r.description;
  const g = r.answers?.good_for || []; const t = r.tasks || [];
  // What it does, by its stated task and what its own name says it is (decision 97): specific first, generic last.
  const nm = String(r.name || ''); const t0 = t[0] || '';
  const SPECIFIC = [
    [/upscal|super-?res|esrgan/i.test(nm), 'Makes pictures sharper and bigger (an upscaler)'],
    [/inpaint/i.test(nm), 'Fills in or replaces parts of a picture (inpainting)'],
    [/controlnet/i.test(nm), 'Makes pictures that follow a sketch, pose or outline (ControlNet)'],
    [/\blora\b|-lora|_lora/i.test(nm) && ['text-to-image', 'image-to-image'].includes(t0), 'Adds a style or subject to another image model (a LoRA add-on)'],
    [/\bocr\b|-ocr|ocr-|trocr|donut|nougat|got-ocr/i.test(nm), 'Reads text from pictures and documents (OCR)'],
    [t0 === 'image-to-text', 'Describes pictures in words (captions)'],
    [t0 === 'image-to-image' && /edit|kontext|instruct/i.test(nm), 'Edits pictures from what you ask for in words'],
    [t0 === 'image-to-image', 'Changes and transforms pictures you give it'],
    [t0 === 'text-to-image', 'Makes pictures from a description you type'],
    [t0 === 'image-to-video', 'Turns a picture into a short video'],
    [t0 === 'text-to-video', 'Makes short videos from a description you type'],
    [t0 === 'text-to-audio' && /music|song/i.test(nm), 'Makes music from a description you type'],
    [t0 === 'text-to-audio', 'Makes sounds or music from a description you type'],
    [t0 === 'audio-text-to-text', 'Listens to audio and answers questions about it'],
    [t0 === 'summarization', 'Shortens long text into a summary'],
    [t0 === 'any-to-any', 'Works with text, pictures and sound in one model'],
    [t0 === 'text-classification' && /sentiment|sst-?2|polarity/i.test(nm), 'Tells whether text sounds positive or negative (sentiment)'],
    [t0 === 'text-classification' && /emotion/i.test(nm), 'Tells which emotion a text shows'],
    [t0 === 'text-classification' && /toxic|moderat|guard|nsfw|safety|hate|offensive/i.test(nm), 'Flags harmful or unsafe text (moderation)'],
    [t0 === 'text-classification' && /lang(uage)?[-_]?(id|detect)|xlm-roberta-base-language/i.test(nm), 'Tells which language a text is in'],
    [t0 === 'text-classification' && /ai-?(text|generated)|detector|gpt-?2-output/i.test(nm), 'Tells whether text was written by AI'],
    [t0 === 'text-classification' && /nli|mnli|zero-?shot/i.test(nm), 'Sorts text into any labels you name (zero-shot)'],
    [t0 === 'video-text-to-text', 'Watches videos and answers questions about them'],
    [t0 === 'image-text-to-video', 'Turns a picture and a description into a short video'],
    [t0 === 'zero-shot-classification', 'Sorts text into any labels you name (zero-shot)'],
    [t0 === 'audio-to-audio', 'Changes or cleans up audio (for example, removes noise)'],
    [t0 === 'token-classification', 'Picks out names, places, dates and similar in text'],
    [t0 === 'object-detection', 'Finds and labels objects in pictures'],
    [t0 === 'image-classification', 'Tells what a picture shows'],
    [t0 === 'depth-estimation', 'Works out how far away things are in a picture'],
    [t0 === 'image-segmentation' || t0 === 'mask-generation', 'Cuts out objects or backgrounds from pictures'],
  ].find(([ok]) => ok)?.[1];
  const what = SPECIFIC ? SPECIFIC : t.includes('automatic-speech-recognition') ? 'Turns speech into text' : t.includes('text-to-speech') ? 'Turns text into speech'
    : g.includes('images') ? 'Makes and edits images' : g.includes('video') ? 'Makes videos' : g.includes('coding') ? 'Writes and explains code'
    : g.includes('vision') ? 'Chats about images and text' : g.includes('chat') || g.includes('writing') ? 'Chats and writes' : g.includes('translation') ? 'Translates text'
    : /rerank/i.test(r.name) || t.includes('text-ranking') ? 'Re-orders search results by how well they answer the question (a reranker, not a chatbot)'
    : g.includes('search') ? 'Finds text with a similar meaning, for search tools (an embedding model, not a chatbot)' : t.includes('text-classification') ? 'Sorts text into labels (not a chatbot)' : 'An AI model';
  // Downloadable but without a one-click format: it still runs on a computer with Python tools.
  const dl = (r.distributions || []).some((d) => d.availability === 'downloadable');
  const where = r.local_ready ? ', and runs on your own device' : dl && r.platforms ? (r.answers?.online ? ', online or on your computer with Python tools' : ', on your computer with Python tools') : r.answers?.online ? ', online through API providers' : '';
  if (/diariz/i.test(r.name)) return 'Tells who spoke when in a recording (speaker diarization), rather than writing the words down.';
  // Language scope, when stated: "Turns Japanese speech into text." / "Turns speech into text in 99 languages."
  const langs = Array.isArray(r.languages?.value) ? r.languages.value : [];
  let w = what;
  // Embeddings and rerankers: which languages they understand ("-en" in the name, or the languages listed).
  if (/^(Finds text|Re-orders)/.test(what)) {
    const head = what.replace(/ \((an embedding model|a reranker), not a chatbot\)$/, ''); const kind = what.match(/\((an embedding model|a reranker), not a chatbot\)/)?.[1] || '';
    const scope = langs.length === 1 || (!langs.length && /(?:^|[-_])en(?:[-_]|$)/i.test(r.name)) ? `in ${langName(langs[0] || 'en')} text` : langs.length > 3 ? `in ${langs.length} languages` : !langs.length && /multilingual|-m3\b|xlm|labse/i.test(r.name) ? 'in many languages' : '';
    return `${head}${scope ? ` ${scope}` : ''}${kind ? ` (${kind}, not a chatbot)` : ''}.`;
  }
  // Translation: the pair its own name states ("opus-mt-en-ru": English to Russian; "mul": many languages), else the languages listed.
  if (what === 'Translates text') {
    const L = (c) => (c === 'mul' ? 'many languages' : langName(c) !== c ? langName(c) : null);
    const m = String(r.name).toLowerCase().match(/(?:^|[-_])([a-z]{2,3})-([a-z]{2,3})$/);
    const list = (xs) => xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : xs[0];
    if (m && L(m[1]) && L(m[2]) && m[1] !== m[2]) return `Translates ${L(m[1])} into ${L(m[2])}${m[2] === 'mul' ? '' : ''}.`;
    if (langs.length >= 2 && langs.length <= 5) return `Translates between ${list(langs.map((c) => langName(c)))}.`;
    if (langs.length > 5) return `Translates between ${langs.length} languages.`;
  }
  if (langs.length === 1 && langs[0] !== 'en' && langName(langs[0])) w = what.replace(/^Turns speech/, `Turns ${langName(langs[0])} speech`).replace(/^Turns text into speech/, `Reads ${langName(langs[0])} text out loud`).replace(/^Chats and writes$/, `Chats and writes in ${langName(langs[0])}`);
  else if (langs.length === 1 && langs[0] === 'en' && /speech/.test(what)) w = `${what} (English)`;
  else if (langs.length > 3 && /^(Turns speech|Turns text into speech|Translates|Chats)/.test(what)) w = `${what} in ${langs.length} languages`;
  // Chat models: what else it's good for, from its stated abilities ("also understands images, uses tools and reasons step by step").
  if (/^Chats|^Writes and explains code/.test(what)) {
    const EXTRA = [...(/code/.test(what) ? [['chat', 'chats'], ['writing', 'writes text']] : []), ['vision', 'understands images'], ['tools', 'uses tools (agents)'], ['reasoning', 'reasons step by step'], ...(/code/.test(what) ? [] : [['coding', 'writes code']]), ['math', 'solves maths'], ['translation', 'translates'], ['speech', 'works with speech']];
    const extras = EXTRA.filter(([k]) => g.includes(k) && !(k === 'vision' && /images/.test(what))).map(([, t]) => t).slice(0, 3);
    if (extras.length) w = `${w}; also ${extras.length > 1 ? `${extras.slice(0, -1).join(', ')} and ${extras.at(-1)}` : extras[0]}`;
  }
  return brief ? `${w}.` : `${w}${where}.`; // brief (cards): where it runs is already a chip
}

// Flags: warnings always, then at most a few notable positives. Everything else goes in the quiet facts line.
export function cardBadges(r) {
  const warn = []; const calm = []; const good = []; const a = r.answers || {}; const ah = r.type === 'app' || r.type === 'host';
  // Routine facts about how a listing was collected are calm notes, not warnings (decision 113); a failed check stays a warning.
  if (r.verification_status === 'check_failed') warn.push(badge('⚠️ Last check failed', 'b-warn'));
  else if (r.verification_status !== 'verified' && ah) {
    const fc = factChecks(r); const done = fc.filter((f) => f.check || f.partly);
    if (done.length) calm.push(`<span class="badge b-info fact-badge" title="${esc(fc.map((f) => f.check ? `✓ ${f.label}: ${checkTitle(f.check)}` : f.partly ? `✓ ${f.label}: ${payNames(f.partly.methods)} checked; not yet: ${payNames(f.partly.rest)}` : `? ${f.label}: not yet checked`).join('\n'))}">✓ ${esc(done.map((f) => f.check ? f.label.toLowerCase() : 'some ways to pay').join(', '))} checked · rest not yet</span>`);
    else calm.push(`<span class="badge b-info" title="${r.research ? 'Read automatically from its official pages, with quotes' : 'From search results'}; nobody has compared these facts with the official pages yet">${r.research ? 'Collected automatically' : 'Not yet checked by hand'}</span>`);
  }
  if (r.warning === 'dont_touch') warn.push(badge('☠️ Don\'t touch', 'b-no'));
  else if (r.warning === 'reported') warn.push(badge('⚠️ Reported', 'b-warn'));
  if (r.possibly_discontinued) warn.push(`<span class="badge b-warn" title="${esc(r.possibly_discontinued.reason)}">⚠️ Possibly discontinued</span>`);
  if (r.listing_status?.value === 'removed_at_source') warn.push(`<span class="badge b-warn" title="Its page at the source no longer exists (checked ${esc(fmtDate(r.listing_status.checked_at))}); kept here for the record">⚠️ Removed at its source</span>`);
  if (r.lookalikes?.count) warn.push(`<span class="badge b-warn" title="${esc(`${r.lookalikes.count} App Store apps use the name ${r.lookalikes.brand} but come from other sellers. The official one is by ${r.official_store?.seller}.`)}">⚠️ ${r.lookalikes.count} look-alike apps</span>`);
  if (r.access_check?.changed?.length) calm.push(`<span class="badge b-info" title="A pricing, payment or availability page changed on ${esc(fmtDate(r.access_check.changed[0].changed_at))}, after these facts were checked">Prices may have changed</span>`);
  else if (r.access_check?.stale) calm.push(`<span class="badge b-info" title="Access facts checked ${esc(fmtDate(r.access_check.facts_checked_at))}">Facts over 6 months old</span>`);
  if (a.uncensored) warn.push(`<span class="badge b-warn" title="Changed by someone other than the maker to refuse fewer requests">✂️ Uncensored</span>`);
  const eci = (r.independent_benchmarks || []).find((x) => x.id === 'epoch_eci'); const aai = (r.independent_benchmarks || []).find((x) => x.id === 'aa_intelligence');
  if (eci && !r.power?.eci) good.push(`<span class="badge b-ok" title="Epoch Capabilities Index (Epoch AI), an independent score">🧠 ECI ${esc(eci.display)}</span>`);
  else if (aai) good.push(`<span class="badge b-ok" title="Artificial Analysis Intelligence Index, an independent score">🧠 AA ${esc(aai.display)}</span>`);
  if (a.x_praised) good.push(`<span class="badge b-ok" title="Praised on X by several accounts, with likes and reposts">📣 Praised on X</span>`);
  if ((r.type === 'app' || r.type === 'host') && r.access?.local_currency_pricing?.value === true) good.push(badge('💱 Local prices', 'b-ok'));
  return [...warn, ...calm, ...good.slice(0, Math.max(0, 3 - warn.length - calm.length))].join('');
}
// The quiet facts line: raw details for people who want them (license once, size, downloads, platforms…).
export function metaLine(r) {
  const m = []; const a = r.answers || {};
  const lic = known(r.license) ? (r.license.value === 'custom' ? 'custom license' : r.license.value) : null;
  if (r.type === 'model') {
    if (known(r.availability) && r.availability.value !== 'downloadable') m.push(AVAIL_LABELS[r.availability.value] || r.availability.value);
    if (known(r.parameters)) { const ps = String(r.parameters.value).split(/\s*,\s*/).filter(Boolean).map((x) => x.replace(/(\d)([kmbt])\b/g, (m, d, u) => d + u.toUpperCase())); m.push(ps.length > 4 ? `${ps.length} sizes: ${ps[0]} to ${ps[ps.length - 1]} parameters` : ps.length > 1 ? `${ps.length} sizes: ${ps.slice(0, -1).join(', ')} and ${ps[ps.length - 1]} parameters` : `${ps[0]} parameters`); }
    const langs = Array.isArray(r.languages?.value) ? r.languages.value : [];
    if (langs.length && !(langs.length === 1 && langs[0] === 'en') && !TEMPLATED.test(r.description || '')) m.push(langs.length > 3 ? `${langs.length} languages` : langs.map(langName).join(', ')); // templated ones say it in their description
    const dl = downloadCount(r); if (dl) m.push(`${dl >= 1e7 ? 'very popular: ' : dl >= 1e6 ? 'popular: ' : ''}${fmtNum(dl)} downloads`);
    const runs = (r.popularity || []).reduce((n, p) => n + (p.runs || 0), 0); if (runs) m.push(`${fmtNum(runs)} runs on Replicate`);
    if (a.benchmarks && !r.independent_benchmarks?.length) m.push(`${a.benchmarks} self-reported benchmark${a.benchmarks > 1 ? 's' : ''}`);
  } else if (r.type === 'dataset') {
    if (r.size_category && !DS_TEMPLATE.test(r.description || '')) m.push(r.size_category.replace('n<', '< ').replace('<n<', ' to ').replace('K', 'K rows').replace('M', 'M rows'));
    const langs = Array.isArray(r.languages?.value) ? r.languages.value : [];
    if (langs.length && !(langs.length === 1 && langs[0] === 'en') && !DS_TEMPLATE.test(r.description || '')) m.push(langs.length > 3 ? `${langs.length} languages` : langs.map(langName).join(', '));
    if (r.paper_urls?.length) m.push('has a paper');
  } else {
    if (r.categories?.length) m.push(r.categories.slice(0, 3).join(', '));
    if (r.type === 'host' && Array.isArray(r.data_centers?.value)) { const cs = [...new Set(r.data_centers.value.map((d) => d.country))]; if (cs.length) m.push(`data centers ${cs.map(flag).join(' ')}`); }
    if (r.official_store?.rating) m.push(`⭐ ${r.official_store.rating} on the App Store`);
  }
  const nv = Array.isArray(r.variants) ? r.variants.length : r.variants; if (nv) m.push(`+${nv} other version${nv > 1 ? 's' : ''}`);
  const nc = Array.isArray(r.copies) ? r.copies.length : r.copies; if (nc) m.push(`+${nc} community version${nc > 1 ? 's' : ''}`);
  if (r.copy_of) m.push(`community version of ${typeof r.copy_of === 'object' ? r.copy_of.name : 'a listed model'}`);
  return m.length ? `<p class="meta">${m.map(withTerms).join('<span class="sep"> · </span>')}</p>` : '';
}

// The card's quiet facts, short, at the end of its chip row (decision 120): "1B–3B · 90.3M ⬇", each with its full words.
export function cardMeta(r) {
  const m = []; const a = r.answers || {}; const add = (short, full = short) => m.push(`<span title="${esc(full)}"><span aria-hidden="true">${esc(short)}</span><span class="vh">${esc(full)}</span></span>`);
  if (r.type === 'model') {
    if (known(r.availability) && r.availability.value !== 'downloadable') add(AVAIL_LABELS[r.availability.value] || r.availability.value);
    if (known(r.parameters)) { const ps = String(r.parameters.value).split(/\s*,\s*/).filter(Boolean).map((x) => x.replace(/(\d)([kmbt])\b/g, (q, d, u) => d + u.toUpperCase())); add(ps.length > 1 ? `${ps[0]}–${ps[ps.length - 1]}` : ps[0], ps.length > 1 ? `${ps.length} sizes: ${ps.join(', ')} parameters` : `${ps[0]} parameters`); }
    const langs = Array.isArray(r.languages?.value) ? r.languages.value : [];
    if (langs.length && !(langs.length === 1 && langs[0] === 'en') && !TEMPLATED.test(r.description || '')) add(langs.length > 3 ? `${langs.length} languages` : langs.map(langName).join(', '));
    const dl = downloadCount(r); if (dl) add(`${fmtNum(dl)} ⬇`, `${dl >= 1e7 ? 'Very popular: ' : dl >= 1e6 ? 'Popular: ' : ''}${fmtNum(dl)} downloads`);
    const runs = (r.popularity || []).reduce((n, p) => n + (p.runs || 0), 0); if (runs) add(`${fmtNum(runs)} runs`, `${fmtNum(runs)} runs on Replicate`);
    if (a.benchmarks && !r.independent_benchmarks?.length) add(`${a.benchmarks} self-reported`, `${a.benchmarks} self-reported benchmark${a.benchmarks > 1 ? 's' : ''}`);
  } else if (r.type === 'dataset') {
    if (r.size_category && !DS_TEMPLATE.test(r.description || '')) add(r.size_category.replace('n<', '< ').replace('<n<', ' to ').replace('K', 'K rows').replace('M', 'M rows'));
    const langs = Array.isArray(r.languages?.value) ? r.languages.value : [];
    if (langs.length && !(langs.length === 1 && langs[0] === 'en') && !DS_TEMPLATE.test(r.description || '')) add(langs.length > 3 ? `${langs.length} languages` : langs.map(langName).join(', '));
    const dl = downloadCount(r); if (dl) add(`${fmtNum(dl)} ⬇`, `${fmtNum(dl)} downloads`);
    if (r.paper_urls?.length) add('paper', 'Has a paper');
  } else {
    if (r.categories?.length) add(r.categories.slice(0, 3).join(', '));
    if (r.type === 'host' && Array.isArray(r.data_centers?.value)) { const cs = [...new Set(r.data_centers.value.map((d) => d.country))]; if (cs.length) add(cs.slice(0, 6).map(flag).join('') + (cs.length > 6 ? ` +${cs.length - 6}` : ''), `Data centers in ${cs.map(countryName).join(', ')}`); }
    if (r.official_store?.rating) add(`⭐ ${r.official_store.rating}`, `${r.official_store.rating} stars on the App Store`);
  }
  const nv = Array.isArray(r.variants) ? r.variants.length : r.variants; if (nv) add(`+${nv} version${nv > 1 ? 's' : ''}`, `${nv} other version${nv > 1 ? 's' : ''}`);
  const nc = Array.isArray(r.copies) ? r.copies.length : r.copies; if (nc) add(`+${nc} community`, `${nc} community version${nc > 1 ? 's' : ''}`);
  if (r.copy_of) add(`version of ${typeof r.copy_of === 'object' ? r.copy_of.name : 'a listed model'}`, `Community version of ${typeof r.copy_of === 'object' ? r.copy_of.name : 'a listed model'}`);
  return m.length ? `<span class="cmeta">${m.join('<span class="sep" aria-hidden="true"> · </span>')}</span>` : '';
}
// What sets it apart, as one short line (decision 120); the full sentences are the tooltip, for screen readers and in Details.
export function standoutShort(r) {
  const full = r.stand_out || []; if (!full.length) return '';
  const short = (r.stand_short || full).filter(Boolean); if (!short.length) return '';
  return `<p class="standout" title="${esc(full.join(' · '))}"><span aria-hidden="true">${short.map(esc).join(' · ')}</span><span class="vh">${esc(full.join('. '))}.</span></p>`;
}
// Source as a small ⓘ link: hover or long-press shows where the fact came from and when.
// Where it runs: 🪟 Windows · 🍎 macOS · 🐧 Linux · 📱 Phone · ☁️ Cloud, each from its runtimes.
export const PLATFORMS = { windows: ['🪟', 'Windows'], macos: ['🍎', 'macOS'], linux: ['🐧', 'Linux'], phone: ['📱', 'Phone'], cloud: ['☁️', 'Cloud'] };
const viaName = (v) => view.runtimes?.[v]?.name || v;
export function platformIcons(r) {
  if (!r.platforms) return '';
  return Object.keys(PLATFORMS).filter((p) => r.platforms[p]).map((p) => PLATFORMS[p][0]).join('');
}
export function platformLine(r) {
  if (!r.platforms) return '';
  const parts = Object.keys(PLATFORMS).filter((p) => r.platforms[p]).map((p) => `<span class="it" title="${esc(`${PLATFORMS[p][1]} via ${r.platforms[p].map(viaName).join(', ')}`)}">${PLATFORMS[p][0]} ${PLATFORMS[p][1]}</span>`);
  const via = [...new Set(Object.values(r.platforms).flat())].filter((v) => view.runtimes?.[v]);
  return `<p class="ln">🏃 <strong>Runs on:</strong> ${parts.join('<span class="sep"> · </span>')}${via.length ? ` <span class="muted">via ${via.map((v) => `<a href="${esc(view.runtimes[v].docs)}" rel="noopener" target="_blank">${esc(view.runtimes[v].name)}</a>`).join(', ')}</span>` : ''}</p>`;
}
export function src(c) {
  if (!known(c) || !c.source_url) return '';
  const type = { official: 'official', third_party: 'third-party', independently_verified: 'independently verified', web_reported: 'public reports' }[c.source_type] || '';
  let host = '';
  try { host = new URL(c.source_url).hostname.replace(/^www\./, ''); } catch { /* bad URL */ }
  // A fact with its own check (decision 127) is ✔ whatever the listing's status: confirmed at the official source, with a quote.
  if (c.check) return `<a class="src-i src-ok" href="${esc(c.check.url || c.source_url)}" rel="noopener" target="_blank" title="${esc(checkTitle(c.check))}" aria-label="Source: ${esc(host)}, checked">✔</a>`;
  const sure = ctx.verified && ['official', 'independently_verified'].includes(c.source_type);
  return `<a class="src-i ${sure ? 'src-ok' : 'src-auto'}" href="${esc(c.source_url)}" rel="noopener" target="_blank" title="${sure ? 'Checked at the source' : 'Read automatically, not checked by hand'}: ${esc(host)} · ${esc(type)} · ${esc(fmtDate(c.observed_at))}" aria-label="Source: ${esc(host)}${sure ? ', checked' : ', collected automatically'}">${sure ? '✔' : '~'}</a>`;
}
// Per-fact checks (decision 127): which price and payment facts were confirmed at an official source, and how.
export const CHECK_BY = { review: 'official pages read', app_store: 'App Store data', google_play: 'Google Play listing', f_droid: 'F-Droid', licence: 'licence stated by the repository', hf_space: 'Hugging Face docs and Space status' };
// A quote that is an official API field ("formattedPrice":"Free") shows as code, not inside extra quotation marks.
const quoteText = (q) => { const t = String(q).slice(0, 140); return /^"[A-Za-z_]+"\s*:/.test(t) ? `<code>${esc(t)}</code>` : `“${esc(t)}”`; };
export const checkTitle = (k) => `Checked at the official source (${CHECK_BY[k.by] || k.by}${k.archived ? `, archived copy of ${fmtDate(k.archived)}` : ''}), ${fmtDate(k.at)}${k.quote ? `: “${String(k.quote).slice(0, 140)}”` : ''}`;
export function factChecks(r) {
  const a = r.access || {}; const out = [];
  if (known(a.free)) out.push({ key: 'free', label: 'Free plan', check: a.free.check || null });
  const pm = a.payment_methods;
  if (Array.isArray(pm?.value) && pm.value.length) {
    const methods = pm.value.map((m) => m.method); const done = pm.check ? (pm.check.methods || methods) : [];
    const all = methods.every((m) => done.includes(m));
    out.push({ key: 'payment_methods', label: 'Ways to pay', check: pm.check && all ? pm.check : null, partly: pm.check && !all ? { check: pm.check, methods: pm.value.filter((m) => done.includes(m.method)), rest: pm.value.filter((m) => !done.includes(m.method)) } : null });
  }
  return out;
}
function factChecksList(r) {
  const fc = factChecks(r); if (!fc.length || !fc.some((f) => f.check || f.partly)) return '';
  const li = (f) => f.check ? `<li><span class="yes">✓</span> ${esc(f.label)}: checked (${esc(CHECK_BY[f.check.by] || f.check.by)}, ${esc(fmtDate(f.check.at))})${f.check.quote ? ` <span class="muted">${quoteText(f.check.quote)}</span>` : ''}</li>`
    : f.partly ? `<li><span class="yes">✓</span> ${esc(f.label)}: ${esc(payNames(f.partly.methods))} checked (${esc(CHECK_BY[f.partly.check.by] || f.partly.check.by)}); <span class="unknown">?</span> ${esc(payNames(f.partly.rest))} not yet checked</li>`
      : `<li><span class="unknown">?</span> ${esc(f.label)}: not yet checked</li>`;
  return `<ul class="fact-checks">${fc.map(li).join('')}</ul>`;
}
// "Is this your app?" (decision 127): a maker tells us only the address of their official pricing page.
export const ISSUE_REPO = 'https://github.com/jamalxcode/CleverFox';
export function makerLink(r) {
  if (!(r.type === 'app' || r.type === 'host') || r.verification_status === 'verified') return '';
  const q = new URLSearchParams({ template: 'official-page.yml', title: `Official pricing page: ${r.name}`, listing: r.id });
  return `<p class="ln muted maker-ln">Is this your ${r.type === 'host' ? 'service' : 'app'}? <a href="${ISSUE_REPO}/issues/new?${esc(q.toString())}" rel="noopener" target="_blank">Tell us the address of its official pricing page</a> so we can check it.</p>`;
}
export const unknownTxt = '<span class="unknown">? not stated</span>';
export const countryList = (v) => v.map((c) => `${flag(c)} ${esc(countryName(c))}`).join(', ');
const gb = (bytes) => bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : `${Math.round(bytes / 1e6)} MB`;
const ok = '<span class="yes">✓</span>'; const bad = '<span class="no">✗</span>';
const item = (emoji, html, title = '') => `<span class="it"${title ? ` title="${esc(title)}"` : ''}>${emoji} ${html}</span>`;
const line = (items) => { const xs = items.filter(Boolean); return xs.length ? `<p class="ln">${xs.join('<span class="sep"> · </span>')}</p>` : ''; };
const claimVal = (c, fmt = (v) => esc(v)) => known(c) ? `${fmt(c.value)}${src(c)}` : null;
const DEVICE_SHORT = [[4, '📱 phone / Pi'], [8, '💻 8 GB laptop'], [16, '💻 16 GB laptop / Mac'], [24, '🎮 24 GB GPU / 32 GB Mac'], [48, '🖥️ 48 GB GPU / 64 GB Mac'], [96, '🖥️ 128 GB Mac / multi-GPU'], [Infinity, '🏢 server GPUs']];
const deviceShort = (g) => DEVICE_SHORT.find(([m]) => g <= m)[1];
const fitMark = (g) => !view.mem ? '' : g <= view.mem * 0.8 ? ` ${ok}` : g <= view.mem ? ' ⚠' : ` ${bad}`;
const licText = (v) => v === 'custom' ? term('custom license') : esc(v);

// Access and payment in two or three lines (apps, hosts, paid APIs).
const PERIOD = { month: '/ month', year: '/ year', once: 'once', hour: '/ hour', million_tokens: 'per million tokens', credit_pack: 'credit pack' };
export function priceLine(a) {
  const ps = a?.prices || [];
  if (!ps.length) return '';
  const money = (p) => { try { return new Intl.NumberFormat('en', { style: 'currency', currency: p.currency, maximumFractionDigits: 2 }).format(p.amount); } catch { return `${p.amount} ${p.currency}`; } };
  return `<p class="ln">💰 ${ps.slice(0, 4).map((p) => `<span class="it">${esc(p.plan)}: <strong>${esc(money(p))}</strong> ${esc(PERIOD[p.period] || '')}${p.country ? ` <span class="muted">(${esc(countryName(p.country))})</span>` : ''}${src(p)}</span>`).join('<span class="sep"> · </span>')}</p>`;
}
export function accessFacts(a) {
  if (!a) return line([item('💳', unknownTxt)]);
  const pm = methodsOf(a);
  const freeTxt = known(a.free) ? `${esc(FREE_LABELS[a.free.value] || a.free.value)}${src(a.free)}` : null;
  const av = a.countries_available?.value; const un = a.countries_unavailable?.value;
  const where = view.country && (av || un) ? (availableIn(a, view.country) === 'yes' ? `${ok} ${flag(view.country)} ${esc(countryName(view.country))}` : availableIn(a, view.country) === 'no' ? `${bad} ${flag(view.country)} ${esc(countryName(view.country))}` : null) : null;
  return line([
    freeTxt && item('🆓', freeTxt, a.free_limits || ''),
    pm.length && item('💳', `${payNoCard(a, view.country || 'ZZ') ? `${ok} no card needed` : pm.some((m) => cardFree(m) && methodWhere(m, view.country || 'ZZ') === 'unknown') ? `<span class="unknown">?</span> no card: ${view.country ? `not stated for ${esc(countryName(view.country))}` : 'some places'}` : !view.country && pm.some(cardFree) ? '! no card: some countries' : `${bad} card only`}${src(a.payment_methods)}`),
    pm.length && item('', pm.map((m) => `<span class="chip" title="${esc(m.note || '')}">${esc(METHOD_LABELS[m.method] || m.method)}${m.note ? '*' : ''}</span>`).join(' ')),
  ]) + line([
    where && item('📍', where),
    av === 'all_except_listed' && item('🌍', `most countries${Array.isArray(un) && un.length ? `, not ${un.map(flag).join('')}` : ''}${src(a.countries_available)}`),
    Array.isArray(av) && item('🌍', `${av.length > 6 ? `${av.length} countries` : countryList(av)}${src(a.countries_available)}`),
    known(a.signup_requirements) && item('📝', `${esc(String(a.signup_requirements.value).slice(0, 80))}${src(a.signup_requirements)}`),
    known(a.local_currency_pricing) && item('💱', `${a.local_currency_pricing.value ? `${ok} local prices` : 'USD/EUR prices'}${src(a.local_currency_pricing)}`),
  ]);
}

// ---- details: labelled facts (label: value), with jargon linked to the glossary ----
const row = (label, html, gl) => html ? `<div class="fr"><dt>${esc(label)}${gl ? ` <a class="gl" href="${esc(view.base)}glossary/#${gl}" title="What does this mean?" aria-label="What does ${esc(label.toLowerCase())} mean?">?</a>` : ''}</dt><dd>${html}</dd></div>` : '';
// Issue 19 (review 2): sign-in for downloading (the download gate) and for hosted use (an API needs a key, so an
// account with the provider) are separate answers. "No sign-in needed" only for a listing you can download freely.
export function apiProviders(r) {
  const names = (r.online || []).map((p) => p.name || p.provider).filter(Boolean);
  for (const d of r.distributions || []) if (['api', 'aggregator', 'replicate'].includes(d.source) || d.availability === 'api_only') { try { names.push(d.source === 'aggregator' || d.source === 'api' ? linkHost(d.url) : SOURCE_LABELS[d.source] || d.source); } catch { names.push(SOURCE_LABELS[d.source] || d.source); } }
  return [...new Set(names.filter(Boolean))];
}
const linkHost = (u) => { const h = new URL(u).hostname.replace(/^www\./, ''); return /openrouter\.ai$/.test(h) ? 'OpenRouter' : h; };
export function signInText(r) {
  const a = r.answers || {};
  const dl = (r.distributions || []).some((d) => ['downloadable', 'gated'].includes(d.availability)) || r.type === 'dataset';
  const gated = a.gate && a.gate !== 'none';
  const api = r.type === 'model' ? apiProviders(r) : [];
  const apiTxt = api.length ? `🔑 online use needs an account (an API key) with ${esc(api.slice(0, 3).join(', '))}${api.length > 3 ? ` +${api.length - 3}` : ''}` : '';
  if (!dl) return apiTxt || `<span class="unknown">? not stated</span>`;
  const dlTxt = gated ? `🔒 ${esc(GATE_TEXT[a.gate] || a.gate)}` : `${ok} no sign-in needed${api.length ? ' to download' : ''}`;
  return apiTxt ? `${dlTxt} · ${apiTxt}` : dlTxt;
}
export function factsTable(r) {
  const a = r.answers || {}; const rows = []; const unknown = [];
  const f = (label, c, fmt = (v) => esc(v), gl) => { if (c === undefined) return; const v = claimVal(c, fmt); if (!v) { unknown.push(label.toLowerCase()); return; } rows.push(row(label, v, gl)); };
  if (a.good_for?.length) rows.push(row('Good for', esc(a.good_for.map((c) => CAPS[c] || c).join(' · '))));
  const isFree = ['free_download', 'free', 'free_tier', 'trial'].includes(a.free);
  const lic = r.license && known(r.license) ? `${licText(r.license.value)}${a.license_kind === 'open' ? ` · ${ok} commercial use` : a.license_kind === 'non_commercial' ? ` · ${bad} no commercial use` : ''}${src(r.license)}` : null;
  if (r.type === 'model' || r.type === 'dataset') {
    const sizes = (r.distributions || []).map((d) => d.file_size_bytes).filter(Boolean).sort((x, y) => x - y);
    const viaPy = !a.runs_locally && r.platforms && (r.distributions || []).some((d) => d.availability === 'downloadable');
    if (r.type === 'model') rows.push(row('Run it yourself', a.runs_locally ? `${ok} yes${r.local_runtimes?.length ? ` <span class="muted">with ${esc(r.local_runtimes.join(', '))}</span>` : ''}${sizes.length ? ` · download from ${gb(sizes[0])}` : ''}` : viaPy ? `! with Python tools (no one-click app version)${sizes.length ? ` · download from ${gb(sizes[0])}` : ''}` : `${bad} no version to run yourself`, 'local'));
    else if (sizes.length) rows.push(row('Download', `from ${gb(sizes[0])}`));
    rows.push(row('Cost', isFree ? `${ok} ${esc(FREE_TEXT[a.free])}` : a.free === 'paid' ? `${bad} paid` : unknownTxt, 'free-tier'));
    rows.push(row('Sign-in', signInText(r)));
    rows.push(row('License', lic || unknownTxt, 'open-weights'));
  }
  if (r.platforms) {
    const parts = Object.keys(PLATFORMS).filter((p) => r.platforms[p]).map((p) => `<span title="${esc(`${PLATFORMS[p][1]} via ${r.platforms[p].map(viaName).join(', ')}`)}">${PLATFORMS[p][0]} ${PLATFORMS[p][1]}</span>`);
    const via = [...new Set(Object.values(r.platforms).flat())].filter((v) => view.runtimes?.[v]);
    rows.push(row('Runs on', `${parts.join('<span class="sep"> · </span>')}${via.length ? ` <span class="muted">via ${via.map((v) => `<a href="${esc(view.runtimes[v].docs)}" rel="noopener" target="_blank">${esc(view.runtimes[v].name)}</a>`).join(', ')}</span>` : ''}`));
  }
  // List records (data/<type>.json) carry only min_memory_gb and recommended_gb, no options: the page falls back to
  // them when a listing's full record can't be loaded (issue 10).
  const hwOpts = Array.isArray(r.hardware?.options) && r.hardware.options.length ? r.hardware.options : r.hardware?.min_memory_gb ? [{ memory_gb: r.hardware.min_memory_gb, recommended_gb: r.hardware.recommended_gb }] : null;
  if (hwOpts) {
    const o = hwOpts; const rec = o[0].recommended_gb || o[0].memory_gb;
    rows.push(row('Memory', `needs ~${o[0].memory_gb} GB${fitMark(o[0].memory_gb)} · <strong>${rec} GB recommended</strong> <span class="muted">(${esc(deviceShort(rec))})</span>`, 'memory'));
    if (o.length > 1) rows.push(row('Sizes', o.map((x) => `<span class="chip" title="${x.download_gb ? `${x.download_gb} GB download · ` : ''}needs ~${x.memory_gb} GB${x.context_tokens ? ` · ${esc(fmtCtx(x.context_tokens))} context` : ''}">${esc(x.label)} → ${x.recommended_gb || x.memory_gb} GB${fitMark(x.memory_gb)}</span>`).join(' '), 'bit'));
    rows.push(row('Good to know', `A processor alone works, slowly · a graphics card is fast if it fits · on a Mac the memory is shared${r.hardware.moe ? ' · MoE: faster than its size' : ''} <span class="muted">(estimates)</span>`));
  }
  if (r.type === 'model') {
    const bm = r.benchmarks || []; const ind = r.independent_benchmarks || [];
    const IND_NAMES = { epoch_eci: 'Epoch index', aa_intelligence: 'AA index' }; // list records keep only id and display
    const indChip = (x) => { const lbl = esc(String(x.label || IND_NAMES[x.id] || x.id || 'score').replace('Epoch Capabilities Index', 'Epoch index').replace('AA Intelligence Index', 'AA index')); const on = scoreSize(r, x.applies_to); const onTxt = on ? ` <span class="muted">(${esc(on)})</span>` : ''; return x.url ? `<a class="chip" href="${esc(x.url)}" rel="noopener" target="_blank" title="${esc(`${x.source || ''}${x.detail ? ' · ' + x.detail : ''}${x.observed_at ? ` · checked ${fmtDate(x.observed_at)}` : ''}`)}">${lbl} <strong>${esc(x.display)}</strong>${onTxt}</a>` : `<span class="chip">${lbl} <strong>${esc(x.display)}</strong>${onTxt}</span>`; };
    const more = [a.good_for?.includes('chat') && '<a href="https://lmarena.ai/leaderboard" rel="noopener" target="_blank">LMArena ↗</a>', a.good_for?.includes('search') && '<a href="https://huggingface.co/spaces/mteb/leaderboard" rel="noopener" target="_blank">MTEB ↗</a>'].filter(Boolean).join(' · ');
    rows.push(row('How smart', [ind.length && `${ind.map(indChip).join(' ')} <span class="muted">independent</span>`, bm.length && `${bm.slice(0, 4).map((x) => `<span class="chip">${esc(x.benchmark)} <strong>${esc(typeof x.value === 'number' ? +x.value.toFixed(1) : x.value)}</strong></span>`).join(' ')} <span class="muted">self-reported</span>`, !ind.length && !bm.length && '<span class="unknown">no benchmark results yet</span>', more && `<span class="muted">leaderboards:</span> ${more}`].filter(Boolean).join(' · '), 'benchmark'));
    const cw = r.context_tokens || r.ollama?.context || r.distributions?.find((d) => d.context)?.context;
    if (cw) rows.push(row('Context', `${esc(fmtCtx(cw))} ${term('tokens')} <span class="muted">(how much text it can take in at once)</span>`, 'tokens'));
    const feats = [a.good_for?.includes('reasoning') && '🧠 thinks step by step', a.good_for?.includes('tools') && '🛠️ uses tools', a.good_for?.includes('vision') && '👁️ sees images', r.hardware?.moe && '⚡ MoE'].filter(Boolean);
    if (feats.length) rows.push(row('Features', feats.join(' · ')));
    const langs = Array.isArray(r.languages?.value) ? r.languages.value : [];
    if (langs.length) rows.push(row('Languages', `<span title="${esc(langs.map(langName).join(', '))}">${esc(langs.length > 6 ? `${langs.length} languages` : langs.map(langName).join(', '))}</span>${src(r.languages)}`));
    else unknown.push('languages');
  }
  if (a.uncensored || a.barriers?.length) rows.push(row('Watch out', [a.uncensored && '✂️ <strong>uncensored</strong>: changed to refuse fewer requests', ...(a.barriers || []).map((x) => `🚧 ${esc(x)}`)].filter(Boolean).join(' · '), a.uncensored ? 'uncensored' : null));
  f('Publisher country', r.publisher_region, (v) => `${flag(v)} ${esc(countryName(v))}`);
  if (r.type === 'model') {
    f('Release date', r.released_at);
    if (r.first_published && known(r.first_published)) rows.push(row('First on Hugging Face', claimVal(r.first_published)));
    f('Parameters', r.parameters, undefined, 'params');
  }
  if (r.type === 'dataset') { if (r.size_category) rows.push(row('Rows', esc(r.size_category))); if (r.formats?.length) rows.push(row('Formats', esc(r.formats.join(', ')))); f('Languages', r.languages, (v) => Array.isArray(v) ? esc(v.length > 6 ? `${v.length} languages` : v.map(langName).join(', ')) : esc(v)); }
  if (r.type === 'app') { if (r.categories?.length) rows.push(row('Category', esc(r.categories.join(', ')))); f('Interface languages', r.interface_languages, (v) => Array.isArray(v) ? esc(v.length > 6 ? `${v.length} languages` : v.map(langName).join(', ')) : esc(v)); }
  if (r.type === 'host') { if (r.kinds?.length) rows.push(row('Offers', esc(r.kinds.map((k) => KIND_LABELS[k] || k).join(', ')))); f('Data centers', r.data_centers, (v) => v.map((d) => `<span title="${esc(d.city_or_region || '')}">${flag(d.country)} ${esc(countryName(d.country))}</span>`).join(', ')); f('GPUs', r.gpu_types, (v) => Array.isArray(v) ? esc(v.join(', ')) : esc(v)); f('Data residency', r.data_residency, (v) => esc(String(v))); }
  if (r.type === 'model' && r.relations?.length) {
    const REL = { uncensored_variant_of: 'uncensored variant of', finetune_of: 'fine-tune of', adapter_of: 'adapter for', merge_of: 'merge of', quantization_of: 'quantization of', variant_of: 'variant of', successor_of: 'successor of' };
    const to = (x, label) => x.listing ? `<a href="${esc(view.base + x.listing)}">${esc(x.name || label)}</a>` : x.url ? `<a href="${esc(x.url)}" rel="noopener" target="_blank">${esc(label)}</a>` : esc(label);
    rows.push(row('Made from', r.relations.slice(0, 2).map((x) => { const t = String(x.target || x.target_id || x.id || ''); const label = t.replace('https://huggingface.co/', '').split('/').slice(t.startsWith('cf:') ? -1 : 0).join('/') || '?'; return `${esc(REL[x.type] || x.type || 'related to')} ${x.listing || x.url ? to(x, label) : /^https?:/.test(t) ? `<a href="${esc(t)}" rel="noopener" target="_blank">${esc(label)}</a>` : esc(label)}`; }).join('; ')));
    const direct = new Set((r.origin?.parents || []).map((p) => p.hf_id));
    const up = (r.origin?.originals || []).filter((o) => !direct.has(o.hf_id));
    if (up.length) rows.push(row('🌱 Original', `${up.map((o) => `${to(o, o.hf_id)}${o.chain.length > 2 ? ` <span class="muted">(${o.chain.length - 1} steps up)</span>` : ''}`).join(', ')} <span class="muted" title="${esc(`Traced through ${r.origin.source}${up.some((o) => !o.complete) ? '; the chain stops where a model page couldn\'t be read' : ''}`)}">ⓘ</span>`));
  }
  const dv = r.discovered_via;
  const found = dv?.source === 'host-watch' ? 'found on CleverFox\'s regional hosting watch list' : dv?.source === 'openrouter' && r.type === 'host' ? `an API provider listed by <a href="https://openrouter.ai/" rel="noopener" target="_blank">OpenRouter</a>` : dv?.source === 'openface' ? `found in <a href="https://openface.co/" rel="noopener" target="_blank">OpenFace</a>'s open-model archive` : dv?.source === 'nostrface' ? `found in <a href="https://nostrface.co/" rel="noopener" target="_blank">NostrFace</a>'s open index of model and dataset torrents` : dv?.source === 'x' ? `spotted on X ${esc(fmtDate(dv.created_at))} <a href="${esc(dv.url)}" rel="noopener" target="_blank">post ↗</a>` : dv?.source === 'huggingface-new' ? `new on Hugging Face ${esc(fmtDate(dv.created_at))}${dv.why === 'trending' ? ', trending' : /watched maker/.test(dv.why || '') ? ', from a maker CleverFox watches' : ''}` : dv?.source === 'youtube' ? `in a ${esc(dv.author || '')} video ${esc(fmtDate(dv.created_at))} <a href="${esc(dv.url)}" rel="noopener" target="_blank">watch ↗</a>` : dv?.source === 'llm-releases' ? `listed on <a href="${esc(dv.url)}" rel="noopener" target="_blank">llm-releases.com</a>` : dv?.source === 'replicate' ? `new on <a href="${esc(dv.url)}" rel="noopener" target="_blank">Replicate</a>`
    : dv?.source === 'openrouter' ? `new on <a href="${esc(dv.url)}" rel="noopener" target="_blank">OpenRouter</a> ${esc(fmtDate(dv.created_at))}`
    : dv?.source === 'maker-blog' ? `in ${esc(dv.author || 'its maker')}'s news ${esc(fmtDate(dv.created_at))} <a href="${esc(dv.url)}" rel="noopener" target="_blank">read ↗</a>`
    : dv?.source === 'hf-papers' ? `with a paper on Hugging Face <a href="${esc(dv.url)}" rel="noopener" target="_blank">read ↗</a>`
    : dv?.source === 'hackernews' ? `on Hacker News ${esc(fmtDate(dv.created_at))} <a href="${esc(dv.url)}" rel="noopener" target="_blank">discussion ↗</a>`
    : dv?.source === 'bluesky' ? `on Bluesky ${esc(fmtDate(dv.created_at))} <a href="${esc(dv.url)}" rel="noopener" target="_blank">post ↗</a>`
    : dv?.source === 'app-store' ? `researched automatically from the <a href="${esc(dv.url)}" rel="noopener" target="_blank">App Store</a>`
    : dv?.source === 'product-hunt' ? `researched automatically after its <a href="${esc(dv.url)}" rel="noopener" target="_blank">Product Hunt launch</a>`
    : dv?.source === 'lmstudio' ? `in <a href="${esc(dv.url)}" rel="noopener" target="_blank">LM Studio's model catalog</a>${dv.created_at ? ` (updated ${esc(fmtDate(dv.created_at))})` : ''}`
    : dv?.source === 'ollama-new' ? `new in the <a href="${esc(dv.url)}" rel="noopener" target="_blank">Ollama library</a>`
    : FOUND_APP[dv?.source] ? `researched automatically: ${FOUND_APP[dv.source]} <a href="${esc(dv.url)}" rel="noopener" target="_blank">source ↗</a>` : '';
  if (found) rows.push(row('Found', found));
  return `<h3 class="dh"${view.base ? ' id="facts"' : ''}>📋 The facts</h3>${LEGEND}<dl class="facts">${rows.join('')}</dl>${unknown.length ? `<p class="ln muted">❓ Not stated anywhere we checked: ${esc(unknown.join(', '))}</p>` : ''}`;
}

// ---- "Using it in [country]": availability, free plan, every way to pay with its note written out, sign-up, prices ----
export function usingBox(r, a = r.access, what = 'it') {
  if (!a) return '';
  const c = view.country; const cn = c ? countryName(c) : '';
  const opts = [...countryNames.entries()].sort((x, y) => x[1].localeCompare(y[1])).map(([k, n]) => `<option value="${esc(k)}"${k === c ? ' selected' : ''}>${flag(k)} ${esc(n)}</option>`).join('');
  const where = view.base ? `<select class="use-country" aria-label="Your country"><option value="">your country…</option>${opts}</select>` : c ? `${flag(c)} ${esc(cn)}` : 'your country';
  const rows = [];
  const av = a.countries_available?.value; const un = a.countries_unavailable?.value;
  const general = av === 'all_except_listed' ? `most countries${Array.isArray(un) && un.length ? `, except ${countryList(un)}` : ''}` : Array.isArray(av) ? (av.length > 8 ? `${av.length} countries` : countryList(av)) : null;
  const store = Array.isArray(a.app_store_countries?.value) && a.app_store_countries.value.length ? a.app_store_countries : null;
  const viaStore = !general && store; // no official list: the App Store's own countries answer instead of "not stated" (decision 113)
  if (c) { const s = availableIn(a, c); rows.push(row('Available', `${s === 'yes' ? `${ok} yes, in ${esc(cn)}${viaStore ? ' <span class="muted">(its App Store)</span>' : ''}` : s === 'no' ? `${bad} not in ${esc(cn)}` : `<span class="unknown">? not stated for ${esc(cn)}</span>`}${general ? ` <span class="muted">· ${general}</span>` : viaStore ? ` <span class="muted">· in the App Store in ${store.value.length} countries</span>` : ''}${src(viaStore ? store : a.countries_available)}`)); }
  else rows.push(row('Available', general ? `${general}${src(a.countries_available)}` : viaStore ? `in the App Store in ${store.value.length} countries${src(store)}` : `${unknownTxt}${view.base ? '' : ' · <span class="muted">choose your country above</span>'}`));
  if (known(a.free)) rows.push(row('Free plan', `${a.free.value === 'paid_only' ? bad : ok} ${esc(FREE_LABELS[a.free.value] || a.free.value)}${a.free_limits ? ` <span class="muted">· ${esc(a.free_limits)}</span>` : ''}${src(a.free)}`, 'free-tier'));
  const pm = methodsOf(a);
  if (pm.length) {
    // With a country: yours first, the rest folded (decision 88). Without one: ways that work everywhere first,
    // ways that only work in some countries folded (decision 113). "Other" is shown by its brand name.
    const regional = (m) => !methodFor(m, 'ZZ');
    const here = (m) => c ? methodFor(m, c) : !regional(m);
    const unsureHere = (m) => c && methodWhere(m, c) === 'unknown';
    const sorted = [...pm].sort((x, y) => (here(y) - here(x)) || (cardFree(y) - cardFree(x)));
    const nc = noCardRoutes(r, c, a); const noCardHere = nc.direct.length > 0;
    const where = (m) => Array.isArray(m.countries) && m.countries.length && !(m.note && m.countries.some((k) => m.note.includes(countryName(k)))) ? ` <span class="muted">(only in ${esc(m.countries.length > 4 ? `${m.countries.length} countries` : m.countries.map(countryName).join(', '))})</span>` : '';
    const li = (m) => `<li${here(m) ? '' : ' class="elsewhere"'}>${businessOnly(m) && !CARDS.includes(m.method) ? '<span title="Business accounts only">🏢</span>' : !cardFree(m) ? '💳' : here(m) ? ok : '·'} <strong>${esc(shortPay(m))}</strong>${businessOnly(m) ? ' <span class="muted">(business accounts only)</span>' : ''}${m.note && m.method !== 'other' ? ` <span class="muted">· ${esc(m.note)}</span>` : m.note && shortPay(m) !== m.note ? ` <span class="muted">· ${esc(m.note)}</span>` : ''}${where(m)}${here(m) || !c ? '' : unsureHere(m) ? ` <span class="unknown">(? not stated for ${esc(cn)})</span>` : ` <span class="muted">(not for ${esc(cn)})</span>`}</li>`;
    const mine = sorted.filter(here); const other = sorted.filter((m) => !here(m));
    const playTxt = nc.play.length ? `<span class="yes">✓ Direct: cards only · In the Android app: Google Play takes ${esc(payNames(nc.play))} in ${esc(cn)}</span>` : '';
    rows.push(row('Ways to pay', `<ul class="pay">${mine.map(li).join('')}</ul>${other.length ? `<details class="pay-more"><summary>+${other.length} ${c ? (other.every(unsureHere) ? `not stated for ${esc(cn)}` : 'for other countries') : 'only in some countries'}</summary><ul class="pay">${other.map(li).join('')}</ul></details>` : ''}${noCardHere ? `<span class="yes">✓ You can pay without a ${term('card', 'no card')}${c ? ` in ${esc(cn)}` : ''}</span>` : playTxt || (nc.unsure.length ? `<span class="unknown">? Card-free ways (${esc(payNames(nc.unsure))}) are only in some places, not named: not stated for ${esc(cn)}</span>` : !c && nc.elsewhere.length ? '<span class="muted">Card-free ways work in some countries: choose yours to see</span>' : nc.elsewhere.length && c ? `<span class="muted">The card-free ways listed are for other countries</span>` : '<span class="muted">Paid plans take cards only</span>')}${src(a.payment_methods)}`, 'no-card'));
  } else rows.push(row('Ways to pay', unknownTxt));
  if (known(a.signup_requirements)) rows.push(row('Sign-up', `${esc(a.signup_requirements.value)}${src(a.signup_requirements)}`));
  if (known(a.local_currency_pricing)) rows.push(row('Prices', `${a.local_currency_pricing.value ? `${ok} in local currency` : 'in US dollars or euros'}${src(a.local_currency_pricing)}`));
  return `<section class="using"><h3 class="dh">🌍 Using ${esc(what)} in ${where}</h3><dl class="facts">${rows.join('')}</dl>${r.access === a ? playLine(r) + priceLine(a) : ''}</section>`;
}

// "In short" (decision 113): one line answering the visitor's first question, before any detail.
export function answerLine(r) {
  const parts = [];
  if (r.type === 'app' || r.type === 'host') {
    const a = r.access; if (!a) return '';
    const c = view.country; const cn = c ? countryName(c) : '';
    if (c) { const s = availableIn(a, c); if (s === 'yes') parts.push(`works in ${esc(cn)}`); else if (s === 'no') parts.push(`<strong>not available in ${esc(cn)}</strong>`); else parts.push(`not stated whether it works in ${esc(cn)}`); }
    const fr = a.free?.value; if (fr === 'free') parts.push('free'); else if (fr === 'free_tier') parts.push('has a free plan'); else if (fr === 'trial') parts.push('free trial only'); else if (fr === 'paid_only') parts.push('paid only');
    const pm = methodsOf(a);
    if (fr !== 'free' && pm.length) {
      const nc = noCardRoutes(r, c);
      if (nc.direct.length) parts.push(`to pay without a card, use ${esc(payNames(nc.direct))}`);
      else if (nc.play.length) parts.push(`paying directly takes cards only; in the Android app, Google Play takes ${esc(payNames(nc.play, 2))}`);
      else if (nc.unsure.length) parts.push(`card-free ways to pay (${esc(payNames(nc.unsure, 2))}) are only in some places, not stated for ${esc(cn)}`);
      else if (!c && nc.elsewhere.length) parts.push('choose your country to see how you can pay there');
      else parts.push('paying needs a card');
    }
  } else {
    for (const v of verdicts(r)) { if (v.state === 'unk' || v.state === 'ask') continue; parts.push(withTerms(v.text.charAt(0).toLowerCase() + v.text.slice(1))); if (parts.length === 3) break; }
  }
  if (!parts.length) return '';
  const t = parts.join('; '); return `<p class="answer"><strong>In short:</strong> ${t.charAt(0) === '<' ? t : t.charAt(0).toUpperCase() + t.slice(1)}.</p>`;
}
// Listing pages: a bar to jump to each part.
function jumpBar(r) {
  const j = [['overview', 'Overview'], ['start', 'Get it'], (r.type === 'app' || r.type === 'host') && ['using', 'Where it works & paying'], ['facts', 'Facts'], ['sources', 'Sources'], ['reactions', 'Reactions']].filter(Boolean);
  return `<nav class="jump" aria-label="On this page">${j.map(([id, t]) => `<a href="#${id}">${esc(t)}</a>`).join('')}</nav>`;
}
// Re-renders the listing on its own page with the visitor's choices (device, country, language) from this browser.
export function listingInner(r) {
  setCtx(r);
  const region = known(r.publisher_region) ? ` ${flag(r.publisher_region.value)}` : '';
  return `<div class="card-head"><h1 id="overview">${esc(displayName(r))}</h1>${nameIdLine(r)}<span class="pub">${esc(r.publisher_name || r.publisher)}${region}</span></div>
    ${view.base ? jumpBar(r) : ''}
    <p class="desc">${esc(plainWhat(r))}</p>${plainWhat(r) !== r.description ? `<p class="desc-src muted">${esc(r.description)}</p>` : ''}
    ${answerLine(r)}
    ${verdictStrip(r)}${dataNote(r)}
    <div class="badges">${cardBadges(r)}</div>
    ${metaLine(r)}
    ${detail(r)}`;
}

// Sources as names, not web addresses (decision 113): "App Store", "Hugging Face: org/name", or a docs page's title from its address.
const SITE_NAMES = [[/apps\.apple\.com/, 'App Store'], [/play\.google\.com/, 'Google Play'], [/microsoft\.com\/store|apps\.microsoft\.com/, 'Microsoft Store'], [/f-droid\.org/, 'F-Droid'], [/^github\.com/, 'GitHub', 2], [/^huggingface\.co/, 'Hugging Face', 2], [/^ollama\.com/, 'Ollama', 2], [/openrouter\.ai/, 'OpenRouter'], [/replicate\.com/, 'Replicate', 2], [/modelscope\.(?:cn|ai)/, 'ModelScope', 3]];
export function linkName(u, docs = false) {
  let x; try { x = new URL(u); } catch { return u; }
  const host = x.hostname.replace(/^www\./, ''); const segs = x.pathname.split('/').filter(Boolean);
  for (const [re, name, n] of SITE_NAMES) if (re.test(host)) { const p = n ? segs.slice(n === 3 ? 1 : 0, n === 3 ? 3 : n).join('/') : ''; return p && !['library', 'models', 'spaces'].includes(p) ? `${name}: ${p}` : name; }
  if (docs && segs.length) { const last = decodeURIComponent(segs[segs.length - 1]).replace(/\.\w+$/, '').replace(/^\d+[-_]/, '').replace(/[-_]+/g, ' ').trim(); if (last && !/^\d+$/.test(last) && last.length < 60) return `${last.charAt(0).toUpperCase()}${last.slice(1)} (${host})`; }
  return host;
}
export function detail(r) {
  setCtx(r);
  let h = '<div class="detail">';
  h += shareRow(r);
  if (!view.base) h += `${answerLine(r)}<div class="detail-verdicts">${verdictStrip(r)}</div>`; // the card shows short chips; here, the full sentences
  h += view.base ? `<div id="start">${startBlock(r)}</div>` : startBlock(r);
  // The card's short words in full (decision 120): how capable, what sets it apart, the quiet facts, and its name at the source.
  if (!view.base) h += `<div class="card-more">${powerLine(r)}${r.stand_out?.length ? `<p class="standout-full">✦ ${r.stand_out.map(esc).join('<span class="sep" aria-hidden="true"> · </span>')}</p>` : ''}${metaLine(r)}${displayName(r) !== r.name ? `<p class="ln muted">Name at its source: <code class="src-id">${esc(r.name)}</code></p>` : ''}</div>`;
  h += torrentBlock(r);
  h += mirrorBlock(r); // an anchor on listing pages ("How to start →" links here)
  h += moreDownloads(r);
  let ub = '';
  if (r.type === 'app' || r.type === 'host') ub += usingBox(r);
  if (r.type === 'model') for (const d of (r.distributions || []).filter((x) => x.access)) ub += usingBox(r, d.access, `the ${SOURCE_LABELS[d.source] || d.source}`);
  // "Cost & access" (decision 123) jumps here on listing pages: where it works and the ways to pay, or for models the
  // ways to use it online with their prices.
  if (view.base) h += '<span id="cost" class="anchor"></span>';
  h += view.base && ub ? `<div id="using">${ub}</div>` : ub;
  if (r.access_check?.changed?.length) h += `<p class="ln note-ln">ℹ️ A pricing or payment page changed on ${esc(fmtDate(r.access_check.changed[0].changed_at))}, after these facts were checked: check the official page before paying.</p>`;
  h += onlineLine(r);
  h += newsLine(r);
  h += factsTable(r);
  h += similarLine(r);
  if (!view.base) { h += xLine(r); h += ytLine(r); } // listing pages show these in their side panels
  if (r.possibly_discontinued) h += `<p class="ln warn-ln">⚠️ Possibly discontinued: ${esc(r.possibly_discontinued.reason)}. Check the official site before using or paying.</p>`;
  const linkList = (urls, max = 4, docs = false) => urls.slice(0, max).map((u) => `<a href="${esc(u)}" rel="noopener" target="_blank" title="${esc(u)}">${esc(linkName(u, docs))}</a>`).join(' · ') + (urls.length > max ? ` <span class="muted">+${urls.length - max}</span>` : '');
  const links = [...new Set([r.url, r.launch_url, ...(r.official_urls || []), ...(r.app_store_urls || [])].filter(Boolean))];
  const lrows = [];
  if (r.type === 'model') lrows.push(row('Get it from', (r.distributions || []).map((d) => `<a href="${esc(d.url)}" rel="noopener" target="_blank" title="${esc((AVAIL_LABELS[d.availability] || '') + (d.formats?.length ? ' · ' + d.formats.join(', ') : '') + (d.file_size_bytes ? ' · ' + gb(d.file_size_bytes) : ''))}">${esc(SOURCE_LABELS[d.source] || d.source)}${d.source === 'ollama' ? ' ' + esc(String(d.native_id).split(':')[1] || '') : ''}</a>`).join(' · ')));
  if (links.length) lrows.push(row('Official', linkList(links, 3)));
  if (r.documentation_urls?.length) lrows.push(row('Docs', linkList(r.documentation_urls, 4, true)));
  if (r.paper_urls?.length) lrows.push(row('Papers', r.paper_urls.slice(0, 4).map((u, i) => `<a href="${esc(u)}" rel="noopener" target="_blank">paper${r.paper_urls.length > 1 ? ' ' + (i + 1) : ''}</a>`).join(' · ')));
  if (r.variants?.length) lrows.push(row('Other versions', `${r.variants.slice(0, 6).map((v) => `<a href="${esc(v.url)}" rel="noopener" target="_blank" title="${esc(v.kind)}${v.downloads_30d ? ' · ↓ ' + fmtNum(v.downloads_30d) + ' a month' : ''}">${esc(v.name)}</a>${v.publisher !== r.publisher ? ` <span class="muted">by ${esc(v.publisher)}</span>` : ''}`).join(' · ')}${r.variants.length > 6 ? ` <span class="muted">+${r.variants.length - 6}</span>` : ''}`));
  if (Array.isArray(r.copies) && r.copies.length) lrows.push(row('Community versions', `${r.copies.slice(0, 8).map((c) => `<a href="${esc(view.base + c.path)}">${esc(c.name)}</a> <span class="muted">by ${esc(c.publisher)}</span>`).join(' · ')}${r.copies.length > 8 ? ` <span class="muted">+${r.copies.length - 8}</span>` : ''}`));
  if (lrows.length) h += `<h3 class="dh"${view.base ? ' id="sources"' : ''}>🔗 Sources and links</h3><dl class="facts">${lrows.join('')}</dl>`;
  else if (view.base) h += '<span id="sources"></span>';
  // How we checked this (decision 113): the check details, folded, instead of warnings.
  const vh = verifiedHow(r);
  const how = vh === 'manual' ? (r.verified_by ? `Checked by hand (${esc(r.verified_by)})` : 'Checked by hand at an official source') : vh === 'automated' ? (r.verified_by_rules ? `Confirmed automatically from official data (${esc(r.verified_by_rules)}); not checked by hand` : 'Read automatically from its official source; not checked by hand') : vh === 'unknown' ? 'Confirmed at an official source' : r.verification_status === 'check_failed' ? 'The last check failed' : r.research ? 'Collected automatically from its official pages, with quotes; not yet checked by hand' : 'Collected automatically; not yet checked by hand';
  h += `<details class="howcheck"><summary>How we checked this: ${how}</summary>${factChecksList(r)}${accessCheckLine(r)}<p class="ln muted">First seen ${esc(fmtDate(r.first_seen_at))} · ${r.evidence_urls?.length || 0} sources · <a href="${esc(view.base)}glossary/#verified">what "checked" means</a></p></details>`;
  h += makerLink(r);
  return h + '</div>';
}
// How well a listing suits the visitor's choices (device memory, country): 0 best, 1 unknown, 2 doesn't.
// Used to sort listings and highlight the best ones. Without choices, everything is 1.
export function suits(r) {
  let s = 1; let any = false;
  if (view.mem && r.type === 'model') {
    any = true;
    const need = r.hardware?.min_memory_gb;
    s = !need ? 1 : need <= view.mem * 0.8 ? 0 : need <= view.mem ? 1 : 2;
  }
  if (view.country && (r.type === 'app' || r.type === 'host' || (r.distributions || []).some((d) => d.access))) {
    any = true;
    const acc = r.access ? [r.access] : (r.distributions || []).map((d) => d.access).filter(Boolean);
    const av = acc.map((a) => availableIn(a, view.country));
    const dcHere = r.type === 'host' && Array.isArray(r.data_centers?.value) && r.data_centers.value.some((d) => d.country === view.country);
    const c = av.includes('no') && !av.includes('yes') ? 2 : (av.includes('yes') || dcHere) ? 0 : 1;
    const pay = acc.some((a) => canPayNoCard(r, view.country, a) || ['free', 'free_tier'].includes(a.free?.value)) ? 0 : 1;
    const countryScore = c === 2 ? 2 : c === 0 && pay === 0 ? 0 : 1; // available there and payable without a card (or free)
    s = Math.max(view.mem && r.type === 'model' ? s : 0, countryScore);
  }
  return any ? s : 1;
}
// One clear action per card, leading to the listing's "How to start".
// One main button (decision 113): "Download" for models that run on your own device, otherwise "Use it online" or "How to get it".
const goLabel = (r) => r.type === 'app' ? 'Open app' : r.type === 'host' ? 'See plans' : r.type === 'dataset' ? 'Get the data' : r.local_ready ? 'Download' : r.answers?.online ? 'Use it online' : 'How to get it';
// Compact cards (decision 120): one header line (monogram, name, maker, signals, main button, Details), one line of
// what it does and how capable it is, one short "sets it apart" line, then one chip row ending in size and downloads.
const cardCls = (r) => `${suits(r) === 0 && (view.mem || view.country) ? ' best' : ''}${(r.type === 'app' || r.type === 'host') && r.verification_status !== 'verified' ? ' candidate' : ''}`;
const pubHtml = (r) => `${esc(r.publisher_name || r.publisher)}${known(r.publisher_region) ? ` ${flag(r.publisher_region.value)}` : ''}`;
const goBtn = (r) => `<a class="card-go" href="${esc(view.base + listingPath(r))}#start">${esc(goLabel(r))} ↗</a>`;
function cardBody(r) {
  const what = String(plainWhat(r, true) || '').replace(/\.\s*$/, '');
  const pw = powerShort(r);
  return `<p class="desc">${esc(what)}${pw ? `<span class="sep" aria-hidden="true"> · </span>${pw}` : ''}</p>
    ${standoutShort(r)}
    <div class="crow">${verdictChips(r, 3)}${cardBadges(r)}${cardMeta(r)}</div>${dataNote(r)}`;
}
export function card(r) {
  // The main button sits outside the summary (no link inside the summary's button), placed in the header line by CSS;
  // "Details ▾" there lets clicks through to the summary under it.
  return `<li class="card${cardCls(r)}" id="${esc(r.id.replace(/[:/]/g, '-'))}"><span class="card-acts">${goBtn(r)}<span class="more" aria-hidden="true">Details ▾</span></span><details><summary>
    <div class="card-head">${monogram(r)}<div class="card-title"><h2>${esc(displayName(r))}</h2>${cardIdLine(r)}<span class="pub"><span class="sep" aria-hidden="true">· </span>${pubHtml(r)}</span>${signals(r)}</div></div>
    ${cardBody(r)}
  </summary><div class="detail-slot" data-id="${esc(r.id)}"></div></details></li>`;
}

// The List view (decision 120): one line per listing (name, maker, how capable, fit, free, license, size, downloads);
// a line opens in place into the full card and its details.
export function listRow(r) {
  const dl = downloadCount(r);
  const ps = r.type === 'model' && known(r.parameters) ? String(r.parameters.value).split(/\s*,\s*/).filter(Boolean).map((x) => x.replace(/(\d)([kmbt])\b/g, (q, d, u) => d + u.toUpperCase())) : [];
  const size = ps.length ? (ps.length > 1 ? `${ps[0]}–${ps[ps.length - 1]}` : ps[0]) : r.type === 'dataset' && r.size_category ? r.size_category : '';
  return `<li class="lrow${cardCls(r)}" id="${esc(r.id.replace(/[:/]/g, '-'))}"><details><summary class="lsum">${monogram(r)}
    <span class="lmain"><span class="lname">${esc(displayName(r))}</span> <span class="pub">${pubHtml(r)}</span>${powerShort(r) ? ` <span class="lpw">${powerShort(r)}</span>` : ''}</span>
    ${verdictChips(r, 3)}<span class="lmeta">${[size ? `<span title="${esc(ps.length > 1 ? `${ps.length} sizes: ${ps.join(', ')} parameters` : ps.length ? `${ps[0]} parameters` : 'Size')}">${esc(size)}</span>` : '', dl ? `<span title="${esc(`${fmtNum(dl)} downloads`)}">${esc(fmtNum(dl))} ⬇</span>` : ''].filter(Boolean).join(' · ')}</span>${signals(r)}<span class="lmore" aria-hidden="true">▾</span></summary>
    <div class="lcard">${cardBody(r)}<p class="lacts">${goBtn(r)} <a class="lpage" href="${esc(view.base + listingPath(r))}">Its page</a></p></div><div class="detail-slot" data-id="${esc(r.id)}"></div></details></li>`;
}

// ---- links: its own page, X reactions, sharing ----
// Each listing has a static page at l/<type>/<publisher>/<name>/ (written by tools/build.mjs).
export const listingPath = (r) => `l/${r.id.replace(/^cf:/, '').replace(':', '/')}/`;
export const listingUrl = (r) => `${view.site}${listingPath(r)}`;
// Live X search for the listing's name, for reviews and reactions.
export function xSearchUrl(r) {
  const name = r.name.replace(/\s*\(.*?\)\s*/g, ' ').trim();
  const q = name.length <= 3 ? `${name} ${r.publisher_name || r.publisher}` : /\s/.test(name) ? `"${name}"` : name;
  return `https://x.com/search?q=${encodeURIComponent(q)}&src=typed_query&f=live`;
}
// A live YouTube search for the listing, newest uploads first (like "Reactions on X"; no API quota used).
export function ytSearchUrl(r) {
  const name = r.name.replace(/\s*\(.*?\)\s*/g, ' ').trim();
  const q = name.length <= 3 ? `${name} ${r.publisher_name || r.publisher}` : `${/\s/.test(name) ? `"${name}"` : name}${r.type === 'host' ? ' GPU' : r.type === 'dataset' ? ' dataset' : ' AI'}`;
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}&sp=CAI%253D`;
}
// The action row: Save and Compare, then one "⋯ Share and more" menu (decision 113).
export function shareRow(r) {
  const url = listingUrl(r);
  const text = `${r.name} on CleverFox: ${(r.answers?.good_for || []).slice(0, 3).map((c) => (CAPS[c] || c).replace(/^\S+\s/, '')).join(', ') || r.description}`;
  return `<div class="share actions" data-url="${esc(url)}" data-title="${esc(r.name)}" data-text="${esc(text)}">
    <button type="button" class="share-btn save-btn" data-act="save" data-save="${esc(r.id)}" aria-pressed="false" hidden>☆ Save</button>
    <button type="button" class="share-btn compare-btn" data-compare="${esc(r.id)}" hidden>⚖️ Compare</button>
    <details class="menu"><summary class="share-btn">⋯ Share and more</summary><div class="menu-list">
      <button type="button" class="share-btn" data-act="copy">📋 Copy link</button>
      <button type="button" class="share-btn" data-act="share" hidden>📤 Share…</button>
      <a class="share-btn" href="https://x.com/intent/post?text=${encodeURIComponent(text)}&url=${encodeURIComponent(url)}" target="_blank" rel="noopener">𝕏 Post</a>
      <a class="share-btn" href="https://wa.me/?text=${encodeURIComponent(`${text} ${url}`)}" target="_blank" rel="noopener">💬 WhatsApp</a>
      ${view.base ? '' : `<a class="share-btn" href="${esc(view.base + listingPath(r))}">🔗 Its own page</a>`}
      <a class="share-btn" href="${esc(xSearchUrl(r))}" target="_blank" rel="noopener">👀 Reactions on X</a>
      <a class="share-btn" href="${esc(ytSearchUrl(r))}" target="_blank" rel="noopener">▶️ Videos on YouTube</a>
    </div></details>
  </div>`;
}
// Browser only: makes the share buttons work (copy, the phone's share menu), and plays a YouTube video when asked.
export function wireShare(root) {
  if (navigator.share) root.querySelectorAll?.('[data-act="share"]').forEach((b) => { b.hidden = false; });
  root.addEventListener('click', async (e) => {
    const b = e.target.closest?.('[data-act]'); if (!b) return;
    if (b.dataset.act === 'yt-play') {
      // Nothing loads from YouTube until the visitor presses play (privacy-enhanced mode, youtube-nocookie.com).
      const f = Object.assign(document.createElement('iframe'), { src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(b.dataset.yt)}?autoplay=1`, title: b.dataset.title || 'YouTube video', allow: 'autoplay; encrypted-media; picture-in-picture', allowFullscreen: true, loading: 'lazy' });
      f.className = 'yt-frame'; b.replaceWith(f);
      return;
    }
    const box = b.closest('.share');
    if (b.dataset.act === 'copy-cmd') {
      try { await navigator.clipboard.writeText(b.dataset.text); b.textContent = '✓ Copied'; } catch { prompt('Copy this command:', b.dataset.text); }
      setTimeout(() => { b.textContent = '📋 Copy'; }, 2000);
      return;
    }
    if (b.dataset.act === 'copy') {
      try { await navigator.clipboard.writeText(box.dataset.url); b.textContent = '✓ Copied'; } catch { prompt('Copy this link:', box.dataset.url); }
      setTimeout(() => { b.textContent = '📋 Copy link'; }, 2000);
    } else if (b.dataset.act === 'share') {
      try { await navigator.share({ title: box.dataset.title, text: box.dataset.text, url: box.dataset.url }); } catch { /* cancelled */ }
    }
  });
}

// ---- what people say on X ----
const fmtK = (n) => n >= 1e6 ? `${+(n / 1e6).toFixed(1)}M` : n >= 1e3 ? `${+(n / 1e3).toFixed(1)}K` : String(n || 0);
export function xLine(r) {
  const b = r.x_buzz;
  if (!b) return '';
  return line([item('📣', `<strong>On X:</strong> 👍 ${b.positive ?? b.praise_posts ?? 0} · 👎 ${b.critical ?? 0} · 💬 ${b.general ?? 0} <span class="muted">of ${b.posts} recent posts · ❤️ ${fmtK(b.total_likes ?? b.likes)} · checked ${esc(fmtDate(b.observed_at))}</span>`), `<span class="it"><a href="${esc(view.base + listingPath(r))}#x">see the posts →</a></span>`]);
}
// Side panel for a listing's own page: top posts by tone, shown with X's own embeds (links only stored).
export function xPanel(r) {
  const b = r.x_buzz;
  const live = `<a href="${esc(xSearchUrl(r))}" rel="noopener" target="_blank">👀 Latest posts on X ↗</a>`;
  if (!b || !b.posts) return `<aside class="xside xside-quiet" id="x"><p>💬 <span class="muted">No X posts saved for this one yet.</span> ${live}</p></aside>`;
  // Little signal (no likes, no clear praise or criticism): say so plainly instead of a row of zeros.
  if (!(b.total_likes ?? b.likes) && !b.positive && !b.critical) return `<aside class="xside" id="x"><h2>What people say on X</h2><p class="muted">Not much talk on X yet: ${b.posts} recent post${b.posts > 1 ? 's' : ''}, none with likes (checked ${esc(fmtDate(b.observed_at))}).</p><p>${live}</p></aside>`;
  const embed = (p) => `<blockquote class="twitter-tweet" data-dnt="true" data-conversation="none"><a href="${esc(p.url)}">${xHandle(p.author) ? `Post by ${esc(xHandle(p.author))}` : 'Post on X'} · ❤️ ${fmtK(p.likes)} · ${esc(fmtDate(p.created_at))}</a></blockquote>`;
  const group = (title, list) => list?.length ? `<h3>${title}</h3>${list.map(embed).join('')}` : '';
  const total = Math.max(1, b.posts);
  const bar = `<div class="tonebar" title="${b.positive} positive, ${b.critical} critical, ${b.general} general"><span class="t-pos" style="width:${(100 * (b.positive || 0) / total).toFixed(0)}%"></span><span class="t-crit" style="width:${(100 * (b.critical || 0) / total).toFixed(0)}%"></span></div>`;
  const shown = new Set();
  const uniq = (list) => (list || []).filter((p) => !shown.has(p.url) && shown.add(p.url));
  return `<aside class="xside" id="x"><h2>What people say on X</h2>
    <p class="ln">👍 <strong>${b.positive || 0}</strong> positive · 👎 <strong>${b.critical || 0}</strong> critical · 💬 <strong>${b.general || 0}</strong> general <span class="muted">of ${b.posts} recent posts</span></p>${bar}
    <p class="ln muted">❤️ ${fmtK(b.total_likes ?? b.likes)} likes · checked ${esc(fmtDate(b.observed_at))}${b.praised ? ' · 📣 praised by several accounts' : ''}</p>
    <p><button type="button" id="x-load" class="share-btn">▶ Show the posts <span class="muted">(loads content from X)</span></button></p>
    ${group('⭐ Most liked', uniq(b.top?.all))}${group('👍 Positive', uniq(b.top?.positive))}${group('👎 Critical', uniq(b.top?.critical))}${group('💬 General', uniq(b.top?.general))}
    <p class="muted src">Tone is sorted by simple word rules, so treat it as a rough guide. ${live}</p></aside>`;
}

// "What people show on YouTube": reviews found by searching "<name> review", and videos from makers' channels
// and release searches that name the listing. Links first; a video plays in the page only when pressed.
// An X author as @handle, or nothing for a numeric id (searches no longer ask X for usernames).
export const xHandle = (a) => (!a || /^\d+$/.test(String(a)) ? '' : `@${a}`);
export const ytReviewUrl = (r) => { const name = r.name.replace(/\s*\(.*?\)\s*/g, ' ').trim(); return `https://www.youtube.com/results?search_query=${encodeURIComponent(`${/\s/.test(name) ? `"${name}"` : name}${name.length <= 4 ? ` ${r.publisher_name || r.publisher}` : ''} review`)}`; };
const ytId = (v) => v.id || String(v.url || '').match(/[?&]v=([\w-]{11})/)?.[1];
export function ytPanel(r) {
  if (r.type === 'dataset') return '';
  const reviews = r.yt_reviews?.videos || [];
  const shown = new Set(reviews.map(ytId));
  const more = (r.yt_videos || []).filter((v) => !shown.has(ytId(v)));
  const links = `<a href="${esc(ytReviewUrl(r))}" rel="noopener" target="_blank">▶️ Reviews on YouTube ↗</a> · <a href="${esc(ytSearchUrl(r))}" rel="noopener" target="_blank">Latest videos ↗</a>`;
  if (!reviews.length && !more.length) return `<aside class="xside ytside xside-quiet" id="yt"><p>▶️ <span class="muted">${r.yt_reviews ? `No review videos found (checked ${esc(fmtDate(r.yt_reviews.checked_at))}).` : 'No videos saved for this one yet.'}</span> ${links}</p></aside>`;
  const vid = (v) => { const id = ytId(v); return `<li class="yt-item"><a href="${esc(v.url)}" rel="noopener" target="_blank">${esc(v.title)}</a> <span class="muted">${esc(v.channel || '')}${v.official ? ' · official' : ''} · ${esc(fmtDate(v.published_at))}</span>${id ? `<br><button type="button" class="share-btn yt-play" data-act="yt-play" data-yt="${esc(id)}" data-title="${esc(v.title)}">▶ Play here</button>` : ''}</li>`; };
  return `<aside class="xside ytside" id="yt"><h2>What people show on YouTube</h2>
    ${reviews.length ? `<h3>🔎 Reviews and walkthroughs</h3><ul class="yt-list">${reviews.map(vid).join('')}</ul>` : ''}
    ${more.length ? `<h3>📢 From makers and release news</h3><ul class="yt-list">${more.map(vid).join('')}</ul>` : ''}
    <p class="muted src">Found by YouTube search${r.yt_reviews ? `, checked ${esc(fmtDate(r.yt_reviews.checked_at))}` : ''}; not reviewed by CleverFox. Videos load from YouTube only when you press play. ${links}</p></aside>`;
}

// How fresh the access facts are, and whether their source pages changed or broke since (tools/recheck.mjs).
export function accessCheckLine(r) {
  const c = r.access_check;
  if (!c) return '';
  const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
  const parts = [];
  if (c.facts_checked_at) parts.push(item('🗓️', `access facts checked ${esc(fmtDate(c.facts_checked_at))}${c.stale ? ' <strong>(over 6 months ago: check the official page)</strong>' : ''}`));
  if (c.checked_at) parts.push(item('🔄', `source pages re-checked ${esc(fmtDate(c.checked_at))}`));
  let h = line(parts);
  if (c.changed?.length) h += `<p class="ln warn-ln">⚠️ ${c.changed.map((x) => `<a href="${esc(x.url)}" rel="noopener" target="_blank">${esc(host(x.url))}</a>`).join(', ')} changed on ${esc(fmtDate(c.changed[0].changed_at))}, after these facts were checked: prices, payments or countries may be out of date.</p>`;
  const LBL = { free: 'free', ...Object.fromEntries(Object.entries(METHOD_LABELS)) };
  const conf = (c.facts || []).filter((f) => f.status === 'confirmed');
  const miss = (c.facts || []).filter((f) => f.status !== 'confirmed');
  if (conf.length) h += `<p class="ln muted">✅ Found on the source page${conf.length > 1 ? 's' : ''}: ${esc([...new Set(conf.flatMap((f) => f.found.map((x) => LBL[x] || x)))].join(', '))} <span class="muted">(checked automatically ${esc(fmtDate(conf[0].checked_at))})</span></p>`;
  if (miss.length) h += `<p class="ln muted">🔎 Not found on the source page, so not confirmed: ${esc([...new Set(miss.flatMap((f) => f.missing.map((x) => LBL[x] || x)))].join(', '))}. It may be on another page or behind a sign-in.</p>`;
  if (c.broken?.length) h += `<p class="ln warn-ln">🔗 Source link${c.broken.length > 1 ? 's' : ''} not loading: ${c.broken.map((x) => `<a href="${esc(x.url)}" rel="noopener" target="_blank">${esc(host(x.url))}</a>`).join(', ')}</p>`;
  return h;
}

// Use it online: API providers serving this model, free first, then cheapest. Prices per million tokens (input / output).
export function onlineLine(r) {
  const list = r.online || [];
  if (!list.length) return '';
  const money = (v) => v == null ? '' : v === 0 ? '$0' : `$${v < 0.1 ? v : v.toFixed(2)}`;
  const one = (p) => {
    const price = routeFree(p) ? '<strong class="yes">free</strong>' : (p.input != null && p.output != null) ? `${money(p.input)} / ${money(p.output)}` : p.input != null || p.output != null ? `${p.input != null ? money(p.input) : '?'} / ${p.output != null ? money(p.output) : '?'}` : '<span class="muted">price on site</span>';
    const pay = p.host_id ? ` <a class="src-i" href="${esc(view.base + 'l/host/' + p.host_id.replace('cf:host:', '') + '/')}" title="How to pay ${esc(p.name)}${p.no_card ? ': accepts a way to pay without a card' : ''}">${p.no_card ? '🪙' : 'ⓘ'}</a>` : '';
    return `<a href="${esc(p.url)}" rel="noopener" target="_blank">${esc(p.name)}</a> ${price}${pay}`;
  };
  const shown = list.slice(0, 5).map(one).join('<span class="sep"> · </span>');
  // The provider list's source: from the first listed route that came from a directory (official maker APIs are their own source).
  const dir = list.find((p) => !p.official && p.source_url) || null;
  const dirName = (u) => /openrouter/.test(u) ? 'OpenRouter' : /replicate/.test(u) ? 'Replicate' : /huggingface/.test(u) ? 'Hugging Face' : (() => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return 'its source'; } })();
  const src = dir ? ` <a class="src-i" href="${esc(dir.source_url)}" rel="noopener" target="_blank" title="Provider list from ${esc(dirName(dir.source_url))}, ${esc(fmtDate(dir.observed_at))}">ⓘ</a>` : '';
  return `<p class="ln">☁️ <strong>Use it online</strong> <span class="muted">(no GPU needed; $ per million tokens in / out, <a href="${esc(view.base)}glossary/#tokens">what's a token?</a>)</span>: ${shown}${list.length > 5 ? ` <span class="muted">+${list.length - 5} more</span>` : ''}${src}</p>`;
}

// ---- how to start: one step, for the visitor's device ----
export const BEGINNER_APPS = [['Ollama', 'https://ollama.com/download', 'Windows, macOS, Linux; one command per model'], ['LM Studio', 'https://lmstudio.ai/', 'Windows, macOS, Linux; point and click'], ['Jan', 'https://jan.ai/', 'Windows, macOS, Linux; open source, point and click']];
// Issue 13: "not in its App Store" only for a country that was looked up and lacks it (checked_countries); a country
// that wasn't looked up is unknown, however many others were.
export function appStoreHere(cs, c = view.country) {
  if (!c || !Array.isArray(cs?.value)) return 'unknown';
  if (cs.value.includes(c)) return 'yes';
  return Array.isArray(cs.checked_countries) && cs.checked_countries.includes(c) ? 'no' : 'unknown';
}
function appStoreWhere(cs) {
  if (!Array.isArray(cs?.value)) return '';
  const n = Array.isArray(cs.checked_countries) ? cs.checked_countries.length : cs.checked;
  const c = view.country; const s = appStoreHere(cs, c);
  const here = !c ? '' : s === 'yes' ? `, including ${esc(countryName(c))}` : s === 'no' ? `, not in ${esc(countryName(c))}` : `; ${esc(countryName(c))} wasn't checked`;
  return `<p class="ln muted">🌍 In the App Store in ${cs.value.length}${n ? ` of ${n}` : ''} countries checked${here}.</p>`;
}
// What an app's address is: 'web' (usable in a browser), 'store' (an app store or download page), 'code' (a source
// repository), or null when there is none.
const STORE_HOSTS = /(^|\.)(apps\.apple\.com|itunes\.apple\.com|play\.google\.com|f-droid\.org|apps\.microsoft\.com|microsoftstore\.com|appgallery\.huawei\.com|galaxystore\.samsung\.com|apkpure\.com|snapcraft\.io|flathub\.org|chromewebstore\.google\.com|chrome\.google\.com|addons\.mozilla\.org|testflight\.apple\.com)$/i;
const CODE_HOSTS = /(^|\.)(github\.com|gitlab\.com|codeberg\.org|bitbucket\.org|sourceforge\.net)$/i;
export function appUrlKind(u) {
  let x; try { x = new URL(u); } catch { return null; }
  const h = x.hostname.toLowerCase();
  if (STORE_HOSTS.test(h) || (h === 'www.microsoft.com' && /\/store\//i.test(x.pathname)) || (h === 'www.amazon.com' && /appstore|\/dp\//i.test(x.pathname))) return 'store';
  if (CODE_HOSTS.test(h)) return /\/releases(\/|$)|\/-\/releases/i.test(x.pathname) ? 'store' : 'code';
  if (/\.(apk|dmg|exe|msi|zip|appimage|deb|pkg)$/i.test(x.pathname)) return 'store';
  return 'web';
}
const storeLabel = (u) => /f-droid\.org/.test(u) ? '⬇️ F-Droid' : /apps\.apple\.com/.test(u) ? '🍎 App Store' : /play\.google\.com/.test(u) ? '▶ Google Play' : /microsoft\.com|apps\.microsoft/.test(u) ? '🪟 Microsoft Store' : '⬇️ Download';
// Official torrent (decision 99): the magnet link exactly as the maker's own page gives it, with its source.
export function torrentBlock(r) {
  const ts = r.torrents || []; if (!ts.length) return '';
  const host = (u) => { try { return new URL(u).hostname.replace(/^www\./, ''); } catch { return u; } };
  return `<div class="start torrent"><p class="ln">🧲 <strong>Official torrent</strong> <span class="muted">from ${esc(ts[0].maker || r.publisher_name || r.publisher)}'s own page</span></p>${ts.map((t) => `
    <p class="ln"><a class="share-btn" href="${esc(t.magnet)}" rel="nofollow">Open magnet link</a> <button class="share-btn copy-btn" type="button" data-act="copy-cmd" data-text="${esc(t.magnet)}">📋 Copy</button></p>
    <p class="ln muted">Info hash <code>${esc(t.btih)}</code> · source: <a href="${esc(t.page)}" rel="noopener" target="_blank">${esc(host(t.page))}</a> · checked ${esc(fmtDate(t.checked_at))}${t.first_seen ? ` · listed there since ${esc(fmtDate(t.first_seen))}` : ''}</p>`).join('')}
    <p class="ln muted">Opens in a torrent client, or any download service you trust. CleverFox only lists magnet links published by the maker, never copies shared by others.</p></div>`;
}
// Verified community mirror (decision 100): not from the maker; shown with what CleverFox checked.
export function mirrorBlock(r) {
  const m = r.mirror; if (!m?.check?.ok) return '';
  const gb = m.size_bytes ? `${(m.size_bytes / 1e9).toFixed(m.size_bytes >= 1e10 ? 0 : 1)} GB` : '';
  return `<div class="start torrent mirror"><p class="ln">🧲 <strong>Community torrent mirror</strong> <span class="muted">${m.source === 'NostrFace' ? 'indexed by' : 'kept by'} <a href="${esc(m.page || m.source_url || 'https://openface.co/')}" rel="noopener" target="_blank">${esc(m.source)}</a>${m.source === 'NostrFace' ? ' in a signed public record' : ''}, not by the maker</span></p>
    <p class="ln">✓ CleverFox checked that its ${m.check.files} files match the maker's original on Hugging Face${m.check.large_files_checked ? ` (${m.check.large_files_checked} large file${m.check.large_files_checked > 1 ? 's' : ''} by SHA-256)` : ''}, at revision <code>${esc(String(m.revision).slice(0, 10))}</code>.</p>
    <p class="ln"><a class="share-btn" href="${esc(m.magnet)}" rel="nofollow">Open magnet link</a> <button class="share-btn copy-btn" type="button" data-act="copy-cmd" data-text="${esc(m.magnet)}">📋 Copy</button></p>
    <p class="ln muted">${[gb, m.seeders != null ? `${m.seeders} seeders` : '', m.license, `checked ${fmtDate(m.verified_at)}`].filter(Boolean).map(esc).join(' · ')}. Its magnet also downloads straight from Hugging Face when no one is seeding. It may be an older version than the newest on Hugging Face.</p>
    ${m.also ? `<p class="ln muted">${m.also.same_torrent ? 'The same torrent is also indexed' : 'Another copy, checked the same way, is indexed'} on <a href="${esc(m.also.page)}" rel="noopener" target="_blank">${esc(m.also.source)}</a>, in a signed public record.</p>` : ''}
    ${m.pickle ? '<p class="ln warn-ln">⚠️ Includes older PyTorch <code>.bin</code> files, which can run code when loaded. Use the <code>.safetensors</code> files where there are both.</p>' : ''}</div>`;
}
// Other places to download (decision 105): ModelScope (Alibaba's model hub, the maker's own upload there), and for
// mainland China, where Hugging Face is blocked, ModelScope's .cn site and hf-mirror.com (a community mirror).
// Pirate Face (a community torrent index) only as a labelled link: CleverFox can't check its copies itself.
const msPage = (id, cn) => `https://www.modelscope.${cn ? 'cn' : 'ai'}/models/${id}`;
const cmdLine = (c) => `<p class="ln cmd-ln"><code class="cmd">${esc(c)}</code> <button class="share-btn copy-btn" type="button" data-act="copy-cmd" data-text="${esc(c)}">📋 Copy</button></p>`;
export function moreDownloads(r) {
  if (r.type !== 'model') return '';
  const dists = r.distributions || [];
  const ms = dists.find((d) => d.source === 'modelscope' && d.availability !== 'withdrawn');
  const hf = dists.find((d) => d.source === 'huggingface' && d.availability === 'downloadable');
  const pf = r.pirateface;
  if (!ms && !hf && !pf) return '';
  const cn = view.country === 'CN';
  let h = '';
  if (ms) h += `<p class="ln">📦 <strong>On ModelScope</strong> <span class="muted">(Alibaba's model hub${r.modelscope?.official === false ? `, uploaded by ${esc(r.modelscope.owner)}` : ''})</span>: <a href="${esc(msPage(ms.native_id, cn))}" rel="noopener" target="_blank">${esc(ms.native_id)}</a>${r.modelscope?.downloads ? ` <span class="muted">· ${fmtNum(r.modelscope.downloads)} downloads there</span>` : ''}</p>${cmdLine(`modelscope download --model ${ms.native_id}`)}<p class="ln muted">Needs Python: <code>pip install modelscope</code> first.</p>`;
  if (pf) h += `<p class="ln">🧲 <strong>Also on Pirate Face</strong> <span class="muted">(a community torrent index, not the maker)</span>: <a href="${esc(pf.url)}" rel="noopener nofollow" target="_blank">open its page</a>${[pf.size, pf.seeders != null ? `${pf.seeders} seeder${pf.seeders === 1 ? '' : 's'}` : ''].filter(Boolean).length ? ` <span class="muted">· ${[pf.size, pf.seeders != null ? `${pf.seeders} seeder${pf.seeders === 1 ? '' : 's'}` : ''].filter(Boolean).map(esc).join(' · ')}</span>` : ''}</p><p class="ln muted">It lists the original's SHA-256 checksums so you can check your download; CleverFox hasn't checked this copy itself.</p>`;
  if (hf || ms) {
    const inner = `${ms ? `<p class="ln">ModelScope's China site: <a href="${esc(msPage(ms.native_id, true))}" rel="noopener" target="_blank">modelscope.cn</a> (the command above works there too).</p>` : ''}${hf ? `<p class="ln"><a href="https://hf-mirror.com/${esc(hf.native_id)}" rel="noopener nofollow" target="_blank">hf-mirror.com</a>, a community mirror of Hugging Face run independently in China (not by Hugging Face):</p>${cmdLine(`HF_ENDPOINT=https://hf-mirror.com huggingface-cli download ${hf.native_id}`)}<p class="ln muted">Same files as Hugging Face when it works; CleverFox doesn't check the mirror.</p>` : ''}`;
    h += `<details class="cn-dl"${cn ? ' open' : ''}><summary>From mainland China</summary>${inner}</details>`;
  }
  return `<div class="start more-dl"><p class="ln">⬇️ <strong>Other places to download</strong></p>${h}</div>`;
}
// Issue 26: the size estimate for an Ollama tag ("12b", "7b-instruct-q8_0", "latest"): the option whose size matches the
// tag's (within 10%: "12b" is the "11.9B" option), at 16 bits for an fp16/bf16 tag, 8 for q8, else 4 (Ollama's default).
// No size in the tag, or no option that size: null (unknown), never a guess.
export function optionFor(opts, tag) {
  if (!Array.isArray(opts) || !opts.length || !tag) return null;
  const exact = opts.find((x) => String(x.label || '').toLowerCase() === tag.toLowerCase()); if (exact) return exact;
  const n = paramsNum(tag.match(/(?:^|[-_])((?:\d+x)?[\d.]+[kmbt])(?=$|[-_])/i)?.[1]); if (!Number.isFinite(n)) return null;
  const same = opts.filter((x) => { const m = paramsNum(x.label); return Number.isFinite(m) && Math.abs(m - n) <= 0.1 * n; });
  if (!same.length) return null;
  const bits = /fp16|bf16|f16/i.test(tag) ? 16 : /q8|int8|fp8/i.test(tag) ? 8 : 4;
  return same.find((x) => new RegExp(`\\b${bits}-bit`).test(x.label)) || (same.length === 1 ? same[0] : null);
}
// Issue 20 (review 2): the memory for an Ollama tag comes from Ollama's own size for that tag: an option read from that
// tag's Ollama page (or labelled with the tag); never an option sized from another source's file (a ModelScope or
// Hugging Face download). Failing that, the tag's own download size, then an estimate from its parameter count.
const sameUrl = (a, b) => String(a || '').replace(/\/+$/, '').toLowerCase() === String(b || '').replace(/\/+$/, '').toLowerCase();
export function ollamaOption(opts, d) {
  if (!Array.isArray(opts) || !d?.native_id) return null;
  const [name, tag = 'latest'] = String(d.native_id).split(':');
  return opts.find((x) => x.source_url && (sameUrl(x.source_url, `https://ollama.com/library/${name}:${tag}`) || sameUrl(x.source_url, d.url))) ||
    opts.find((x) => String(x.label || '').toLowerCase() === tag.toLowerCase() && (!x.source_url || /ollama\.com/.test(x.source_url))) || null;
}
const genericOption = (opts, tag) => optionFor((opts || []).filter((x) => !/download/i.test(x.basis || '')), tag); // size estimates, not another source's file
export const fmtCtx = (n) => typeof n === 'number' ? (n >= 1024 && n % 1024 === 0 ? `${n / 1024}K` : n >= 1000 ? `${+(n / 1000).toFixed(1)}K` : String(n)) : String(n);
export function startBlock(r) {
  if (r.type === 'app') {
    const btns = [];
    // Issue 30 (review 2): "Open on the web" only for a page that runs in the browser; a store or download page as the
    // app's address gets its store button (once), a code repository a "Project page".
    const kind = appUrlKind(r.url);
    const stores = r.app_store_urls || [];
    if (kind === 'web') btns.push(`<a class="share-btn" href="${esc(r.url)}" rel="noopener" target="_blank">${r.on_device ? '🏠 Official site' : '🌐 Open on the web'}</a>`);
    else if (kind === 'code') btns.push(`<a class="share-btn" href="${esc(r.url)}" rel="noopener" target="_blank">📂 Project page</a>`);
    else if (kind === 'store' && !stores.some((u) => sameUrl(u, r.url))) btns.push(`<a class="share-btn" href="${esc(r.url)}" rel="noopener" target="_blank">${storeLabel(r.url)}</a>`);
    for (const u of stores) btns.push(`<a class="share-btn" href="${esc(u)}" rel="noopener" target="_blank">${storeLabel(u)}</a>`);
    const off = r.official_store;
    // Issue 12: the confirmation stands only while the latest App Store lookup still finds the app.
    const lost = off?.lookup?.ok === false;
    const note = !off ? '' : lost ? `<p class="ln warn-ln">⚠️ Confirmed in the App Store as the official app by ${esc(off.seller)}${off.lookup.confirmed_at || off.checked_at ? ` on ${esc(fmtDate(off.lookup.confirmed_at || off.checked_at))}` : ''}; the latest check${off.lookup.at ? ` (${esc(fmtDate(off.lookup.at))})` : ''} didn't find it. It may have been removed: check the seller before you download or pay.</p>` : `<p class="ln">✅ <strong>Official app</strong> by ${esc(off.seller)}${off.rating ? ` · ⭐ ${off.rating} from ${fmtNum(off.ratings)} ratings` : ''} <span class="muted">(App Store, checked ${esc(fmtDate(off.lookup?.at || off.checked_at))})</span></p>`;
    const warn = r.lookalikes?.count ? `<p class="ln warn-ln">⚠️ ${r.lookalikes.count} other App Store apps use the name "${esc(r.lookalikes.brand)}" but aren't made by ${esc(off?.seller || r.publisher)}${r.lookalikes.examples?.length ? ` (for example ${r.lookalikes.examples.slice(0, 2).map((x) => `"${esc(x.name)}" by ${esc(x.seller)}`).join(', ')})` : ''}. Check the seller before you pay.</p>` : '';
    const where = appStoreWhere(r.access?.app_store_countries);
    return btns.length || note ? `<div class="start"><p class="ln">🚀 <strong>Start:</strong></p><div class="share">${btns.join('')}</div>${note}${where}${warn}</div>` : '';
  }
  if (r.type !== 'model' || (!r.local_ready && !r.lmstudio)) return '';
  const opts = r.hardware?.options || [];
  const ollama = (r.distributions || []).filter((d) => d.source === 'ollama' && d.native_id && !/-mlx$/.test(d.native_id));
  const hfs = (r.distributions || []).filter((d) => d.source === 'huggingface');
  // Issue 27: any Hugging Face copy in GGUF runs with Ollama, not only the first one listed.
  const gguf = hfs.find((d) => (d.formats || []).includes('gguf') && d.availability !== 'withdrawn');
  const hf = gguf || hfs[0];
  const cmds = [];
  if (ollama.length) {
    for (const d of ollama) {
      const tag = String(d.native_id).split(':')[1] || '';
      const o = ollamaOption(opts, d);
      cmds.push({ cmd: `ollama run ${d.native_id}`, need: o?.memory_gb ?? (d.file_size_bytes ? +(d.file_size_bytes / 1e9 * 1.2 + 0.5).toFixed(1) : genericOption(opts, tag)?.memory_gb ?? null), ctx: d.context_tokens ?? o?.context_tokens ?? null });
    }
  } else if (gguf) {
    // Issue 20 (review 2): the size of this GGUF copy (its own file or an option read from its own page), never another download's.
    const o = opts.find((x) => x.source_url && sameUrl(x.source_url, gguf.url));
    cmds.push({ cmd: `ollama run hf.co/${gguf.native_id}`, need: o?.memory_gb ?? (gguf.file_size_bytes ? +(gguf.file_size_bytes / 1e9 * 1.2 + 0.5).toFixed(1) : null), ctx: gguf.context_tokens ?? o?.context_tokens ?? null });
  }
  // Pick the biggest size that fits comfortably in the visitor's memory; otherwise the smallest whose need is known.
  // Issue 26: a command whose memory isn't known is never said to be too big. Issue 21 (review 2): the best fit is
  // chosen from every version, then shown with its neighbours (at most 4 commands).
  const fits = (n) => view.mem && n != null && n <= view.mem * 0.8;
  const best = cmds.filter((c) => fits(c.need)).sort((a, b) => b.need - a.need)[0] || cmds.filter((c) => c.need != null).sort((a, b) => a.need - b.need)[0];
  cmds.sort((a, b) => (a.need ?? Infinity) - (b.need ?? Infinity));
  if (cmds.length > 4) {
    const i = best ? cmds.indexOf(best) : 0; const from = Math.max(0, Math.min(i - 1, cmds.length - 4));
    cmds.splice(0, cmds.length, ...cmds.slice(from, from + 4));
  }
  // Decision 130: the version LM Studio's own catalog offers, with its page and the `lms get` command.
  const lms = r.lmstudio;
  const lmsLine = lms ? `<p class="ln">🖱️ <strong>In LM Studio</strong> (point and click): <a href="${esc(lms.url)}" rel="noopener" target="_blank">Open in LM Studio ↗</a> or <code class="cmd">${esc(`lms get ${lms.id}`)}</code> <button class="share-btn copy-btn" type="button" data-act="copy-cmd" data-text="${esc(`lms get ${lms.id}`)}">📋 Copy</button>${lms.min_memory_gb != null ? ` <span class="muted">needs at least ${esc(lms.min_memory_gb)} GB of memory</span>` : ''}</p>` : '';
  let h = '<div class="start"><p class="ln">🚀 <strong>Run it on your computer:</strong> ';
  if (cmds.length) {
    h += `install <a href="https://ollama.com/download" rel="noopener" target="_blank">Ollama</a>, then run:</p>`;
    h += cmds.map((c) => `<p class="ln cmd-ln"><code class="cmd">${esc(c.cmd)}</code> <button class="share-btn copy-btn" type="button" data-act="copy-cmd" data-text="${esc(c.cmd)}">📋 Copy</button> <span class="muted">${c.need != null ? `needs ~${c.need} GB` : 'memory needed not known'}${c.ctx ? ` · ${esc(fmtCtx(c.ctx))} context` : ''}${c === best && view.mem ? (fits(c.need) ? ` · ✓ best fit for your ${view.mem} GB` : c.need > view.mem ? ` · smallest size; more than your ${view.mem} GB` : ` · smallest size; tight on your ${view.mem} GB`) : ''}</span></p>`).join('');
    if (lmsLine) h += lmsLine; else h += `<p class="ln muted">Prefer clicking to typing? ${BEGINNER_APPS.slice(1).map(([n, u, t]) => `<a href="${esc(u)}" rel="noopener" target="_blank" title="${esc(t)}">${n}</a>`).join(' or ')}${hf ? `, then search for <code>${esc(hf.native_id)}</code>` : ''}.</p>`;
  } else if (lmsLine) {
    h += `the easiest way is LM Studio, a free app:</p>${lmsLine}`;
  } else {
    h += `use a beginner app: ${BEGINNER_APPS.map(([n, u, t]) => `<a href="${esc(u)}" rel="noopener" target="_blank" title="${esc(t)}">${n}</a>`).join(', ')}${hf ? `, and search for <code>${esc(hf.native_id)}</code>` : ''}.</p>`;
  }
  return h + '</div>';
}

// Does this listing work in the visitor's language? Models: languages it handles; apps: interface languages.
export function speaks(r, lang) {
  if (!lang) return null;
  const v = r.type === 'app' ? r.interface_languages?.value : r.languages?.value;
  return Array.isArray(v) ? v.includes(lang) : null;
}

// ---- paying through Google Play (data/store-payments.json, from Google Play Help) ----
// An app sold through Google Play (issue 11, review 2): it has a Google Play link and a stated way to pay through
// Google Play: an app_store_billing method whose note names Google Play or Android (not "Android billing not
// confirmed"), another method whose note says it's paid through Google Play, or a method with stores: ['google_play']. Paid plans alone don't say where they're sold (Off Grid sells
// Pro on its website), and an App Store purchase says nothing about Google Play: then nothing is said about Play billing.
const PLAY_RE = /google play|play store|android/i;
const PLAY_NOT_RE = /(?:google play|play store|android)[^.;]{0,40}\b(?:not (?:confirmed|stated|known|offered|available)|unconfirmed|unknown)|\bnot (?:on|via|through|in) (?:google play|the play store|android)/i;
export const playBilled = (m) => {
  if (Array.isArray(m?.stores)) return m.stores.includes('google_play');
  const t = m?.note || ''; if (PLAY_NOT_RE.test(t)) return false;
  return m?.method === 'app_store_billing' ? PLAY_RE.test(t) : /google play/i.test(t); // e.g. Gemini: "paid through Google Play payments"
};
export function soldOnPlay(r) {
  if (r.type !== 'app' || !(r.app_store_urls || []).some((u) => /play\.google\.com/.test(u))) return false;
  return methodsOf(r.access).some(playBilled);
}
// Non-card ways Google Play accepts in that country, for an app sold there: [{method, note}].
export function playNoCard(r, country) {
  const t = view.storePayments?.google_play;
  if (!country || !t || !soldOnPlay(r)) return [];
  return (t.countries[country] || []).filter(([m]) => !CARDS.includes(m)).map(([method, note]) => ({ method, note }));
}
export function playLine(r) {
  const t = view.storePayments?.google_play;
  if (!t || !soldOnPlay(r)) return '';
  const c = view.country;
  if (!c) {
    const ex = [['IN', 'upi'], ['BR', 'pix'], ['ID', 'other'], ['KE', 'mobile_money'], ['PH', 'other'], ['EG', 'carrier_billing']].map(([cc, m]) => { const hit = (t.countries[cc] || []).find(([x]) => x === m); return hit ? `${hit[1] || METHOD_LABELS[m]} in ${countryName(cc)}` : null; }).filter(Boolean);
    const n = Object.values(t.countries).filter((l) => l.some(([m]) => !CARDS.includes(m))).length;
    return `<p class="ln">🛒 Sold in the Android app through Google Play, which accepts other ways to pay than cards in ${n} countries${ex.length ? `, for example ${esc(ex.slice(0, 4).join(', '))}` : ''}. Choose your country to see yours. <a class="src-i" href="${esc(t.source_url)}" rel="noopener" target="_blank" title="Google Play Help">ⓘ</a></p>`;
  }
  const list = t.countries[c];
  const url = t.country_url.replace('{CC}', c);
  const srcLink = `<a class="src-i" href="${esc(url)}" rel="noopener" target="_blank" title="Google Play Help, checked ${esc(fmtDate(t.observed_at))}">ⓘ</a>`;
  if (!list) return `<p class="ln muted">🛒 Google Play's payment page doesn't list ${esc(countryName(c))}, so how you can pay through Google Play there is unknown.<a class="src-i" href="${esc(t.source_url)}" rel="noopener" target="_blank" title="Google Play Help">ⓘ</a></p>`;
  const non = list.filter(([m]) => !CARDS.includes(m));
  return `<p class="ln">🛒 If you subscribe in the Android app, <strong>Google Play in ${esc(countryName(c))}</strong> accepts: ${non.length ? non.map(([m, n]) => `<strong>${esc(n || METHOD_LABELS[m] || m)}</strong>`).join(' · ') + ' · cards' : 'cards only'}${srcLink}</p>`;
}
// A short name for a payment method: its label, or for "other" the first brand named in the note.
export const shortPay = (x) => x.method === 'other' ? String(x.note || 'other').replace(/^e-wallets?:\s*/i, '').split(/[,;(]/)[0].trim() : (METHOD_LABELS[x.method] || x.method);

// Videos CleverFox already collected (official channels, keyword search) that name this listing.
export function ytLine(r) {
  const v = r.yt_videos || [];
  if (!v.length) return '';
  return `<p class="ln">▶️ <strong>On YouTube:</strong> ${v.slice(0, 3).map((x) => `<a href="${esc(x.url)}" rel="noopener" target="_blank">${esc(x.title)}</a> <span class="muted">(${esc(x.channel)}${x.official ? ', official' : ''}, ${esc(fmtDate(x.published_at))})</span>`).join('<span class="sep"> · </span>')} <a class="muted" href="${esc(ytSearchUrl(r))}" rel="noopener" target="_blank">more ↗</a></p>`;
}

// A next step after looking at a listing: similar ones (computed by the build), each with what they share.
export function similarLine(r) {
  const s = r.similar || [];
  if (!s.length) return '';
  return `<p class="ln similar">🔎 <strong>Similar:</strong> ${s.map((x) => `<a href="${esc(view.base + x.path)}">${esc(displayName({ type: /^l\/model\//.test(x.path) ? 'model' : '', name: x.name }))}</a> <span class="muted">(${esc(x.shared.join(', ').toLowerCase())})</span>`).join('<span class="sep"> · </span>')}</p>`;
}

// Makers' own news that names this listing (tools/discover.mjs makers' feeds, matched by the build).
export function newsLine(r) {
  const n = r.maker_news || [];
  if (!n.length) return '';
  return `<p class="ln">📰 <strong>In the news:</strong> ${n.map((x) => `<a href="${esc(x.url)}" rel="noopener" target="_blank">${esc(x.title)}</a> <span class="muted">(${esc(x.source)}, ${esc(fmtDate(x.published_at))})</span>`).join('<span class="sep"> · </span>')}</p>`;
}
