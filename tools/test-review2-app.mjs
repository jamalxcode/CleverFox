// Offline tests for the second review's main-page fixes (issues 1, 3, 14, 16, 27, 28, 29): picks.js, you.js, app.js.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { pickModelsLocal, pickModelsOnline, isFreeOnline, onlinePrice, benchForFit, langLabel, searchText, matchesWords, setupApplies } from '../picks.js?v=__BUILD__';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let failed = 0; let n = 0;
async function test(name, fn) { n++; try { await fn(); } catch (e) { failed++; console.error(`✗ ${name}\n  ${e.stack || e}`); } }
const claim = (value) => ({ value, source_url: 'https://example.com', source_type: 'official', observed_at: '2026-12-01' });
const model = (id, extra = {}) => ({ id: `cf:model:t/${id}`, type: 'model', name: id, publisher: 't', warning: 'none', verification_status: 'candidate', availability: claim('downloadable'), local_ready: true, hardware: { min_memory_gb: 2, recommended_gb: 4 }, answers: { good_for: ['chat'], online: 2, free: 'free_download' }, ...extra });

// ---- issue 1: a route that charges for input only is not free ----
await test('1: input-only price (output $0) is not "free online" in picks', () => {
  const toolcall = model('toolcall-fast', { online_from: 0, answers: { good_for: ['chat'], online: 1, online_free: false } });
  const free = model('really-free', { online_from: 0, answers: { good_for: ['chat'], online: 1, online_free: true } });
  assert.equal(isFreeOnline(toolcall), false);
  assert.equal(isFreeOnline(free), true);
  assert.deepEqual(onlinePrice(toolcall), { free: false, from: null });
  const picked = pickModelsOnline([toolcall, free], { task: 'chat', free: true }).map((p) => p.r.name);
  assert.deepEqual(picked, ['really-free']);
  const all = pickModelsOnline([toolcall], { task: 'chat' });
  assert.ok(!all[0].reasons.some((x) => /free/i.test(x)), all[0].reasons.join(' | '));
  assert.ok(!all[0].reasons.some((x) => /\$0\b/.test(x)), 'no "$0" price claimed');
});
await test('1: a full record counts only routes marked free', () => {
  assert.equal(isFreeOnline({ online: [{ input: 0.04, output: 0 }] }), false);
  assert.equal(isFreeOnline({ online: [{ free: true }] }), true);
  assert.deepEqual(onlinePrice({ online_from: 0.5 }), { free: false, from: 0.5 });
});

// ---- issue 3: a refused write is an error, not "Saved" ----
function mockStorage(mode) {
  const m = new Map();
  globalThis.localStorage = {
    getItem: (k) => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { if (mode === 'throw') throw new Error('QuotaExceededError'); if (mode === 'drop') return; m.set(k, String(v)); },
    removeItem: (k) => m.delete(k),
  };
}
const you = await import('../you.js?v=__BUILD__');
const listing = { id: 'cf:app:t/demo', name: 'Demo', type: 'app', publisher: 't' };
await test('3: save works when storage works', () => {
  mockStorage('ok');
  assert.equal(you.toggleSave(listing, 'l/app/t/demo/'), true);
  assert.equal(you.isSaved(listing.id), true);
  assert.equal(you.toggleSave(listing, 'l/app/t/demo/'), false);
  assert.equal(you.isSaved(listing.id), false);
});
await test('3: storage that throws: toggleSave throws, nothing claims saved', () => {
  mockStorage('throw');
  assert.throws(() => you.toggleSave(listing, 'l/app/t/demo/'), (e) => e.name === 'StorageError');
  assert.equal(you.isSaved(listing.id), false);
});
await test('3: storage that silently drops a write is caught by reading it back', () => {
  mockStorage('drop');
  assert.throws(() => you.toggleSave(listing, 'l/app/t/demo/'), (e) => e.name === 'StorageError');
  assert.equal(you.isSaved(listing.id), false);
});
await test('3: loading a data file into refused storage is an error', () => {
  mockStorage('throw');
  assert.throws(() => you.importText(JSON.stringify({ v: 1, saved: [] })), (e) => e.name === 'StorageError');
});
await test('3: unsaving when storage refuses keeps it saved (visible, retryable)', () => {
  mockStorage('ok'); you.toggleSave(listing, 'l/app/t/demo/');
  const keep = globalThis.localStorage.setItem; globalThis.localStorage.setItem = () => { throw new Error('quota'); };
  assert.throws(() => you.toggleSave(listing, 'l/app/t/demo/'));
  globalThis.localStorage.setItem = keep;
  assert.equal(you.isSaved(listing.id), true);
});

