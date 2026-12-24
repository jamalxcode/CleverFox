// Offline tests for the review fixes in picks.js and you.js (issues 8, 9, 21, 23, 28).
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import * as R from '../render.js?v=__BUILD__';
import { pickModelsLocal, pickModelsOnline, pickApps, pickOffline, isGone, cardFreeRoutes, hasCardFreeRoute, encodeStart, decodeStart } from '../picks.js?v=__BUILD__';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
let failed = 0; let n = 0;
async function test(name, fn) { n++; try { await fn(); } catch (e) { failed++; console.error(`✗ ${name}\n  ${e.stack || e}`); } }
const claim = (value) => ({ value, source_url: 'https://example.com', source_type: 'official', observed_at: '2026-12-01' });
const model = (id, extra = {}) => ({ id: `cf:model:t/${id}`, type: 'model', name: id, publisher: 't', warning: 'none', verification_status: 'candidate', availability: claim('downloadable'), local_ready: true, hardware: { min_memory_gb: 4, recommended_gb: 6 }, answers: { good_for: ['chat'], online: 2, free: 'free_download' }, online_from: 0, ...extra });
const app = (id, extra = {}) => ({ id: `cf:app:t/${id}`, type: 'app', name: id, publisher: 't', warning: 'none', verification_status: 'verified', on_device: true, answers: { good_for: ['chat'], free: 'free' }, access: { free: claim('free') }, ...extra });

// 9: withdrawn or removed listings are never picked
await test('withdrawn and removed models are not picked', () => {
  const gone = model('gone', { availability: claim('withdrawn') });
  const removed = model('removed', { listing_status: { value: 'removed_at_source' } });
  const flagged = model('flagged', { answers: { good_for: ['chat'], online: 2, free: 'free_download', withdrawn: true } });
  const ok = model('ok');
  for (const pick of [pickModelsLocal, pickModelsOnline]) assert.deepEqual(pick([gone, removed, flagged, ok], { task: 'chat', mem: 16 }).map((p) => p.r.id), [ok.id], pick.name);
  assert.ok(isGone(gone) && isGone(removed) && isGone(flagged) && !isGone(ok));
});
await test('removed apps are not picked', () => {
  const gone = app('gone', { listing_status: { value: 'removed_at_source' } }); const ok = app('ok');
  assert.deepEqual(pickApps([gone, ok], { task: 'chat', device: 'online' }).map((p) => p.r.id), [ok.id]);
  assert.deepEqual(pickOffline([gone, ok], { task: 'chat' }).map((p) => p.r.id), [ok.id]);
});

// 21: a chosen language is required; free is required when asked
await test('a chosen language is required in every lane (unknown does not count)', () => {
  const ar = model('ar', { languages: claim(['ar', 'en']) });
  const en = model('en', { languages: claim(['en']), independent_benchmarks: [{ id: 'epoch_eci', display: '160' }] });
  const unk = model('unk');
  assert.deepEqual(pickModelsOnline([en, unk, ar], { task: 'chat', ulang: 'ar' }).map((p) => p.r.id), [ar.id]);
  assert.deepEqual(pickModelsLocal([en, unk, ar], { task: 'chat', mem: 16, ulang: 'ar' }).map((p) => p.r.id), [ar.id]);
  const appAr = app('appar', { interface_languages: claim(['ar']) }); const appEn = app('appen', { interface_languages: claim(['en']) });
  assert.deepEqual(pickApps([appEn, appAr], { task: 'chat', device: 'online', ulang: 'ar' }).map((p) => p.r.id), [appAr.id]);
  assert.deepEqual(pickOffline([appEn, appAr], { task: 'chat', ulang: 'ar' }).map((p) => p.r.id), [appAr.id]);
  assert.equal(pickModelsOnline([en, unk, ar], { task: 'chat' }).length, 3);
  assert.deepEqual(pickModelsOnline([en], { task: 'chat', ulang: 'ar' }), []);
});
await test('free is required when asked (Free AI in Arabic)', () => {
  const paid = model('paid', { languages: claim(['ar']), online_from: 0.5 }); const free = model('free', { languages: claim(['ar']), online_from: 0, answers: { good_for: ['chat'], online: 2, free: 'free_download', online_free: true } });
  assert.deepEqual(pickModelsOnline([paid, free], { task: 'chat', ulang: 'ar', free: true }).map((p) => p.r.id), [free.id]);
  const paidApp = app('paidapp', { interface_languages: claim(['ar']), answers: { good_for: ['chat'], free: 'paid_only' } });
  const tierApp = app('tierapp', { interface_languages: claim(['ar']), answers: { good_for: ['chat'], free: 'free_tier' } });
  assert.deepEqual(pickApps([paidApp, tierApp], { task: 'chat', device: 'online', ulang: 'ar', free: true }).map((p) => p.r.id), [tierApp.id]);
});
await test('real catalog: Arabic online picks all state Arabic', () => {
  let models; try { models = JSON.parse(readFileSync(join(ROOT, 'data/models.json'), 'utf8')); } catch { return; }
  for (const p of pickModelsOnline(models, { task: 'chat', ulang: 'ar' })) assert.ok(p.r.languages.value.includes('ar'), p.r.name);
});

