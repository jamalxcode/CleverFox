// Offline tests for rule-based verification from official data (tools/autoverify.mjs, decision 127): the mapping of
// each official source to facts, the build step (per-fact checks, what makes a listing verified), the run with stubbed
// fetches, and how per-fact checks show (render.js) and are kept by reviews (tools/apply-verification.mjs).
import assert from 'node:assert/strict';
import { storeFacts, repoFacts, spaceFacts, fdroidFacts, readApplePage, readPlayPage, applyAutoVerify, factStatus, run, makeFetcher, osiId, repoOf, spaceOf, playOf, fdroidOf, ZEROGPU_DOC, RULES } from './autoverify.mjs';
import { verificationMethod } from './build-rules.mjs';
import { reviewChecks, applyChecks, archivedAt, applyReviews } from './apply-verification.mjs';
import { liveUrl } from './recheck.mjs';

const AT = '2026-12-25T00:00:00Z';
const claim = (value, url = 'https://own.example/pricing') => value === 'unknown' ? { value, source_url: null, source_type: null, observed_at: AT } : { value, source_url: url, source_type: 'official', observed_at: AT };
const rec = (o = {}) => ({ id: 'cf:app:x/y', type: 'app', name: 'Y', publisher: 'Yonder Media', url: 'https://apps.apple.com/us/app/y/id1', official_urls: ['https://apps.apple.com/us/app/y/id1'], verification_status: 'candidate', access: { free: claim('unknown'), free_limits: null, payment_methods: claim('unknown') }, ...o });
const price = (free, paid = false) => ({ free, paid, quote: `"formattedPrice":"${paid ? '$4.99' : 'Free'}"`, url: 'https://itunes.apple.com/lookup?id=1&country=us' });
const iap = { quote: 'In-App Purchases Yes Pro $9.99', url: 'https://apps.apple.com/us/app/y/id1' };