// ---- issue 16: a score counts only for the version that fits ----
const r1Slim = model('deepseek-r1', { parameters: claim('684B'), hardware: { min_memory_gb: 2, recommended_gb: 4 }, independent_benchmarks: [{ id: 'epoch_eci', display: '139' }], popularity: [{ downloads_30d: 1e6 }] });
const r1Full = { ...r1Slim, hardware: { min_memory_gb: 2, recommended_gb: 4, options: [
  { label: '1.5b', memory_gb: 2 }, { label: '7b', memory_gb: 6.5 }, { label: '70b', memory_gb: 52.5 }, { label: '671b', memory_gb: 485.5 }, { label: 'deepseek-ai/DeepSeek-R1', memory_gb: 827 }] } };
await test('16: DeepSeek R1 on 4 GB gets no score (slim record)', () => {
  const x = benchForFit(r1Slim, 3.2); assert.equal(x.e, null); assert.equal(x.other, true);
});
await test('16: full record: score only when the largest version fits, or applies_to matches the fitting one', () => {
  assert.equal(benchForFit(r1Full, 3.2).e, null);
  assert.equal(benchForFit(r1Full, 1000).e?.n, 139);
  const sized = { ...r1Full, independent_benchmarks: [{ id: 'epoch_eci', display: '100', applies_to: '7B' }] };
  assert.equal(benchForFit(sized, 8).e?.n, 100);   // 7b (6.5 GB) is the largest that fits in 8 GB
  assert.equal(benchForFit(sized, 6.4).e, null);   // only 1.5b fits: the 7B score is not its score
  assert.equal(benchForFit(sized, 60).e, null);    // 70b fits: the 7B score is not the 70b's
  assert.equal(benchForFit({ ...r1Slim, independent_benchmarks: [{ id: 'epoch_eci', display: '120', applies_to: 1.5 }] }, 3.2).e?.n, 120);
});
await test('16: single-size and unknown-size listings keep their score', () => {
  const small = model('small-8b', { parameters: claim('8B'), hardware: { min_memory_gb: 5.5, recommended_gb: 8 }, independent_benchmarks: [{ id: 'epoch_eci', display: '110' }] });
  assert.equal(benchForFit(small, 6.4).e?.n, 110);
  const unknown = model('mystery', { independent_benchmarks: [{ id: 'epoch_eci', display: '115' }] });
  assert.equal(benchForFit(unknown, 3.2).e?.n, 115);
});
await test('16: local picks on 4 GB do not rank or describe R1 by the full model\'s score', () => {
  const other = model('other-3b', { parameters: claim('3B'), hardware: { min_memory_gb: 2.5, recommended_gb: 4 }, popularity: [{ downloads_30d: 1e6 }] });
  const picks = pickModelsLocal([r1Slim, other], { task: 'chat', mem: 4 });
  const r1 = picks.find((p) => p.r.name === 'deepseek-r1');
  assert.ok(r1, 'R1 still listed (its 1.5B fits)');
  assert.ok(!r1.reasons.some((x) => /ECI 139/.test(x)), r1.reasons.join(' | '));
  assert.ok(r1.reasons.some((x) => /larger version/.test(x)));
  const o = picks.find((p) => p.r.name === 'other-3b');
  assert.ok(Math.abs(r1.score - o.score) < 1, `no benchmark boost: ${r1.score} vs ${o.score}`);
  const big = pickModelsLocal([r1Full], { task: 'chat', mem: 1024 })[0];
  assert.ok(big.reasons.some((x) => /ECI 139/.test(x)), 'with room for the full model, its score shows');
});