// 8: card-free routes include Google Play's, labelled apart
await test('Google Play routes count as card-free in the country (Kuwait)', () => {
  R.view.storePayments = { google_play: { countries: { KW: [['card_international', 'Visa'], ['carrier_billing', 'Zain']] } } };
  const gemini = app('gemini', { app_store_urls: ['https://play.google.com/store/apps/details?id=x'], access: { free: claim('free_tier'), payment_methods: claim([{ method: 'card_international', note: 'Google Play' }]) } });
  const routes = cardFreeRoutes(gemini, 'KW');
  assert.deepEqual(routes.direct, []); assert.ok(routes.play.length >= 1);
  assert.equal(hasCardFreeRoute(gemini, 'KW'), true); assert.equal(hasCardFreeRoute(gemini, 'US'), false);
  const p = pickApps([{ ...gemini, answers: { good_for: ['chat'], free: 'free_tier' } }], { task: 'chat', device: 'online', country: 'KW' })[0];
  assert.ok(p.reasons.some((x) => /via Google Play/.test(x)), p.reasons.join(' | '));
  R.view.storePayments = null;
});
await test('direct card-free ways follow the country', () => {
  const a = app('pix', { access: { payment_methods: claim([{ method: 'pix', note: '', countries: ['BR'] }]) } });
  assert.equal(cardFreeRoutes(a, 'BR').direct.length, 1); assert.deepEqual(cardFreeRoutes(a, 'KE').direct, []);
});

// 23: share links carry the picks' own question
await test('start links round-trip task, device, memory, country, language and free', () => {
  const s = { task: 'chat', device: 'online', mem: 0, country: 'KW', ulang: 'ar', free: true };
  assert.equal(encodeStart(s), '#start=chat,online,0,KW,ar,free');
  assert.deepEqual(decodeStart(encodeStart(s)), s);
  assert.deepEqual(decodeStart('#start=coding,computer,16,'), { task: 'coding', device: 'computer', mem: 16, country: '', ulang: '', free: false });
  assert.equal(encodeStart({ task: 'coding', device: 'computer', mem: 16, country: '' }), '#start=coding,computer,16,');
});

// 28: a bad backup never replaces good data
{
  const mem = new Map();
  globalThis.localStorage = { getItem: (k) => (mem.has(k) ? mem.get(k) : null), setItem: (k, v) => mem.set(k, String(v)), removeItem: (k) => mem.delete(k) };
  const you = await import('../you.js');
  const good = { id: 'cf:model:t/a', name: 'A', type: 'model', publisher: 't', path: 'l/model/t/a/', at: '2026-12-01T00:00:00.000Z' };
  const reset = () => { mem.clear(); you.importText(JSON.stringify({ v: 1, saved: [good], recent: [good] })); };
  const bad = [{ v: 1, saved: [good, null], recent: [] }, { v: 1, saved: [good], recent: [null] }, { v: 1, saved: [{ ...good, id: 42 }] }, { v: 1, saved: [{ ...good, path: 'javascript:alert(1)' }] },
    { v: 1, saved: [{ ...good, type: 'nope' }] }, { v: 1, saved: [good], last_visit: 'yesterday' }, { v: 1, saved: [good], remind: 'hourly' }, { v: 1, saved: 'all' }, { v: 2, saved: [] }];
  await test('a backup with any bad part is refused and the previous data is kept', () => {
    for (const b of bad) {
      reset(); const before = mem.get('cf_you');
      assert.throws(() => you.importText(JSON.stringify(b)), /unchanged/, JSON.stringify(b));
      assert.equal(mem.get('cf_you'), before); assert.equal(you.isSaved(good.id), true);
    }
    reset(); assert.throws(() => you.importText('{not json'), /unchanged/);
  });
  await test('a valid backup replaces the data, keeping only known parts', () => {
    reset(); const other = { ...good, id: 'cf:app:t/b', name: 'B', type: 'app', path: 'l/app/t/b/' };
    you.importText(JSON.stringify({ v: 1, saved: [other], recent: [], remind: 'weekly', evil: '<script>' }));
    const d = you.load(); assert.deepEqual(d.saved.map((x) => x.id), [other.id]); assert.equal(d.remind, 'weekly'); assert.equal(d.evil, undefined);
  });
  await test('data already broken in storage is read without its broken entries', () => {
    mem.set('cf_you', JSON.stringify({ v: 1, saved: [null, good], recent: [null] }));
    assert.equal(you.isSaved(good.id), true); assert.deepEqual(you.load().recent, []);
    you.toggleSave({ id: 'cf:model:t/c', name: 'C', type: 'model' }, 'l/model/t/c/'); assert.equal(you.load().saved.length, 2);
  });
}
console.log(failed ? `review-app: ${failed} of ${n} tests failed` : 'review-app: all tests passed');
process.exit(failed ? 1 : 0);
