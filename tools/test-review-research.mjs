// Offline tests for the review fixes in app and host research (review issues 2, 6, 14, 15, 16, 17).
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import * as AR from './autoresearch.mjs';
import * as HR from './hostresearch.mjs';

const quiet = () => {};
const DAY = 86400000;
const later = (iso, days) => new Date(Date.parse(iso) + days * DAY).toISOString();
const T0 = '2026-11-01T10:00:00Z';

// ---- 2. A refresh doesn't find the app's own record as a duplicate ----
{
  const lookup = { trackId: 555, trackName: 'Acme AI', sellerName: 'Acme Labs', trackViewUrl: 'https://apps.apple.com/us/app/acme/id555', sellerUrl: 'https://acme.ai/', price: 0, formattedPrice: 'Free', description: 'Acme answers questions.' };
  const fetchImpl = async (u) => u.startsWith('https://itunes.apple.com/lookup') ? { ok: true, json: async () => ({ results: [lookup] }) }
    : u.endsWith('robots.txt') ? { ok: true, text: async () => '' } : { ok: true, url: u, text: async () => '<p>Acme AI. Free plan for everyone.</p>' };
  const queue = [{ key: 'apple:555', from: 'app_store', apple_id: '555', name: 'Acme AI' }, { key: 'ph:acme', from: 'product_hunt', name: 'Acme', website: 'https://acme.ai/' }];
  const one = await AR.research({ queue, known: () => false, fetchImpl, now: T0, log: quiet });
  assert.equal(one.records.length, 1, 'one listing for the App Store id and the same website');
  const two = await AR.research({ queue, known: () => false, prev: one.state, fetchImpl, now: later(T0, 15), log: quiet });
  assert.equal(two.records.length, 1, 'an unchanged app is still listed after its refresh');
  assert.ok(two.state.apps['apple:555'].record, 'the refresh rebuilt the record instead of skipping it as its own duplicate');
  assert.equal(two.state.apps['ph:acme'].skipped, 'already researched from another source', 'another source with the same app is still a duplicate');
  // A website-only app (no App Store id) refreshed against its own stored website.
  const site = [{ key: 'ph:solo', from: 'product_hunt', name: 'Solo', website: 'https://solo.ai/' }];
  const f2 = async (u) => u.endsWith('robots.txt') ? { ok: true, text: async () => '' } : { ok: true, url: u, text: async () => '<p>Solo is an AI writer.</p>' };
  const s1 = await AR.research({ queue: site, known: () => false, fetchImpl: f2, now: T0, log: quiet });
  const s2 = await AR.research({ queue: site, known: () => false, prev: s1.state, fetchImpl: f2, now: later(T0, 15), log: quiet });
  assert.equal(s2.records.length, 1, 'a website-only app survives its refresh');
}

// ---- 6. Negative statements are not facts ----
{
  const p = (text, billing = true) => ({ url: 'https://x.ai/pricing', text, billing });
  const neg = AR.extractFacts([p('No free plan. We do not accept PayPal.')]);
  assert.equal(neg.free, null, '"No free plan" is not a free plan');
  assert.equal(neg.payment_methods.length, 0, '"We do not accept PayPal" is not PayPal');
  assert.equal(AR.extractFacts([p('No credit card required.')]).payment_methods.length, 0, '"No credit card required" is not a way to pay');
  assert.equal(AR.extractFacts([p("There's no free trial, and crypto isn't accepted.")]).free, null);
  assert.equal(AR.extractFacts([p("There's no free trial, and crypto isn't accepted.")]).payment_methods.length, 0);
  assert.equal(AR.extractFacts([p('PayPal is not supported.')]).payment_methods.length, 0);
  assert.equal(AR.extractFacts([p('We accept cards but not PayPal.')]).payment_methods.length, 0, 'mastercard etc. absent; "not PayPal" negated');
  assert.equal(AR.extractFacts([p('PayPal support is coming soon.')]).payment_methods.length, 0, 'a promise is not a fact');
  // A later affirmative statement still counts, and the quote is that sentence.
  const mixed = AR.extractFacts([p('No credit card required. Start for free. Pro plans: pay with Visa or PayPal.')]);
  assert.equal(mixed.free.value, 'free_tier');
  assert.deepEqual(mixed.payment_methods.map((m) => m.method).sort(), ['card_international', 'paypal']);
  assert.match(mixed.payment_methods.find((m) => m.method === 'card_international').note, /pay with Visa/);
  const ok = AR.extractFacts([p('We accept PayPal. Free plan included.')]);
  assert.equal(ok.free.value, 'free_tier'); assert.deepEqual(ok.payment_methods.map((m) => m.method), ['paypal']);
  // Host research: the same rule.
  const h = HR.hostFacts([p('Rent NVIDIA H100 by the hour. No free trial. We don\'t accept crypto or mada.')]);
  assert.equal(h.free, null); assert.equal(h.payment_methods.length, 0);
  const h2 = HR.hostFacts([p('Rent NVIDIA H100 by the hour. Start with $10 free credits. Pay with mada.')]);
  assert.equal(h2.free.value, 'free_tier'); assert.deepEqual(h2.payment_methods.map((m) => m.method), ['card_local']);
}

