// Rendering fixes from the second outside review (issues 11, 12, 17, 19, 20, 21, 22, 30; and the "Free online" verdict
// of issue 1): offline, with small records.
import assert from 'node:assert/strict';

const R = await import(process.env.RENDER_JS || '../render.js');
const claim = (value, u = 'https://example.com/') => ({ value, source_url: u, source_type: 'official', observed_at: '2026-11-15T00:00:00Z' });
const reset = () => Object.assign(R.view, { country: '', mem: 0, ram: 0, vram: 0, gpu: '', os: '', ulang: '', base: '', site: 'https://x/', storePayments: null, common: [] });
R.setCountries([['KW', 'Kuwait'], ['US', 'United States'], ['IN', 'India'], ['KR', 'South Korea']]);
let n = 0;
const test = (name, fn) => { reset(); try { fn(); n++; } catch (e) { console.error(`✗ ${name}`); throw e; } };
const model = (extra = {}) => ({ id: 'cf:model:acme/m', type: 'model', name: 'm-7b', publisher: 'acme', description: 'A model', first_seen_at: '2026-11-01T00:00:00Z', distributions: [], answers: {}, ...extra });
const app = (extra = {}) => ({ id: 'cf:app:a/b', type: 'app', name: 'B', publisher: 'a', description: 'An app', first_seen_at: '2026-11-01T00:00:00Z', verification_status: 'verified', verified_by: 'x', ...extra });
const play = { google_play: { source_url: 'https://support.google.com/', country_url: 'https://support.google.com/?gl={CC}', observed_at: '2026-11-01T00:00:00Z', countries: { KW: [['card_international', 'Visa'], ['carrier_billing', 'Zain'], ['carrier_billing', 'Ooredoo'], ['carrier_billing', 'STC']] } } };
const PLAY_URL = 'https://play.google.com/store/apps/details?id=ai.offgridmobile';

// ---- issue 11: Google Play billing only when the app is known to sell through Google Play ----
test('11: Off Grid (paid plan bought on its website, ways to pay unknown): nothing about Google Play', () => {
  Object.assign(R.view, { country: 'KW', storePayments: play });
  const offGrid = app({ url: 'https://getoffgridai.co/', app_store_urls: [PLAY_URL], on_device: true, access: { free: claim('free_tier'), payment_methods: claim('unknown') } });
  assert.equal(R.soldOnPlay(offGrid), false);
  assert.deepEqual(R.noCardRoutes(offGrid, 'KW').play, []);
  const h = R.detail(offGrid);
  assert.ok(!/Zain|Ooredoo|STC|Phone bill/.test(h), 'no carrier billing suggested');
  assert.ok(!R.verdicts(offGrid).some((v) => /Google Play/.test(v.text)));
});
test('11: store billing that names Google Play counts; App Store only or "not confirmed" does not', () => {
  Object.assign(R.view, { country: 'KW', storePayments: play });
  const sb = (note) => app({ app_store_urls: [PLAY_URL], access: { free: claim('free_tier'), payment_methods: claim([{ method: 'card_international' }, { method: 'app_store_billing', note }]) } });
  assert.equal(R.soldOnPlay(sb('Google Play or App Store subscription in the mobile app')), true);
  assert.equal(R.noCardRoutes(sb('In-app purchases in the Google Play app'), 'KW').play.length, 3);
  assert.equal(R.soldOnPlay(sb('"In-App Purchases" (App Store listing)')), false);
  assert.equal(R.soldOnPlay(sb('Subscriptions started in the iOS app are billed through the iOS device; Android billing not confirmed')), false);
  assert.equal(R.soldOnPlay(app({ app_store_urls: [PLAY_URL], access: { payment_methods: claim([{ method: 'app_store_billing', stores: ['google_play'] }]) } })), true);
  assert.equal(R.soldOnPlay(app({ app_store_urls: [], access: { payment_methods: claim([{ method: 'app_store_billing', note: 'Google Play' }]) } })), false, 'needs a Google Play link');
});

