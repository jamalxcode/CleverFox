// CleverFox: loads the catalog one listing type at a time and renders it with filters.
import { LANGS, t, pickLang, applyLang } from './i18n.js?v=__BUILD__';
import { pickModelsLocal, pickModelsOnline, pickApps, pickOffline, TASKS, encodeStart, decodeStart, ORDERING, cardFreeRoutes, hasCardFreeRoute, langLabel, searchText, matchesWords, setupApplies, onlinePrice, noCardOk, isGone } from './picks.js?v=__BUILD__';
import * as you from './you.js?v=__BUILD__';
import { verdictStrip, verdictChips, plainWhat, listRow, verdicts, shortVerdict, displayName, monogram, dataBudget, downloadGb, fmtGb, dataNote, speaks, modelCountryStatus, soldOnPlay, cardFree, shortPay, CARDS } from './render.js?v=__BUILD__';
import { CAP_TIPS } from './render.js?v=__BUILD__';
import { view, setCountries, esc, METHOD_LABELS, KIND_LABELS, AVAIL_LABELS, langName, countryName, flag, fmtDate, known, CAPS, popularity, availableIn, methodsOf, methodFor, recordAccesses, anyFree, card, detail, wireShare, suits, listingPath, FREE_TEXT, FREE_LABELS } from './render.js?v=__BUILD__';
const $ = (sel) => document.querySelector(sel);
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch { /* storage unavailable */ } },
};


let catalog;

const TYPES = ['model', 'dataset', 'app', 'host'];
// Rough guide from memory needed to the kind of device that has it.
const MEMORY_CHOICES = [4, 8, 16, 24, 32, 48, 64, 128];
const TYPE_WORDS = { model: 'models', dataset: 'datasets', app: 'apps', host: 'hosting providers' };
const PAGE = 50;
const state = { type: 'model', q: '', caps: [], sort: '', layout: store.get('cf_layout') === 'list' ? 'list' : '', mem: +(store.get('mem') || 0), os: store.get('os') || '', gpu: store.get('gpu') || '', vram: +(store.get('vram') || 0), country: store.get('country') || '', ulang: store.get('ulang') || '', data: store.get('data_gb') || '', limit: PAGE, f: { model: {}, dataset: {}, app: {}, host: {} } };
const loaded = {}; // type -> records
// The memory a model can use on this computer: a Mac's memory serves its chip; an NVIDIA or AMD card has its own.
const effMem = () => (state.os === 'macos' || state.gpu === 'apple') ? state.mem : Math.max(state.mem, ['nvidia', 'amd'].includes(state.gpu) ? state.vram : 0);
const syncView = () => { view.country = state.country; view.mem = effMem(); view.ram = state.mem; view.vram = state.vram; view.gpu = state.gpu; view.os = state.os; view.ulang = state.ulang; view.data = dataBudget(state.data); };
const OS_NAMES = { windows: 'Windows', macos: 'Mac', linux: 'Linux' };
syncView();
const recordsOf = (t) => loaded[t] || [];

// ---- filters ----
function options(values, labeler = (v) => v) {
  return [...new Set(values.filter(Boolean))].map((v) => [v, labeler(v)]).sort((a, b) => a[1].localeCompare(b[1]));
}
// Languages: one entry per language (several codes, such as ay/aym/ayr, name the same one), only codes the
// browser can name (codes it can't name come back unchanged and are left out; short names such as Lao, Ewe, Ga and
// Luo are kept), with how many listings have it. The value is the name.
const langOf = langLabel;
const langCache = new WeakMap(); // each listing's language names, worked out once (recomputing them per choice made taps take seconds)
const langsOf = (r) => { let s = langCache.get(r); if (!s) { s = new Set((Array.isArray(r.languages?.value) ? r.languages.value : []).map(langOf).filter(Boolean)); langCache.set(r, s); } return s; };
function langOptions(recs) {
  const n = {};
  for (const r of recs) for (const l of langsOf(r)) n[l] = (n[l] || 0) + 1;
  return Object.entries(n).sort((a, b) => a[0].localeCompare(b[0])).map(([l, c]) => [l, `${l} (${c})`]);
}
function filterDefs(type) {
  const recs = recordsOf(type);
  const methods = options(recs.flatMap((r) => recordAccesses(r).flatMap((a) => methodsOf(a).map((m) => m.method))), (m) => METHOD_LABELS[m] || m);
  if (type === 'model') return [
    { key: 'lang', label: 'Any language', opts: langOptions(recs) },
    { key: 'region', label: 'Any publisher country', opts: options(recs.map((r) => known(r.publisher_region) ? r.publisher_region.value : null), countryName) },
    { key: 'avail', label: 'Any availability', opts: options(recs.map((r) => r.availability?.value).filter((v) => v !== 'unknown'), (v) => AVAIL_LABELS[v] || v) },
    { key: 'task', label: 'Any task', opts: options(recs.flatMap((r) => r.tasks || []), (t) => t.replace(/-/g, ' ')) },
    { key: 'os', label: 'Runs on any system', opts: [['windows', '🪟 Windows'], ['macos', '🍎 macOS'], ['linux', '🐧 Linux'], ['phone', '📱 Phone'], ['cloud', '☁️ Cloud server']] },
    { key: 'local', toggle: '💻 Runs locally' },
    { key: 'fits', toggle: '✓ Fits my device', needsMem: true },
    { key: 'free', toggle: '🆓 Free' },
    { key: 'nobar', toggle: '🕊️ No barriers' },
    { key: 'uncensored', toggle: 'Uncensored / abliterated' },
    { key: 'bench', toggle: '📊 Has benchmarks' },
    { key: 'xp', toggle: '📣 Praised on X' },
    { key: 'online', toggle: '☁️ Use it online' },
    { key: 'versions', toggle: '🔁 Show community versions' },
  ];
  if (type === 'dataset') return [
    { key: 'lang', label: 'Any language', opts: langOptions(recs) },
    { key: 'task', label: 'Any task', opts: options(recs.flatMap((r) => r.tasks || []), (t) => t.replace(/-/g, ' ')) },
    { key: 'size', label: 'Any size', opts: options(recs.map((r) => r.size_category)) },
    { key: 'nobar', toggle: '🕊️ No barriers' },
    { key: 'nogate', toggle: 'No sign-in gate' },
    { key: 'xp', toggle: '📣 Praised on X' },
  ];
  if (type === 'app') return [
    { key: 'cat', label: 'Any category', opts: options(recs.flatMap((r) => r.categories || []), (c) => c[0].toUpperCase() + c.slice(1)) },
    { key: 'method', label: 'Any payment method', opts: methods },
    { key: 'free', toggle: '🆓 Free or free tier' },
    { key: 'nocard', toggle: '💳 Usable without a card' },
    { key: 'here', toggle: 'Available in my country', needsCountry: true },
    { key: 'offline', toggle: '📱 Offline on your phone' },
    { key: 'xp', toggle: '📣 Praised on X' },
  ];
  return [
    { key: 'dc', label: 'Data center anywhere', opts: [['__mine', 'In my country'], ...options(recs.flatMap((r) => Array.isArray(r.data_centers?.value) ? r.data_centers.value.map((d) => d.country) : []), countryName)] },
    { key: 'gpu', label: 'Any GPU', opts: options(recs.flatMap((r) => Array.isArray(r.gpu_types?.value) ? r.gpu_types.value : [])) },
    { key: 'kind', label: 'Any kind', opts: options(recs.flatMap((r) => r.kinds || []), (k) => KIND_LABELS[k] || k) },
    { key: 'method', label: 'Any payment method', opts: methods },
    { key: 'nocard', toggle: 'Pay without a card' },
  ];
}
// ---- Spotlight search and choice bands (decision 98, after Laserdot+): chosen choices are pills in the search box;
// the bands below offer every choice the list has, by family, with live counts. Several in a family mean any of them.
// One test per choice (PRED) serves both the list and the counts, so they always agree.
const vals = (v) => (Array.isArray(v) ? v : v && v !== true ? [v] : []);
// Decision 111: a way to pay counts only where it applies for the chosen country, as on the cards.
const hasMethodOf = (r, m) => recordAccesses(r).some((a) => methodsOf(a).some((x) => x.method === m && methodFor(x, state.country)));
const PRED = {
  cap: (r, v) => (r.answers?.good_for || []).includes(v),
  lang: (r, v) => langsOf(r).has(v), region: (r, v) => r.publisher_region?.value === v, avail: (r, v) => r.availability?.value === v,
  os: (r, v) => !!r.platforms?.[v], task: (r, v) => (r.tasks || []).includes(v), size: (r, v) => r.size_category === v,
  cat: (r, v) => (r.categories || []).includes(v), method: (r, v) => hasMethodOf(r, v),
  dc: (r, v) => (Array.isArray(r.data_centers?.value) ? r.data_centers.value.map((d) => d.country) : []).includes(v === '__mine' ? state.country : v),
  gpu: (r, v) => Array.isArray(r.gpu_types?.value) && r.gpu_types.value.includes(v), kind: (r, v) => (r.kinds || []).includes(v),
  local: (r) => !!r.local_ready && (!effMem() || !r.hardware || r.hardware.min_memory_gb <= effMem()) && (!state.os || !r.platforms || !!r.platforms[state.os]),
  fits: (r) => !effMem() || !!(r.hardware && r.hardware.min_memory_gb <= effMem()),
  free: (r) => (r.type === 'app' ? anyFree(r) : ['free_download', 'free', 'free_tier'].includes(r.answers?.free)),
  nobar: (r) => !!r.answers?.no_barriers, xp: (r) => !!r.answers?.x_praised, online: (r) => !!r.answers?.online, offline: (r) => !!r.on_device,
  uncensored: (r) => !!r.answers?.uncensored, bench: (r) => !!(r.answers?.benchmarks || r.answers?.independent),
  nogate: (r) => r.availability?.value !== 'gated',
  // The same card-free routes as the cards (ways to pay that apply in the chosen country, then Google Play's there); an app's free plan also needs no card.
  nocard: (r) => (r.type === 'app' && anyFree(r)) || hasCardFreeRoute(r, state.country),
  here: (r) => availableIn(r.access, state.country) === 'yes', versions: () => true,
};
const chosenOf = (key) => (key === 'cap' ? state.caps : vals(state.f[state.type][key]));
const isOn = (it) => it.special ? false : (it.val === undefined ? !!state.f[state.type][it.key] : chosenOf(it.key).includes(it.val));
const stripCount = (l) => noEmoji(String(l).replace(/\s*\(\d[\d,]*\)$/, ''));
// The families each tab offers: a label, an icon and a colour (fam-0…7), and their choices.
function families(type) {
  const defs = Object.fromEntries(filterDefs(type).map((d) => [d.key, d]));
  const cap1 = (x) => x.charAt(0).toUpperCase() + x.slice(1);
  const sel = (k) => (defs[k]?.opts || []).map(([v, l]) => ({ key: k, val: v, label: cap1(stripCount(l)) }));
  const tog = (k, label, extra = {}) => (defs[k] ? { key: k, label: label || noEmoji(defs[k].toggle), needsMem: defs[k].needsMem, needsCountry: defs[k].needsCountry, ...extra } : null);
  const have = new Set(recordsOf(type).flatMap((r) => r.answers?.good_for || []));
  const caps = Object.entries(CAPS).filter(([k]) => have.has(k)).map(([k, l]) => ({ key: 'cap', val: k, label: noEmoji(l), tip: CAP_TIPS[k] }));
  const F = (label, icon, items, extra = {}) => ({ label, icon, items: items.filter(Boolean), ...extra });
  const fams = type === 'model' ? [
    F('What it does', '🎯', caps, { all: true }),
    F('Where it runs', '💻', [tog('local', state.mem ? `Runs on my computer (fits ${effMem()} GB${state.os ? `, ${OS_NAMES[state.os]}` : ''})` : 'Runs on my computer', { tip: state.mem ? 'Models you can run yourself that fit your computer (memory, graphics card and system from Your setup).' : 'Models you can run yourself. Tell CleverFox your computer to see only the ones that fit.' }),
      state.mem ? null : { key: '__setup', label: 'Tell CleverFox your computer', special: true }, tog('online', 'Use it online')]),
    F('Cost and openness', '🆓', [tog('free', 'Free'), tog('nobar', 'No sign-up, open license')]),
    F('Language', '🗣️', sel('lang')), F('Maker country', '🌍', sel('region')), F('Availability', '📦', sel('avail')), F('Model type', '🧩', sel('task')),
    F('More', '✨', [tog('bench', 'Has benchmarks'), tog('xp', 'Praised on X'), tog('uncensored', 'Uncensored / abliterated', { tip: CAP_TIPS.uncensored, warn: true }), tog('versions', 'Show community versions', { nocount: true })]),
  ] : type === 'dataset' ? [
    F('What it\'s for', '🎯', caps, { all: true }), F('Language', '🗣️', sel('lang')), F('Data type', '🧩', sel('task')), F('Size', '📏', sel('size')),
    F('Access', '🔓', [tog('nobar', 'No sign-up, open license'), tog('nogate', 'No sign-in gate')]), F('More', '✨', [tog('xp', 'Praised on X')]),
  ] : type === 'app' ? [
    F('What it does', '🎯', caps, { all: true }), F('Where', '📍', [tog('here', 'Works in my country'), tog('offline', 'Offline on my phone')]),
    F('Cost and paying', '💳', [tog('free', 'Free or free plan'), tog('nocard', 'No card needed'), ...sel('method')]), F('Category', '🗂️', sel('cat')), F('More', '✨', [tog('xp', 'Praised on X')]),
  ] : [
    F('Data center', '🌍', sel('dc')), F('Paying', '💳', [tog('nocard', 'Pay without a card'), ...sel('method')]), F('GPU', '🖥️', sel('gpu')), F('Kind', '🧩', sel('kind')),
  ];
  return fams.map((f, i) => ({ ...f, color: i % 8 }));
}
// Live counts: for each family's key, the listings that match everything else, then how many have each choice.
function countChoices(type, fams) {
  const all = recordsOf(type); const base = new Map();
  for (const f of fams) for (const it of f.items) {
    if (it.special) { it.n = null; continue; }
    if (it.nocount || (it.needsMem && !state.mem) || (it.needsCountry && !state.country)) { it.n = null; if (it.needsMem && !state.mem) it.tip = 'Set your device memory in Your setup first.'; if (it.needsCountry && !state.country) it.tip = 'Choose your country in Your setup first.'; continue; }
    if (!base.has(it.key)) base.set(it.key, all.filter((r) => matches(r, it.key)));
    const pred = PRED[it.key]; it.n = base.get(it.key).filter((r) => pred(r, it.val)).length;
  }
}
// ---- A compact search area (decision 119): the families are buttons in one row, each opening its choices in a
// popover (a bottom sheet on phones); a Popular row keeps the common choices one tap away; All filters shows every
// family in one sheet. The choices, their counts (PRED) and what they do are those of decision 98.
let famsNow = [];
const famShort = { 'Cost and openness': 'Cost', 'Cost and paying': 'Cost', 'Maker country': 'Maker', 'Model type': 'Type', 'Data type': 'Type' };
const chipKey = (it) => `${it.key}${it.val !== undefined ? `:${it.val}` : ''}`;
const famActive = (f) => f.items.filter((it) => isOn(it)).length;
// A family is offered only when it has something to choose on this tab (decision 119: relevant families only).
const famLive = (f) => f.items.some((it) => isOn(it) || it.special || it.n == null || it.n > 0);
const chipHtml = (f, it, extra = '') => it.special ? `<button type="button" class="linkish band-setup" data-setup>${esc(it.label)} →</button>`
  : `<button type="button" class="bchip fam-${f.color}${it.warn ? ' bchip-warn' : ''}" data-k="${esc(it.key)}"${it.val !== undefined ? ` data-v="${esc(it.val)}"` : ''} aria-pressed="${isOn(it)}"${it.n === 0 && !isOn(it) ? ' disabled' : ''}${it.tip ? ` data-tip="${esc(it.tip)}" aria-description="${esc(it.tip)}"` : ''}${extra}>${esc(it.label)}${it.n != null ? ` <span class="count">${it.n}</span>` : ''}</button>`;