// ---- 14. Apps found in a regional storefront are looked up there first, then in the US ----
{
  const disc = { app_store: { checked_at: T0, apps: [{ id: '901', name: 'Desi AI', seller: 'Desi Labs', url: 'https://apps.apple.com/in/app/desi-ai/id901', countries: ['IN'] }] } };
  const q = AR.queueFrom(disc);
  assert.deepEqual(q[0].countries, ['IN'], 'the discovery storefront is kept in the queue');
  assert.deepEqual(AR.storefronts(q[0]), ['in', 'us']);
  assert.deepEqual(AR.storefronts({ country: 'cn' }), ['cn', 'us']);
  assert.deepEqual(AR.storefronts({ country: 'China', source_url: 'https://apps.apple.com/br/app/x/id1' }), ['br', 'us'], 'country names are not storefronts; the store URL is');
  assert.deepEqual(AR.storefronts({ charts: ['KE Productivity', 'NG Productivity'] }), ['ke', 'ng', 'us']);
  assert.deepEqual(AR.storefronts({}), ['us']);
  const asked = [];
  const fetchImpl = async (u) => {
    if (u.startsWith('https://itunes.apple.com/lookup')) { asked.push(new URL(u).searchParams.get('country')); const inStore = /country=in/.test(u);
      return { ok: true, json: async () => ({ results: inStore ? [{ trackId: 901, trackName: 'Desi AI', sellerName: 'Desi Labs', trackViewUrl: 'https://apps.apple.com/in/app/desi-ai/id901', price: 0, formattedPrice: 'Free', description: 'An AI assistant.' }] : [] }) }; }
    return u.endsWith('robots.txt') ? { ok: true, text: async () => '' } : { ok: false, status: 404, text: async () => '' };
  };
  const out = await AR.research({ queue: q, known: () => false, fetchImpl, now: T0, log: quiet });
  assert.equal(out.records.length, 1, 'an India-only app is found in the Indian storefront');
  assert.match(out.records[0].store_price.source_url, /country=in/);
  assert.deepEqual(asked, ['in']);
  // Fallback: not in its discovery storefront any more, but in the US one.
  const asked2 = [];
  const f2 = async (u) => {
    if (u.startsWith('https://itunes.apple.com/lookup')) { asked2.push(new URL(u).searchParams.get('country')); const us = /country=us/.test(u);
      return { ok: true, json: async () => ({ results: us ? [{ trackId: 901, trackName: 'Desi AI', sellerName: 'Desi Labs', trackViewUrl: 'https://apps.apple.com/us/app/desi-ai/id901', price: 0 }] : [] }) }; }
    return u.endsWith('robots.txt') ? { ok: true, text: async () => '' } : { ok: false, status: 404, text: async () => '' };
  };
  const out2 = await AR.research({ queue: q, known: () => false, fetchImpl: f2, now: T0, log: quiet });
  assert.deepEqual(asked2, ['in', 'us']); assert.equal(out2.records.length, 1);
}