// ---- issue 12: "in some regions only" with no country named is unknown, never yes ----
const suno = app({ name: 'Suno', url: 'https://suno.com', access: { free: claim('free_tier'), payment_methods: claim([{ method: 'card_international' }, { method: 'upi', note: 'India' }, { method: 'crypto', note: 'Stablecoin, in some regions only' }]) } });
test('12: methodWhere', () => {
  const st = { method: 'crypto', note: 'Stablecoin, in some regions only' };
  assert.equal(R.methodWhere(st, 'KW'), 'unknown');
  assert.equal(R.methodFor(st, 'KW'), false);
  assert.equal(R.methodWhere({ method: 'crypto', note: 'Not available in every country' }, 'US'), 'unknown');
  assert.equal(R.methodWhere({ method: 'crypto', note: 'USDC' }, 'KW'), 'yes');
  assert.equal(R.methodWhere({ method: 'upi', note: 'India' }, 'KW'), 'no');
  assert.equal(R.methodWhere({ ...st, countries: ['KW'] }, 'KW'), 'yes', 'stated countries win over the note');
  assert.equal(R.methodWhere(st, ''), 'yes', 'no country chosen: not filtered');
});
test('12: Suno in Kuwait: stablecoin is not stated for Kuwait, not "pay without a card"', () => {
  R.view.country = 'KW';
  const x = R.noCardRoutes(suno, 'KW');
  assert.equal(x.direct.length, 0); assert.equal(x.unsure.length, 1); assert.equal(x.elsewhere.length, 1);
  assert.equal(R.canPayNoCard(suno, 'KW'), false);
  const v = R.verdicts(suno).find((y) => /card/i.test(y.text));
  assert.equal(v.state, 'unk'); assert.match(v.text, /not stated for Kuwait/);
  assert.match(R.usingBox(suno), /not stated for Kuwait/);
  assert.match(R.answerLine(suno), /not stated for Kuwait/);
  assert.ok(!/You can pay without a/.test(R.usingBox(suno)));
  assert.equal(R.noCardRoutes(suno, 'IN').direct.length, 1, 'UPI in India still counts');
});

// ---- issue 17: "downloads" use real download numbers only ----
test('17: DeepSeek R1: 2,379,148 downloads, likes not counted', () => {
  const r = model({ popularity: [{ source: 'huggingface', downloads_30d: 2379148, likes: 13741 }] });
  assert.equal(R.downloadCount(r), 2379148);
  assert.ok(R.popularity(r) > R.downloadCount(r), 'the sorting score may still weigh likes');
  assert.ok(R.listRow(r).includes('2.4M ⬇') && !R.listRow(r).includes('3.1M'));
  assert.equal(R.downloadCount(model({ popularity: [{ source: 'ollama', pulls: '1.2M' }] })), 1.2e6);
});

// ---- issue 19: sign-in for downloads and for hosted APIs are separate ----
test('19: Toolcall Fast (OpenRouter only): an account is needed, not "no sign-in"', () => {
  const r = model({ name: 'Toolcall Fast', answers: { gate: 'none', free: 'paid', online: 1 }, distributions: [{ source: 'aggregator', native_id: 'scaledown/toolcall-fast', url: 'https://openrouter.ai/scaledown/toolcall-fast', availability: 'api_only' }], online: [{ provider: 'openrouter', name: 'OpenRouter', url: 'https://openrouter.ai/scaledown/toolcall-fast', input: 0.04, output: 0, free: false }] });
  const t = R.signInText(r);
  assert.ok(!/no sign-in needed/.test(t)); assert.match(t, /account .*OpenRouter/);
  assert.ok(!R.factsTable(r).includes('no sign-in needed'));
  // issue 1 (display): $0 output with a paid input is not "Free online"
  assert.ok(!R.verdicts({ ...r, online_from: 0 }).some((v) => /free online/i.test(v.text)));
  assert.ok(R.verdicts({ ...r, answers: { ...r.answers, online_free: true } }).some((v) => v.text === 'Free online'));
});
test('19: downloadable without a gate: no sign-in to download; with a hosted API, both said', () => {
  const dl = { source: 'huggingface', native_id: 'a/m', url: 'https://huggingface.co/a/m', availability: 'downloadable' };
  assert.match(R.signInText(model({ answers: { gate: 'none' }, distributions: [dl] })), /no sign-in needed$/);
  const both = R.signInText(model({ answers: { gate: 'none' }, distributions: [dl], online: [{ name: 'Together', provider: 'together' }] }));
  assert.match(both, /no sign-in needed to download · .*account .*Together/);
  assert.match(R.signInText(model({ answers: { gate: 'login_and_terms' }, distributions: [{ ...dl, availability: 'gated' }] })), /Log in and accept terms/);
});