// ---- issue 27: structured payment methods are searchable ----
await test('27: "PayPal" finds an app that takes PayPal', () => {
  const app = { id: 'cf:app:t/a', type: 'app', name: 'Some App', description: 'An AI assistant.', access: { payment_methods: claim([{ method: 'paypal' }, { method: 'card_international' }]) } };
  const hay = searchText(app);
  assert.ok(matchesWords(hay, 'PayPal'));
  assert.ok(matchesWords(hay, 'some paypal'));
  assert.ok(!matchesWords(hay, 'alipay'));
});

// ---- issue 28: short language names are names ----
await test('28: Lao, Ewe, Ga and Luo are kept; codes the browser cannot name are not', () => {
  assert.equal(langLabel('lo'), 'Lao'); assert.equal(langLabel('ee'), 'Ewe'); assert.equal(langLabel('gaa'), 'Ga'); assert.equal(langLabel('luo'), 'Luo');
  assert.equal(langLabel('en'), 'English');
  assert.equal(langLabel('xx'), null); assert.equal(langLabel('XX'), null); assert.equal(langLabel('LO'), 'Lao'); assert.equal(langLabel('qaa'), null); assert.equal(langLabel(''), null);
});

// ---- issue 29: the setup applies only where it says something ----
await test('29: a country says nothing about datasets; memory only about models', () => {
  const ds = { type: 'dataset' }; const app = { type: 'app' }; const m = { type: 'model' };
  assert.equal(setupApplies(ds, { country: 'KW' }), false);
  assert.equal(setupApplies(ds, { mem: 16, country: 'KW' }), false);
  assert.equal(setupApplies(app, { country: 'KW' }), true);
  assert.equal(setupApplies(app, { mem: 16 }), false);
  assert.equal(setupApplies(m, { mem: 16 }), true);
  assert.equal(setupApplies(m, { country: 'KW' }), false);
  assert.equal(setupApplies({ type: 'model', distributions: [{ access: {} }] }, { country: 'KW' }), true);
});

// ---- app.js wiring (the page itself is checked in a browser; these guard the fixes' hooks) ----
const appJs = readFileSync(join(ROOT, 'app.js'), 'utf8');
await test('14: every setup change rebuilds an open comparison', () => {
  for (const sel of ['#country', '#mem', '#ulang']) {
    const line = appJs.split('\n').find((l) => l.startsWith(`$('${sel}').addEventListener('change'`));
    assert.ok(line && line.includes('refreshCompare()'), `${sel} handler refreshes the comparison`);
  }
  assert.ok(/for \(const \[sel, key\] of \[\['#hw-os'[\s\S]{0,600}refreshCompare\(\)/.test(appJs), 'computer settings refresh the comparison');
});
await test('1/27/28/29: app.js uses the shared helpers', () => {
  assert.ok(!/online_from === 0/.test(appJs), 'no "output price 0 = free" left');
  assert.ok(/const langOf = langLabel/.test(appJs));
  assert.ok(/without\('q'/.test(appJs.slice(appJs.indexOf('function renderSuggest'))), 'suggestions counted without the typed words');
  assert.ok((appJs.match(/setupApplies\(r, view\)/g) || []).length >= 2, 'Surprise me and Today use setupApplies');
  assert.ok(/catch \(err\) \{ toast\(`⚠️ Not saved/.test(appJs), 'a refused save shows an error');
});

if (failed) { console.error(`review2-app: ${failed} of ${n} tests failed`); process.exit(1); }
console.log(`review2-app: all tests passed (${n})`);