// ---- 15. Hosts on multi-part country suffixes don't collide ----
{
  assert.equal(AR.registrableDomain('www.alpha.co.za'), 'alpha.co.za');
  assert.equal(AR.registrableDomain('cloud.beta.com.vn'), 'beta.com.vn');
  assert.equal(AR.registrableDomain('intl.cloud.baidu.com'), 'baidu.com');
  assert.equal(AR.registrableDomain('gpu.example.sa'), 'example.sa');
  assert.equal(AR.registrableDomain('foo.github.io'), 'foo.github.io');
  const d = mkdtempSync(join(tmpdir(), 'rr-')); mkdirSync(join(d, 'seed'));
  writeFileSync(join(d, 'seed', 'x.json'), JSON.stringify([{ type: 'host', name: 'Alpha Cloud', official_urls: ['https://www.alpha.co.za/'] }, { type: 'host', name: 'Viet GPU', url: 'https://vietgpu.com.vn/' }, { type: 'app', name: 'Kiwi Chat', url: 'https://kiwi.co.nz/' }]));
  const k = HR.knownCheck(d);
  assert.equal(k({ name: 'Beta GPU', site: 'https://beta.co.za/' }), false, 'another company under .co.za is not a listed host');
  assert.equal(k({ name: 'Other', site: 'https://othergpu.com.vn/' }), false, 'another company under .com.vn is not a listed host');
  assert.equal(k({ name: 'Alpha GPU', site: 'https://gpu.alpha.co.za/' }), true, 'the same company\'s subdomain is still listed');
  const ka = AR.knownCheck(d);
  assert.equal(ka.site('https://other.co.nz/'), false, 'apps: unrelated .co.nz sites are not the same site');
  assert.equal(ka.site('https://www.kiwi.co.nz/pricing'), true);
}

// ---- 16. A failed refresh keeps the last good record, flagged and retried ----
{
  const html = { 'https://h.example/': 'NVIDIA H100 at $2/hr in our Mumbai data center.' };
  const good = async (u) => (u.endsWith('/robots.txt') ? new Response('') : html[u] ? new Response(html[u], { status: 200 }) : new Response('no', { status: 404 }));
  const down = async (u) => (u.endsWith('/robots.txt') ? new Response('') : new Response('busy', { status: 503 }));
  const q = [{ key: 'watch:https://h.example/', from: 'host-watch', name: 'H', site: 'https://h.example/' }];
  const a = await HR.research({ queue: q, known: () => false, fetchImpl: good, now: T0, log: quiet });
  assert.equal(a.records.length, 1);
  const b = await HR.research({ queue: q, known: () => false, prev: a.state, fetchImpl: down, now: later(T0, 15), log: quiet });
  assert.equal(b.records.length, 1, 'an HTTP 503 does not remove a host');
  assert.equal(b.records[0].verification_status, 'check_failed');
  assert.match(b.state.hosts[q[0].key].check_failed.reason, /HTTP 503/);
  assert.equal(b.records[0].first_seen_at, a.records[0].first_seen_at);
  // Retried the next day, and a good read clears the flag.
  const c = await HR.research({ queue: q, known: () => false, prev: b.state, fetchImpl: good, now: later(T0, 16), log: quiet });
  assert.equal(c.records[0].verification_status, 'candidate'); assert.equal(c.state.hosts[q[0].key].check_failed, undefined);
  // Apps: the website and the App Store lookup both down.
  const ok = async (u) => u.startsWith('https://itunes') ? { ok: true, json: async () => ({ results: [{ trackId: 7, trackName: 'Seven AI', sellerName: 'Seven', sellerUrl: 'https://seven.ai/', trackViewUrl: 'https://apps.apple.com/us/app/seven/id7', price: 0 }] }) }
    : u.endsWith('robots.txt') ? { ok: true, text: async () => '' } : { ok: true, url: u, text: async () => '<p>Seven AI. Free plan.</p>' };
  const fail = async (u) => u.startsWith('https://itunes') ? { ok: false, status: 503, json: async () => ({}) } : u.endsWith('robots.txt') ? { ok: true, text: async () => '' } : { ok: false, status: 503, text: async () => '' };
  const aq = [{ key: 'apple:7', from: 'app_store', apple_id: '7', name: 'Seven AI' }];
  const a1 = await AR.research({ queue: aq, known: () => false, fetchImpl: ok, now: T0, log: quiet });
  assert.equal(a1.records[0].access.free.value, 'free_tier');
  const a2 = await AR.research({ queue: aq, known: () => false, prev: a1.state, fetchImpl: fail, now: later(T0, 15), log: quiet });
  assert.equal(a2.records.length, 1, 'an app whose refresh fails is kept');
  assert.equal(a2.records[0].verification_status, 'check_failed'); assert.equal(a2.records[0].access.free.value, 'free_tier', 'last good facts kept');
  assert.ok(a2.state.apps['apple:7'].check_failed);
  // Only the website down while the App Store answers: the last good website facts are kept too.
  const siteDown = async (u) => u.startsWith('https://itunes') ? ok(u) : fail(u);
  const a3 = await AR.research({ queue: aq, known: () => false, prev: a1.state, fetchImpl: siteDown, now: later(T0, 15), log: quiet });
  assert.equal(a3.records[0].access.free.value, 'free_tier'); assert.equal(a3.records[0].verification_status, 'check_failed');
  // A first try that fails still lists nothing (nothing to keep).
  const none = await AR.research({ queue: aq, known: () => false, fetchImpl: fail, now: T0, log: quiet });
  assert.equal(none.records.length, 0);
}