// ---- 1. App Store mapping ----
{
  let f = storeFacts(rec(), { store: 'App Store', by: 'app_store', storeOnly: true, price: price(true), iap, read: true, at: AT });
  assert.equal(f.free.value, 'free_tier', 'Free + in-app purchases = free tier');
  assert.equal(f.free.quote, '"formattedPrice":"Free"'); assert.equal(f.free.evidence[0].quote, iap.quote);
  assert.equal(f.payment.method, 'app_store_billing'); assert.equal(f.payment.quote, iap.quote);
  f = storeFacts(rec(), { store: 'App Store', by: 'app_store', storeOnly: true, price: price(true), iap: null, read: true, at: AT });
  assert.equal(f.free.value, 'free', 'Free, no in-app purchases, page read in full = free'); assert.equal(f.payment, undefined, 'no way to pay is stated');
  f = storeFacts(rec(), { store: 'App Store', by: 'app_store', storeOnly: true, price: price(true), iap: null, read: false, at: AT });
  assert.equal(f.free, undefined, 'a page not read in full never means "no in-app purchases"');
  f = storeFacts(rec(), { store: 'App Store', by: 'app_store', storeOnly: true, price: price(false, true), iap: null, read: false, at: AT });
  assert.equal(f.free.value, 'paid_only'); assert.equal(f.payment.quote, '"formattedPrice":"$4.99"', 'a paid app is bought through the store');
  // Own website: the store confirms only an agreeing stated fact; it never sets an unknown one.
  const site = { store: 'App Store', by: 'app_store', storeOnly: false, price: price(true), iap, read: true, at: AT };
  f = storeFacts(rec({ url: 'https://own.example/' }), site);
  assert.equal(f.free, undefined); assert.match(f.skipped[0], /own website/); assert.ok(f.payment, 'store billing is still a way to pay');
  f = storeFacts(rec({ url: 'https://own.example/', access: { free: claim('free_tier'), payment_methods: claim('unknown') } }), site);
  assert.equal(f.free.value, 'free_tier', 'an agreeing stated fact is confirmed');
  f = storeFacts(rec({ url: 'https://own.example/', access: { free: claim('trial'), payment_methods: claim('unknown') } }), site);
  assert.equal(f.free, undefined); assert.match(f.skipped[0], /conflict/);
}
// Apple's page: in-app purchases from the Information section, read in full when the seller or developer is named.
{
  const page = '<html><body><h1>Y</h1><p>Free · In&#8209;App Purchases</p><section>Information Seller Yonder Media Size 10 MB In-App Purchases Yes Y Pro $9.99 Y Max $19.99</section></body></html>';
  const p = readApplePage(page.replace('&#8209;', '\u2011'), 'https://apps.apple.com/us/app/y/id1', 'Yonder Media');
  assert.equal(p.read, true); assert.equal(p.iap.quote, 'In-App Purchases Yes Y Pro $9.99', 'the Information section, with the first plan');
  const none = readApplePage('<body>Information Seller Yonder Media Size 10 MB Category Productivity</body>', 'u', 'Yonder Media');
  assert.deepEqual(none, { read: true, iap: null });
  assert.equal(readApplePage('<body>Information Seller Other Corp</body>', 'u', 'Yonder Media').read, false, 'another seller: not this app\'s page');
  assert.equal(readApplePage('<body>Y Free Developer Yonder Media Language EN Information Size 3 MB</body>', 'u', 'Yonder Media').read, true, 'China storefront: developer at the top');
}
// ---- 4. Google Play page ----
{
  const p = readPlayPage('<body><h1>Y</h1><a>Yonder Media</a><span>Contains ads</span><span>In-app purchases</span><button>Install</button></body>', 'https://play.google.com/store/apps/details?id=y', 'Yonder Media');
  assert.equal(p.read, true); assert.equal(p.price.free, true); assert.equal(p.iap.quote, 'In-app purchases');
  const paid = readPlayPage('<body>Yonder Media $2.99 Buy</body>', 'u', 'Yonder Media');
  assert.equal(paid.price.paid, true); assert.equal(paid.iap, null);
  assert.equal(readPlayPage('<body>Someone Else Install</body>', 'u', 'Yonder Media').read, false);
}
// ---- 2. Licences ----
{
  assert.equal(osiId('mit'), 'MIT'); assert.equal(osiId('Apache-2.0'), 'Apache-2.0'); assert.equal(osiId('BSL-1.0'), 'BSL-1.0', 'Boost is OSI-approved');
  for (const x of ['BUSL-1.1', 'NOASSERTION', 'other', 'Elastic-2.0', 'PolyForm-Noncommercial-1.0.0', 'SSPL-1.0', 'CC-BY-NC-4.0', null]) assert.equal(osiId(x), null, `${x} is not open source`);
  const lic = { spdx: 'MIT', name: 'MIT License', url: 'https://github.com/o/r/blob/main/LICENSE', api: 'https://api.github.com/repos/o/r/license' };
  const r = rec({ url: 'https://github.com/o/r', official_urls: ['https://github.com/o/r'] });
  const f = repoFacts(r, lic, AT);
  assert.equal(f.free.value, 'free'); assert.equal(f.free.quote, 'MIT License'); assert.equal(f.free.source_url, lic.url); assert.equal(f.free.evidence[0].quote, '"spdx_id":"MIT"');
  assert.match(repoFacts(r, { ...lic, spdx: 'BUSL-1.1' }, AT).skipped[0], /isn't an OSI-approved/);
  assert.match(repoFacts(r, { spdx: null }, AT).skipped[0], /no licence/);
  assert.match(repoFacts(r, { error: 'HTTP 403' }, AT).skipped[0], /not read/);
  assert.match(repoFacts(rec({ access: { free: claim('paid_only') } }), lic, AT).skipped[0], /conflict/);
  assert.deepEqual(repoOf(r), { host: 'github.com', path: 'o/r', url: 'https://github.com/o/r' });
  assert.equal(repoOf(rec({ url: 'https://github.com/o' })), null);
  assert.equal(repoOf(rec({ url: 'https://gitlab.com/g/sub/p/-/tree/main' })).path, 'g/sub/p');
}
// ---- 3. Hugging Face Spaces ----
{
  const doc = { ok: true, url: ZEROGPU_DOC.url, quote: ZEROGPU_DOC.quote };
  const api = { id: 'o/s', private: false, gated: false, disabled: false, runtime: { stage: 'RUNNING', hardware: { current: 'zero-a10g' } } };
  const r = rec({ url: 'https://huggingface.co/spaces/o/s' });
  const f = spaceFacts(r, api, doc, AT);
  assert.equal(f.free.value, 'free_tier'); assert.equal(f.free.source_url, ZEROGPU_DOC.url); assert.equal(f.free.quote, ZEROGPU_DOC.quote);
  assert.deepEqual(f.free.evidence.map((e) => e.quote), ['"stage":"RUNNING"', '"current":"zero-a10g"']);
  assert.match(spaceFacts(r, api, { ok: false }, AT).skipped[0], /statement/, 'no docs quote this run: no Spaces');
  assert.match(spaceFacts(r, { ...api, runtime: { stage: 'RUNTIME_ERROR', hardware: {} } }, doc, AT).skipped[0], /RUNTIME_ERROR/);
  assert.match(spaceFacts(r, { ...api, runtime: { stage: 'RUNNING', hardware: { current: 'cpu-basic' } } }, doc, AT).skipped[0], /no official page/);
  assert.match(spaceFacts(r, { ...api, gated: 'auto' }, doc, AT).skipped[0], /gated/);
  assert.equal(spaceOf(r), 'o/s');
}
// ---- 5. F-Droid ----
{
  const r = rec({ url: 'https://github.com/o/r', discovered_via: { source: 'fdroid', url: 'https://f-droid.org/packages/org.y.app/' } });
  assert.equal(fdroidOf(r), 'org.y.app');
  const f = fdroidFacts(r, 'org.y.app', 'GPL-3.0-or-later', AT);
  assert.equal(f.free.value, 'free'); assert.equal(f.free.source_url, 'https://f-droid.org/packages/org.y.app/'); assert.equal(f.free.quote, 'GPL-3.0-or-later');
  assert.match(fdroidFacts(r, 'org.y.app', null, AT).skipped[0], /no F-Droid licence/);
  assert.equal(playOf(rec({ app_store_urls: ['https://play.google.com/store/apps/details?id=com.y'] })), 'com.y');
}

// ---- the build step: per-fact checks and what makes a listing verified ----
{
  const av = { checked_at: AT, listings: {
    'cf:app:a/free': { free: { value: 'free_tier', source_url: 'https://itunes.apple.com/lookup?id=1', quote: '"formattedPrice":"Free"', by: 'app_store', observed_at: AT }, payment: { method: 'app_store_billing', note: '"In-App Purchases Yes" (App Store listing)', source_url: 'https://apps.apple.com/us/app/a/id1', quote: 'In-App Purchases Yes', by: 'app_store', observed_at: AT } },
    'cf:app:a/partly': { payment: { method: 'app_store_billing', note: 'x', source_url: 'https://apps.apple.com/us/app/b/id2', quote: 'In-App Purchases Yes', by: 'app_store', observed_at: AT } },
    'cf:app:a/space': { free: { value: 'free_tier', source_url: ZEROGPU_DOC.url, quote: ZEROGPU_DOC.quote, by: 'hf_space', observed_at: AT, free_limits: 'quota' } },
    'cf:app:a/manual': { free: { value: 'free', source_url: 'u', quote: 'q', by: 'licence', observed_at: AT } },
  } };
  const a = rec({ id: 'cf:app:a/free' });
  const b = rec({ id: 'cf:app:a/partly', url: 'https://own.example/', access: { free: claim('free_tier'), payment_methods: claim([{ method: 'paypal' }]) } });
  const c = rec({ id: 'cf:app:a/space', url: 'https://huggingface.co/spaces/a/space' });
  const m = rec({ id: 'cf:app:a/manual', verification_status: 'verified', verified_by: 'official pages read, 2026-12-01' });
  const n = applyAutoVerify([a, b, c, m], av);
  assert.deepEqual(n, { facts: 4, verified: 2, partly: 1 });
  assert.equal(a.verification_status, 'verified'); assert.equal(a.access.free.value, 'free_tier'); assert.equal(a.access.free.source_type, 'official');
  assert.equal(a.access.free.check.by, 'app_store'); assert.deepEqual(a.access.payment_methods.value.map((x) => x.method), ['app_store_billing']);
  assert.equal(a.verified_by_rules, 'App Store data, 2026-12-25'); assert.equal(verificationMethod(a, false), 'automated', 'rules are never "checked by hand", even on a seed record');
  assert.equal(b.verification_status, 'candidate', 'PayPal and the free tier are stated but not checked');
  assert.deepEqual(b.access.payment_methods.value.map((x) => x.method), ['paypal', 'app_store_billing'], 'the store way to pay is added');
  assert.deepEqual(b.access.payment_methods.check.methods, ['app_store_billing']);
  const st = factStatus(b); assert.equal(st.find((x) => x.key === 'payment_methods').partly, true);
  assert.equal(c.verification_status, 'verified', 'a quoted free tier is enough; ways to pay stay unknown (decision 127, item 13)');
  assert.equal(c.access.free_limits, 'quota'); assert.equal(c.access.payment_methods.value, 'unknown');
  assert.equal(m.verified_by, 'official pages read, 2026-12-01'); assert.equal(m.access.free.check, undefined, 'verified listings are left alone');
  // Nothing stated: nothing to verify.
  const e = rec({ id: 'cf:app:a/none' }); applyAutoVerify([e], { listings: { 'cf:app:a/none': {} } }); assert.equal(e.verification_status, 'candidate');
}

// ---- the run, with stubbed fetches (no network) ----
{
  RULES.delayMs = 0;
  const pages = {
    'https://huggingface.co/robots.txt': 'User-agent: *\nDisallow: /search',
    [ZEROGPU_DOC.url]: `<html><body><h2>Using existing ZeroGPU Spaces</h2><p>${ZEROGPU_DOC.quote}. PRO users get more.</p></body></html>`,
    'https://huggingface.co/api/spaces/o/s': { id: 'o/s', private: false, gated: false, runtime: { stage: 'RUNNING', hardware: { current: 'zero-a10g' } }, likes: 5 },
    'https://apps.apple.com/robots.txt': 'User-agent: *\nDisallow: /api/*',
    'https://apps.apple.com/us/app/y/id1': '<body>Information Seller Yonder Media In-App Purchases Yes Pro $4.99</body>',
    'https://api.github.com/repos/o/r/license': { html_url: 'https://github.com/o/r/blob/main/LICENSE', license: { spdx_id: 'Apache-2.0', name: 'Apache License 2.0' } },
  };
  const calls = []; let n429 = 0;
  const fetchImpl = async (url, opts) => {
    calls.push([url, opts?.headers?.['user-agent']]);
    if (url === 'https://api.github.com/repos/o/limited/license') { n429++; return { ok: false, status: 429, headers: { get: () => '0' } }; }
    const b = pages[url]; if (b === undefined) return { ok: false, status: 404, headers: { get: () => null } };
    return { ok: true, status: 200, url, headers: { get: () => null }, json: async () => b, text: async () => b };
  };
  const get = makeFetcher({ fetchImpl, sleep: async () => {}, token: 'T' });
  const listings = [
    rec({ id: 'cf:app:y/y' }),
    rec({ id: 'cf:app:o/s', url: 'https://huggingface.co/spaces/o/s', official_urls: ['https://huggingface.co/spaces/o/s'] }),
    rec({ id: 'cf:app:o/r', url: 'https://github.com/o/r', official_urls: ['https://github.com/o/r'] }),
    rec({ id: 'cf:app:o/limited', url: 'https://github.com/o/limited', official_urls: ['https://github.com/o/limited'] }),
  ];
  const appstore = { 'cf:app:y/y': { apple: { id: 1, found: true, confirmed: true, seller: 'Yonder Media', url: 'https://apps.apple.com/us/app/y/id1', price: 'Free', price_value: 0, store: 'us', checked_at: AT } } };
  const out = await run({ listings, appstore, get, now: AT, log: () => {} });
  assert.equal(out.doc.ok, true);
  assert.equal(out.listings['cf:app:y/y'].free.value, 'free_tier'); assert.equal(out.listings['cf:app:y/y'].payment.quote, 'In-App Purchases Yes Pro $4.99');
  assert.equal(out.listings['cf:app:o/s'].free.value, 'free_tier');
  assert.equal(out.listings['cf:app:o/r'].free.value, 'free'); assert.equal(out.listings['cf:app:o/r'].free.quote, 'Apache License 2.0');
  assert.match(out.listings['cf:app:o/limited'].sources.licence.skipped[0], /not read/, 'rate-limited: backs off, then leaves it for the next run');
  assert.equal(n429, RULES.maxLimited, 'stops after the rate limit repeats');
  assert.ok(calls.every(([, ua]) => /CleverFox/.test(ua)), 'always says who it is');
  assert.ok(calls.some(([u]) => u === 'https://apps.apple.com/robots.txt'), 'web pages: robots.txt first');
  // An unconfirmed App Store id (seller doesn't match) is never used.
  const out2 = await run({ listings: [rec({ id: 'cf:app:y/y' })], appstore: { 'cf:app:y/y': { apple: { ...appstore['cf:app:y/y'].apple, confirmed: false } } }, get, now: AT, log: () => {}, prev: {} });
  assert.equal(out2.listings['cf:app:y/y'], undefined);
  // robots.txt that disallows the page: not read.
  const get2 = makeFetcher({ fetchImpl: async (url) => url.endsWith('/robots.txt') ? { ok: true, status: 200, text: async () => 'User-agent: *\nDisallow: /' } : { ok: true, status: 200, text: async () => 'x' }, sleep: async () => {} });
  assert.equal((await get2('https://apps.apple.com/us/app/y/id1', { page: true })).error, 'robots.txt disallows');
  // Last-known-good: a failed read keeps the last good page result for keepDays.
  const prev = { listings: { 'cf:app:y/y': { sources: { app_store: { page: { read: true, iap: { quote: 'In-App Purchases Yes', url: 'u' }, at: '2026-12-15T00:00:00Z', v: 2 } } } } } };
  const out3 = await run({ listings: [rec({ id: 'cf:app:y/y' })], appstore, get: async () => ({ status: 0, error: 'timeout' }), now: AT, log: () => {}, prev });
  assert.equal(out3.listings['cf:app:y/y'].free.value, 'free_tier', 'kept from the last good read');
}

// ---- reviews keep per-fact checks; archived copies are dated by the copy; the re-check reads the live page ----
{
  const rv = { id: 'cf:app:x/y', confirmed: [{ field: 'access.free', url: 'https://web.archive.org/web/20261201120000/https://own.example/pricing', quote: 'Free plan for everyone' }], set_quotes: {} };
  const ch = reviewChecks(rv);
  assert.equal(ch['access.free'].archived, '2026-12-01T12:00:00Z'); assert.equal(ch['access.payment_methods'], undefined);
  const r = rec({ access: { free: claim('free_tier'), payment_methods: claim([{ method: 'paypal' }]) } });
  applyChecks(r, ch, '2026-12-25');
  assert.equal(r.access.free.check.by, 'review'); assert.equal(r.access.payment_methods.check, undefined);
  assert.equal(archivedAt('https://web.archive.org/web/20261201/https://a.b/'), '2026-12-01T00:00:00Z'); assert.equal(archivedAt('https://a.b/'), null);
  assert.equal(liveUrl('https://web.archive.org/web/20261201120000/https://own.example/pricing'), 'https://own.example/pricing');
  // A review stores its checks with the listing (imported) so the build can show them.
  const verifs = {}; const texts = new Map([['https://own.example/pricing', 'free plan for everyone']]);
  const rec2 = rec({ id: 'cf:app:x/z', access: { free: claim('free_tier'), payment_methods: claim('unknown') } });
  applyReviews([{ id: 'cf:app:x/z', verdict: 'candidate', confirmed: [{ field: 'access.free', url: 'https://own.example/pricing', quote: 'Free plan for everyone' }] }], { date: '2026-12-25', texts: () => texts, findRecord: () => ({ rec: rec2, kind: 'imported' }), verifs });
  assert.deepEqual(Object.keys(verifs['cf:app:x/z'].checks), ['access.free']);
}

// ---- how per-fact checks show (render.js) ----
{
  const R = await import('../render.js');
  const r = rec({ url: 'https://own.example/', name: 'Partly', access: { free: { ...claim('free_tier'), check: { by: 'app_store', at: AT, url: 'https://itunes.apple.com/lookup?id=1', quote: '"formattedPrice":"Free"' } }, payment_methods: { ...claim([{ method: 'paypal' }, { method: 'app_store_billing' }]), check: { by: 'app_store', at: AT, url: 'u', quote: 'In-App Purchases Yes', methods: ['app_store_billing'] } } } });
  const fc = R.factChecks(r);
  assert.equal(fc[0].check.by, 'app_store'); assert.ok(fc[1].partly && !fc[1].check);
  assert.match(R.src(r.access.free), /src-ok/, 'a checked fact is ✔ even on an unverified listing');
  assert.match(R.src(claim('free')), /src-auto/);
  assert.match(JSON.stringify(R.cardBadges({ ...r, answers: {} })), /free plan, some ways to pay checked · rest not yet/, 'the card says which facts were checked');
  const link = R.makerLink(r);
  assert.match(link, /issues\/new\?template=official-page\.yml/); assert.match(link, /listing=cf%3Aapp%3Ax%2Fy/);
  assert.equal(R.makerLink({ ...r, verification_status: 'verified' }), '', 'verified listings get no maker link');
  assert.equal(R.makerLink({ ...r, type: 'model' }), '');
}
console.log('autoverify tests passed');