// A family's choices in reading order: chosen first, then (except the task chips, which keep their order) by count.
function famItems(f) {
  return f.items.slice().sort((a, b) => (isOn(b) - isOn(a)) || (f.all ? 0 : ((a.val === undefined ? 0 : 1) - (b.val === undefined ? 0 : 1)) || (b.n ?? 0) - (a.n ?? 0)));
}
// Popular: about six choices across families, most useful first for this tab, then the biggest counts.
const POPULAR = { model: ['free', 'local', 'online', 'cap:chat', 'cap:coding', 'cap:images'], dataset: ['nobar', 'nogate', 'cap:chat', 'cap:speech', 'cap:translation', 'cap:images'], app: ['free', 'nocard', 'here', 'cap:chat', 'cap:images', 'offline'], host: ['nocard', 'dc:__mine', 'kind:gpu_cloud', 'kind:inference_endpoint'] };
function popularItems() {
  const all = famsNow.flatMap((f) => f.items.map((it) => ({ f, it }))).filter(({ it }) => !it.special && !it.warn && it.key !== 'versions');
  const ok = ({ it }) => it.n == null ? !!(it.needsMem || it.needsCountry) : it.n > 0;
  const out = [];
  for (const k of POPULAR[state.type] || []) { const x = all.find(({ it }) => chipKey(it) === k); if (x && ok(x)) out.push(x); }
  for (const x of all.filter((x) => x.it.n > 0).sort((a, b) => b.it.n - a.it.n)) { if (out.length >= 6) break; if (!out.includes(x)) out.push(x); }
  return out.slice(0, 6);
}
function renderFilters() {
  const type = state.type; famsNow = families(type); countChoices(type, famsNow);
  const live = famsNow.map((f, fi) => ({ f, fi })).filter(({ f }) => famLive(f));
  const nOn = famsNow.reduce((a, f) => a + famActive(f), 0);
  $('#fambar').innerHTML = live.map(({ f, fi }) => { const n = famActive(f); const lbl = famShort[f.label] || f.label; return `<button type="button" class="fam-btn fam-${f.color}${n ? ' on' : ''}" data-fam="${fi}" aria-haspopup="dialog" aria-expanded="${popFam === fi && $('#fam-pop').open}" aria-controls="fam-pop">${esc(lbl)}${n ? ` <span class="fam-n">(${n})</span>` : ''}<span class="caret" aria-hidden="true"> ▾</span>${n ? `<span class="vh">, ${n} chosen</span>` : ''}</button>`; }).join('');
  $('#popular').innerHTML = popularItems().map(({ f, it }) => chipHtml(f, it)).join('');
  renderPills(); fadeRows();
  if ($('#fam-pop').open) renderPop();
  if ($('#allf').open) renderAllf();
  // All filters sits beside the search box (decision 123) and stays there when the search box sticks, with its count.
  $('#allf-btn').innerHTML = `<span aria-hidden="true">⚙️</span> All filters${nOn ? ` <span class="fam-n">(${nOn})</span>` : ''}`;
}
// A row that scrolls sideways fades at the edge that has more, so the hidden buttons are noticed.
function fadeRows() { for (const el of [$('#fambar'), $('#popular')]) { el.classList.toggle('more-r', el.scrollLeft + el.clientWidth < el.scrollWidth - 2); el.classList.toggle('more-l', el.scrollLeft > 2); } }
for (const id of ['#fambar', '#popular']) $(id).addEventListener('scroll', fadeRows, { passive: true });
addEventListener('resize', fadeRows);
// Pills in the search box: one per chosen choice, in its family's colour, each with ✕; "Clear all" from two.
function renderPills() {
  const pills = [];
  for (const f of famsNow) for (const it of f.items) if (isOn(it)) pills.push({ f, it });
  $('#spot-pills').innerHTML = pills.map(({ f, it }) => `<span class="pill fam-${f.color}" title="${esc(f.label)}">${esc(it.label)}<button type="button" class="pill-x" data-k="${esc(it.key)}"${it.val !== undefined ? ` data-v="${esc(it.val)}"` : ''} aria-label="Remove ${esc(it.label)}">✕</button></span>`).join('');
  $('#spot-clear').hidden = pills.length + (state.q ? 1 : 0) < 2;
}
function openSetup() { $('#setup').open = true; $('#setup').scrollIntoView({ block: 'center' }); $('#hw-os').focus({ preventScroll: true }); }
// Sets one choice without redrawing (toggleChoice and the worded search both use it). False when setup is missing.
function setChoice(key, val, on) {
  const f = state.f[state.type];
  const def = famsNow.flatMap((x) => x.items).find((x) => x.key === key && x.val === val);
  if (on && def?.needsMem && !state.mem) { $('#setup').open = true; $('#mem').focus(); toast('Tell CleverFox your computer first: its memory, and its graphics card if it has one.'); return false; }
  if (on && def?.needsCountry && !state.country) { $('#setup').open = true; $('#country').focus(); toast('Choose your country first.'); return false; }
  if (val === undefined) { if (on) f[key] = true; else delete f[key]; }
  else if (key === 'cap') state.caps = on ? [...new Set([...state.caps, val])] : state.caps.filter((x) => x !== val);
  else { const cur = vals(f[key]); const next = on ? [...new Set([...cur, val])] : cur.filter((x) => x !== val); if (next.length) f[key] = next; else delete f[key]; }
  return true;
}
function toggleChoice(key, val) {
  const def = famsNow.flatMap((x) => x.items).find((x) => x.key === key && x.val === val);
  const on = !(def ? isOn(def) : (val === undefined ? !!state.f[state.type][key] : chosenOf(key).includes(val)));
  if (!setChoice(key, val, on)) return;
  if (key === 'local' && !state.mem && state.f[state.type].local) toast('Tip: tell CleverFox your computer in Your setup, to see only what fits.');
  state.limit = PAGE; renderFilters(); render();
}
const choiceClick = (e) => {
  if (e.target.closest('[data-setup]')) { closePop(); openSetup(); return true; }
  const b = e.target.closest('.bchip[data-k]'); if (!b || b.disabled) return false;
  const k = b.dataset.k; const v = b.dataset.v; const box = b.closest('dialog');
  toggleChoice(k, v);
  // Keep the keyboard where it was: the same choice, redrawn with its new state and count.
  if (box) box.querySelector(`.bchip[data-k="${CSS.escape(k)}"]${v !== undefined ? `[data-v="${CSS.escape(v)}"]` : ':not([data-v])'}`)?.focus();
  return true;
};
$('#popular').addEventListener('click', choiceClick);
$('#fambar').addEventListener('click', (e) => {
  if (e.target.closest('[data-allf]')) { openAllf(); return; }
  const b = e.target.closest('[data-fam]'); if (!b) return;
  if ($('#fam-pop').open && popFam === +b.dataset.fam) closePop(); else openPop(+b.dataset.fam, b);
});
$('#spot-pills').addEventListener('click', (e) => { const b = e.target.closest('.pill-x'); if (b) { toggleChoice(b.dataset.k, b.dataset.v); $('#q').focus(); } });
$('#spot-clear').addEventListener('click', () => { clearFilters(); $('#q').focus(); });
$('#allf-btn').addEventListener('click', () => openAllf());

// ---- a family's popover (a bottom sheet on phones): its choices with live counts; rare and empty ones on request;
// long families (languages, countries, ways to pay) get a box to find one by typing ----
let popFam = -1; let popAll = false; let popQ = ''; let popBtn = null;
const phone = () => matchMedia('(max-width: 480px)').matches;
const norm = (s) => String(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
// Typed letters find choices by the start of a word ("Ar" → Arabic, not Marathi); inside a word only if nothing starts so.
function findItems(items, q) {
  if (!q) return items; const n = norm(q);
  const starts = items.filter((it) => (' ' + norm(it.label)).includes(' ' + n));
  return starts.length ? starts : items.filter((it) => norm(it.label).includes(n));
}
function famBody(f, q, showAll, idp, rareToo = false) {
  const items = findItems(famItems(f), q);
  const main = items.filter((it) => isOn(it) || it.special || it.n == null || it.n >= 5);
  const rare = items.filter((it) => !main.includes(it) && it.n > 0);
  const none = items.filter((it) => !main.includes(it) && it.n === 0);
  // Typing in the find box shows every match, rare ones included (decision 113's "+N more" is for browsing).
  const shown = q || showAll || f.all || rareToo ? [...main, ...rare] : main;
  const hiddenN = items.length - shown.length - (showAll ? none.length : 0);
  return `<div class="pop-chips">${shown.map((it) => chipHtml(f, it)).join('')}${showAll ? none.map((it) => chipHtml(f, it)).join('') : ''}${!shown.length && !(showAll && none.length) ? `<p class="muted">${q ? `No choice called “${esc(q)}”.` : 'Nothing to choose here with this search.'}</p>` : ''}</div>`
    + (hiddenN > 0 || (showAll && (rare.length || none.length) && !q) ? `<p class="pop-more"><button type="button" class="linkish" data-popall="${idp}">${showAll ? 'Show fewer' : `Show all (${hiddenN} more: ${[!f.all && !rareToo && rare.length && !q ? 'rare' : '', none.length ? 'none left with this search' : ''].filter(Boolean).join(', ') || 'more'})`}</button></p>` : '');
}
function renderPop() {
  const f = famsNow[popFam]; const pop = $('#fam-pop'); if (!f) { closePop(); return; }
  const had = document.activeElement?.id === 'pop-q'; const at = had ? document.activeElement.selectionStart : 0;
  const long = f.items.length > 12;
  pop.className = `fam-pop fam-${f.color}${phone() ? ' as-sheet' : ''}`;
  pop.innerHTML = `<div class="pop-head"><h3 id="fam-pop-h"><span aria-hidden="true">${f.icon}</span> ${esc(f.label)}</h3><button type="button" class="icon-btn pop-x" data-popclose aria-label="Close ${esc(f.label)}">✕</button></div>`
    + (long ? `<input id="pop-q" type="search" class="pop-q" placeholder="Find ${esc(f.label.toLowerCase())}…" aria-label="Find in ${esc(f.label)}" autocomplete="off" value="${esc(popQ)}">` : '')
    + `<div class="pop-body">${famBody(f, popQ, popAll, 'pop')}</div>`;
  if (had) { const i = $('#pop-q'); i.focus(); i.setSelectionRange(at, at); }
  if (!phone()) placePop();
}
function placePop() {
  const pop = $('#fam-pop'); const b = popBtn; if (!b || !b.isConnected) return;
  const r = b.getBoundingClientRect(); const w = Math.min(420, innerWidth - 16);
  pop.style.width = `${w}px`;
  pop.style.left = `${Math.max(8, Math.min(innerWidth - w - 8, r.left)) + scrollX}px`;
  pop.style.top = `${r.bottom + 6 + scrollY}px`;
}
function openPop(fi, btn) {
  const pop = $('#fam-pop'); if (pop.open) pop.close();
  popFam = fi; popAll = false; popQ = ''; popBtn = btn;
  renderPop();
  if (phone()) pop.showModal(); else pop.show();
  btn.setAttribute('aria-expanded', 'true');
  (pop.querySelector('#pop-q') || pop.querySelector('.bchip:not([disabled]), [data-setup]'))?.focus();
}
function closePop(refocus = false) {
  const pop = $('#fam-pop'); if (!pop.open) return;
  pop.close();
  const b = $(`#fambar [data-fam="${popFam}"]`); b?.setAttribute('aria-expanded', 'false');
  if (refocus) b?.focus();
  popFam = -1;
}
$('#fam-pop').addEventListener('click', (e) => {
  if (e.target === e.currentTarget && phone()) { closePop(true); return; } // a tap on the sheet's backdrop
  if (e.target.closest('[data-popclose]')) { closePop(true); return; }
  if (e.target.closest('[data-popall]')) { popAll = !popAll; renderPop(); $('#fam-pop [data-popall]')?.focus(); return; }
  choiceClick(e);
});
$('#fam-pop').addEventListener('input', (e) => { if (e.target.id === 'pop-q') { popQ = e.target.value; renderPop(); } });
$('#fam-pop').addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { e.preventDefault(); closePop(true); }
  if (e.key === 'Enter' && e.target.id === 'pop-q') { e.preventDefault(); $('#fam-pop .pop-chips .bchip:not([disabled])')?.click(); }
});
$('#fam-pop').addEventListener('cancel', (e) => { e.preventDefault(); closePop(true); });
// A popover (not the phone sheet) closes when focus or a press goes elsewhere.
document.addEventListener('pointerdown', (e) => { if ($('#fam-pop').open && !phone() && !e.target.closest('#fam-pop, [data-fam]')) closePop(); });
$('#fam-pop').addEventListener('focusout', (e) => { if (!phone() && e.relatedTarget && !e.relatedTarget.closest('#fam-pop, [data-fam]')) closePop(); });
addEventListener('resize', () => { if ($('#fam-pop').open && !phone()) placePop(); });

// ---- All filters: every family in one sheet (side sheet on wide screens, bottom sheet on phones), with a find box ----
const allfOpen = {}; // families shown in full in the sheet
function renderAllf() {
  const q = $('#allf-q').value.trim();
  const live = famsNow.map((f, fi) => ({ f, fi })).filter(({ f }) => famLive(f));
  const parts = live.map(({ f, fi }) => {
    const lblHit = q && norm(f.label).includes(norm(q));
    const body = famBody(f, lblHit ? '' : q, !!allfOpen[fi], `a${fi}`, true);
    if (q && !lblHit && !findItems(f.items, q).length) return '';
    const n = famActive(f);
    return `<section class="allf-fam fam-${f.color}"><h3><span aria-hidden="true">${f.icon}</span> ${esc(f.label)}${n ? ` <span class="fam-n">(${n})</span>` : ''}</h3>${body}</section>`;
  }).filter(Boolean);
  const keep = document.activeElement && $('#allf-body').contains(document.activeElement) ? document.activeElement : null;
  const k = keep?.dataset; const sel = keep ? (k.k ? `.bchip[data-k="${CSS.escape(k.k)}"]${k.v !== undefined ? `[data-v="${CSS.escape(k.v)}"]` : ':not([data-v])'}` : k.popall ? `[data-popall="${k.popall}"]` : '') : '';
  $('#allf-body').innerHTML = parts.join('') || `<p class="muted">No filter called “${esc(q)}”.</p>`;
  if (sel) $('#allf-body').querySelector(sel)?.focus();
  const nOn = famsNow.reduce((a, f) => a + famActive(f), 0);
  $('#allf-done').textContent = `Show ${recordsOf(state.type).filter((r) => matches(r)).length} ${TYPE_WORDS[state.type]}`;
  $('#allf-clear').hidden = !nOn;
}
function openAllf() {
  closePop(); const d = $('#allf'); if (d.open) return;
  $('#allf-q').value = ''; d.classList.toggle('as-bottom', phone());
  renderAllf(); d.showModal(); $('#allf-q').focus();
}
const closeAllf = () => { if ($('#allf').open) $('#allf').close(); };
$('#allf').addEventListener('click', (e) => {
  if (e.target === e.currentTarget) { closeAllf(); return; }
  const pa = e.target.closest('[data-popall]'); if (pa) { const fi = +pa.dataset.popall.slice(1); allfOpen[fi] = !allfOpen[fi]; renderAllf(); return; }
  choiceClick(e);
});
$('#allf-q').addEventListener('input', renderAllf);
$('#allf-x').addEventListener('click', closeAllf);
$('#allf-done').addEventListener('click', () => { closeAllf(); $('#browse').scrollIntoView({ block: 'start' }); });
$('#allf-clear').addEventListener('click', () => { clearFilters(); $('#allf-q').focus(); });
$('#allf').addEventListener('close', () => { $('#allf-btn').focus({ preventScroll: true }); });

// ---- the worded search (decision 119): "free coding model in arabic" or "pay with mpesa" becomes choices (Free,
// Coding, Arabic…) wherever a word names one; every other word stays as search text, never dropped ----
const SYN = {
  'cap:coding': ['code', 'coding', 'programming', 'programmer', 'coder'], 'cap:chat': ['chat', 'chatbot', 'chatbots', 'assistant'],
  'cap:images': ['image', 'images', 'picture', 'pictures', 'art', 'drawing'], 'cap:writing': ['write', 'writing', 'writer'],
  'cap:speech': ['speech', 'voice', 'tts', 'text to speech', 'speech to text', 'transcribe', 'transcription'], 'cap:translation': ['translate', 'translation', 'translator'],
  'cap:video': ['video', 'videos'], 'cap:music': ['music', 'song', 'songs'], 'cap:movies': ['movie', 'movies', 'film', 'films'], 'cap:math': ['math', 'maths'],
  'cap:vision': ['vision'], 'cap:reasoning': ['reasoning', 'thinking'], 'cap:tools': ['agent', 'agents', 'tools'], 'cap:analytics': ['analytics', 'data analysis'],
  free: ['free', 'gratis', 'free plan', 'free tier', 'no cost'], local: ['local', 'locally', 'offline', 'runs locally', 'run locally', 'runs on my computer', 'on my computer', 'on my laptop', 'runs on', 'run on', 'runs on my', 'fits'],
  online: ['online', 'in the browser', 'in my browser'], nocard: ['no card', 'without a card', 'without card', 'no credit card', 'without a credit card', 'no card needed'],
  here: ['in my country', 'works here', 'available here', 'works in my country'], offline: ['offline', 'on my phone', 'offline on my phone'],
  nobar: ['no sign up', 'no signup', 'no sign in', 'open license', 'open licence', 'open source'], nogate: ['no gate', 'ungated', 'not gated'],
  bench: ['benchmarks', 'benchmarked'], xp: ['praised', 'praised on x'], uncensored: ['uncensored', 'abliterated'],
  'method:mobile_money': ['mpesa', 'm pesa', 'momo', 'mobile money', 'airtel money', 'mtn money'], 'method:crypto': ['crypto', 'bitcoin', 'usdt', 'cryptocurrency'],
  'method:wechat_pay': ['wechat', 'wechat pay'], 'method:bank_transfer': ['bank transfer', 'wire transfer'], 'method:app_store_billing': ['app store', 'google play', 'in app purchase'],
  'method:prepaid_or_gift_card': ['gift card', 'prepaid', 'prepaid card'], 'method:carrier_billing': ['phone bill', 'carrier billing'],
  'dc:__mine': ['near me', 'nearby', 'in my country', 'data center in my country'],
};
const TYPE_SYN = { model: ['model', 'models', 'llm', 'llms'], dataset: ['dataset', 'datasets'], app: ['app', 'apps', 'application', 'applications', 'website'], host: ['hosting', 'host', 'hosts', 'gpu cloud', 'cloud gpu'] };
// Little words that only join a choice to the sentence ("in Arabic", "pay with M-Pesa"): dropped next to a choice, kept elsewhere.
const GLUE = new Set(['in', 'with', 'on', 'for', 'that', 'a', 'an', 'the', 'using', 'via', 'by', 'to', 'and', 'or', 'my', 'pay', 'paying', 'speaks', 'speak', 'speaking', 'which', 'can', 'i', 'me', 'it', 'is', 'of', 'from', 'made', 'maker', 'language', 'works', 'run', 'runs', 'ai']);
function vocab(fams = famsNow) {
  const dict = new Map();
  const add = (p, v) => { const k = norm(p); if (k && !dict.has(k)) dict.set(k, v); };
  for (const f of fams) for (const it of f.items) { if (it.special) continue; add(it.label, { f, it }); if (it.key === 'cap') add(it.val, { f, it }); }
  for (const f of fams) for (const it of f.items) for (const p of SYN[chipKey(it)] || SYN[it.key] || []) if (!it.special && (it.val === undefined || SYN[chipKey(it)])) add(p, { f, it });
  for (const [t, ws] of Object.entries(TYPE_SYN)) for (const w of ws) add(w, { type: t });
  return dict;
}
// Reads the words: choices found, a memory size ("16 GB"), a listing type, and the words left as search text.
function parseWords(text, fams) {
  const dict = vocab(fams); const toks = norm(text).split(' ').filter(Boolean);
  const out = []; const rec = [];
  for (let i = 0; i < toks.length;) {
    const gb = toks[i].match(/^(\d{1,3})(gb)?$/); const gbNext = gb && (gb[2] || toks[i + 1] === 'gb');
    if (gbNext && +gb[1] >= 2 && +gb[1] <= 512) { rec.push({ mem: +gb[1] }); out.push(null); if (!gb[2]) { out.push(null); i++; } i++; continue; }
    let hit = null; let n = Math.min(5, toks.length - i);
    for (; n > 0; n--) { const h = dict.get(toks.slice(i, i + n).join(' ')); if (h) { hit = h; break; } }
    if (hit) { rec.push(hit); for (let k = 0; k < n; k++) out.push(null); i += n; } else { out.push(toks[i]); i++; }
  }
  // Glue words next to a found choice go; any other word stays.
  const keep = out.map((w, i) => w !== null && !(GLUE.has(w) && (out[i - 1] === null || out[i + 1] === null || (GLUE.has(out[i + 1] || '') && out[i + 2] === null))));
  const rest = out.filter((w, i) => keep[i]).join(' ');
  return { rec, rest };
}
const worded = (p) => p.rec.length && (p.rec.length >= 2 || p.rest || p.rec.some((x) => x.mem || x.type));
const wordedLabel = (p) => p.rec.map((x) => x.mem ? `${x.mem} GB` : x.type ? TYPE_WORDS[x.type].replace(/^./, (c) => c.toUpperCase()) : x.it.label).join(' · ') + (p.rest ? ` · search “${p.rest}”` : '');
async function applyWords(text) {
  let p = parseWords(text);
  const ty = p.rec.find((x) => x.type);
  if (ty && ty.type !== state.type) { await setType(ty.type); p = parseWords(text); } // read again with that tab's choices
  let mem = p.rec.find((x) => x.mem)?.mem;
  const skipped = [];
  for (const x of p.rec) if (x.it && !isOn(x.it)) { if (!setChoice(x.it.key, x.it.val, true)) skipped.push(x.it.label); }
  if (mem && state.type === 'model') {
    // A memory size is the computer's memory (Your setup): the nearest choice at or under it, then "Runs on my computer".
    const g = [...MEMORY_CHOICES].reverse().find((m) => m <= mem) || MEMORY_CHOICES[0];
    if (g !== state.mem) { $('#mem').value = String(g); state.mem = g; syncView(); store.set('mem', String(g)); renderSetup(); toast(`Your computer's memory is now ${g} GB (in Your setup).`); }
    state.f.model.local = true;
  } else if (mem) p.rest = `${p.rest} ${mem} gb`.trim();
  state.q = p.rest; $('#q').value = p.rest; state.limit = PAGE;
  $('#suggest').hidden = true; $('#q').setAttribute('aria-expanded', 'false');
  renderFilters(); render();
  if (skipped.length) toast(`${skipped.join(', ')}: set it up in Your setup first.`);
}