// ---- 17. Refreshes keep the first discovery date ----
{
  const html = { 'https://h.example/': 'NVIDIA H100 at $2/hr.' };
  const good = async (u) => (u.endsWith('/robots.txt') ? new Response('') : html[u] ? new Response(html[u], { status: 200 }) : new Response('no', { status: 404 }));
  const q = [{ key: 'watch:https://h.example/', from: 'host-watch', name: 'H', site: 'https://h.example/' }];
  const a = await HR.research({ queue: q, known: () => false, fetchImpl: good, now: T0, log: quiet });
  const b = await HR.research({ queue: q, known: () => false, prev: a.state, fetchImpl: good, now: later(T0, 15), log: quiet });
  assert.equal(b.records[0].first_seen_at, '2026-11-01T00:00:00Z', 'first seen stays the first day');
  assert.equal(b.records[0].discovered_via.created_at, a.records[0].discovered_via.created_at);
  assert.equal(b.records[0].last_content_change_at, '2026-11-01T00:00:00Z', 'nothing changed');
  html['https://h.example/'] = 'NVIDIA H200 at $3/hr.';
  const c = await HR.research({ queue: q, known: () => false, prev: b.state, fetchImpl: good, now: later(T0, 30), log: quiet });
  assert.equal(c.records[0].first_seen_at, '2026-11-01T00:00:00Z'); assert.equal(c.records[0].last_content_change_at, '2026-12-01T00:00:00Z', 'a change is dated');
  // Apps: the App Store queue's created_at moves with every App Store check; the first one is kept.
  const fetchImpl = async (u) => u.startsWith('https://itunes') ? { ok: true, json: async () => ({ results: [{ trackId: 8, trackName: 'Eight AI', sellerName: 'Eight', trackViewUrl: 'https://apps.apple.com/us/app/eight/id8', price: 0 }] }) }
    : u.endsWith('robots.txt') ? { ok: true, text: async () => '' } : { ok: false, status: 404, text: async () => '' };
  const d1 = { app_store: { checked_at: T0, apps: [{ id: '8', name: 'Eight AI', seller: 'Eight', countries: ['KE'] }] } };
  const d2 = { app_store: { checked_at: later(T0, 15), apps: d1.app_store.apps } };
  const r1 = await AR.research({ queue: AR.queueFrom(d1), known: () => false, fetchImpl, now: T0, log: quiet });
  const r2 = await AR.research({ queue: AR.queueFrom(d2), known: () => false, prev: r1.state, fetchImpl, now: later(T0, 15), log: quiet });
  assert.equal(r2.records[0].first_seen_at, r1.records[0].first_seen_at);
  assert.equal(r2.records[0].discovered_via.created_at, T0);
  assert.equal(r2.records[0].id, r1.records[0].id);
}

console.log('review-research: all tests passed');
