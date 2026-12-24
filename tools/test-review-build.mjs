// Offline tests for the review fixes in the build, importer and App Store check (issues 3, 4, 5, 9, 11, 12, 13, 18, 19).
import assert from 'node:assert/strict';
import { hardware, paramSizes, paramsInB, isWithdrawn, platformsOf, signupNeedsVerification, verificationMethod, openrouterPrices, storeInfo, storeCountries } from './build-rules.mjs';
import { slim } from './slim.mjs';
import { run as appstoreRun } from './appstore.mjs';
import { hfIdOf, carryForward, refreshOpenrouter } from './import.mjs';

// 5: MoE active parameters are not a size option; the total drives memory.
assert.deepEqual(paramSizes('30B total, 2.4B active'), ['30B total']);
assert.deepEqual(paramsInB('30B total, 2.4B active'), [30]);
assert.deepEqual(paramsInB('2.8T total, 104B active'), [2800]);
assert.deepEqual(paramsInB('7B, 13B'), [7, 13]);
const moe = { type: 'model', parameters: { value: '30B total, 2.4B active' }, distributions: [{ source: 'huggingface', availability: 'downloadable' }] };
assert.equal(hardware(moe).min_memory_gb, 18.5, 'Sarvam-like MoE: 30B at 4-bit');

// 9: withdrawn downloads don't count; withdrawn listings get no memory estimate.
const w = { type: 'model', parameters: { value: '1B' }, distributions: [{ source: 'ollama', native_id: 'x:1b', availability: 'withdrawn', file_size_bytes: 1e9 }] };
assert.ok(isWithdrawn(w)); assert.equal(hardware(w), null);
const part = { type: 'model', parameters: { value: '8B' }, distributions: [{ source: 'ollama', native_id: 'x:1b', availability: 'withdrawn', file_size_bytes: 1e9 }, { source: 'huggingface', availability: 'downloadable' }] };
assert.ok(!isWithdrawn(part)); assert.equal(hardware(part).options[0].basis, 'parameter count (4-bit quantized copy)');
assert.ok(isWithdrawn({ type: 'model', listing_status: { value: 'removed_at_source' }, distributions: [] }));
const sl = slim({ id: 'cf:model:a/b', type: 'model', name: 'B', availability: { value: 'withdrawn' }, answers: { withdrawn: true }, verification_status: 'verified', verification_method: 'automated' });
assert.equal(sl.availability.value, 'withdrawn'); assert.equal(sl.answers.withdrawn, true);

// 3: verification method kept in slim records; imports are automated, seeds and reviews manual.
assert.equal(sl.verification_method, 'automated');
assert.equal(verificationMethod({ verification_status: 'verified' }, true), 'automated');
assert.equal(verificationMethod({ verification_status: 'verified' }, false), 'manual');
assert.equal(verificationMethod({ verification_status: 'verified', verified_by: 'official pages read' }, true), 'manual');
assert.equal(verificationMethod({ verification_status: 'candidate' }, true), null);

// 4: today's OpenRouter prices win over cached ones.
const pr = openrouterPrices({ all: [{ id: 'upstage/solar-mini-4-5', input: 0.03, output: 0.12 }], models: [{ id: 'upstage/solar-mini-4-5', input: 0.01, output: 0.04 }] });
assert.equal(pr.get('upstage/solar-mini-4-5').output, 0.12);
const orRec = { import_source: 'openrouter', distributions: [{ source: 'aggregator', native_id: 'a/b', url: 'https://openrouter.ai/a/b', availability: 'api_only', access: { free: { value: 'free' } } }] };
refreshOpenrouter([orRec], [{ id: 'a/b', input: 0.1, output: 0.2 }, ...Array.from({ length: 120 }, (_, i) => ({ id: `x/${i}` }))]);
assert.equal(orRec.distributions[0].access.free.value, 'paid_only', 'free claim follows today\'s prices');

// 18: ordinary words don't trigger the identity barrier.
for (const t of ['Registration on the website (pilot launched August 2026); Android app on Google Play', 'Account with prepaid credits for paid models',
  'Log in or sign up with email, a phone number, Google, Microsoft or Apple', 'Account required; email, Google account or Apple ID login',
  'Account with prepaid credits; complete any required KYC before the first crypto payment', 'Email verification, then a payment method on the account'])
  assert.equal(signupNeedsVerification(t), false, t);
