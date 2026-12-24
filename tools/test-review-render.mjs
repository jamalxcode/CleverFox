// Rendering fixes from the outside review (issues 3, 8, 10, 12, 13, 25, 26, 27): offline, with small records.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const R = await import(process.env.RENDER_JS || '../render.js');
const claim = (value, u = 'https://example.com/') => ({ value, source_url: u, source_type: 'official', observed_at: '2026-11-15T00:00:00Z' });
const reset = () => Object.assign(R.view, { country: '', mem: 0, ram: 0, vram: 0, gpu: '', os: '', ulang: '', base: '', site: 'https://x/', storePayments: null, common: [] });
R.setCountries([['KW', 'Kuwait'], ['AD', 'Andorra'], ['US', 'United States'], ['IN', 'India'], ['KE', 'Kenya']]);
let n = 0;
const test = (name, fn) => { reset(); try { fn(); n++; } catch (e) { console.error(`✗ ${name}`); throw e; } };
const model = (extra = {}) => ({ id: 'cf:model:acme/m', type: 'model', name: 'm-7b', publisher: 'acme', description: 'A model', first_seen_at: '2026-11-01T00:00:00Z', distributions: [], answers: {}, ...extra });

// ---- issue 3 ----
test('3: an imported model (no method recorded) is not "checked by hand"', () => {
  const h = R.detail(model({ verification_status: 'verified', license: claim('mit') }));
  assert.ok(!/Checked by hand/.test(h));
  assert.ok(h.includes('Read automatically from its official source'));
  assert.ok(!h.includes('src-i src-ok'), 'its facts get the ~ mark, not ✔');
});
test('3: verification_method decides', () => {
  assert.ok(R.detail(model({ verification_status: 'verified', verification_method: 'manual' })).includes('Checked by hand'));
  const app = { id: 'cf:app:a/b', type: 'app', name: 'B', publisher: 'a', verification_status: 'verified', verification_method: 'automated', access: { free: claim('free') } };
  assert.ok(!R.detail(app).includes('Checked by hand'));
  assert.ok(R.detail({ ...app, verification_method: undefined, verified_by: 'official pages read, 2026-11-16' }).includes('Checked by hand'));
});

// ---- issue 8 ----
const gemini = {
  id: 'cf:app:google/gemini', type: 'app', name: 'Gemini', publisher: 'google', verification_status: 'verified', verified_by: 'x',
  app_store_urls: ['https://play.google.com/store/apps/details?id=x'],
  access: { free: claim('free_tier'), payment_methods: claim([{ method: 'card_international', note: 'Google Play payments' }]) },
};
const play = { google_play: { source_url: 'https://support.google.com/', country_url: 'https://support.google.com/?gl={CC}', observed_at: '2026-11-01T00:00:00Z', countries: { KW: [['card_international', 'Visa'], ['carrier_billing', 'Ooredoo'], ['carrier_billing', 'Zain']] } } };
test('8: Kuwait: every part agrees, direct vs Google Play', () => {
  Object.assign(R.view, { country: 'KW', storePayments: play });
  const x = R.noCardRoutes(gemini, 'KW');
  assert.equal(x.direct.length, 0); assert.equal(x.play.length, 2);
  assert.ok(R.verdicts(gemini).some((v) => v.state === 'yes' && /via Google Play/.test(v.text)));
  const using = R.usingBox(gemini);
  assert.ok(!using.includes('Paid plans take cards only'));
  assert.ok(/Direct: cards only · In the Android app: Google Play takes Phone bill in Kuwait/.test(using));
  assert.ok(/paying directly takes cards only; in the Android app, Google Play takes Phone bill/.test(R.answerLine(gemini)));
  assert.equal(R.canPayNoCard(gemini, 'KW'), true);
  assert.equal(R.canPayNoCard(gemini, 'US'), false);
});
test('8: UPI counts in India only, and not without a country', () => {
  const r = { ...gemini, app_store_urls: [], access: { free: claim('paid_only'), payment_methods: claim([{ method: 'upi' }, { method: 'card_international' }]) } };
  assert.equal(R.noCardRoutes(r, 'IN').direct.length, 1);
  assert.equal(R.noCardRoutes(r, 'KE').direct.length, 0);
  assert.equal(R.noCardRoutes(r, '').direct.length, 0);
  assert.ok(!R.verdicts(r).some((v) => v.text.startsWith('Pay without a card')));
});

// ---- issue 10 ----
test('10: slim and bare models render', () => {
  const s = model({ verification_status: 'verified', hardware: { min_memory_gb: 67.5, recommended_gb: 96 }, independent_benchmarks: [{ id: 'epoch_eci', display: '151' }], local_ready: true, distributions: [{ source: 'huggingface', native_id: 'acme/m', availability: 'downloadable' }] });
  for (const mem of [0, 8, 128]) { R.view.mem = mem; R.detail(s); R.listingInner(s); R.card(s); }
  assert.ok(R.factsTable(s).includes('67.5 GB'));
  const bare = { id: 'cf:model:x/y', type: 'model', name: 'y', publisher: 'x' };
  R.detail(bare); R.card(bare); R.listingInner(bare);
});