// ---- suggestions as you type (Spotlight-like): the worded search first when the words name choices, then choices
// whose name contains the words; ↑ ↓ move, Enter adds, Escape closes ----
let sugg = []; let suggAt = -1;
function renderSuggest() {
  const raw = $('#q').value.trim(); const q = raw.toLowerCase(); const box = $('#suggest');
  // Counted without the typed words: choosing a suggestion replaces them (typing "PayPal" offers the PayPal choice
  // with every listing that takes it, even when no listing's text says PayPal).
  const cands = q.length < 2 ? [] : famsNow.flatMap((f) => f.items.map((it) => ({ f, it }))).filter(({ it }) => !isOn(it) && !it.special && norm(it.label).includes(norm(q)));
  const counted = cands.map(({ f, it }) => ({ f, it: { ...it, n: it.n == null || !PRED[it.key] ? it.n : without('q', () => recordsOf(state.type).filter((r) => matches(r, it.key) && PRED[it.key](r, it.val)).length) } }));
  sugg = counted.filter(({ it }) => it.n == null || it.n > 0).sort((a, b) => (b.it.n ?? 0) - (a.it.n ?? 0)).slice(0, 7);
  let p = q.length >= 2 ? parseWords(raw) : null;
  // Words that name another type ("… app") are read with that type's choices, as Enter will.
  const ty = p?.rec.find((x) => x.type && x.type !== state.type)?.type;
  if (ty && loaded[ty]) { const fs = families(ty); for (const f of fs) for (const it of f.items) it.n = null; p = parseWords(raw, fs); }
  if (p && worded(p)) sugg.unshift({ words: raw, p });
  suggAt = sugg.length ? 0 : -1;
  box.hidden = !sugg.length; $('#q').setAttribute('aria-expanded', String(!!sugg.length));
  box.innerHTML = sugg.map((s, i) => `<li role="option" id="sg-${i}" class="sg${i === suggAt ? ' on' : ''}${s.p ? ' sg-words' : ''}" aria-selected="${i === suggAt}" data-i="${i}">${s.p ? `<span class="sg-fam">✨ Turn into choices</span> ${esc(wordedLabel(s.p))}` : `<span class="sg-fam fam-${s.f.color}">${esc(s.f.label)}</span> ${esc(s.it.label)}${s.it.n != null ? ` <span class="muted">${s.it.n}</span>` : ''}`}</li>`).join('');
  if (suggAt >= 0) $('#q').setAttribute('aria-activedescendant', `sg-${suggAt}`); else $('#q').removeAttribute('aria-activedescendant');
}
function pickSuggest(i) {
  const s = sugg[i]; if (!s) return;
  if (s.p) { applyWords(s.words); return; }
  $('#q').value = ''; state.q = ''; $('#suggest').hidden = true; $('#q').setAttribute('aria-expanded', 'false'); toggleChoice(s.it.key, s.it.val);
}
$('#suggest').addEventListener('mousedown', (e) => { const li = e.target.closest('[data-i]'); if (li) { e.preventDefault(); pickSuggest(+li.dataset.i); } });
$('#q').addEventListener('keydown', (e) => {
  if (e.key === 'Backspace' && !e.target.value) { const last = [...$('#spot-pills').querySelectorAll('.pill-x')].pop(); if (last) { e.preventDefault(); toggleChoice(last.dataset.k, last.dataset.v); } return; }
  if (e.key === 'ArrowDown' && $('#suggest').hidden && e.target.value.trim().length >= 2) { e.preventDefault(); renderSuggest(); return; }
  if (!sugg.length || $('#suggest').hidden) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); suggAt = (suggAt + (e.key === 'ArrowDown' ? 1 : sugg.length - 1)) % sugg.length; [...$('#suggest').children].forEach((li, i) => { li.classList.toggle('on', i === suggAt); li.setAttribute('aria-selected', String(i === suggAt)); }); $('#q').setAttribute('aria-activedescendant', `sg-${suggAt}`); $(`#sg-${suggAt}`)?.scrollIntoView({ block: 'nearest' }); }
  else if (e.key === 'Enter' && suggAt >= 0) { e.preventDefault(); pickSuggest(suggAt); }
  else if (e.key === 'Escape') { e.preventDefault(); $('#suggest').hidden = true; $('#q').setAttribute('aria-expanded', 'false'); }
});
$('#q').addEventListener('blur', () => setTimeout(() => { $('#suggest').hidden = true; $('#q').setAttribute('aria-expanded', 'false'); }, 120));
$('#spot').addEventListener('click', (e) => { if (!e.target.closest('button, .type-menu')) $('#q').focus(); });
// Example placeholders, one every few seconds while the box is empty and not in use (English interface only).
const EXAMPLES = { model: ['free coding model in Arabic', 'runs on 16 GB', 'Swahili chat, no sign-up', 'make images on my computer'], dataset: ['Arabic speech', 'translation data, no gate', 'Hindi chat'], app: ['pay with M-Pesa', 'Arabic chat app', 'free, no card, images', 'works in my country'], host: ['pay without a card', 'data center near me', 'pay with crypto', 'inference endpoints'] };
let exI = 0;
setInterval(() => {
  const q = $('#q'); if (document.hidden || document.activeElement === q || q.value || (document.documentElement.lang || 'en') !== 'en') return;
  const ex = EXAMPLES[state.type] || EXAMPLES.model; exI = (exI + 1) % ex.length; q.placeholder = `Try: ${ex[exI]}`;
}, 3500);

// ---- the type switch at the start of the search box (decision 119): Models ▾ opens a menu of the four types with
// their counts; ← → on the button switch type directly, as the tabs did ----
const typeMenu = $('#type-menu');
function closeTypeMenu(refocus) { if (typeMenu.hidden) return; typeMenu.hidden = true; $('#type-btn').setAttribute('aria-expanded', 'false'); if (refocus) $('#type-btn').focus(); }
function openTypeMenu() { closePop(); typeMenu.hidden = false; $('#type-btn').setAttribute('aria-expanded', 'true'); ($(`#tab-${state.type}`) || typeMenu.firstElementChild).focus(); }
$('#type-btn').addEventListener('click', () => { if (typeMenu.hidden) openTypeMenu(); else closeTypeMenu(true); });
$('#type-btn').addEventListener('keydown', (e) => {
  const i = TYPES.indexOf(state.type);
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); setType(TYPES[(i + (e.key === 'ArrowRight' ? 1 : TYPES.length - 1)) % TYPES.length]); }
  else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); openTypeMenu(); }
});
typeMenu.addEventListener('click', (e) => { const b = e.target.closest('[data-type]'); if (!b) return; closeTypeMenu(true); setType(b.dataset.type); });
typeMenu.addEventListener('keydown', (e) => {
  const all = [...typeMenu.querySelectorAll('[data-type]')]; const i = all.indexOf(document.activeElement);
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); all[(i + (e.key === 'ArrowDown' ? 1 : all.length - 1)) % all.length].focus(); }
  else if (e.key === 'Home' || e.key === 'End') { e.preventDefault(); all[e.key === 'Home' ? 0 : all.length - 1].focus(); }
  else if (e.key === 'Escape') { e.preventDefault(); closeTypeMenu(true); }
  else if (e.key === 'Tab') closeTypeMenu(false);
});
document.addEventListener('pointerdown', (e) => { if (!typeMenu.hidden && !e.target.closest('.type-pick')) closeTypeMenu(false); });