for (const t of ['Phone number with a one-time activation code (web service)', 'Free-tier accounts must verify a phone number to use Inference',
  'Account registration; Hetzner may require verification with a copy of a valid government-issued ID', 'ID verification is required at sign-up'])
  assert.equal(signupNeedsVerification(t), true, t);

// 19: platforms from store links.
assert.ok(platformsOf({ type: 'app', app_store_urls: ['https://apps.apple.com/app/id1'] }).phone);

// 12, 13: latest lookup kept apart from the historical confirmation; checked countries listed.
const info = storeInfo({ apple: { found: false, confirmed: false, ever_confirmed: true, confirmed_at: '2026-12-01T00:00:00Z', checked_at: '2026-12-23T00:00:00Z', seller: 'S', url: 'u' } });
assert.deepEqual(info.lookup, { ok: false, at: '2026-12-23T00:00:00Z', confirmed_at: '2026-12-01T00:00:00Z' });
assert.equal(storeInfo({ apple: { found: true, confirmed: true, checked_at: 'T' } }).lookup.ok, true);
const sc = storeCountries({ countries: { FR: true, GE: false } });
assert.deepEqual(sc.value, ['FR']); assert.deepEqual(sc.checked_countries, ['FR', 'GE']);
{
  const json = (o) => ({ status: 200, ok: true, json: async () => o });
  const prev = { apps: { 'cf:app:k/kimi': { apple: { id: 5, found: true, confirmed: true, ever_confirmed: true, checked_at: '2026-12-01T00:00:00Z', seller: 'Moonshot' } } } };
  const out = await appstoreRun({ apps: [{ id: 'cf:app:k/kimi', name: 'Kimi', apple_id: 5, store: 'us', expected: ['Moonshot'] }], prev, now: '2026-12-24T00:00:00Z', sleep: async () => {}, log: () => {},
    fetchImpl: async (url) => json({ results: /country=us/.test(url) && /lookup/.test(url) ? [] : [{ trackId: 5 }] }) });
  const a = out.apps['cf:app:k/kimi'].apple;
  assert.equal(a.confirmed, false); assert.equal(a.ever_confirmed, true); assert.equal(a.confirmed_at, '2026-12-01T00:00:00Z'); assert.equal(a.missing, 1);
  assert.ok(Object.keys(out.apps['cf:app:k/kimi'].countries || {}).length > 0, 'countries still checked for an earlier-confirmed app');
}

// 11: datasets (no distributions) are re-checked by their stored Hugging Face id.
assert.equal(hfIdOf({ type: 'dataset', official_urls: ['https://huggingface.co/datasets/3chat/rho-bench'] }), '3chat/rho-bench');
assert.equal(hfIdOf({ type: 'model', official_urls: ['https://huggingface.co/org/m'] }), 'org/m');
{
  const { mkdtempSync, writeFileSync } = await import('node:fs');
  const ds = { id: 'cf:dataset:a/gone', type: 'dataset', import_source: 'huggingface', official_urls: ['https://huggingface.co/datasets/a/gone'], availability: { value: 'downloadable' } };
  const file = `review-build-test-${process.pid}.json`;
  const { join, dirname } = await import('node:path'); const { fileURLToPath } = await import('node:url');
  const path = join(dirname(fileURLToPath(import.meta.url)), '..', 'data', 'imported', file);
  writeFileSync(path, JSON.stringify([ds]));
  const urls = [];
  try {
    const out = await carryForward(file, [], { getImpl: async (u) => { urls.push(u); return null; }, today: '2026-12-24T00:00:00Z' });
    assert.deepEqual(urls, ['https://huggingface.co/api/datasets/a/gone']);
    assert.equal(out[0].listing_status.value, 'removed_at_source'); assert.equal(out[0].availability.value, 'withdrawn');
  } finally { (await import('node:fs')).rmSync(path, { force: true }); }
}
console.log('review-build: all tests passed');
