// Offline tests for the second review's verification, re-check, X, auto-research and host-research fixes
// (issues 4, 5, 6, 7, 8, 9, 10, 13, 26).
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { applyReviews, applyVerifications, evidenceProblems, factsHash } from './apply-verification.mjs';
import { toReview } from './fetch-pages.mjs';
import { run as recheck, accessCheck, update, watchedRecords, pickUrls, goneCount } from './recheck.mjs';
import { run as xrun, RULES as XRULES } from './x.mjs';
import { knownCheck, markDuplicates } from './autoresearch.mjs';
import { hostFacts } from './hostresearch.mjs';

const claim = (value, url = 'https://a.example/pricing') => ({ value, source_url: url, source_type: 'official', observed_at: '2026-12-01T00:00:00Z' });
const appRec = (over = {}) => ({ id: 'cf:app:a/a', type: 'app', url: 'https://a.example/', verification_status: 'candidate', access: { free: claim('free_tier'), payment_methods: claim([{ method: 'paypal' }]) }, ...over });
const page = 'pricing. start with our free plan, no card needed. pay with paypal or visa. more words here for the page.';
const texts = (has) => () => (has ? new Map([['https://a.example/pricing', page]]) : new Map());
const goodReview = { id: 'cf:app:a/a', file: 'apps.json', verdict: 'verified', confirmed: [{ field: 'access.free', url: 'https://a.example/pricing', quote: 'start with our free plan' }, { field: 'access.payment_methods', url: 'https://a.example/pricing', quote: 'pay with paypal or visa' }] };

// Issue 4: a "verified" verdict with no fetched page, no quotes and an unconfirmed price is not verified.
{
  const rec = appRec();
  const { report } = applyReviews([{ id: rec.id, file: 'apps.json', verdict: 'verified', confirmed: [], unconfirmed: ['access.free'] }], { date: '2026-12-24', texts: texts(false), findRecord: () => ({ rec, kind: 'seed' }) });
  assert.equal(rec.verification_status, 'candidate'); assert.equal(rec.verified_by, undefined);
  assert.equal(report.verified.length, 0); assert.ok(report.candidate[0].not_verified.length >= 2);
  assert.ok(!/official pages read/.test(rec.research_notes || '') || /not verified/.test(rec.research_notes));
  // A stated material fact without a quote blocks "verified", even with other quotes.
  const r2 = appRec();
  const p2 = evidenceProblems({ verdict: 'verified', confirmed: [goodReview.confirmed[0]] }, r2, texts(true)(), [['access.free', 'https://a.example/pricing', 'start with our free plan']]);
  assert.deepEqual(p2, ['access.payment_methods is stated but has no quote']);
  // With a fetched page and quotes for every stated material fact, it is verified.
  const r3 = appRec();
  applyReviews([goodReview], { date: '2026-12-24', texts: texts(true), findRecord: () => ({ rec: r3, kind: 'seed' }) });
  assert.equal(r3.verification_status, 'verified'); assert.equal(r3.verified_by, 'official pages read, 2026-12-24');
}

// Issue 5: a candidate verdict on a verified listing takes the verification away.
{
  const rec = appRec({ verification_status: 'verified', verified_by: 'official pages read, 2026-11-16' });
  const { report } = applyReviews([{ ...goodReview, verdict: 'candidate', unconfirmed: ['access.free'] }], { date: '2026-12-24', texts: texts(true), findRecord: () => ({ rec, kind: 'seed' }) });
  assert.equal(rec.verification_status, 'candidate'); assert.equal(rec.verified_by, undefined);
  assert.deepEqual(report.downgraded, ['cf:app:a/a']);
}