// ---- issues 12 and 13 ----
const chat = (official_store, cs) => ({ id: 'cf:app:openai/chatgpt', type: 'app', name: 'ChatGPT', publisher: 'openai', url: 'https://chatgpt.com/', app_store_urls: ['https://apps.apple.com/us/app/chatgpt/id1'], official_store, access: { app_store_countries: cs } });
test('12: a failed latest lookup drops the ✅ Official app badge', () => {
  const h = R.startBlock(chat({ seller: 'OpenAI', checked_at: '2026-10-01T00:00:00Z', lookup: { ok: false, at: '2026-12-20T00:00:00Z', confirmed_at: '2026-10-01T00:00:00Z' } }));
  assert.ok(!h.includes('✅'));
  assert.ok(/Confirmed in the App Store .* on 1 Oct 2026; the latest check \(20 Dec 2026\) didn't find it/.test(h), h);
  assert.ok(R.startBlock(chat({ seller: 'OpenAI', checked_at: '2026-10-01T00:00:00Z', lookup: { ok: true, at: '2026-12-20T00:00:00Z' } })).includes('✅'));
  assert.ok(R.startBlock(chat({ seller: 'OpenAI', checked_at: '2026-10-01T00:00:00Z' })).includes('✅'));
});
test('13: Andorra not looked up is unknown, not absent', () => {
  R.view.country = 'AD';
  const cs = { value: ['US', 'KE'], checked: 177, source_url: 'https://itunes.apple.com/', source_type: 'official', observed_at: '2026-11-01T00:00:00Z' };
  let h = R.startBlock(chat(null, cs));
  assert.ok(!h.includes('not in Andorra')); assert.ok(h.includes("Andorra wasn't checked"));
  h = R.startBlock(chat(null, { ...cs, checked_countries: ['US', 'KE', 'AD'] }));
  assert.ok(h.includes('not in Andorra'));
});

// ---- issue 25 ----
test('25: 8 GB memory + 24 GB NVIDIA card: a 9 GB model fits', () => {
  R.setupView({ mem: '8', os: 'windows', gpu: 'nvidia', vram: '24' });
  assert.equal(R.view.mem, 24); assert.equal(R.view.ram, 8);
  assert.equal(R.fitVerdict(9, false).state, 'yes');
  assert.equal(R.effectiveMem({ mem: 16, os: 'macos', gpu: 'nvidia', vram: 24 }), 16);
  const src = readFileSync(new URL('./build.mjs', import.meta.url), 'utf8');
  assert.ok(/setupView\(Object\.fromEntries\(SETUP_KEYS/.test(src), 'the listing page restores every setup key');
  assert.deepEqual([...R.SETUP_KEYS].sort(), ['country', 'data_gb', 'gpu', 'mem', 'os', 'ulang', 'vram']);
});

// ---- issue 26 ----
const gemma = model({ name: 'gemma-4-12B-it', local_ready: true, hardware: { min_memory_gb: 8, recommended_gb: 16, options: [{ label: '11.9B at 4-bit', memory_gb: 8, recommended_gb: 16 }, { label: '11.9B at 16-bit', memory_gb: 25, recommended_gb: 32 }] }, distributions: [{ source: 'huggingface', native_id: 'google/gemma-4-12B-it', formats: ['safetensors'] }, { source: 'ollama', native_id: 'gemma4:12b' }, { source: 'ollama', native_id: 'gemma4:latest' }] });
test('26: Gemma 4 12B: no impossible warning', () => {
  R.view.mem = 128;
  const h = R.startBlock(gemma);
  assert.ok(!/more than your 128 GB/.test(h));
  assert.ok(/gemma4:12b.*?needs ~8 GB/s.test(h));
  assert.ok(/gemma4:latest.*?memory needed not known/s.test(h));
  assert.ok(!/more than your/.test(R.startBlock({ ...gemma, distributions: [{ source: 'ollama', native_id: 'gemma4:latest' }] })));
  assert.equal(R.optionFor(gemma.hardware.options, '12b-it-fp16').label, '11.9B at 16-bit');
  assert.equal(R.optionFor(gemma.hardware.options, '27b'), null);
});

// ---- issue 27 ----
test('27: a later GGUF copy is used', () => {
  const r = model({ name: 'Falcon-H1-7B-Instruct', local_ready: true, distributions: [{ source: 'huggingface', native_id: 'tiiuae/Falcon-H1-7B-Instruct', formats: ['safetensors'] }, { source: 'huggingface', native_id: 'tiiuae/Falcon-H1-7B-Instruct-GGUF', formats: ['gguf'] }] });
  assert.ok(R.startBlock(r).includes('ollama run hf.co/tiiuae/Falcon-H1-7B-Instruct-GGUF'));
});

console.log(`review-render: all tests passed (${n})`);
