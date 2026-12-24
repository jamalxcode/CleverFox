// Offline tests for decision 123 (after the owner's mockup): payment chips in the picks, the #start link's payment
// part, the data budget, download sizes and app icons.
import assert from 'node:assert/strict';
import * as R from '../render.js?v=__BUILD__';
import { pickApps, pickModelsOnline, pickModelsLocal, encodeStart, decodeStart, noCardOk } from '../picks.js?v=__BUILD__';
import { smallestDownload } from './slim.mjs';
import { storeInfo } from './build-rules.mjs';

R.setCountries([['KW', 'Kuwait'], ['IN', 'India']]);
const claim = (value) => ({ value, source_url: 'https://example.com', source_type: 'official', observed_at: '2026-12-01' });
const app = (id, access, extra = {}) => ({ id: `cf:app:t/${id}`, type: 'app', name: id, publisher: 't', warning: 'none', verification_status: 'verified', answers: { good_for: ['chat'], free: access.free?.value }, access, ...extra });

// Payment chips filter the picks: Free only, Pay without a card (free plan, or a card-free way that applies there).
const free = app('free', { free: claim('free_tier') });
const upi = app('upi', { free: claim('paid_only'), payment_methods: claim([{ method: 'upi' }, { method: 'card_international' }]) });
const cards = app('cards', { free: claim('paid_only'), payment_methods: claim([{ method: 'card_international' }]) });
const ids = (l) => l.map((p) => p.r.name).sort();
assert.deepEqual(ids(pickApps([free, upi, cards], { task: 'chat', device: 'online', country: 'IN' })), ['cards', 'free', 'upi']);
assert.deepEqual(ids(pickApps([free, upi, cards], { task: 'chat', device: 'online', country: 'IN', free: true })), ['free']);
assert.deepEqual(ids(pickApps([free, upi, cards], { task: 'chat', device: 'online', country: 'IN', nocard: true })), ['free', 'upi']);
assert.deepEqual(ids(pickApps([free, upi, cards], { task: 'chat', device: 'online', country: 'KW', nocard: true })), ['free'], 'UPI is India\'s: not a way to pay in Kuwait');
assert.equal(noCardOk(cards, 'IN'), false);
// Models online: a free route or a provider that takes payment without a card.
const m = (id, answers) => ({ id: `cf:model:t/${id}`, type: 'model', name: id, publisher: 't', warning: 'none', answers: { good_for: ['chat'], ...answers } });
const online = [m('paid', { online: 2 }), m('nocard', { online: 1, online_no_card: true }), m('freeon', { online: 1, online_free: true })];
assert.deepEqual(ids(pickModelsOnline(online, { task: 'chat', nocard: true })), ['freeon', 'nocard']);
const local = [{ ...m('dl', { free: 'free_download' }), local_ready: true, hardware: { min_memory_gb: 4 } }, { ...m('lic', { free: 'unknown' }), local_ready: true, hardware: { min_memory_gb: 4 } }];
assert.deepEqual(ids(pickModelsLocal(local, { task: 'chat', mem: 16, nocard: true })), ['dl']);

// The #start link carries the chip: free or nocard; older links still open.
assert.equal(encodeStart({ task: 'chat', device: 'online', mem: 0, country: 'KW', ulang: 'ar', nocard: true }), '#start=chat,online,0,KW,ar,nocard');
assert.deepEqual(decodeStart('#start=chat,online,0,KW,ar,nocard'), { task: 'chat', device: 'online', mem: 0, country: 'KW', ulang: 'ar', free: false, nocard: true });
assert.deepEqual(decodeStart('#start=chat,online,0,KW,,free'), { task: 'chat', device: 'online', mem: 0, country: 'KW', ulang: '', free: true });

// Data budget and download sizes: only stated sizes, never guessed.
assert.equal(R.dataBudget('5'), 5); assert.equal(R.dataBudget('u'), Infinity); assert.equal(R.dataBudget('7'), 0); assert.equal(R.dataBudget(''), 0);
const full = { type: 'model', hardware: { options: [{ download_gb: null }, { download_gb: 55.6 }] }, distributions: [{ file_size_bytes: 4.7e9 }, { file_size_bytes: null }] };
assert.equal(smallestDownload(full), 4.7);
assert.equal(smallestDownload({ hardware: { options: [{ download_gb: null }] } }), undefined);
assert.equal(R.downloadGb({ dl_gb: 4.7 }), 4.7);
assert.equal(R.downloadGb(full), 4.7);
assert.equal(R.downloadGb({ type: 'model' }), null);
R.view.data = 2; assert.match(R.dataNote({ dl_gb: 4.7 }), /4\.7 GB download, more than your 2 GB data budget/);
R.view.data = 5; assert.equal(R.dataNote({ dl_gb: 4.7 }), '');
R.view.data = Infinity; assert.equal(R.dataNote({ dl_gb: 400 }), '');
R.view.data = 1; assert.equal(R.dataNote({ type: 'model' }), '', 'unknown size: nothing said');
R.view.data = 0; assert.equal(R.dataNote({ dl_gb: 400 }), '', 'no budget set: nothing said');
assert.equal(R.setupView({ data_gb: '10' }).data, 10);

// App icons: Apple's image host only, decorative, with the monogram underneath as the fallback; models keep monograms.
const icon = 'https://is3-ssl.mzstatic.com/image/thumb/a/100x100bb.jpg';
const withIcon = R.monogram({ type: 'app', publisher: 'OpenAI', official_store: { icon } });
assert.match(withIcon, /class="mono mono-\d has-ic"/); assert.match(withIcon, /alt=""/); assert.match(withIcon, /loading="lazy"/); assert.match(withIcon, />OP<img/);
assert.doesNotMatch(R.monogram({ type: 'app', publisher: 'X', official_store: { icon: 'https://evil.example/i.png' } }), /<img/);
assert.doesNotMatch(R.monogram({ type: 'model', publisher: 'X', official_store: { icon } }), /<img/);
assert.equal(storeInfo({ apple: { confirmed: true, found: true, icon, size_bytes: 9 } }).icon, icon);
console.log('Template (decision 123) tests passed.');