// Issue 6: imported listings are reviewed through a stored file the build applies while the facts are unchanged,
// and the page collection includes them.
{
  const rec = appRec({ id: 'cf:app:b/b' });
  const verifs = {};
  applyReviews([{ ...goodReview, id: 'cf:app:b/b', file: 'imported/apps-researched.json' }], { date: '2026-12-24', texts: texts(true), findRecord: () => ({ rec, kind: 'imported' }), verifs });
  assert.equal(rec.verification_status, 'candidate', 'the imported file itself is not edited');
  assert.equal(verifs['cf:app:b/b'].verification_status, 'verified');
  const fresh = [appRec({ id: 'cf:app:b/b', access: { free: { ...claim('free_tier'), observed_at: '2026-12-30T00:00:00Z' }, payment_methods: claim([{ method: 'paypal' }]) } })];
  assert.deepEqual(applyVerifications(fresh, verifs), { applied: 1, stale: 0 }, 'a new observation date is not a change');
  assert.equal(fresh[0].verification_status, 'verified'); assert.equal(fresh[0].verified_by, 'official pages read, 2026-12-24');
  const changed = [appRec({ id: 'cf:app:b/b', access: { free: claim('trial'), payment_methods: claim([{ method: 'paypal' }]) } })];
  assert.deepEqual(applyVerifications(changed, verifs), { applied: 0, stale: 1 }, 'facts read differently later: the review no longer applies');
  assert.equal(changed[0].verification_status, 'candidate');
  assert.equal(factsHash(appRec()), factsHash(appRec({ name: 'other' })));

  const dir = mkdtempSync(join(tmpdir(), 'cf-r2-'));
  mkdirSync(join(dir, 'data', 'seed'), { recursive: true }); mkdirSync(join(dir, 'data', 'imported')); mkdirSync(join(dir, 'data', 'reviews'));
  writeFileSync(join(dir, 'data', 'seed', 'apps.json'), JSON.stringify([appRec({ id: 'cf:app:s/1' }), appRec({ id: 'cf:app:s/2', verification_status: 'verified' })]));
  writeFileSync(join(dir, 'data', 'imported', 'apps-researched.json'), JSON.stringify([1, 2, 3, 4, 5].map((i) => appRec({ id: `cf:app:i/${i}` }))));
  writeFileSync(join(dir, 'data', 'imported', 'hosts-researched.json'), JSON.stringify([{ id: 'cf:host:h', type: 'host', verification_status: 'candidate' }]));
  writeFileSync(join(dir, 'data', 'reviews', 'verifications.json'), JSON.stringify({ 'cf:app:i/5': { verification_status: 'verified' } }));
  const all = toReview({ root: dir });
  assert.deepEqual(all.map((r) => r.id), ['cf:app:s/1', 'cf:app:i/1', 'cf:app:i/2', 'cf:app:i/3', 'cf:app:i/4', 'cf:host:h']);
  assert.equal(all[1]._file, 'imported/apps-researched.json');
  const a = toReview({ root: dir, max: 3, offset: 0 }).map((r) => r.id); const b = toReview({ root: dir, max: 3, offset: 2 }).map((r) => r.id);
  assert.deepEqual(a, ['cf:app:s/1', 'cf:app:i/1', 'cf:app:i/2']); assert.deepEqual(b, ['cf:app:s/1', 'cf:app:i/3', 'cf:app:i/4'], 'the imported window moves');

  // Issue 7: the re-check watches imported researched listings too, oldest-checked first, within the cap.
  const ids = watchedRecords(join(dir, 'data')).map((r) => r.id);
  assert.ok(ids.includes('cf:app:i/3') && ids.includes('cf:app:s/1'));
  assert.deepEqual(pickUrls(['u1', 'u2', 'u3'], { u1: { checked_at: '2026-12-02' }, u3: { checked_at: '2026-12-01' } }, 2), ['u2', 'u3']);
}

// Issue 8: only consecutive 404/410 answers make a page "broken"; a 403 in between starts again.
{
  const r = { type: 'app', url: 'https://g.example/', access: { free: claim('free', 'https://g.example/p') } };
  const seq = async (statuses) => { let d = {}; let k = 0; for (const st of statuses) d = await recheck({ records: [r], prev: d, fetchImpl: async () => ({ ok: false, status: st }), now: `2026-12-0${++k}T00:00:00Z`, log: () => {}, gapMs: 0 }); return d; };
  assert.equal(accessCheck(r, await seq([403, 404])).broken.length, 0, 'a 403 then one 404 is not broken');
  assert.equal(accessCheck(r, await seq([404, 403, 404])).broken.length, 0);
  assert.equal(accessCheck(r, await seq([403, 404, 410])).broken.length, 1);
  assert.equal(goneCount({ status: 404, fails: 5 }), 1, 'old data without a gone count counts as one');
  assert.equal(update({ status: 404, fails: 5 }, { status: 404 }, 'T').gone, 2);
}