// ---- issue 20: Ollama's memory from Ollama's own size, never another download's ----
test('20: Qwen3.8-27B: Ollama never shows the 55.6 GB ModelScope file\'s 67.5 GB', () => {
  const opts = [{ label: 'Qwen/Qwen3.8-27B', download_gb: 55.6, memory_gb: 67.5, basis: 'download size', source_url: 'https://www.modelscope.ai/models/Qwen/Qwen3.8-27B', recommended_gb: 96 }];
  const r = model({ name: 'Qwen3.8-27B', local_ready: true, hardware: { min_memory_gb: 67.5, options: opts }, distributions: [{ source: 'ollama', native_id: 'qwen3.8:27b' }, { source: 'modelscope', native_id: 'Qwen/Qwen3.8-27B', file_size_bytes: 55586106920 }] });
  R.view.mem = 32;
  let h = R.startBlock(r);
  assert.ok(!h.includes('67.5'), 'not the ModelScope size'); assert.match(h, /qwen3\.8:27b.*?memory needed not known/s);
  h = R.startBlock({ ...r, distributions: [{ source: 'ollama', native_id: 'qwen3.8:27b', file_size_bytes: 18e9 }] });
  assert.match(h, /needs ~22\.1 GB/);
  // an option read from the tag's own Ollama page is used
  const o2 = [...opts, { label: '27b', memory_gb: 22.5, basis: 'download size', source_url: 'https://ollama.com/library/qwen3.8:27b' }];
  assert.match(R.startBlock({ ...r, hardware: { options: o2 } }), /needs ~22\.5 GB/);
  // a GGUF copy: its own size, never min_memory_gb from another file
  const g = model({ local_ready: true, hardware: { min_memory_gb: 67.5, options: opts }, distributions: [{ source: 'huggingface', native_id: 'x/Q-GGUF', url: 'https://huggingface.co/x/Q-GGUF', formats: ['gguf'] }] });
  assert.ok(!R.startBlock(g).includes('67.5'));
});

// ---- issues 21 and 22: best fit from every version; each version's own context ----
const sizes = [['1.5b', 1.1, 2], ['7b', 4.7, 6.5], ['8b', 5.2, 7], ['14b', 9, 11.5], ['32b', 20, 24.5], ['70b', 43, 52.5], ['671b', 404, 485.5]];
const r1 = model({ name: 'DeepSeek-R1', local_ready: true,
  hardware: { min_memory_gb: 2, options: sizes.map(([l, d, m]) => ({ label: l, download_gb: d, memory_gb: m, basis: 'download size', source_url: `https://ollama.com/library/deepseek-r1:${l}` })) },
  distributions: sizes.map(([l, d]) => ({ source: 'ollama', native_id: `deepseek-r1:${l}`, file_size_bytes: d * 1e9, context_tokens: l === '1.5b' ? 65536 : 131072 })) });
test('21: 128 GB: DeepSeek R1 70B is the best fit, shown with its neighbours', () => {
  R.view.mem = 128;
  const h = R.startBlock(r1);
  assert.match(h, /deepseek-r1:70b<\/code>.*?needs ~52\.5 GB.*?best fit for your 128 GB/s);
  assert.ok(!/deepseek-r1:14b<\/code>[^]*?best fit/.test(h.split('deepseek-r1:32b')[0]), '14B is not called the best fit');
  assert.equal((h.match(/class="cmd"/g) || []).length, 4);
  assert.ok(h.includes('deepseek-r1:671b') && h.includes('deepseek-r1:32b'));
  R.view.mem = 8; // 80% of 8 GB: only 1.5B fits comfortably
  const h8 = R.startBlock(r1);
  assert.match(h8, /deepseek-r1:1\.5b<\/code>.*?best fit/s);
  R.view.mem = 16;
  assert.match(R.startBlock(r1), /deepseek-r1:14b<\/code>.*?best fit for your 16 GB/s);
});
test('22: each command shows its own version\'s context', () => {
  const h = R.startBlock(r1);
  assert.match(h, /deepseek-r1:1\.5b<\/code>.*?64K context/s);
  assert.match(h, /deepseek-r1:7b<\/code>.*?128K context/s);
  assert.match(R.factsTable({ ...r1, context_tokens: 131072 }), /128K <a class="term"/);
});