// ---- copy a link to this search: the type, words, choices, sort and view in the link's #search: part ----
function searchLink() {
  const p = new URLSearchParams(); p.set('t', state.type);
  if (state.q) p.set('q', state.q);
  if (state.caps.length) p.set('c', state.caps.join(','));
  for (const [k, v] of Object.entries(state.f[state.type])) if (v === true) p.set(`f.${k}`, '1'); else if (vals(v).length) p.set(`f.${k}`, vals(v).join('|'));
  if (state.sort) p.set('s', state.sort); if (state.layout) p.set('v', state.layout);
  return `${location.href.split('#')[0]}#search:${p.toString()}`;
}
function readSearchLink(hash) {
  const m = String(hash || '').match(/^#search:(.*)$/); if (!m) return false;
  const p = new URLSearchParams(m[1]); const t = p.get('t');
  if (TYPES.includes(t)) state.type = t;
  state.q = (p.get('q') || '').slice(0, 200); $('#q').value = state.q;
  state.caps = (p.get('c') || '').split(',').filter((c) => CAPS[c]);
  const f = {}; for (const [k, v] of p) if (k.startsWith('f.') && PRED[k.slice(2)]) f[k.slice(2)] = v === '1' ? true : v.split('|').filter(Boolean);
  state.f[state.type] = f;
  state.sort = ['popular', 'new', 'free'].includes(p.get('s')) ? p.get('s') : ''; $('#sort').value = state.sort;
  if (p.has('v')) state.layout = p.get('v') === 'list' ? 'list' : '';
  return true;
}
async function copyText(s) {
  try { await navigator.clipboard.writeText(s); return true; } catch {
    const ta = document.createElement('textarea'); ta.value = s; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0'; document.body.append(ta); ta.select();
    let ok = false; try { ok = document.execCommand('copy'); } catch { /* not allowed */ } ta.remove(); return ok;
  }
}
$('#copy-link').addEventListener('click', async () => { const s = searchLink(); toast(await copyText(s) ? 'Link copied' : `Copy this link: ${s}`); });

// ---- the sticky search: once the choices have scrolled away, the search box stays under the top bar with
// "Filters (n)", which opens All filters ----
new IntersectionObserver(([en]) => {
  const gone = !en.isIntersecting && en.boundingClientRect.top < 0;
  $('#spot-wrap').classList.toggle('stuck', gone);
}, { rootMargin: `-${(document.getElementById('topbar')?.offsetHeight || 52) + 60}px 0px 0px 0px` }).observe($('#fambar'));

// Search words per listing (names, maker, description, languages, country, ways to pay), worked out once per record.
const hayCache = new WeakMap();
const hayOf = (r) => { let h = hayCache.get(r); if (h === undefined) { h = searchText(r, [displayName(r)]); hayCache.set(r, h); } return h; };
const idCache = new Map();
const idsOf = (t) => { const list = recordsOf(t); const c = idCache.get(t); if (c && c.list === list) return c.ids; const ids = new Set(list.map((x) => x.id)); idCache.set(t, { list, ids }); return ids; };
function matches(r, skip) {
  const f = state.f[r.type];
  // Community versions sit under their original ("+N community versions") unless asked for, or a search is typed.
  if (r.copy_of && !f.versions && !f.uncensored && !state.q && idsOf(r.type).has(r.copy_of)) return false; // uncensored copies show when asked for
  if (state.q && !matchesWords(hayOf(r), state.q)) return false;
  if (skip !== 'cap' && state.caps.length && r.type !== 'host' && !state.caps.some((c) => PRED.cap(r, c))) return false;
  for (const [k, v] of Object.entries(f)) {
    if (k === skip || !PRED[k] || k === 'versions') continue;
    if (v === true) { if (!PRED[k](r)) return false; continue; }
    const vs = vals(v); if (vs.length && !vs.some((x) => PRED[k](r, x))) return false;
  }
  return true;
}

// What people look for but don't find: counted as GoatCounter events (the search words only, nothing about the person).
let emptyTimer = null;
function trackEmpty(path) {
  clearTimeout(emptyTimer);
  emptyTimer = setTimeout(() => { try { window.goatcounter?.count?.({ path, title: 'No results', event: true }); } catch {} }, 2000);
}
function render() {
  for (const t of TYPES) {
    const tab = $(`#tab-${t}`);
    tab.setAttribute('aria-checked', String(t === state.type));
    tab.querySelector('.count').textContent = (catalog.counts[t] ?? '').toLocaleString('en');
  }
  // The switch shows the type's name as the menu item has it (translated), and its count.
  $('#type-lbl').textContent = ($(`#tab-${state.type}`).firstChild?.textContent || state.type).trim();
  $('#type-n').textContent = (catalog.counts[state.type] ?? '').toLocaleString('en');
  for (const b of document.querySelectorAll('[data-type-tab]')) b.setAttribute('aria-pressed', String(b.dataset.typeTab === state.type));
  if (!loaded[state.type]) {
    $('#list').innerHTML = ''; $('#more-btn').hidden = true; $('#empty').hidden = true; $('#common').innerHTML = ''; $('#empty-help').innerHTML = '';
    $('#summary').innerHTML = loadFailed[state.type] ? `<span role="alert">⚠️ The ${esc(TYPE_WORDS[state.type])} list could not be loaded (a network or server problem, not an empty search).</span> <button type="button" class="share-btn" data-retry-load="${state.type}">Retry</button>` : 'Loading…';
    return;
  }
  const all = recordsOf(state.type);
  const recs = all.filter(matches);
  const weight = (r) => (r.warning === 'dont_touch' ? 2 : 0) + (r.verification_status === 'verified' ? 0 : 1);
  // With nothing narrowed, everyday models (chat, writing, coding, images, speech…) come before building blocks such as embeddings.
  const EVERYDAY = ['chat', 'writing', 'coding', 'images', 'speech', 'video', 'music', 'movies', 'translation', 'vision'];
  // Ready to run comes first: everyday models you can run yourself, then everyday models used online, then the rest.
  const plain = (r) => (state.caps.length || state.q || r.type !== 'model') ? 0 : !(r.answers?.good_for || []).some((c) => EVERYDAY.includes(c)) ? 2 : r.local_ready ? 0 : 1;
  const isFree = (r) => ['free_download', 'free', 'free_tier'].includes(r.answers?.free) || ['free', 'free_tier'].includes(r.access?.free?.value) ? 0 : 1;
  const SORTS = { popular: (a, b) => popularity(b) - popularity(a), new: (a, b) => String(b.first_seen_at || '').localeCompare(String(a.first_seen_at || '')), free: (a, b) => isFree(a) - isFree(b) };
  const best = (a, b) => suits(a) - suits(b) || plain(a) - plain(b) || weight(a) - weight(b) || popularity(b) - popularity(a) || a.name.localeCompare(b.name);
  recs.sort((a, b) => (SORTS[state.sort]?.(a, b) || 0) || best(a, b));
  $('#list').classList.toggle('as-list', state.layout === 'list');
  // Facts every card in view shares are said once above the list (decision 113), not on each card.
  const page = recs.slice(0, state.limit); view.common = []; let st = new Map();
  if (page.length >= 6) {
    let common = null;
    for (const r of page) { const ts = new Set(verdicts(r).slice(0, 3).map((v) => v.text)); common = common ? common.filter((x) => ts.has(x)) : [...ts]; if (!common.length) break; }
    st = new Map(verdicts(page[0]).map((v) => [v.text, v.state]));
    view.common = (common || []).filter((x) => st.get(x) !== 'unk' && st.get(x) !== 'ask');
  }
  $('#common').innerHTML = view.common.length ? `All ${page.length} shown: ${view.common.map((x) => `${{ yes: '✓', no: '✗', maybe: '!', info: '•' }[st.get(x)] || '•'} ${esc(x)}`).join(' · ')}` : '';
  $('#list').innerHTML = page.map(state.layout === 'list' ? listRow : card).join('');
  // Each card's header keeps room for its own button row (placed over the header, outside the summary).
  if (!state.layout) { const cs = [...$('#list').children]; const ws = cs.map((c) => c.querySelector('.card-acts')?.offsetWidth || 0); cs.forEach((c, i) => { if (ws[i]) c.style.setProperty('--acts-w', `${ws[i] + 8}px`); }); }
  $('#empty').hidden = recs.length > 0;
  if (!recs.length) foxReact('sad');
  renderToday(all);
  for (const b of $('#layout').querySelectorAll('[data-layout]')) b.setAttribute('aria-pressed', String(b.dataset.layout === state.layout));
  store.set('cf_layout', state.layout); // the chosen view is remembered on its own, whatever link the page opens with
  if (state.layout === 'list' && !store.get('cf_list_hint')) { store.set('cf_list_hint', '1'); $('#list-hint').hidden = true; } // using List counts as seen
  const ms = $('#memslide'); if (ms) ms.hidden = state.type !== 'model';
  // The tab and the filters in use, never the words typed.
  if (!recs.length && (state.q || Object.values(state.f[state.type]).some(Boolean))) trackEmpty(`search-empty/${state.type}/${Object.entries(state.f[state.type]).filter(([, v]) => v).map(([k]) => k).sort().join('+') || 'text'}${state.caps.length ? '/' + state.caps.join('+') : ''}`);
  $('#more-btn').hidden = recs.length <= state.limit;
  $('#more-btn').textContent = `Show more (${recs.length - state.limit} left)`;
  const narrowed = activeFilters().length;
  const grouped = narrowed ? 0 : all.length - recs.length; // community versions shown under their original
  // One line: the count, then what the order and the cards are fitted to (Your setup ranks and explains; it never
  // hides listings, so it is told here, not shown as a filter pill), then sort, view, link and help beside it.
  const fit = [state.country && state.type !== 'dataset' ? `${flag(state.country)} ${countryName(state.country)}` : '', state.mem && state.type === 'model' ? `${state.mem} GB` : ''].filter(Boolean);
  $('#summary').innerHTML = `<strong>${narrowed ? `${recs.length.toLocaleString('en')} of ${all.length.toLocaleString('en')}` : recs.length.toLocaleString('en')}</strong> ${TYPE_WORDS[state.type]}${grouped ? ` <span class="sum-x">· ${grouped.toLocaleString('en')} versions grouped</span>` : ''}${fit.length ? ` <span class="sum-x">· for <button type="button" class="linkish" data-setup-open title="Your setup ranks the list and explains each card; it doesn't hide listings">${esc(fit.join(', '))}</button></span>` : ''}${narrowed ? ' · <button type="button" class="linkish" data-clear-all>clear</button>' : ''}`;
  $('#empty-help').innerHTML = recs.length ? '' : emptyHelp();
  rememberView();
}
// ---- continuation: the filters in use, and what each would show if removed (for empty results) ----
function activeFilters() {
  const f = state.f[state.type]; const defs = filterDefs(state.type); const out = [];
  if (state.q) out.push({ key: 'q', label: `search “${state.q}”` });
  if (state.caps.length && state.type !== 'host') out.push({ key: 'cap', label: state.caps.map((c) => noEmoji(CAPS[c] || c)).join(' or ') });
  for (const d of defs) if (f[d.key] === true) out.push({ key: d.key, label: noEmoji(d.toggle) }); else if (vals(f[d.key]).length) out.push({ key: d.key, label: vals(f[d.key]).map((v) => stripCount(d.opts.find(([x]) => x === v)?.[1] || v)).join(' or ') });
  return out;
}
function without(key, fn) {
  const f = state.f[state.type]; const saved = { q: state.q, caps: state.caps, v: f[key], had: key in f };
  if (key === 'q') state.q = ''; else if (key === 'cap') state.caps = []; else delete f[key];
  try { return fn(); } finally { state.q = saved.q; state.caps = saved.caps; if (key !== 'q' && key !== 'cap' && saved.had) f[key] = saved.v; }
}
function emptyHelp() {
  const act = activeFilters(); const all = recordsOf(state.type);
  const tries = act.map((a) => ({ ...a, n: without(a.key, () => all.filter(matches).length) })).filter((a) => a.n > 0).sort((a, b) => b.n - a.n);
  const other = TYPES.filter((t) => t !== state.type && loaded[t] && state.q).map((t) => [t, loaded[t].filter((r) => matchesText(r)).length]).filter(([, n]) => n);
  return (tries.length ? `<p>Remove one filter: ${tries.slice(0, 4).map((a) => `<button type="button" class="share-btn" data-unfilter="${esc(a.key)}">✕ ${esc(a.label)} <span class="muted">(${a.n})</span></button>`).join(' ')}</p>` : '')
    + (other.length ? `<p>Or look in ${other.map(([t, n]) => `<button type="button" class="share-btn" data-goto="${t}">${esc(TYPE_WORDS[t])} (${n})</button>`).join(' ')}</p>` : '')
    + (act.length > 1 ? '<p><button type="button" class="linkish" data-clear-all>Clear all filters</button></p>' : '');
}
const matchesText = (r) => matchesWords(hayOf(r), state.q);
function clearFilters(key) {
  if (!key || key === 'q') { state.q = ''; $('#q').value = ''; }
  if (!key || key === 'cap') state.caps = [];
  if (!key) state.f[state.type] = {}; else if (key !== 'q' && key !== 'cap') delete state.f[state.type][key];
  state.limit = PAGE; renderFilters(); render();
}
document.addEventListener('click', (e) => {
  const u = e.target.closest('[data-unfilter]'); if (u) return clearFilters(u.dataset.unfilter);
  if (e.target.closest('[data-clear-all]')) return clearFilters();
  const g = e.target.closest('[data-goto]'); if (g) setType(g.dataset.goto);
  const rl = e.target.closest('[data-retry-load]'); if (rl) retryLoad(rl.dataset.retryLoad);
  const rp = e.target.closest('[data-retry-picks]'); if (rp) showPicks(false);
  if (e.target.closest('[data-setup-open]')) openSetup();
});
// ---- accumulating value: resume the last tab, search and filters ----
let viewTimer = null;
function rememberView() {
  clearTimeout(viewTimer);
  viewTimer = setTimeout(() => you.update((d) => { d.view = { type: state.type, q: state.q, caps: state.caps, sort: state.sort, layout: state.layout, f: state.f }; }), 600);
}
// A list that failed to download is not an empty list: nothing is cached, the error is shown with Retry, and the
// next look at the tab (or the picks) tries again.
const loadFailed = {}; const loading = {};
async function ensureLoaded(t) {
  if (loaded[t]) return true;
  loading[t] ||= (async () => {
    try {
      const res = await fetch(`data/${t}s.json`);
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      if (!Array.isArray(data)) throw new Error('not a list');
      loaded[t] = data; delete loadFailed[t]; return true;
    } catch { loadFailed[t] = true; return false; } finally { delete loading[t]; }
  })();
  return loading[t];
}
function retryLoad(t) { delete loadFailed[t]; if (t === state.type) setType(t); }

// ---- events ----
async function setType(t) { closePop(); state.type = t; state.limit = PAGE; delete loadFailed[t]; render(); await ensureLoaded(t); if (state.type === t) { renderFilters(); render(); } }
// Typing narrows the list and the choices' counts together (both use matches()), then the suggestions read the new counts.
$('#q').addEventListener('input', (e) => { state.q = e.target.value.trim(); state.limit = PAGE; renderFilters(); render(); renderSuggest(); });
$('#more-btn').addEventListener('click', () => { state.limit += PAGE; render(); });
$('#sort').addEventListener('change', (e) => { state.sort = e.target.value; state.limit = PAGE; render(); });
// ---- getting around a long page: a slim sticky bar once the top has scrolled away, and back to top ----
{
  const top = $('#to-top'); const bar = $('#topbar');
  const onScroll = () => { const far = scrollY > innerHeight * 1.5; if (top.hidden === far) top.hidden = !far; };
  addEventListener('scroll', onScroll, { passive: true }); onScroll();
  top.addEventListener('click', () => { const smooth = matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth'; scrollTo({ top: 0, behavior: smooth }); });
  // The bar's height, so the sticky Find pane and jumps to a section sit just below it.
  const fitBar = () => document.documentElement.style.setProperty('--bar-h', `${bar.offsetHeight}px`);
  fitBar(); new ResizeObserver(fitBar).observe(bar);
  // ⭐ Saved shows in the bar only while "Your CleverFox" has something in it.
  const syncSaved = () => { $('#mb-saved').hidden = $('#you').hidden; };
  syncSaved(); new MutationObserver(syncSaved).observe($('#you'), { attributes: true, attributeFilter: ['hidden'] });
  $('#mb-search').addEventListener('click', () => { $('#browse').scrollIntoView(); $('#q').focus({ preventScroll: true }); });
}
// Details are built only when a card is opened (thousands of listings).
$('#list').addEventListener('toggle', (e) => {
  const slot = e.target.querySelector?.('.detail-slot');
  if (!e.target.open || !slot || slot.childElementCount) return;
  const rec = recordsOf(state.type).find((r) => r.id === slot.dataset.id);
  if (!rec) return;
  you.addRecent(rec, listingPath(rec)); renderYou();
  loadDetail(slot, rec);
}, true);
// A failed download shows an error with Retry (never the slim record dressed up as the full one).
function loadDetail(slot, rec) {
  slot.innerHTML = '<p class="muted loading">Loading details…</p>';
  fullRecord(rec).then((full) => {
    slot.innerHTML = detail(full);
    labelSaves(slot);
    if (navigator.share) slot.querySelectorAll('[data-act="share"]').forEach((b) => { b.hidden = false; });
  }, () => {
    slot.innerHTML = `<p class="load-err" role="alert">⚠️ The details could not be loaded. <button type="button" class="share-btn" data-retry-detail="${esc(rec.id)}">Retry</button> <a href="${esc(listingPath(rec))}">or open its page</a></p>`;
  });
}
$('#list').addEventListener('click', (e) => {
  const b = e.target.closest('[data-retry-detail]'); if (!b) return;
  const slot = b.closest('.detail-slot'); const rec = recordsOf(state.type).find((r) => r.id === b.dataset.retryDetail);
  if (slot && rec) loadDetail(slot, rec);
});
// The list holds slim records; the full one (sources, links, hardware table) sits next to the listing's page.
// Only successful downloads are kept: a failed one is dropped from the cache so the next try fetches again.
const fullCache = new Map();
async function fullRecord(rec) {
  if (!fullCache.has(rec.id)) {
    const p = fetch(`${listingPath(rec)}record.json`).then((r) => { if (!r.ok) throw new Error(`HTTP ${r.status}`); return r.json(); });
    fullCache.set(rec.id, p);
    p.catch(() => { if (fullCache.get(rec.id) === p) fullCache.delete(rec.id); });
  }
  return fullCache.get(rec.id);
}
for (const [sel, key] of [['#hw-os', 'os'], ['#hw-gpu', 'gpu'], ['#hw-vram', 'vram']]) $(sel).addEventListener('change', (e) => {
  state[key] = key === 'vram' ? +e.target.value : e.target.value; store.set(key, key === 'vram' && !state.vram ? '' : String(state[key]));
  if (key === 'gpu' && state.gpu === 'apple' && !state.os) { state.os = 'macos'; store.set('os', 'macos'); $('#hw-os').value = 'macos'; }
  $('#hw-vram-l').hidden = !['nvidia', 'amd'].includes(state.gpu);
  syncView(); renderFilters(); render(); renderSetup(); if ($('#picks').childElementCount) showPicks(false); refreshCompare();
});
$('#hw-os').value = state.os; $('#hw-gpu').value = state.gpu; $('#hw-vram').value = String(state.vram || 0); $('#hw-vram-l').hidden = !['nvidia', 'amd'].includes(state.gpu);
$('#mem').addEventListener('change', (e) => { state.mem = +e.target.value; syncView(); store.set('mem', e.target.value === '0' ? '' : e.target.value); renderFilters(); render(); renderSetup(); if ($('#picks').childElementCount) showPicks(false); refreshCompare(); });
$('#ulang').addEventListener('change', (e) => { state.ulang = e.target.value; syncView(); store.set('ulang', state.ulang); render(); renderSetup(); if ($('#picks').childElementCount) showPicks(false); refreshCompare(); });
$('#country').addEventListener('change', (e) => { state.country = e.target.value; syncView(); store.set('country', state.country); renderFilters(); render(); renderSetup(); renderMyCountry(); if ($('#picks').childElementCount) showPicks(false); refreshCompare(); });
// My data budget (decision 123): kept with Your setup in this browser; cards, picks and listing pages compare download sizes with it.
$('#data-budget').value = state.data;
$('#data-budget').addEventListener('change', (e) => { state.data = e.target.value; store.set('data_gb', state.data); syncView(); render(); renderMyCountry(); if ($('#picks').childElementCount) showPicks(false); try { window.goatcounter?.count?.({ path: `data-budget/${state.data || 'none'}`, event: true }); } catch {} });

// Three looks: Dark ("Matrix", the default), In between (dim slate) and Light ("terminal paper"), stored as "look".
// (The old "theme" setting from the first design is ignored, so everyone starts on Dark.)
const LOOKS = ['', 'dim', 'light'];
const LOOK_ICON = { '': ['🌙', 'Dark'], dim: ['🌗', 'In between'], light: ['☀️', 'Light'] };
function applyTheme(t) {
  if (t) document.documentElement.dataset.theme = t; else delete document.documentElement.dataset.theme;
  const [ic, nm] = LOOK_ICON[t] || LOOK_ICON['']; $('#look').innerHTML = `<span aria-hidden="true">${ic}</span>`; $('#look').setAttribute('aria-label', `Look: ${nm}. Change the look`);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', t === 'light' ? '#f1faf5' : t === 'dim' ? '#3b4449' : '#04070a');
}
// One button cycles the looks: Dark → In between → Light.
$('#look').addEventListener('click', () => { const cur = document.documentElement.dataset.theme || ''; const t = LOOKS[(LOOKS.indexOf(cur) + 1) % LOOKS.length]; store.set('look', t); applyTheme(t); toast(`Look: ${LOOK_ICON[t][1]}`); });
// The More menu closes when you tap elsewhere or pick a link.
document.addEventListener('click', (e) => { const m = $('#more-menu'); if (m.open && !e.target.closest('#more-menu')) m.open = false; });
// The More menu is position: fixed (so the scrolling top-bar row can't clip it); place it right under its button each
// time it opens, kept inside the screen. Without top/left, Safari put it where the button was before scrolling.
function placeMore() {
  const m = $('#more-menu'); const pop = m?.querySelector('.more-pop'); if (!m?.open || !pop) return;
  const r = m.querySelector('summary').getBoundingClientRect();
  pop.style.top = `${Math.round(r.bottom + 6)}px`;
  pop.style.left = `${Math.round(Math.max(8, Math.min(r.left, innerWidth - pop.offsetWidth - 8)))}px`;
}
$('#more-menu')?.addEventListener('toggle', placeMore);
addEventListener('resize', placeMore); addEventListener('scroll', placeMore, { passive: true });
applyTheme(LOOKS.includes(store.get('look')) ? store.get('look') : '');

// ---- start ----
try {
  catalog = await (await fetch('data/meta.json')).json();
} catch {
  $('#summary').textContent = 'The catalog could not be loaded. Try reloading the page.';
  throw new Error('catalog load failed');
}
setCountries(catalog.countries);
view.runtimes = catalog.runtimes || {};
view.storePayments = catalog.store_payments || null;
view.site = new URL('.', location.href).href;
wireShare($('#list'));
$('#mem').insertAdjacentHTML('beforeend', MEMORY_CHOICES.map((g) => `<option value="${g}"${g === state.mem ? ' selected' : ''}>${g === 128 ? '128 GB or more' : g + ' GB'}</option>`).join(''));
$('#country').insertAdjacentHTML('beforeend', catalog.countries.map(([c, n]) => `<option value="${c}"${c === state.country ? ' selected' : ''}>${flag(c)} ${esc(n)}</option>`).join(''));
// "AI that speaks": one entry per language the browser can name (like the language filter, decision 74):
// bare codes such as "aa" and repeats such as two "Akan" entries are left out. A saved choice is always kept.
{
  const named = new Map();
  for (const l of catalog.languages || []) { const n = langLabel(l); if ((n && !named.has(n)) || l === state.ulang) named.set(n || l, l); }
  $('#ulang').insertAdjacentHTML('beforeend', [...named].sort((a, b) => a[0].localeCompare(b[0])).map(([n, l]) => `<option value="${l}"${l === state.ulang ? ' selected' : ''}>${esc(n)}</option>`).join(''));
}
const total = Object.values(catalog.counts).reduce((a, b) => a + b, 0);
$('#generated').textContent = `Catalog built ${fmtDate(catalog.generated_at)} · ${total} listings`;
$('#browse-sub').textContent = `${total.toLocaleString('en')} listings`;
// Freshness: when each source last refreshed; a stale one is flagged, so a deploy doesn't look like everything refreshed.
{
  const ago = (at) => { const h = (Date.now() - new Date(at)) / 3600000; return h < 1 ? 'under an hour ago' : h < 48 ? `${Math.round(h)} h ago` : `${Math.round(h / 24)} days ago`; };
  const parts = (catalog.freshness || []).map((s) => !s.at ? `<span class="stale">⚠️ ${esc(s.label)}: not yet</span>` : (Date.now() - new Date(s.at)) / 3600000 > s.max_hours ? `<span class="stale">⚠️ ${esc(s.label)}: ${esc(ago(s.at))}</span>` : `${esc(s.label)}: ${esc(ago(s.at))}`);
  if (parts.length) $('#generated').insertAdjacentHTML('afterend', `<p class="muted fresh">🔄 Last refreshed: ${parts.join(' · ')}</p>`);
}
// ---- compare up to 3 listings (same type) ----
const cmp = [];
const recById = (id) => TYPES.flatMap((t) => loaded[t] || []).find((r) => r.id === id);
function renderCompareBar() {
  $('#compare-bar').hidden = !cmp.length;
  $('#compare-names').textContent = cmp.map((id) => recById(id)?.name || id).join(' · ');
  // Change only what differs: the list observer below would otherwise loop forever.
  document.querySelectorAll('[data-compare]').forEach((b) => {
    if (b.hidden) b.hidden = false;
    const t = cmp.includes(b.dataset.compare) ? '✓ In compare' : '⚖️ Compare';
    if (b.textContent !== t) b.textContent = t;
  });
}
// The compare table's card-free answer, from the same routes as the cards (Google Play's labelled as such).
function cmpNoCard(r) {
  const { direct, play } = cardFreeRoutes(r, state.country);
  if (direct.length) return `✓ ${esc(direct.slice(0, 3).join(', '))}`;
  if (play.length) return `✓ via Google Play: ${esc(play.slice(0, 3).join(', '))}`;
  if (r.type === 'model' && r.answers?.online_no_card) return '✓ through an API provider';
  return recordAccesses(r).some((a) => methodsOf(a).length) ? '✗' : '—';
}
function compareTable(recs) {
  const yes = (v) => v === true ? '✓' : v === false ? '✗' : '—';
  const rows = [
    ['Publisher', (r) => esc(r.publisher_name || r.publisher || '')],
    ['Good for', (r) => esc((r.answers?.good_for || []).map((c) => CAPS[c] || c).join(', '))],
    ['Free', (r) => esc(FREE_TEXT[r.answers?.free] || FREE_LABELS[r.access?.free?.value] || 'unknown')],
    ['Runs locally', (r) => r.type === 'model' ? yes(!!r.local_ready) : '—'],
    ['Memory needed', (r) => r.hardware ? `~${r.hardware.min_memory_gb} GB (${r.hardware.recommended_gb} GB recommended)` : '—'],
    ['Use it online', (r) => { if (!r.answers?.online) return '—'; const p = onlinePrice(r); return p.free ? 'free' : p.from != null ? `from $${p.from} / M output tokens` : 'yes'; }],
    ['Independent benchmark', (r) => esc((r.independent_benchmarks || []).map((b) => `${b.id === 'epoch_eci' ? 'ECI' : 'AA'} ${b.display}`).join(', ') || '—')],
    ['License', (r) => esc(r.license?.value || '—')],
    [state.country ? `Available in ${countryName(state.country)}` : 'Available in your country', (r) => state.country ? esc(r.type === 'model' && (r.distributions || []).some((d) => d.availability === 'downloadable') ? 'download' : availableIn(r.access, state.country)) : 'choose your country'],
    [state.country ? `Pay without a card in ${countryName(state.country)}` : 'Pay without a card', (r) => cmpNoCard(r)],
    ['Offline on a phone', (r) => r.type === 'app' ? yes(!!r.on_device) : '—'],
    ['Praised on X', (r) => yes(!!r.answers?.x_praised)],
  ];
  return `<div class="cmp-scroll"><table class="cmp"><thead><tr><th></th>${recs.map((r) => `<th><a href="${esc(listingPath(r))}">${esc(r.name)}</a></th>`).join('')}</tr></thead><tbody>${rows.map(([h, f]) => `<tr><th>${esc(h)}</th>${recs.map((r) => `<td>${f(r)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
// The comparison on show (its ids), rebuilt when the setup changes so availability and paying follow the country.
let cmpShown = [];
function refreshCompare() { if (cmpShown.length && !$('#compare').hidden) showCompare(cmpShown, false, false); }
async function showCompare(ids, push = true, scroll = true) {
  const types = [...new Set(ids.map((id) => id.split(':')[1]))];
  await Promise.all(types.filter((t) => TYPES.includes(t)).map(ensureLoaded));
  const recs = ids.map(recById).filter(Boolean);
  if (!recs.length) return;
  cmpShown = recs.map((r) => r.id);
  $('#compare').hidden = false;
  $('#compare-table').innerHTML = compareTable(recs) + `<p class="share"><button class="share-btn" type="button" id="cmp-share">🔗 Share this comparison</button></p>`;
  const hash = `#compare=${recs.map((r) => r.id).join('|')}`;
  if (push) history.replaceState(null, '', hash);
  const url = pageBase() + hash; // this comparison's own link, whatever the address bar shows now
  $('#cmp-share').addEventListener('click', async () => { try { await navigator.clipboard.writeText(url); $('#cmp-share').textContent = '✓ Link copied'; } catch { prompt('Copy this link:', url); } });
  if (scroll) $('#compare').scrollIntoView({ behavior: 'smooth', block: 'start' });
}
$('#list').addEventListener('click', (e) => {
  const b = e.target.closest('[data-compare]'); if (!b) return;
  const id = b.dataset.compare; const i = cmp.indexOf(id);
  if (i >= 0) cmp.splice(i, 1); else { if (cmp.length && cmp[0].split(':')[1] !== id.split(':')[1]) cmp.length = 0; cmp.push(id); if (cmp.length > 3) cmp.shift(); }
  renderCompareBar();
});
$('#compare-go').addEventListener('click', () => showCompare(cmp));
$('#compare-clear').addEventListener('click', () => { cmp.length = 0; cmpShown = []; renderCompareBar(); $('#compare').hidden = true; });
new MutationObserver((ms) => { if (ms.some((m) => [...m.addedNodes].some((n) => n.nodeType === 1 && (n.matches?.('[data-compare]') || n.querySelector?.('[data-compare]'))))) renderCompareBar(); }).observe($('#list'), { childList: true, subtree: true });

// ---- find what to use: top picks ----
// ---- interface language ----
function renderTasks() { const v = $('#s-task').value; $('#s-task').innerHTML = TASKS.map((k) => `<option value="${k}">${esc(t('t_' + k))}</option>`).join(''); if (v) $('#s-task').value = v; }
$('#lang').innerHTML = Object.entries(LANGS).map(([k, n]) => `<option value="${k}">${esc(n)}</option>`).join('');
$('#lang').value = pickLang(store.get('lang'));
applyLang($('#lang').value); renderTasks();
const syncLangFace = () => { $('#tb-lname').textContent = $('#lang').selectedOptions[0]?.textContent || 'English'; };
syncLangFace();
$('#lang').addEventListener('change', (e) => { store.set('lang', e.target.value); applyLang(e.target.value); syncLangFace(); renderTasks(); if (loaded[state.type]) render(); if ($('#picks').childElementCount) showPicks(false); refreshCompare(); });

// The payment chips (decision 123): Free only · Pay without a card · Any method, one at a time, remembered with the
// question (Your CleverFox's picks) and carried in a #start= link. Presets (Free AI in Arabic) and shared links set them too.
const PAYS = ['free', 'nocard', 'any'];
let payMode = PAYS.includes(you.load().picks?.pay) ? you.load().picks.pay : 'any';
function syncPay() { for (const b of document.querySelectorAll('[data-pay]')) b.setAttribute('aria-pressed', String(b.dataset.pay === payMode)); }
let picksSeq = 0;
async function showPicks(share = true, announce = share) {
  const s = { task: $('#s-task').value, device: $('#s-device').value, mem: effMem(), vram: ['nvidia', 'amd'].includes(state.gpu) ? state.vram : 0, country: state.country, ulang: state.ulang, free: payMode === 'free', ...(payMode === 'nocard' && { nocard: true }) };
  syncPay();
  const seq = ++picksSeq;
  $('#picks').innerHTML = `<p class="muted">${esc(t('finding'))}</p>`;
  const ok = await Promise.all([ensureLoaded('model'), ensureLoaded('app')]);
  if (seq !== picksSeq) return; // a newer question was asked meanwhile
  if (!ok.every(Boolean)) {
    $('#picks').innerHTML = `<p role="alert">⚠️ The picks could not be loaded (the catalog didn't download). <button type="button" class="share-btn" data-retry-picks>Retry</button></p>`;
    return;
  }
  const models = loaded.model; const apps = loaded.app;
  // Lanes in the order that suits the device: run it yourself first on a computer, apps first on a phone or the web;
  // the API lane ("For developers") always last, since it needs code.
  const cols = [];
  if (s.device === 'computer') cols.push([t('runself'), pickModelsLocal(state.os ? models.filter((r) => !r.platforms || r.platforms[state.os]) : models, s), `${t('runNote')} ${s.mem ? `≤ ${s.mem} GB` : '(8 GB)'}`, 'local']);
  cols.push([t('appsCol'), pickApps(apps, s), t('appsNote'), 'apps']);
  if (s.device === 'phone') cols.push([t('offline'), pickOffline(apps, s), t('offNote'), 'apps']);
  cols.push([t('online'), pickModelsOnline(models, s), t('onlineNote'), 'online']);
  you.update((d) => { d.picks = { task: s.task, device: s.device, pay: payMode }; });
  pickRecs.clear();
  // The first pick of each lane is featured (plain description, its verdicts, a Start button); the others are compact,
  // with their two most telling reasons (no "no independent score yet" or provider counts).
  const NOISE = /no independent score yet|^\d+ providers?$/i;
  // Compact picks (decision 122): the top pick as a compact card (name, maker, ☆ and Start on one line; one line of
  // what it is; small chips), the others as one-line rows that open in place.
  const save = (r) => `<button type="button" class="save-ic" data-save="${esc(r.id)}" aria-pressed="false" aria-label="Save ${esc(r.name)}">☆</button>`;
  const start = (r) => `<a class="card-go pc-start" href="${esc(listingPath(r))}#start" aria-label="Start with ${esc(r.name)}">Start →</a>`;
  const desc = (r) => { const d = plainWhat(r) || ''; return d ? `<p class="pf-desc" title="${esc(d)}">${esc(d)}</p>` : ''; };
  const hereYes = (x) => x.state === 'yes' && /^Works in /.test(x.text);
  // Picks as equal cards (decision 123): icon, name, ☆; what it does; a checklist (where, language, price) from stated
  // facts only; one grey limit line; How to start and Cost & access. Phones show picks 2 and 3 as one-line rows
  // (decision 122) that open in place; the wide cards and the rows are the same picks, only one shown per width.
  const item = (p, i, lane) => {
    pickRecs.set(p.r.id, p.r);
    const maker = shortMaker(p.r.publisher_name || p.r.publisher || '');
    const nm = `pk-${lane}-${i}`;
    const cardHtml = `<li class="pk${i ? ' pk-wide' : ''}"><article class="pk-card" aria-labelledby="${nm}"><div class="pk-head">${monogram(p.r)}<span class="pk-title"><a id="${nm}" href="${esc(listingPath(p.r))}"><strong>${esc(p.r.name)}</strong></a>${maker && maker.toLowerCase() !== p.r.name.toLowerCase() ? ` <span class="muted pk-pub">${esc(maker)}</span>` : ''}</span>${save(p.r)}</div>${desc(p.r)}${pickChecks(p.r, lane)}${pickLimit(p.r)}
      <div class="pk-acts"><a class="${i ? 'share-btn' : 'go-btn go-small'} pk-start" href="${esc(listingPath(p.r))}#start" aria-label="How to start with ${esc(p.r.name)}">How to start <span aria-hidden="true">→</span></a><a class="pk-cost" href="${esc(listingPath(p.r))}#cost" aria-label="Cost and access for ${esc(p.r.name)}${state.country ? ` in ${esc(countryName(state.country))}` : ''}">Cost &amp; access</a></div></article></li>`;
    if (!i) return cardHtml;
    const why = p.reasons.filter((x) => !NOISE.test(x)).slice(0, 2);
    return `${cardHtml}<li class="pick-row pk-narrow"><details><summary><span class="pr-n" aria-hidden="true">${i + 1}.</span><span class="pr-name"><strong>${esc(p.r.name)}</strong>${maker ? ` <span class="muted">${esc(maker)}</span>` : ''}</span>${verdictChips(p.r, 2, { tight: true, inline: true, skip: hereYes })}<span class="pr-more" aria-hidden="true">›</span></summary>
      <div class="pr-body"><div class="pc-head">${monogram(p.r)}<span class="pc-name"><a href="${esc(listingPath(p.r))}">${esc(p.r.name)}: its page</a></span>${save(p.r)}${start(p.r)}</div>${desc(p.r)}${pickChecks(p.r, lane)}${pickLimit(p.r)}${why.length ? `<div class="why">${why.map((x) => `<span class="chip">${esc(x)}</span>`).join(' ')}</div>` : ''}<p class="pk-acts"><a class="pk-cost" href="${esc(listingPath(p.r))}#cost">Cost &amp; access</a></p></div></details></li>`;
  };
  // An empty column offers the nearest alternative instead of a dead end.
  const alt = (h) => h === t('runself') ? `<button type="button" class="share-btn" data-alt-device="online">${esc(t('web'))}</button>${state.mem && state.mem < 128 ? ' <span class="muted">or choose more memory above</span>' : ''}` : h === t('offline') ? `<button type="button" class="share-btn" data-alt-device="computer">${esc(t('computer'))}</button>` : `<button type="button" class="share-btn" data-alt-task="chat">${esc(t('t_chat'))}</button>`;
  for (const [h, list] of cols) if (!list.length) try { window.goatcounter?.count?.({ path: `picks-empty/${h.replace(/^\S+\s/, '')}/${s.task}/${s.device}/${s.country || 'any'}/${s.ulang || 'any'}`, title: 'No picks', event: true }); } catch {}
  if (laneIdx >= cols.length) laneIdx = 0;
  lastPicks = { s, cols };
  // An empty lane says what it required, rather than filling with listings that don't meet it.
  const needs = [s.free && 'free', s.nocard && 'payable without a card', s.ulang && `in ${langName(s.ulang)}`].filter(Boolean);
  const none = needs.length ? `None here are ${needs.join(' and ')} yet (${s.ulang ? 'only listings that state the language count' : s.nocard ? 'only stated ways to pay that work in your country count' : 'only listings stated free count'}).` : t('nothing');
  $('#picks').innerHTML = `<div class="picks-head"><h3 class="picks-h">Your picks</h3><div class="lane-tabs" role="tablist" aria-label="Kinds of picks">${cols.map(([h, , note], i) => `<button type="button" role="tab" class="lane-tab" id="lane-t${i}" aria-controls="lane-p${i}" aria-selected="${i === laneIdx}" tabindex="${i === laneIdx ? 0 : -1}" data-lane="${i}" data-tip="${esc(note)}">${esc(noEmoji(h))} <span class="tab-i" aria-hidden="true">ⓘ</span></button>`).join('')}</div><div id="pick-next" class="pick-tools">${nextSteps(cols[laneIdx])}</div></div><div class="pick-cols">${cols.map(([h, list, note, lane], ci) => `<div class="pick-col" role="tabpanel" id="lane-p${ci}" aria-labelledby="lane-t${ci}"${ci === laneIdx ? '' : ' hidden'}><p class="vh">${esc(note)}</p>${list.length ? `<ol class="pick-list pk-list">${list.map((p, i) => item(p, i, lane)).join('')}</ol>` : `<p class="muted">${esc(none)}</p><p>Try: ${alt(h)}</p>`}</div>`).join('')}</div>
    ${foxLine(s)}`;
  labelSaves($('#picks'));
  if (share) history.replaceState(null, '', encodeStart(s));
  // Picks change as the question changes; screen readers hear what was found (the visible button is gone, decision 122).
  if (announce) { const top = cols[laneIdx]?.[1] || []; $('#picks-said').textContent = top.length ? `Picks for ${t('t_' + s.task).toLowerCase()} on ${$('#s-device').selectedOptions[0]?.textContent || s.device}: ${top.slice(0, 3).map((p) => p.r.name).join(', ')}.` : `No picks for ${t('t_' + s.task).toLowerCase()} here yet.`; }
  try { window.goatcounter?.count?.({ path: `picks/${s.task}/${s.device}`, event: true }); } catch {}
}
// The fox's tips (decision 122): one at a time, as a slim line with ✕; a dismissed tip never comes back (cf_tips).
const TIPS_KEY = 'cf_tips';
const tipsDone = () => { try { const x = JSON.parse(store.get(TIPS_KEY) || '[]'); return Array.isArray(x) ? x : []; } catch { return []; } };
const tipDone = (k) => store.set(TIPS_KEY, JSON.stringify([...new Set([...tipsDone(), k])]));
function foxLine(s) {
  const done = tipsDone();
  const tips = [!s.country && ['country', 'Tell me your country and I\'ll check where each one works and how you can pay.'],
    !s.mem && s.device === 'computer' && ['memory', 'Set your computer\'s memory and I\'ll only pick models that fit.'],
    s.device === 'computer' && ['local', 'Models you run yourself are free and private, and keep working offline.'],
    s.device === 'phone' && ['offline', 'The offline phone apps keep working with no signal.']].filter(Boolean);
  const tip = tips.find(([k]) => !done.includes(k));
  return tip ? `<p class="fox-line" data-tipkey="${tip[0]}"><span aria-hidden="true">🦊</span> <span>${esc(tip[1])}</span> <button type="button" class="fox-x" data-fox-x aria-label="Dismiss this tip">✕</button></p>` : '';
}
// ---- a pick's checklist (decision 123): where it works, your language, the price; each ✓ / ✗ / ? from stated facts
// only (availability lists and App Store storefronts; the App Store's interface languages or the listing's stated
// languages; the stated free plan or price). Unknown stays "?", in muted style. ----
const CK_ICON = { yes: '✓', no: '✗', maybe: '!', unk: '?', info: '•', ask: '→' };
function pickChecks(r, lane) {
  const c = state.country; const cn = c ? countryName(c) : ''; const L = state.ulang ? langName(state.ulang) : '';
  const rows = [];
  if (r.type === 'app') {
    if (!c) rows.push(['ask', 'Choose your country to check', true]);
    else { const a = availableIn(r.access, c); rows.push(a === 'yes' ? ['yes', `Available in ${cn}`] : a === 'no' ? ['no', `Not available in ${cn}`] : ['unk', `Available in ${cn}: not stated`]); }
  } else if (lane === 'local') {
    const f = verdicts(r)[0]; if (f) rows.push([f.state, f.text]);
  } else {
    const st = recordAccesses(r).map((a) => availableIn(a, c));
    if (!c) rows.push(['ask', 'Choose your country to check', true]);
    else rows.push(st.includes('yes') ? ['yes', `Online in ${cn}`] : st.length && st.every((x) => x === 'no') ? ['no', `Not online in ${cn}`] : ['unk', `Online in ${cn}: not stated`]);
  }
  const langs = r.type === 'app' ? r.interface_languages?.value : r.languages?.value;
  if (L) {
    const sp = speaks(r, state.ulang);
    rows.push(r.type === 'app' ? (sp ? ['yes', `${L} interface`] : sp === false ? ['no', `No ${L} interface`] : ['unk', `${L} interface: not stated`]) : (sp ? ['yes', `Speaks ${L}`] : sp === false ? ['no', `${L} not listed`] : ['unk', `${L}: not stated`]));
  } else if (Array.isArray(langs) && langs.length) { const n = new Set(langs).size; rows.push(['info', r.type === 'app' ? (n > 1 ? `Interface in ${n} languages` : `Interface in ${langName(langs[0])}`) : (n > 1 ? `Handles ${n} languages` : `Handles ${langName(langs[0])}`)]); }
  else rows.push(['unk', r.type === 'app' ? 'Interface languages: not stated' : 'Languages: not stated']);
  if (r.type === 'app') {
    const fv = r.access?.free?.value;
    rows.push(fv === 'free' ? ['yes', 'Free'] : fv === 'free_tier' ? ['yes', 'Free plan'] : fv === 'trial' ? ['maybe', 'Free trial'] : fv === 'paid_only' ? ['no', 'Paid'] : r.store_price?.free_download ? ['info', 'Free download; plans not stated'] : ['unk', 'Price: not stated']);
  } else if (lane === 'local') rows.push(r.answers?.free === 'free_download' ? ['yes', 'Free download'] : r.answers?.free === 'paid' ? ['no', 'Paid'] : ['unk', 'Price: not stated']);
  else { const p = onlinePrice(r); rows.push(p.free ? ['yes', 'Free online'] : p.from != null ? ['info', `From $${p.from} per million tokens`] : ['unk', 'Price: not stated']); }
  return `<ul class="pk-checks">${rows.map(([st, txt, ask]) => `<li class="ck ck-${st}"><span class="ck-i" aria-hidden="true">${CK_ICON[st]}</span> ${ask ? `<button type="button" class="linkish" data-focus-country>${esc(txt)}</button>` : `<span class="vh">${st === 'yes' ? 'Yes: ' : st === 'no' ? 'No: ' : st === 'unk' ? 'Unknown: ' : st === 'maybe' ? 'Maybe: ' : ''}</span>${esc(txt)}`}</li>`).join('')}</ul>`;
}
// One grey line of the stated free limits, a few words, the full text in a tooltip and for screen readers (apps);
// a model whose download is more than the data budget says so instead. Nothing when there's nothing stated.
function pickLimit(r) {
  const full = typeof r.access?.free_limits === 'string' ? r.access.free_limits.trim() : '';
  if (full) {
    let sh = full.split(/[.;:]\s/)[0].replace(/[.;:]$/, '');
    if (sh.length > 44) sh = `${sh.slice(0, 44).replace(/[\s,]+\S*$/, '')}…`;
    return `<p class="pk-limit" title="${esc(full)}"><span aria-hidden="true">${esc(sh)}</span><span class="vh">Free plan limits: ${esc(full)}</span></p>`;
  }
  return dataNote(r, 'pk-limit pk-warn');
}
// Makers for display only: "OpenRouter, Inc." → "OpenRouter" (the record keeps its full name).
function shortMaker(m) {
  let s2 = String(m || '').trim(); let prev;
  do { prev = s2; s2 = s2.replace(/[\s,]*\(?\b(?:inc|incorporated|ltd|limited|llc|l\.l\.c|gmbh|corp|corporation|co|s\.a|sas|ag|plc|pty|b\.v|bv|pte|s\.r\.l|srl|oy|ab|kk|k\.k)\b\.?\)?\.?$/i, '').trim(); } while (s2 !== prev && s2);
  return s2 || String(m || '');
}
// ---- clear next steps after picks: one main suggestion, then quieter ones; a clear stopping point ----
// Built from the lane in view, and rebuilt when the visitor switches lanes.
const pickRecs = new Map();
let lastPicks = null;
const pageBase = () => location.href.split('#')[0];
function nextSteps(col) {
  const list = col?.[1] || [];
  const canCmp = list.length >= 2 && new Set(list.map((p) => p.r.type)).size === 1;
  // Decision 123: each pick has its own How to start (the first one filled: the one next step); Compare (its count
  // stays visible) and Share sit at the right of the picks' heading.
  return `${canCmp ? `<button type="button" class="icon-btn pk-cmp" data-cmp-top="${esc(list.map((p) => p.r.id).join('|'))}" data-tip="Compare these ${list.length} picks side by side" aria-label="Compare these ${list.length} picks"><span aria-hidden="true">⚖️</span><span class="pk-cmp-w" aria-hidden="true"> Compare</span> (${list.length})</button>` : ''}<button class="icon-btn" type="button" data-share-picks data-tip="${esc(noEmoji(t('share')))}" aria-label="${esc(noEmoji(t('share')))}"><span aria-hidden="true">🔗</span></button>`;
}
$('#picks').addEventListener('click', (e) => {
  const c = e.target.closest('[data-cmp-top]'); if (c) { cmp.length = 0; cmp.push(...c.dataset.cmpTop.split('|')); renderCompareBar(); showCompare(cmp); return; }
  const d = e.target.closest('[data-alt-device]'); if (d) { $('#s-device').value = d.dataset.altDevice; showPicks(); return; }
  const k = e.target.closest('[data-alt-task]'); if (k) { $('#s-task').value = k.dataset.altTask; showPicks(); return; }
  if (e.target.closest('[data-focus-country]')) { focusCountry(); return; }
  const x = e.target.closest('[data-fox-x]'); if (x) { const line = x.closest('.fox-line'); tipDone(line.dataset.tipkey); const n = lastPicks && foxLine(lastPicks.s); line.outerHTML = n || ''; return; }
  const sh = e.target.closest('[data-share-picks]'); if (sh && lastPicks) sharePicks(lastPicks.s, sh);
});
// The link is built from these picks' own question, never from the address bar (which may show a comparison).
async function sharePicks(s, btn) {
  const url = pageBase() + encodeStart(s);
  try { if (navigator.share) await navigator.share({ title: 'My CleverFox picks', url }); else { await navigator.clipboard.writeText(url); toast('🔗 Link to these picks copied'); btn.setAttribute('aria-label', 'Link copied. Share these picks'); } } catch { /* cancelled */ }
}

// ---- saving listings (☆ / ★) in the list, the details and the picks ----
function labelSaves(root) {
  root.querySelectorAll('[data-save]').forEach((b) => {
    const on = you.isSaved(b.dataset.save); b.hidden = false; b.setAttribute('aria-pressed', String(on));
    if (b.classList.contains('save-ic')) { b.textContent = on ? '★' : '☆'; b.title = on ? 'Saved (tap to remove)' : 'Save'; } else b.textContent = on ? '★ Saved' : '☆ Save';
  });
}
document.addEventListener('click', (e) => {
  const b = e.target.closest('[data-save]'); if (!b) return;
  const id = b.dataset.save; const r = pickRecs.get(id) || recById(id) || you.load().saved.find((x) => x.id === id);
  if (!r) return;
  // A refused save shows why and leaves the button as it was (☆ Save), so the visitor can try again.
  try { if (you.toggleSave(r, r.path || listingPath(r))) { toast('⭐ Saved! Find it in Your CleverFox.'); foxReact('happy'); tipDone('save'); } } catch (err) { toast(`⚠️ Not saved. ${err.message}`); }
  document.querySelectorAll(`[data-save="${CSS.escape(id)}"]`).forEach((x) => labelSaves(x.parentElement));
  renderYou();
});

// ---- effortless start: what's set, what's missing, one tap to fix (country suggested from the browser's language) ----
let setupTouched = false;
// Words without their leading emoji (task chips, pick lanes): the page keeps emojis for signals only.
const noEmoji = (s) => String(s).replace(/^[\p{Extended_Pictographic}\u{1F1E6}-\u{1F1FF}\uFE0F\u200D]+\s*/u, '');
let laneIdx = 0;
$('#picks').addEventListener('click', (e) => {
  const b = e.target.closest('[data-lane]'); if (!b) return; laneIdx = +b.dataset.lane;
  for (const x of $('#picks').querySelectorAll('[data-lane]')) { const on = x === b; x.setAttribute('aria-selected', String(on)); x.tabIndex = on ? 0 : -1; $(`#lane-p${x.dataset.lane}`).hidden = !on; }
  const nx = $('#pick-next'); if (nx && lastPicks) nx.innerHTML = nextSteps(lastPicks.cols[laneIdx]);
});
$('#picks').addEventListener('keydown', (e) => { const b = e.target.closest('[data-lane]'); if (!b || !['ArrowRight', 'ArrowLeft'].includes(e.key)) return; const all = [...$('#picks').querySelectorAll('[data-lane]')]; const n = all[(all.indexOf(b) + (e.key === 'ArrowRight' ? 1 : all.length - 1)) % all.length]; n.click(); n.focus(); });
function renderSetup() {
  $('#pick-mem').classList.toggle('set', !!state.mem);
  $('#pick-ulang').classList.toggle('set', !!state.ulang);
  // Decision 123: the country lives in the top bar and the language in the question, so Your setup is your computer:
  // "💻 Mac 32 GB ✎", or "+ your computer" while it isn't set; the whole line opens the editor.
  const gpuWords = state.gpu === 'nvidia' || state.gpu === 'amd' ? `${state.gpu === 'nvidia' ? 'NVIDIA' : 'AMD'}${state.vram ? ` ${state.vram} GB` : ''}` : state.gpu === 'apple' ? 'Apple chip' : state.gpu === 'none' ? 'no graphics card' : '';
  const memLong = state.mem ? [OS_NAMES[state.os], `${state.mem === 128 ? '128 GB+' : `${state.mem} GB`} memory`, gpuWords].filter(Boolean).join(', ') : '';
  const memShort = state.mem ? [OS_NAMES[state.os], state.mem === 128 ? '128 GB+' : `${state.mem} GB`, (state.gpu === 'nvidia' || state.gpu === 'amd') ? `+ ${state.vram ? `${state.vram} GB ` : ''}GPU` : ''].filter(Boolean).join(' ') : '';
  const full = state.mem ? `Your computer: ${memLong}. Tap to change.` : 'Tell CleverFox your computer (system, memory, graphics card) for models that fit it.';
  $('#setup-sum').dataset.tip = full;
  $('#setup-sum').innerHTML = `<span class="vh">${esc(full)}</span><span class="setup-line" aria-hidden="true"><span aria-hidden="true">💻</span> ${state.mem ? esc(memShort) : '<span class="setup-ask">+ your computer</span>'}</span><span class="setup-edit" aria-hidden="true">✎</span>`;
  syncCountryFace();
  syncMemSlider();
}
// ---- the country in the top bar (decision 123): one picker for the whole page; its face shows the flag and name
// (only the flag on phones); the native list opens on tap ----
function syncCountryFace() {
  $('#tb-flag').textContent = state.country ? flag(state.country) : '🌍';
  $('#tb-cname').textContent = state.country ? countryName(state.country) : 'Country';
  $('.tb-country').classList.toggle('unset', !state.country);
  if ($('#country').value !== state.country) $('#country').value = state.country;
}
function focusCountry() {
  const c = $('#country'); c.focus();
  try { c.showPicker?.(); } catch { /* not allowed without a tap: focus is enough */ }
}
// ---- the country bar (decision 113): a guess from the browser's time zone, then its language region; one tap to use it ----
const TZ_CC = { 'Asia/Kuwait': 'KW', 'Asia/Riyadh': 'SA', 'Asia/Dubai': 'AE', 'Asia/Qatar': 'QA', 'Asia/Bahrain': 'BH', 'Asia/Muscat': 'OM', 'Asia/Aden': 'YE', 'Asia/Baghdad': 'IQ', 'Asia/Amman': 'JO', 'Asia/Beirut': 'LB', 'Asia/Damascus': 'SY', 'Asia/Jerusalem': 'IL', 'Asia/Gaza': 'PS', 'Asia/Hebron': 'PS', 'Asia/Tehran': 'IR', 'Europe/Istanbul': 'TR', 'Africa/Cairo': 'EG', 'Africa/Tripoli': 'LY', 'Africa/Tunis': 'TN', 'Africa/Algiers': 'DZ', 'Africa/Casablanca': 'MA', 'Africa/Khartoum': 'SD',
  'Africa/Lagos': 'NG', 'Africa/Accra': 'GH', 'Africa/Nairobi': 'KE', 'Africa/Kampala': 'UG', 'Africa/Dar_es_Salaam': 'TZ', 'Africa/Kigali': 'RW', 'Africa/Addis_Ababa': 'ET', 'Africa/Johannesburg': 'ZA', 'Africa/Harare': 'ZW', 'Africa/Lusaka': 'ZM', 'Africa/Maputo': 'MZ', 'Africa/Luanda': 'AO', 'Africa/Kinshasa': 'CD', 'Africa/Douala': 'CM', 'Africa/Abidjan': 'CI', 'Africa/Dakar': 'SN', 'Africa/Bamako': 'ML', 'Africa/Windhoek': 'NA', 'Africa/Gaborone': 'BW', 'Africa/Mogadishu': 'SO',
  'Asia/Kolkata': 'IN', 'Asia/Calcutta': 'IN', 'Asia/Karachi': 'PK', 'Asia/Dhaka': 'BD', 'Asia/Colombo': 'LK', 'Asia/Kathmandu': 'NP', 'Asia/Kabul': 'AF', 'Asia/Tashkent': 'UZ', 'Asia/Almaty': 'KZ', 'Asia/Baku': 'AZ', 'Asia/Tbilisi': 'GE', 'Asia/Yerevan': 'AM',
  'Asia/Shanghai': 'CN', 'Asia/Hong_Kong': 'HK', 'Asia/Taipei': 'TW', 'Asia/Tokyo': 'JP', 'Asia/Seoul': 'KR', 'Asia/Singapore': 'SG', 'Asia/Kuala_Lumpur': 'MY', 'Asia/Jakarta': 'ID', 'Asia/Makassar': 'ID', 'Asia/Manila': 'PH', 'Asia/Bangkok': 'TH', 'Asia/Ho_Chi_Minh': 'VN', 'Asia/Saigon': 'VN', 'Asia/Phnom_Penh': 'KH', 'Asia/Yangon': 'MM', 'Asia/Ulaanbaatar': 'MN',
  'Australia/Sydney': 'AU', 'Australia/Melbourne': 'AU', 'Australia/Brisbane': 'AU', 'Australia/Perth': 'AU', 'Australia/Adelaide': 'AU', 'Pacific/Auckland': 'NZ',
  'Europe/London': 'GB', 'Europe/Dublin': 'IE', 'Europe/Paris': 'FR', 'Europe/Berlin': 'DE', 'Europe/Madrid': 'ES', 'Europe/Rome': 'IT', 'Europe/Amsterdam': 'NL', 'Europe/Brussels': 'BE', 'Europe/Zurich': 'CH', 'Europe/Vienna': 'AT', 'Europe/Stockholm': 'SE', 'Europe/Oslo': 'NO', 'Europe/Copenhagen': 'DK', 'Europe/Helsinki': 'FI', 'Europe/Warsaw': 'PL', 'Europe/Prague': 'CZ', 'Europe/Budapest': 'HU', 'Europe/Bucharest': 'RO', 'Europe/Sofia': 'BG', 'Europe/Athens': 'GR', 'Europe/Lisbon': 'PT', 'Europe/Kiev': 'UA', 'Europe/Kyiv': 'UA', 'Europe/Moscow': 'RU', 'Europe/Belgrade': 'RS', 'Europe/Zagreb': 'HR',
  'America/New_York': 'US', 'America/Chicago': 'US', 'America/Denver': 'US', 'America/Los_Angeles': 'US', 'America/Phoenix': 'US', 'America/Anchorage': 'US', 'Pacific/Honolulu': 'US', 'America/Toronto': 'CA', 'America/Vancouver': 'CA', 'America/Edmonton': 'CA', 'America/Winnipeg': 'CA', 'America/Halifax': 'CA', 'America/Mexico_City': 'MX', 'America/Sao_Paulo': 'BR', 'America/Bahia': 'BR', 'America/Fortaleza': 'BR', 'America/Manaus': 'BR', 'America/Argentina/Buenos_Aires': 'AR', 'America/Buenos_Aires': 'AR', 'America/Santiago': 'CL', 'America/Bogota': 'CO', 'America/Lima': 'PE', 'America/Caracas': 'VE', 'America/Guayaquil': 'EC', 'America/La_Paz': 'BO', 'America/Montevideo': 'UY', 'America/Asuncion': 'PY', 'America/Guatemala': 'GT', 'America/Costa_Rica': 'CR', 'America/Panama': 'PA', 'America/Santo_Domingo': 'DO', 'America/Havana': 'CU', 'America/Jamaica': 'JM' };
function guessCountry() {
  const has = (c) => c && catalog.countries.some(([k]) => k === c) ? c : null;
  let tz = ''; try { tz = Intl.DateTimeFormat().resolvedOptions().timeZone || ''; } catch { /* no Intl */ }
  if (has(TZ_CC[tz])) return TZ_CC[tz];
  for (const l of navigator.languages || [navigator.language || '']) { const c = has(String(l).split('-')[1]?.toUpperCase()); if (c) return c; }
  return null;
}
const setCountry = (c) => { $('#country').value = c; $('#country').dispatchEvent(new Event('change')); };

// ---- My <country> (decision 123): ways to pay that work there, grouped, from the facts already held (each app's
// ways to pay that apply in that country, decision 111; Google Play's table per country, from Google Play Help, with
// its carrier-billing operators), then the data budget. Without a country, it invites choosing one (with the guess). ----
function renderMyCountry() {
  const c = state.country; const box = $('#mc-body');
  $('#mc-h').textContent = c ? `My ${countryName(c)}` : 'My country';
  $('#mc-edit').hidden = !c;
  if (!c) {
    const g = guessCountry();
    box.innerHTML = `<p class="mc-ask">Choose your country to see where each app works and how you can pay there.</p><p class="mc-ask-btns">${g ? `<button type="button" class="go-btn go-small" data-cb-set="${g}">${flag(g)} I'm in ${esc(countryName(g))}</button> ` : ''}<button type="button" class="linkish" data-mc-choose>${g ? 'Somewhere else' : 'Choose your country'}…</button></p>`;
    return;
  }
  const cn = countryName(c);
  const apps = (loaded.app || []).filter((r) => r.verification_status === 'verified' && r.warning === 'none' && !isGone(r) && availableIn(r.access, c) !== 'no');
  const gp = view.storePayments?.google_play; const gpList = gp?.countries?.[c] || null;
  const link = (q, text, tip) => `<a href="#search:${esc(q)}" data-mc-search="${esc(q)}"${tip ? ` title="${esc(tip)}"` : ''}>${text}</a>`;
  const rows = [];
  if (loaded.app) {
    const nNo = apps.filter((r) => noCardOk(r, c)).length;
    rows.push(`<li><span class="mc-ic" aria-hidden="true">🪙</span> <span><strong>No card:</strong> ${link('t=app&f.nocard=1&s=free', `${nNo} apps`, `Free, or a way to pay without a card that works in ${cn}`)} <span class="muted">free or card-free here</span></span></li>`);
  }
  // App-store billing: what Google Play takes in this country, carrier billing by operator (only operators the official page names).
  if (gp) {
    if (gpList) {
      const ops = gpList.filter(([m]) => m === 'carrier_billing').map(([, n]) => n).filter(Boolean);
      const other = [...new Set(gpList.filter(([m]) => m !== 'carrier_billing' && !CARDS.includes(m)).map(([m, n]) => n || METHOD_LABELS[m] || m))];
      const nPlay = loaded.app ? apps.filter((r) => soldOnPlay(r)).length : 0;
      const src = `<a class="src-i" href="${esc(gp.country_url.replace('{CC}', c))}" rel="noopener" target="_blank" title="Google Play Help, checked ${esc(fmtDate(gp.observed_at))}" aria-label="Source: Google Play Help, checked ${esc(fmtDate(gp.observed_at))}">ⓘ</a>`;
      rows.push(`<li><span class="mc-ic" aria-hidden="true">🛒</span> <span><strong>Google Play${ops.length ? ' carrier billing' : ''}:</strong> ${ops.length ? `<span class="mc-ops">${ops.map((o) => `<span class="op-chip">${esc(o)}</span>`).join('')}</span>` : 'cards'}${other.length ? ` <span class="muted">· also ${esc(other.slice(0, 2).join(', '))}</span>` : ''}${src}${nPlay ? ` <span class="muted">· ${nPlay} app${nPlay > 1 ? 's' : ''} sold there</span>` : ''}</span></li>`);
    } else rows.push(`<li><span class="mc-ic" aria-hidden="true">🛒</span> <span class="unknown">? Google Play's payment page doesn't list ${esc(cn)}</span></li>`);
  }
  if (loaded.app) {
    // The maker's own ways, by kind: how many apps take each here (only ways that apply in this country).
    const by = new Map();
    for (const r of apps) for (const m of new Set(methodsOf(r.access).filter((m) => methodFor(m, c)).map((m) => m.method))) by.set(m, (by.get(m) || 0) + 1);
    const kinds = [['mobile_money', '📱', 'Mobile money'], ['crypto', '₿', 'Crypto']];
    for (const [k, ic, lbl] of kinds) if (by.get(k)) rows.push(`<li><span class="mc-ic" aria-hidden="true">${ic}</span> <span><strong>${lbl}:</strong> ${link(`t=app&f.method=${k}`, `${by.get(k)} app${by.get(k) > 1 ? 's' : ''}`)}</span></li>`);
    const others = [...by].filter(([k]) => !['mobile_money', 'crypto', 'card_international', 'card_local', 'other', 'app_store_billing'].includes(k)).sort((a, b) => b[1] - a[1]).slice(0, 4);
    if (others.length) rows.push(`<li><span class="mc-ic" aria-hidden="true">＋</span> <span><strong>Also:</strong> ${others.map(([k, n]) => link(`t=app&f.method=${k}`, `${esc(METHOD_LABELS[k] || k)} (${n})`)).join(', ')}</span></li>`);
    const nCard = apps.filter((r) => methodsOf(r.access).some((m) => CARDS.includes(m.method) && methodFor(m, c))).length;
    if (nCard) rows.push(`<li><span class="mc-ic" aria-hidden="true">💳</span> <span><strong>Card:</strong> ${link('t=app&f.method=card_international', `${nCard} apps`)}</span></li>`);
  } else rows.push(`<li class="muted">Loading the ways to pay…</li>`);
  box.innerHTML = `<p class="mc-sub muted">Ways to pay that work in ${esc(cn)}, from checked apps:</p><ul class="mc-list">${rows.join('')}</ul>`;
}
$('#my-country').addEventListener('click', (e) => {
  const y = e.target.closest('[data-cb-set]'); if (y) { setCountry(y.dataset.cbSet); try { window.goatcounter?.count?.({ path: 'country/guess-yes', event: true }); } catch {} return; }
  if (e.target.closest('[data-mc-choose]')) { focusCountry(); return; }
  const a = e.target.closest('[data-mc-search]'); if (a) { e.preventDefault(); openSearch(a.dataset.mcSearch); }
});
$('#mc-edit').addEventListener('click', focusCountry);

// ---- your CleverFox: new for you, saved, recently viewed, reminders, your data ----
const prevVisit = you.markVisit();
function newForYou() {
  const d = you.load(); if (!prevVisit) return [];
  const task = d.picks?.task;
  const recs = [...(loaded.model || []), ...(loaded.app || [])].filter((r) => r.first_seen_at && r.first_seen_at > prevVisit && r.warning === 'none' && !r.answers?.uncensored);
  const forTask = task ? recs.filter((r) => (r.answers?.good_for || []).includes(task)) : recs;
  return (forTask.length ? forTask : recs).filter((r) => r.type !== 'model' || !state.mem || !r.hardware || r.hardware.min_memory_gb <= state.mem || r.answers?.online)
    .filter((r) => r.type !== 'app' || !state.country || availableIn(r.access, state.country) !== 'no')
    // Same bar as Today's pick: no community copies, nothing uncensored or removed at source; no LoRAs or adapters
    // (add-ons that need a base model); one entry per name (re-uploads of the same model by different accounts).
    .filter((r) => !r.copy_of && !/uncensor|abliterat/i.test(r.name) && r.listing_status?.value !== 'removed_at_source' && !/(^|[-_ .])(q?lora|adapter)s?([-_ .]|$)/i.test(r.name))
    .sort((a, b) => popularity(b) - popularity(a))
    .filter((r, i, a) => a.findIndex((x) => x.name.toLowerCase() === r.name.toLowerCase()) === i);
}
// Your CleverFox (decision 122): folded into one line by default (remembered), small tabs New · Saved · Recent with
// one-line entries, empty tabs left out, and the reminder, RSS and data controls on one row of icon buttons.
const YOU_OPEN = 'cf_you_open';
let youTab = '';
let recentAll = false;
function renderYou() {
  const d = you.load(); const fresh = newForYou();
  const box = $('#you');
  box.hidden = !(d.saved.length || d.recent.length || fresh.length || prevVisit);
  if (box.hidden) return;
  const one = (x) => { const m = shortMaker(x.publisher); return `<li><a href="${esc(x.path)}" title="${esc(`${x.name}${x.publisher ? ` · ${x.publisher}` : ''}`)}">${esc(x.name)}</a>${m && m.toLowerCase() !== String(x.name).toLowerCase() ? ` <span class="muted">· ${esc(m)}</span>` : ''}`; };
  $('#you-sum').textContent = [d.saved.length && `${d.saved.length} saved`, d.recent.length && `${d.recent.length} viewed`, fresh.length && `${fresh.length} new`].filter(Boolean).map((x) => ` · ${x}`).join('');
  const since = prevVisit ? `<p class="muted you-since">Since ${esc(fmtDate(prevVisit))}${d.picks?.task ? ` (${esc(t('t_' + d.picks.task).toLowerCase())})` : ''}</p>` : '';
  $('#you-new').innerHTML = `${since}${fresh.length ? `<ul class="you-list">${fresh.slice(0, 6).map((r) => `${one({ name: r.name, path: listingPath(r), publisher: r.publisher_name || r.publisher })}</li>`).join('')}</ul>` : '<p class="muted">Nothing new for you since then.</p>'}<p class="muted you-more">${fresh.length > 6 ? `+${fresh.length - 6} more · ` : ''}<a href="new/">everything new this week</a></p>`;
  $('#you-saved').innerHTML = d.saved.length ? `<ul class="you-list">${d.saved.map((x) => `${one(x)} <button type="button" class="fox-x" data-unsave="${esc(x.id)}" aria-label="Remove ${esc(x.name)} from saved" title="Remove">✕</button></li>`).join('')}</ul>${d.saved.length >= 2 && new Set(d.saved.map((x) => x.type)).size === 1 ? `<p class="you-more"><button type="button" class="icon-btn" data-cmp-saved>⚖️ Compare ${Math.min(3, d.saved.length)}</button></p>` : ''}` : '';
  const R = 5;
  $('#you-recent').innerHTML = d.recent.length ? `<ul class="you-list">${d.recent.slice(0, recentAll ? 8 : R).map((x) => `${one(x)}</li>`).join('')}</ul>${!recentAll && Math.min(8, d.recent.length) > R ? `<p class="you-more"><button type="button" class="linkish" data-recent-more aria-expanded="false">+${Math.min(8, d.recent.length) - R} more</button></p>` : ''}` : '';
  // Tabs: only the ones with something in them; New stays when it's the only one, so the box is never empty.
  const tabs = [['new', '🆕 New', fresh.length], ['saved', '☆ Saved', d.saved.length], ['recent', '🕘 Recent', d.recent.length]].filter(([k, , n]) => n || (k === 'new' && prevVisit && !d.saved.length && !d.recent.length));
  if (!tabs.some(([k]) => k === youTab)) youTab = (tabs.find(([k]) => k === 'new' && fresh.length) || tabs.find(([k]) => k === 'recent') || tabs[0])?.[0] || '';
  $('#you-tabs').innerHTML = tabs.map(([k, l, n]) => `<button type="button" role="tab" class="lane-tab you-tab" id="you-t-${k}" aria-controls="you-${k}" aria-selected="${k === youTab}" tabindex="${k === youTab ? 0 : -1}" data-you-tab="${k}">${l} <span class="count">${n}</span></button>`).join('');
  for (const k of ['new', 'saved', 'recent']) $(`#you-${k}`).hidden = k !== youTab;
  // The save hint, until the first save (the fox's tips remember it).
  $('#you-hint').hidden = !!d.saved.length || tipsDone().includes('save');
  $('#you-remind').value = d.remind || 'off';
  $('#you-ics').hidden = $('#you-remind-note').hidden = (d.remind || 'off') === 'off';
  const task = d.picks?.task;
  const feedWords = task ? `RSS feed: new for ${t('t_' + task).toLowerCase()}` : 'RSS feed of new listings';
  $('#you-feed').href = task ? `feeds/${task}.xml` : 'feed.xml';
  $('#you-feed').setAttribute('aria-label', feedWords); $('#you-feed').dataset.tip = feedWords;
  $('#you-box').open = store.get(YOU_OPEN) === '1';
}
$('#you-box').addEventListener('toggle', () => store.set(YOU_OPEN, $('#you-box').open ? '1' : ''));
$('#you-tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-you-tab]'); if (!b) return; youTab = b.dataset.youTab; renderYou(); $(`#you-t-${youTab}`)?.focus(); });
$('#you-tabs').addEventListener('keydown', (e) => {
  if (!['ArrowRight', 'ArrowLeft', 'Home', 'End'].includes(e.key)) return; const all = [...$('#you-tabs').querySelectorAll('[data-you-tab]')]; const i = all.indexOf(e.target.closest('[data-you-tab]')); if (i < 0) return;
  e.preventDefault(); const n = e.key === 'Home' ? all[0] : e.key === 'End' ? all.at(-1) : all[(i + (e.key === 'ArrowRight' ? 1 : all.length - 1)) % all.length]; n.click();
});
$('#you').addEventListener('click', (e) => {
  const u = e.target.closest('[data-unsave]');
  if (u) { const x = you.load().saved.find((s) => s.id === u.dataset.unsave); if (x) { try { you.toggleSave(x, x.path); } catch (err) { toast(`⚠️ Not removed. ${err.message}`); } } renderYou(); labelSaves(document); $('#you-tabs [aria-selected="true"]')?.focus(); return; }
  if (e.target.closest('[data-recent-more]')) { recentAll = true; renderYou(); $('#you-recent li:nth-child(6) a')?.focus(); return; }
  if (e.target.closest('[data-cmp-saved]')) { const ids = you.load().saved.slice(0, 3).map((s) => s.id); cmp.length = 0; cmp.push(...ids); renderCompareBar(); showCompare(cmp); }
});
$('#you-import-btn').addEventListener('click', () => $('#you-import').click());
$('#you-remind').addEventListener('change', (e) => { you.update((d) => { d.remind = e.target.value; }); renderYou(); });
$('#you-ics').addEventListener('click', () => you.reminderFile(you.load().remind, view.site));
$('#you-export').addEventListener('click', () => you.exportFile());
$('#you-import').addEventListener('change', async (e) => {
  const f = e.target.files?.[0]; if (!f) return;
  try { you.importText(await f.text()); renderYou(); labelSaves(document); alert('Your saved listings and history are loaded.'); } catch (err) { alert(err.message || 'That file could not be read.'); }
  e.target.value = '';
});
$('#you-clear').addEventListener('click', () => { if (confirm('Clear your saved listings, history and reminder choice from this browser?')) { you.clearAll(); you.markVisit(); renderYou(); labelSaves(document); } });

// The question answers itself (decision 122): picks update as either choice changes; Enter or the button (shown on
// keyboard focus) asks again. Each change keeps what "Show my picks" did: the link, the saved question, the count event.
$('#start-q').addEventListener('submit', (e) => { e.preventDefault(); showPicks(); });
['#s-task', '#s-device'].forEach((sel) => $(sel).addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#start-q').requestSubmit(); } }));
// "How picks are ordered" (ⓘ by the heading): a small panel under the question.
$('#how-list').innerHTML = [ORDERING.local, ORDERING.offline, ORDERING.apps, ORDERING.online, ORDERING.lang, ORDERING.not].map((x) => `<li>${esc(x)}</li>`).join('');
const setHow = (open, refocus = false) => { $('#how-pop').hidden = !open; $('#how-btn').setAttribute('aria-expanded', String(open)); if (refocus) $('#how-btn').focus(); };
$('#how-btn').addEventListener('click', () => setHow($('#how-pop').hidden));
$('#how-x').addEventListener('click', () => setHow(false, true));
$('#how-pop').addEventListener('keydown', (e) => { if (e.key === 'Escape') setHow(false, true); });
// Quick-start presets: one tap fills the question (and memory or language where it matters) and shows picks.
// "Free AI in Arabic" requires both: only listings that state Arabic and are free (picks.js).
const PRESETS = { phone: { task: 'chat', device: 'phone', mem: 4 }, code16: { task: 'coding', device: 'computer', mem: 16 }, arabic: { task: 'chat', device: 'online', ulang: 'ar', free: true }, images: { task: 'images', device: 'online' } };
$('#presets').addEventListener('click', (e) => {
  const p = PRESETS[e.target.closest('[data-preset]')?.dataset.preset]; if (!p) return;
  $('#s-task').value = p.task; $('#s-device').value = p.device; if (p.free) payMode = 'free';
  if (p.mem && $('#mem').querySelector(`option[value="${p.mem}"]`)) { $('#mem').value = String(p.mem); $('#mem').dispatchEvent(new Event('change')); }
  if (p.ulang && $('#ulang').querySelector(`option[value="${p.ulang}"]`)) { $('#ulang').value = p.ulang; $('#ulang').dispatchEvent(new Event('change')); }
  showPicks();
  try { window.goatcounter?.count?.({ path: `preset/${e.target.closest('[data-preset]').dataset.preset}`, event: true }); } catch {}
});
// 🎲 Surprise me: a random listing that suits the visitor's setup (or, without one, a checked listing with no warnings).
$('#surprise').addEventListener('click', async () => {
  await ensureLoaded(state.type);
  const pool = recordsOf(state.type).filter((r) => r.warning === 'none' && !r.copy_of && !r.answers?.uncensored && r.listing_status?.value !== 'removed_at_source' && (setupApplies(r, view) ? suits(r) === 0 : r.verification_status === 'verified'));
  const pickOne = pool.length ? pool[Math.floor(Math.random() * pool.length)] : null;
  if (!pickOne) { toast('🦊 Nothing to surprise you with here yet. Try another tab.'); return; }
  try { window.goatcounter?.count?.({ path: `surprise/${state.type}`, event: true }); } catch {}
  foxReact('spin'); await new Promise((res) => setTimeout(res, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 500));
  location.href = `${listingPath(pickOne)}`;
});
// ---- Today: the fox's pick of the day and the newest arrivals (decision 92) ----
// The same pick all day for everyone with the same setup (no randomness on reload), from listings with no warnings
// that suit the visitor's setup (or are verified, with none). New arrivals: the 5 newest in this tab.
function dayHash(s) { let h = 2166136261; for (const ch of s) h = Math.imul(h ^ ch.codePointAt(0), 16777619) >>> 0; return h; }
function renderToday(all) {
  const el = $('#today'); if (!all?.length) { el.innerHTML = ''; return; }
  const ok = (r) => r.warning === 'none' && !r.copy_of && !r.answers?.uncensored && !/uncensor|abliterat/i.test(r.name) && r.listing_status?.value !== 'removed_at_source';
  // Everyday, ready-to-use listings only (an embedding model is no "pick of the day"), from the 60 most popular that qualify.
  const EVERYDAY = ['chat', 'writing', 'coding', 'images', 'speech', 'video', 'music', 'movies', 'translation', 'vision'];
  const good = (r) => r.type === 'model' ? r.local_ready && (r.answers?.good_for || []).some((c) => EVERYDAY.includes(c)) : r.type === 'dataset' ? r.answers?.license_kind === 'open' : r.verification_status === 'verified';
  const pool = all.filter((r) => ok(r) && good(r) && (!setupApplies(r, view) || suits(r) === 0)).sort((a, b) => popularity(b) - popularity(a)).slice(0, 60).sort((a, b) => a.id.localeCompare(b.id));
  const day = new Date().toISOString().slice(0, 10);
  const pick = pool.length ? pool[dayHash(`${day}|${state.type}|${view.mem}|${view.country}`) % pool.length] : null;
  const why = pick ? verdicts(pick).filter((v) => v.state === 'yes').slice(0, 2).map((v) => shortVerdict(v.text)) : [];
  const what = pick ? String(plainWhat(pick) || '').replace(/^(.{90}).+$/s, (m, a) => `${a.replace(/\s+\S*$/, '')}…`) : '';
  const nNew = all.filter((r) => ok(r) && r.signals?.new_at && (Date.now() - new Date(r.signals.new_at)) / 86400000 <= 7).length;
  el.innerHTML = `<p class="today-line">${pick ? `🦊 <span class="today-lbl">Today's pick:</span> <a href="${esc(listingPath(pick))}"${why.length ? ` title="${esc(why.join(' · '))}"` : ''}>${esc(pick.name)}</a>${why.length ? `<span class="vh"> (${esc(why.join(', '))})</span>` : ''}` : ''}${nNew ? `${pick ? '<span class="sep" aria-hidden="true">·</span>' : ''}<a href="new/" aria-label="${nNew} new this week">${nNew} new ›</a>` : ''}</p>`;
}
// ---- Cards / List ----
$('#layout').addEventListener('click', (e) => { const b = e.target.closest('[data-layout]'); if (!b) return; state.layout = b.dataset.layout; render(); });
// The List tip (decision 120): once, to people who scroll past about 30 cards; never again after it's dismissed or List is used.
const HINT_KEY = 'cf_list_hint';
function hintDone() { store.set(HINT_KEY, '1'); $('#list-hint').hidden = true; }
let hintTick = false;
addEventListener('scroll', () => {
  if (hintTick || state.layout || store.get(HINT_KEY) || !$('#list-hint').hidden) return;
  hintTick = true;
  requestAnimationFrame(() => { hintTick = false; const c = $('#list').children[29]; if (c && !state.layout && c.getBoundingClientRect().bottom < 0) $('#list-hint').hidden = false; });
}, { passive: true });
$('#list-hint').addEventListener('click', (e) => {
  if (e.target.closest('[data-hint-list]')) { state.layout = 'list'; render(); hintDone(); $('#browse').scrollIntoView(); }
  else if (e.target.closest('[data-hint-x]')) hintDone();
});
// ---- the live memory slider: drag it and every card's memory bar and fit updates (same setting as "Your device") ----
const memSteps = [0, ...MEMORY_CHOICES];
function syncMemSlider() { const r = $('#mem-range'); if (!r) return; r.max = String(memSteps.length - 1); r.value = String(Math.max(0, memSteps.indexOf(state.mem))); $('#mem-out').textContent = state.mem ? (state.mem === 128 ? '128 GB+' : `${state.mem} GB`) : 'not set'; }
let memTimer = null;
$('#mem-range')?.addEventListener('input', (e) => {
  const g = memSteps[+e.target.value] || 0; $('#mem-out').textContent = g ? (g === 128 ? '128 GB+' : `${g} GB`) : 'not set';
  state.mem = g; syncView(); render(); // cards follow at once; the picks and stored setting follow when the drag pauses
  clearTimeout(memTimer); memTimer = setTimeout(() => { $('#mem').value = String(g); $('#mem').dispatchEvent(new Event('change')); }, 250);
});
// ---- keyboard shortcuts: / search, f all filters, j/k move, o open, s save, r surprise, v view, ? help ----
let cur = -1;
function items() { return [...$('#list').children]; }
function focusItem(i) { const l = items(); if (!l.length) return; cur = Math.max(0, Math.min(l.length - 1, i)); l.forEach((x, k) => x.classList.toggle('kb-cur', k === cur)); const f = l[cur].querySelector('summary'); f?.focus({ preventScroll: true }); l[cur].scrollIntoView({ block: 'nearest', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' }); }
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input, select, textarea, [contenteditable], dialog[open], .type-menu') || $('#keys').open) return;
  const k = e.key;
  if (k === '/') { e.preventDefault(); $('#browse').scrollIntoView(); $('#q').focus({ preventScroll: true }); }
  else if (k === 'f') { e.preventDefault(); openAllf(); }
  else if (k === 'j' || k === 'k') { e.preventDefault(); focusItem(cur + (k === 'j' ? 1 : -1)); }
  else if (k === 'o' && cur >= 0) { const d = items()[cur]?.querySelector('details'); if (d) d.open = !d.open; }
  else if (k === 's' && cur >= 0) { const it = items()[cur]; const d = it?.querySelector('details'); if (d && !d.open) d.open = true; setTimeout(() => it?.querySelector('[data-save]')?.click(), 400); }
  else if (k === 'r') $('#surprise').click();
  else if (k === 'v') { state.layout = state.layout === 'list' ? '' : 'list'; render(); }
  else if (k === '?') { e.preventDefault(); $('#keys').showModal(); }
});
$('#keys-btn').addEventListener('click', () => $('#keys').showModal());
// ---- the fox reacts: a hop when you save, a spin for Surprise me, a droop when nothing matches (off for reduced motion) ----
function foxReact(kind) {
  for (const el of document.querySelectorAll('.topbar .brand img, .top .mascot')) { el.classList.remove('fox-happy', 'fox-spin', 'fox-sad'); void el.offsetWidth; el.classList.add(`fox-${kind}`); setTimeout(() => el.classList.remove(`fox-${kind}`), 1200); }
}
// ---- Call-outs: rest the pointer on a choice (or tab to it) and a short explanation appears ----
// One floating box for every element with data-tip; shown after a short pause, kept inside the window, hidden on
// leave, Escape or scroll. Screen readers get the same words through aria-description.
{
  const tip = document.createElement('div'); tip.id = 'tip'; tip.className = 'tip'; tip.setAttribute('role', 'tooltip'); tip.hidden = true; document.body.append(tip);
  let timer = null; let on = null;
  const place = (el) => {
    tip.textContent = el.dataset.tip; tip.hidden = false;
    const r = el.getBoundingClientRect(); const w = tip.offsetWidth; const h = tip.offsetHeight;
    const left = Math.max(8, Math.min(innerWidth - w - 8, r.left + r.width / 2 - w / 2));
    const above = r.top - h - 10 >= 8; tip.classList.toggle('below', !above);
    tip.style.left = `${left}px`; tip.style.top = `${above ? r.top - h - 10 : r.bottom + 10}px`;
    tip.style.setProperty('--arrow', `${Math.max(12, Math.min(w - 12, r.left + r.width / 2 - left))}px`);
  };
  // Shown only while the pointer is still on the choice (or it has keyboard focus) and the choice is still on the page.
  const stillThere = (el) => el.isConnected && (el.matches(':hover') || el.matches(':focus-visible'));
  const show = (el, delay) => { clearTimeout(timer); on = el; timer = setTimeout(() => { if (on === el && stillThere(el)) place(el); }, delay); };
  const hide = () => { clearTimeout(timer); on = null; tip.hidden = true; };
  const canHover = matchMedia('(hover: hover)').matches;
  document.addEventListener('mouseover', (e) => { if (!canHover) return; const el = e.target.closest('[data-tip]'); if (el && el !== on) show(el, 350); else if (!el && on) hide(); });
  // Leaving the choice, the window or the tab always hides it; so does pressing on anything.
  document.addEventListener('mouseout', (e) => { if (on && e.target.closest('[data-tip]') === on && !on.contains(e.relatedTarget)) hide(); });
  document.documentElement.addEventListener('mouseleave', hide);
  addEventListener('blur', hide); document.addEventListener('pointerdown', hide);
  document.addEventListener('visibilitychange', () => { if (document.hidden) hide(); });
  // A safety net: if the choice it belongs to is gone or no longer pointed at, the call-out goes.
  setInterval(() => { if (!tip.hidden && (!on || !stillThere(on))) hide(); }, 500);
  document.addEventListener('focusin', (e) => { const el = e.target.closest('[data-tip]'); if (el && el.matches(':focus-visible')) show(el, 150); });
  document.addEventListener('focusout', hide); document.addEventListener('click', hide);
  addEventListener('scroll', hide, { passive: true, capture: true });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') hide(); });
}
// The fox's short notes: saved, or nothing to show.
let toastTimer = null;
function toast(text) { const el = $('#toast'); el.textContent = text; el.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => { el.hidden = true; }, 2600); }
['#s-task', '#s-device'].forEach((s) => $(s).addEventListener('change', () => { showPicks(); }));
// Payment chips: one at a time; picks follow at once. "More options" opens the catalog's Cost filters for apps.
$('.pay-row').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-pay]');
  if (b) { payMode = b.dataset.pay; syncPay(); showPicks(); try { window.goatcounter?.count?.({ path: `pay/${payMode}`, event: true }); } catch {} return; }
  if (e.target.closest('#pay-more')) {
    if (state.type !== 'app') await setType('app');
    $('#browse').scrollIntoView();
    const fi = famsNow.findIndex((f) => /^Cost/.test(f.label)); const btn = $(`#fambar [data-fam="${fi}"]`);
    if (btn) openPop(fi, btn); else openAllf();
  }
});
// ---- the top bar's intent links (decision 123): Free AI opens a ready view of the catalog (a #search: link, decision
// 119: free plans first, then apps payable without a card); My country jumps to its panel. The address bar is left as
// it was (typed words never reach page-view counts). ----
async function openSearch(q) {
  readSearchLink(`#search:${q}`); state.limit = PAGE;
  await setType(state.type); renderFilters(); render();
  $('#browse').scrollIntoView({ behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
}
$('#nav-free').addEventListener('click', (e) => { e.preventDefault(); openSearch($('#nav-free').getAttribute('href').replace(/^#search:/, '')); try { window.goatcounter?.count?.({ path: 'nav/free-ai', event: true }); } catch {} });
$('#nav-country').addEventListener('click', (e) => { e.preventDefault(); $('#my-country').scrollIntoView({ block: 'start' }); if (!state.country) focusCountry(); else $('#mc-edit').focus({ preventScroll: true }); });
addEventListener('hashchange', () => { if (/^#search:/.test(location.hash)) openSearch(location.hash.slice(8)); });
// The heading line's type tabs (wide screens) and the type switch in the search box (phones) are one control state.
$('#type-tabs').addEventListener('click', (e) => { const b = e.target.closest('[data-type-tab]'); if (b && b.dataset.typeTab !== state.type) setType(b.dataset.typeTab); });
const cmpHash = location.hash.match(/^#compare=(.+)$/)?.[1];
if (cmpHash) { cmp.push(...decodeURIComponent(cmpHash).split('|').slice(0, 3)); showCompare(cmp, false).then(renderCompareBar); }
const started = decodeStart(location.hash);
// Resume where the visitor left off (only when the link doesn't ask for something else).
const youData = you.load();
if (!location.hash && youData.view) {
  const v = youData.view;
  if (TYPES.includes(v.type)) state.type = v.type;
  state.q = String(v.q || ''); $('#q').value = state.q; state.caps = Array.isArray(v.caps) ? v.caps.filter((c) => CAPS[c]) : v.cap && CAPS[v.cap] ? [v.cap] : []; state.sort = ['popular', 'new', 'free'].includes(v.sort) ? v.sort : ''; $('#sort').value = state.sort; state.layout = v.layout === 'list' ? 'list' : '';
  for (const t of TYPES) if (v.f?.[t] && typeof v.f[t] === 'object') state.f[t] = v.f[t];
  if (state.f.model.fits) { state.f.model.local = true; delete state.f.model.fits; } delete state.f.model.os; // folded into "Runs on my computer"
}
renderSetup(); renderMyCountry(); syncPay();
$('#setup').addEventListener('toggle', () => { setupTouched = true; });
// Returning visitors skip the long intro (they know what CleverFox is).
if (prevVisit) document.documentElement.classList.add('returning');
if (!started && !cmpHash) {
  // Picks come first: returning visitors get their own question again, first visits a sensible default (chat on my computer).
  if (youData.picks && TASKS.includes(youData.picks.task)) { $('#s-task').value = youData.picks.task; $('#s-device').value = youData.picks.device || 'computer'; }
  showPicks(false);
}
if (started) {
  $('#s-task').value = started.task; $('#s-device').value = started.device;
  if (started.mem && !state.mem) { state.mem = started.mem; $('#mem').value = String(started.mem); }
  if (started.country && !state.country) { state.country = started.country; $('#country').value = started.country; }
  // A shared link's language is part of its question (like the task): used for these picks, not saved as the visitor's own.
  if (started.ulang) { state.ulang = started.ulang; if (!$('#ulang').querySelector(`option[value="${CSS.escape(started.ulang)}"]`)) $('#ulang').insertAdjacentHTML('beforeend', `<option value="${esc(started.ulang)}">${esc(langName(started.ulang) || started.ulang)}</option>`); $('#ulang').value = started.ulang; }
  payMode = started.free ? 'free' : started.nocard ? 'nocard' : 'any';
  syncView();
  showPicks(false);
}
const hashType = location.hash.match(/^#(model|dataset|app|host)$/)?.[1];
readSearchLink(location.hash);
await setType(hashType || state.type);
if (prevVisit) await Promise.all([ensureLoaded('model'), ensureLoaded('app')]);
renderYou();
ensureLoaded('app').then(() => renderMyCountry());
// Decision 123: the Find area spans the page above Browse, so the question is no longer pinned in a side pane.
// ---- Check a download (decision 123): type a model or app's name, see its stated download size against your data
// budget, and a model's memory against your computer. Only stated sizes; unknown stays unknown. ----
function renderDl() {
  const q = norm($('#dl-q').value); const b = view.data; const mem = effMem();
  $('#dl-note').textContent = `Your data budget: ${b ? (Number.isFinite(b) ? `${b} GB` : 'unlimited') : 'not set (set it under My country)'} · your computer: ${mem ? `${mem} GB of memory` : 'not set (Your setup)'}.`;
  if (q.length < 2) { $('#dl-res').innerHTML = ''; return; }
  const starts = (r) => (norm(r.name).startsWith(q) || norm(displayName(r)).startsWith(q) ? 0 : 1);
  const hits = [...(loaded.model || []), ...(loaded.app || [])].filter((r) => !r.copy_of && (norm(r.name).includes(q) || norm(displayName(r)).includes(q)))
    .sort((x, y) => starts(x) - starts(y) || popularity(y) - popularity(x)).slice(0, 6);
  const li = (r) => {
    const g = downloadGb(r); const out = [];
    out.push(g == null ? '<span class="unknown">? download size not stated</span>' : !b ? `${esc(fmtGb(g))} download` : g <= b ? `<span class="yes">✓ ${esc(fmtGb(g))} download, within your data budget</span>` : `<span class="no">⚠ ${esc(fmtGb(g))} download, more than your ${Number.isFinite(b) ? `${b} GB ` : ''}data budget: use Wi-Fi</span>`);
    if (r.type === 'model' && r.hardware) { const need = r.hardware.min_memory_gb; out.push(!mem ? `needs ~${need} GB of memory` : need <= mem * 0.8 ? `<span class="yes">✓ fits your ${mem} GB (needs ~${need} GB)</span>` : need <= mem ? `<span class="unknown">! tight on your ${mem} GB (needs ~${need} GB)</span>` : `<span class="no">✗ needs ~${need} GB, more than your ${mem} GB</span>`); }
    else if (r.type === 'model') out.push(r.answers?.online ? 'online only: nothing to download' : '<span class="unknown">? memory needed not stated</span>');
    return `<li>${monogram(r)}<span class="dl-main"><a href="${esc(listingPath(r))}"><strong>${esc(displayName(r))}</strong></a> <span class="muted">${r.type === 'app' ? 'app' : 'model'}</span><br>${out.join(' · ')}</span></li>`;
  };
  $('#dl-res').innerHTML = hits.length ? hits.map(li).join('') : '<li class="muted">Nothing by that name among models and apps.</li>';
}
$('#dl-open').addEventListener('click', async () => { $('#dl-check').showModal(); $('#dl-q').focus(); renderDl(); await Promise.all([ensureLoaded('model'), ensureLoaded('app')]); renderDl(); try { window.goatcounter?.count?.({ path: 'check-download', event: true }); } catch {} });
$('#dl-x').addEventListener('click', () => $('#dl-check').close());
$('#dl-check').addEventListener('click', (e) => { if (e.target === $('#dl-check')) $('#dl-check').close(); });
$('#dl-q').addEventListener('input', renderDl);
$('#dl-check').addEventListener('close', () => $('#dl-open').focus({ preventScroll: true }));