// Issue 9: reads done before X refuses a request (402) are still counted.
{
  const tweet = (id) => ({ id, author_id: 'u', text: 'hi', created_at: '2026-11-14T09:00:00Z', public_metrics: { like_count: 1 }, entities: { urls: [] } });
  let n = 0;
  const fetchImpl = async () => (++n === 1 ? new Response(JSON.stringify({ data: Array.from({ length: 10 }, (_, i) => tweet(String(i))) }), { status: 200 }) : new Response(JSON.stringify({ title: 'CreditsDepleted' }), { status: 402 }));
  const saved = XRULES.monthlyReads; XRULES.monthlyReads = 10000; const savedBroad = XRULES.broadSearch; XRULES.broadSearch = true; // decision 121 turned broad searches off; this checks read counting
  let err = null;
  try { await xrun({ token: 't', fetchImpl, now: new Date('2026-11-15T12:00:00Z'), listings: [], log: () => {} }); } catch (e) { err = e; }
  XRULES.monthlyReads = saved; XRULES.broadSearch = savedBroad;
  assert.ok(err && err.status === 402); assert.equal(err.state.reads, 10); assert.equal(err.state.day_reads, 10);
}

// Issue 10: a post found again keeps its earlier re-check, so it isn't looked up twice.
{
  const url = 'https://x.com/i/status/77';
  const t = { id: '77', author_id: 'u', text: 'new', created_at: '2026-11-13T00:00:00Z', public_metrics: { like_count: 3 }, entities: { urls: [{ expanded_url: 'https://huggingface.co/acme/m' }] } };
  let lookups = 0;
  const fetchImpl = async (u) => { if (u.includes('/tweets?')) { lookups++; return new Response(JSON.stringify({ data: [{ id: '77', public_metrics: { like_count: 4 } }] }), { status: 200 }); } return new Response(JSON.stringify({ data: new URL(u).searchParams.get('query').includes('huggingface') ? [t] : [] }), { status: 200 }); };
  const saved = XRULES.monthlyReads; XRULES.monthlyReads = 100000;
  const prev = { announcements: [{ kind: 'hub', url, created_at: t.created_at, likes: 3, links: { models: ['acme/m'], datasets: [], ollama: [], sites: [] }, found_at: '2026-11-13T05:00:00Z', rechecked_at: '2026-11-14T06:00:00Z' }], buzz: {} };
  const out = await xrun({ token: 't', fetchImpl, now: new Date('2026-11-14T14:00:00Z'), listings: [], prev, log: () => {} });
  XRULES.monthlyReads = saved;
  const a = out.data.announcements.find((x) => x.url === url);
  assert.equal(lookups, 0, 'no second re-check'); assert.equal(a.rechecked_at, '2026-11-14T06:00:00Z'); assert.equal(a.found_at, '2026-11-13T05:00:00Z');
}

// Issue 13: an App Store id that belongs to a hand-researched app (data/app-stores.json) marks the researched copy.
{
  const dir = mkdtempSync(join(tmpdir(), 'cf-r2k-'));
  mkdirSync(join(dir, 'seed'));
  writeFileSync(join(dir, 'seed', 'apps.json'), JSON.stringify([{ id: 'cf:app:deepseek/deepseek-chat', type: 'app', name: 'DeepSeek Chat', url: 'https://chat.deepseek.com/' }]));
  writeFileSync(join(dir, 'app-stores.json'), JSON.stringify({ 'cf:app:deepseek/deepseek-chat': { apple_id: 6737597349 } }));
  const known = knownCheck(dir);
  assert.equal(known({ apple_id: 6737597349, name: 'DeepSeek - AI Assistant' }), true, 'not researched again');
  const recs = [{ id: 'cf:app:hangzhou/deepseek', app_store_urls: ['https://apps.apple.com/us/app/deepseek-ai-assistant/id6737597349'] }, { id: 'cf:app:o/other', app_store_urls: ['https://apps.apple.com/us/app/x/id1111111111'] }];
  assert.equal(markDuplicates(recs, known.appleOwner), 1);
  assert.equal(recs[0].duplicate_of, 'cf:app:deepseek/deepseek-chat'); assert.equal(recs[1].duplicate_of, undefined);
}

// Issue 26: shorter GPU names next to longer ones are kept.
{
  const f = hostFacts([{ url: 'https://gpu.example/pricing', text: 'Rent GPUs by the hour: A10G, A10, L40S, L40 and L4 instances. Also Ascend 910B servers.', billing: true }]);
  const names = f.gpus.map((g) => g.name);
  for (const g of ['A10G', 'A10', 'L40S', 'L40', 'L4', 'Ascend 910B']) assert.ok(names.includes(g), `${g} found`);
  assert.ok(!names.includes('Ascend') && !names.includes('Ascend 910'), 'a family or a shorter model is not read out of a longer name');
}

console.log('review2-verify: all tests passed');