// ---- issue 30: a web button only for a browser app ----
test('30: SmolChat (Google Play address): one Google Play button, no web button', () => {
  const smol = app({ url: 'https://play.google.com/store/apps/details?id=io.shubham0204.smollmandroid', app_store_urls: ['https://play.google.com/store/apps/details?id=io.shubham0204.smollmandroid'] });
  const h = R.startBlock(smol);
  assert.ok(!h.includes('Open on the web'));
  assert.equal((h.match(/play\.google\.com/g) || []).length, 1);
});
test('30: kinds of app address', () => {
  assert.equal(R.appUrlKind('https://apps.apple.com/us/app/x/id1'), 'store');
  assert.equal(R.appUrlKind('https://f-droid.org/packages/x/'), 'store');
  assert.equal(R.appUrlKind('https://github.com/a/b/releases'), 'store');
  assert.equal(R.appUrlKind('https://apps.microsoft.com/detail/x'), 'store');
  assert.equal(R.appUrlKind('https://github.com/a/b'), 'code');
  assert.equal(R.appUrlKind('https://huggingface.co/spaces/a/b'), 'web');
  assert.equal(R.appUrlKind('https://chatgpt.com/'), 'web');
  const store = app({ url: 'https://apps.apple.com/us/app/x/id1', app_store_urls: ['https://apps.apple.com/us/app/x/id1'] });
  assert.ok(!R.startBlock(store).includes('Open on the web'));
  assert.ok(R.startBlock(app({ url: 'https://chatgpt.com/', app_store_urls: [] })).includes('Open on the web'));
  assert.ok(R.startBlock(app({ url: 'https://github.com/a/b', app_store_urls: [] })).includes('Project page'));
});

// ---- coordinator additions: free routes, official APIs, scores measured on one size ----
test('1: a route is free only when free or $0 both ways; official APIs have no guessed source or price', () => {
  assert.equal(R.onlineFrom(model({ online: [{ name: 'OpenRouter', input: 0.04, output: 0 }] })), null);
  assert.equal(R.onlineFrom(model({ online: [{ name: 'A', input: 0, output: 0 }, { name: 'B', input: 1, output: 2 }] })), 0);
  assert.equal(R.onlineFrom(model({ online: [{ name: 'A', input: 0.04, output: 0 }, { name: 'B', input: 1, output: 2 }] })), 2);
  assert.equal(R.onlineFrom(model({ online_from: 3, online: [{ input: 0, output: 0 }] })), 3, 'online_from wins');
  const off = { official: true, provider: 'official:deepseek', name: 'DeepSeek (official API)', url: 'https://api-docs.deepseek.com/', input: null, output: null, source_url: 'https://api-docs.deepseek.com/' };
  const h = R.onlineLine(model({ online: [off] }));
  assert.ok(h.includes('DeepSeek (official API)')); assert.ok(!h.includes('Hugging Face')); assert.ok(!/\$/.test(h.replace(/\$ per million/, '')), 'no price');
  assert.ok(h.includes('price on site'));
  const h2 = R.onlineLine(model({ online: [off, { name: 'OpenRouter', url: 'https://openrouter.ai/x', input: 1, output: 2, source_url: 'https://openrouter.ai/api/v1/models', observed_at: '2026-12-01T00:00:00Z' }] }));
  assert.match(h2, /Provider list from OpenRouter/);
});
test('score measured on one size is labelled when there are several sizes', () => {
  const at = { parameters: '684b', memory_gb: 800 };
  const r = model({ power: { eci: 150, pct: 90, applies_to: at }, hardware: { min_memory_gb: 6, options: [{ label: '7b', memory_gb: 6 }, { label: '684b', memory_gb: 800 }] }, independent_benchmarks: [{ id: 'epoch_eci', display: '150', applies_to: at }] });
  assert.match(R.powerLine(r), /score for the 684B version/);
  assert.match(R.factsTable(r), /score for the 684B version/);
  assert.ok(!/score for the/.test(R.powerLine({ ...r, hardware: { options: [{ label: '684b', memory_gb: 800 }] } })), 'one size: nothing to say');
});

console.log(`review2-render: all tests passed (${n})`);
