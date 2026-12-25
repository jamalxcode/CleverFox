// Offline tests for decision 127's page fetching (tools/fetch-pages.mjs), review order and junk (tools/priority.mjs),
// makers' suggested pages (tools/suggested-pages.mjs) and the admin page's verification lists (tools/activity.mjs).
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { urlsOf, pageLinks, sitemapPicks, sitemapUrls, locs, paymentLogos, readable, isBotWall, technicalFailure, noteResult, retryDue, archivedCopy, fetchPage, makeRobots, toReview, discoverFor, EXTRA_PATHS, HOST_PATHS, RULES } from './fetch-pages.mjs';
import { reach, junkReason, pricingPageFound } from './priority.mjs';
import { parseIssue, acceptPage, intake } from './suggested-pages.mjs';
import { verification, build } from './activity.mjs';

const claim = (value, url = null) => ({ value, source_url: url, source_type: url ? 'official' : null, observed_at: '2026-12-01T00:00:00Z' });
const app = (o = {}) => ({ id: 'cf:app:a/b', type: 'app', name: 'Bee AI', publisher: 'Bee Labs', url: 'https://bee.ai/', official_urls: ['https://bee.ai/'], documentation_urls: [], evidence_urls: [], verification_status: 'candidate', access: { free: claim('unknown'), payment_methods: claim('unknown') }, ...o });

// ---- item 6 and 15: more paths, own site only; hosts' billing docs; suggested pages early ----
{
  const u = urlsOf(app());
  for (const p of ['/pricing', '/plans', '/billing', '/premium', '/upgrade', '/subscribe', '/help/billing', '/legal/terms', '/tos']) assert.ok(u.includes('https://bee.ai' + p), p);
  assert.ok(!u.some((x) => x.includes('/docs/billing')), 'billing docs only for hosts');
  const h = urlsOf(app({ id: 'cf:host:bee', type: 'host' }));
  for (const p of HOST_PATHS) assert.ok(h.includes('https://bee.ai' + p), p);
  assert.ok(h.length <= RULES.perListing);
  const shared = urlsOf(app({ url: 'https://github.com/o/r', official_urls: ['https://github.com/o/r'] }));
  assert.ok(!shared.some((x) => EXTRA_PATHS.some((p) => x.endsWith(p))), 'never on shared sites');
  assert.equal(urlsOf(app(), { suggested: ['https://bee.ai/our-plans'] })[1], 'https://bee.ai/our-plans', "a maker's page is read right after the home page");
}
// ---- items 6 and 8: links by their words; help centres ----
{
  const html = `<a href="/pricing">Pricing</a><a href="/x">Go Premium</a><a href="https://other.com/pricing">Pricing</a><a href="/blog">Blog</a>
    <a href="https://help.bee.ai/">Help centre</a><a href="https://bee.zendesk.com/hc/en-us/articles/1-Refund-policy">Refunds</a><a href="https://bee.zendesk.com/hc/en-us/articles/2-Login">Log in</a>
    <a href="https://intercom.help/bee/en/articles/3-what-payment-methods">Payment methods</a><a href="https://github.com/pricing">GitHub plans</a>`;
  const l = pageLinks(html, 'https://bee.ai/');
  assert.deepEqual(l.slice(0, 2), ['https://bee.ai/pricing', 'https://bee.ai/x']);
  assert.ok(l.includes('https://help.bee.ai/') && l.includes('https://bee.zendesk.com/hc/en-us/articles/1-Refund-policy') && l.includes('https://intercom.help/bee/en/articles/3-what-payment-methods'));
  assert.ok(!l.includes('https://other.com/pricing') && !l.includes('https://github.com/pricing') && !l.some((x) => /Login|blog/.test(x)), 'other sites, shared sites and unrelated links are left out');
}
// ---- item 7: sitemaps ----
{
  assert.deepEqual(sitemapUrls('User-agent: *\nSitemap: https://bee.ai/sm.xml\nsitemap: https://bee.ai/b.xml'), ['https://bee.ai/sm.xml', 'https://bee.ai/b.xml']);
  const xml = '<urlset><url><loc>https://bee.ai/blog/pricing-news</loc></url><url><loc>https://bee.ai/en/pricing</loc></url><url><loc>https://bee.ai/help</loc></url><url><loc>https://bee.ai/about</loc></url><url><loc>https://evil.com/pricing</loc></url><url><loc>https://bee.ai/legal/terms</loc></url></urlset>';
  assert.deepEqual(sitemapPicks(locs(xml), 'https://bee.ai/'), ['https://bee.ai/en/pricing', 'https://bee.ai/help', 'https://bee.ai/legal/terms']);
}
// ---- item 14: payment logos become quotable lines ----
{
  const html = '<p>Plans</p><img src="/img/visa-logo.svg" alt="Visa"><img src="/i/mastercard.png" alt=""><span aria-label="Pay with Alipay"></span><img src="/i/hero.png" alt="A fox">';
  assert.deepEqual(paymentLogos(html), ['[payment logo] alt: Visa', '[payment logo] file: visa-logo.svg', '[payment logo] file: mastercard.png', '[payment logo] aria-label: Pay with Alipay']);
  assert.match(readable(html).text, /\[payment logo\] alt: Visa/);
}
// ---- refusals, bot walls, technical failures, retries (items 10 and 11) ----
{
  assert.ok(isBotWall({ status: 200, chars: 120, title: 'Just a moment...', text: 'Checking your browser' }));
  assert.ok(!isBotWall({ status: 200, chars: 9000, title: 'Pricing', text: 'Plans' }));
  assert.ok(technicalFailure({ status: 0, error: 'timeout' })); assert.ok(technicalFailure({ status: 503 })); assert.ok(technicalFailure({ status: 200, chars: 0 }));
  for (const r of [{ status: 403, refused: true }, { status: 429, refused: true }, { status: 404 }, { status: 0, robots: true }, { status: 200, refused: true, error: 'bot wall (left alone)' }]) assert.ok(!technicalFailure(r), JSON.stringify(r));
  const now = new Date('2026-12-25T00:00:00Z'); const t = {};
  noteResult(t, 'u', { status: 0, error: 'timeout' }, now); assert.equal(t.u.failures, 1); assert.equal(t.u.next_try, '2026-12-26T00:00:00.000Z');
  noteResult(t, 'u', { status: 502 }, now); assert.equal(t.u.next_try, '2026-12-27T00:00:00.000Z', 'waits longer each time');
  for (let i = 0; i < 4; i++) noteResult(t, 'u', { status: 0, error: 'timeout' }, now);
  assert.equal(t.u.failures, 6); assert.equal(t.u.next_try, null, 'given up after 6'); assert.ok(!retryDue(t.u, now));
  noteResult(t, 'v', { status: 403, refused: true }, now); assert.ok(t.v.refused && !retryDue(t.v, now), 'refusals are never retried');
  noteResult(t, 'u', { status: 200, text: 'ok', chars: 2 }, now); assert.equal(t.u, undefined, 'a success clears it');
  assert.ok(retryDue({ next_try: '2026-12-24T00:00:00Z' }, now));
}
// ---- fetching: robots.txt, bot walls, archived copies (stubbed) ----
{
  const res = (status, body, type = 'text/html') => ({ ok: status >= 200 && status < 300, status, url: 'x', headers: { get: (k) => (k === 'content-type' ? type : null) }, text: async () => body, json: async () => JSON.parse(body) });
  const seen = [];
  const site = {
    'https://bee.ai/robots.txt': res(200, 'User-agent: *\nDisallow: /private\nSitemap: https://bee.ai/sitemap.xml'),
    'https://bee.ai/private/pricing': res(200, '<p>secret</p>'),
    'https://bee.ai/wall': res(200, '<title>Just a moment...</title><p>Checking your browser before accessing</p>'),
    'https://archive.org/robots.txt': res(200, 'User-agent: *\nDisallow: /details/x'),
    'https://web.archive.org/robots.txt': res(200, ''),
    'https://archive.org/wayback/available?url=https%3A%2F%2Fbee.ai%2Fdown': res(200, JSON.stringify({ archived_snapshots: { closest: { available: true, status: '200', timestamp: '20261120101010', url: 'http://web.archive.org/web/20261120101010/https://bee.ai/down' } } }), 'application/json'),
    'https://web.archive.org/web/20261120101010id_/https://bee.ai/down': res(200, '<p>Free plan: 10 images a day</p>'),
  };
  const fetchImpl = async (url, o) => { seen.push([url, o?.headers?.['user-agent']]); return site[url] || res(404, ''); };
  const robots = makeRobots(fetchImpl);
  assert.equal((await fetchPage('https://bee.ai/private/pricing', { fetchImpl, robots })).error, 'robots.txt disallows');
  const w = await fetchPage('https://bee.ai/wall', { fetchImpl, robots });
  assert.ok(w.refused && /bot wall/.test(w.error) && !w.text, 'a bot wall is a refusal');
  const a = await archivedCopy('https://bee.ai/down', { fetchImpl, robots });
  assert.deepEqual(a.archived, { url: 'https://web.archive.org/web/20261120101010/https://bee.ai/down', date: '2026-11-20' });
  assert.match(a.text, /Free plan/);
  assert.equal(await archivedCopy('https://bee.ai/none', { fetchImpl, robots }), null, 'no copy: nothing');
  assert.ok(seen.every(([, ua]) => /CleverFox/.test(ua)), 'always the CleverFox identity');
  // Discovery from the home page: links, help centre, sitemap.
  site['https://bee.ai/sitemap.xml'] = res(200, '<urlset><url><loc>https://bee.ai/en/plans</loc></url><url><loc>https://bee.ai/about</loc></url></urlset>', 'application/xml');
  site['https://help.bee.ai/'] = res(200, '<a href="https://help.bee.ai/articles/9-billing-faq">Billing FAQ</a><a href="https://help.bee.ai/articles/8-shortcuts">Shortcuts</a>');
  const home = { html: '<a href="/pricing">Pricing</a><a href="https://help.bee.ai/">Help</a>', final_url: 'https://bee.ai/' };
  const more = await discoverFor(app(), home, { fetchImpl, robots });
  assert.deepEqual(more, ['https://bee.ai/pricing', 'https://help.bee.ai/', 'https://help.bee.ai/articles/9-billing-faq', 'https://bee.ai/en/plans']);
  assert.deepEqual(await discoverFor(app({ url: 'https://huggingface.co/spaces/a/b', official_urls: [] }), home, { fetchImpl, robots }), [], 'nothing on shared sites');
}
// ---- items 16 and 17: review order by reach; likely junk set aside ----
{
  const appstore = { 'cf:app:a/rated': { apple: { found: true, confirmed: true, ratings: 99999 } }, 'cf:app:a/lookalike': { apple: { found: true, confirmed: false, ever_confirmed: false, seller: 'Clone Corp' } } };
  assert.ok(reach(app({ id: 'cf:app:a/rated' }), { appstore }) > reach(app(), { appstore }));
  assert.ok(reach(app({ access: { free: claim('free_tier', 'https://bee.ai/pricing') } })) > reach(app()), 'a guide fact (free tier) comes first');
  assert.ok(reach(app(), { seed: true }) > reach(app({ id: 'cf:app:a/rated' }), { appstore: { 'cf:app:a/rated': { apple: { confirmed: true, ratings: 1000 } } } }));
  assert.match(junkReason(app({ id: 'cf:app:a/lookalike' }), { appstore }), /look-alike/);
  assert.match(junkReason(app({ name: 'AI Summit 2026' })), /event/);
  assert.match(junkReason(app({ name: 'Campus', publisher: 'State University' })), /university/);
  assert.match(junkReason(app({ name: 'Drill Press Assistant', description: 'Measures holes', discovered_via: { source: 'fdroid' } })), /no AI words/);
  assert.equal(junkReason(app({ name: 'Cantina', description: 'AI app by Cantina: Build AI characters', discovered_via: { source: 'app-store' } })), null);
  assert.equal(junkReason(app({ id: 'cf:host:x', type: 'host' })), null, 'hosts are not judged by app words');
  assert.ok(!pricingPageFound(app())); assert.ok(pricingPageFound(app({ research: { pages: ['https://bee.ai/pricing'] } })));

  const dir = mkdtempSync(join(tmpdir(), 'cf-fm-'));
  mkdirSync(join(dir, 'data', 'seed'), { recursive: true }); mkdirSync(join(dir, 'data', 'imported')); mkdirSync(join(dir, 'data', 'reviews'));
  writeFileSync(join(dir, 'data', 'seed', 'apps.json'), JSON.stringify([app({ id: 'cf:app:s/1' })]));
  writeFileSync(join(dir, 'data', 'imported', 'apps-researched.json'), JSON.stringify([app({ id: 'cf:app:a/plain' }), app({ id: 'cf:app:a/rated' }), app({ id: 'cf:app:a/lookalike' }), app({ id: 'cf:app:a/late', url: 'https://late.ai/', official_urls: ['https://late.ai/'] })]));
  writeFileSync(join(dir, 'data', 'imported', 'appstore.json'), JSON.stringify({ apps: appstore }));
  writeFileSync(join(dir, 'data', 'imported', 'suggested-pages.json'), JSON.stringify({ listings: { 'cf:app:a/plain': [{ url: 'https://bee.ai/our-plans', accepted_at: '2026-12-24T00:00:00Z' }] } }));
  writeFileSync(join(dir, 'data', 'reviews', 'verifications.json'), JSON.stringify({ 'cf:app:a/late': { verification_status: 'candidate', reviewed_at: '2026-12-20' } }));
  const now = new Date('2026-12-25T00:00:00Z'); const junk = [];
  const list = toReview({ root: dir, now, junk });
  assert.deepEqual(list.map((r) => r.id), ['cf:app:s/1', 'cf:app:a/rated', 'cf:app:a/plain'], 'seed first, then by reach; the junk and the lately reviewed are not fetched');
  assert.deepEqual(junk.map((j) => j.id), ['cf:app:a/lookalike']);
  assert.deepEqual(list[2]._suggested, ['https://bee.ai/our-plans']);
  const retries = { 'https://late.ai/pricing': { failures: 1, next_try: '2026-12-24T00:00:00Z' } };
  assert.ok(toReview({ root: dir, now, retries }).some((r) => r.id === 'cf:app:a/late'), 'a page due a retry brings a lately reviewed listing back');
  assert.equal(toReview({ root: dir, now, max: 2 }).length, 2);
}
// ---- item 19: makers' suggested pages ----
{
  const body = '### Listing\n\ncf:app:a/b\n\n### Official pricing or plans page\n\nhttps://www.bee.ai/plans\n';
  assert.deepEqual(parseIssue(body), { listing: 'cf:app:a/b', page: 'https://www.bee.ai/plans' });
  const r = app();
  assert.equal(acceptPage(r, 'https://www.bee.ai/plans'), null);
  assert.equal(acceptPage(r, 'https://help.bee.ai/billing'), null, 'a subdomain of its own site');
  assert.match(acceptPage(r, 'https://bee-ai.com/plans'), /own site/);
  assert.match(acceptPage(r, 'https://github.com/bee/plans'), /shared site/);
  assert.match(acceptPage(r, 'javascript:alert(1)'), /web address/);
  assert.match(acceptPage(r, 'https://1.2.3.4/plans'), /site name/);
  assert.match(acceptPage(app({ url: 'https://huggingface.co/spaces/a/b', official_urls: ['https://huggingface.co/spaces/a/b'] }), 'https://a.com/x'), /no website/);
  assert.match(acceptPage(null, 'https://bee.ai/'), /no such listing/);
  const issues = [
    { number: 1, title: 'Official pricing page: Bee', labels: [{ name: 'official-page' }], body },
    { number: 2, title: 'Official pricing page: Bee', labels: [], body: body.replace('www.bee.ai', 'evil.example') },
    { number: 3, title: 'Something else', labels: [], body },
    { number: 4, title: 'Official pricing page: Bee', labels: [{ name: 'official-page' }], body, pull_request: {} },
  ];
  const out = intake(issues, [r], { listings: { 'cf:app:a/b': [{ url: 'https://bee.ai/old', issue: 0, accepted_at: 'T0' }] } }, 'T1');
  assert.deepEqual(out.listings['cf:app:a/b'].map((x) => x.url), ['https://bee.ai/old', 'https://www.bee.ai/plans'], 'earlier addresses are kept');
  assert.deepEqual(out.rejected.map((x) => x.issue), [2]);
}
// ---- item 20 and 17 on the admin page ----
{
  const recs = [
    app({ id: 'cf:app:a/one', name: 'One AI' }),
    app({ id: 'cf:app:a/two', name: 'Two AI', research: { pages: ['https://bee.ai/pricing'] } }),
    app({ id: 'cf:app:a/three', name: 'Spotify', description: 'Music', discovered_via: { source: 'app-store' } }),
    app({ id: 'cf:app:a/four', name: 'Four AI', verification_status: 'verified', verification_method: 'automated', verified_by_rules: 'App Store data, 2026-12-25' }),
    app({ id: 'cf:app:a/five', name: 'Five AI', url: 'https://huggingface.co/spaces/a/five' }),
  ];
  const v = verification({ catalog: { records: recs } });
  assert.deepEqual(v.needsUrl.map((x) => x.r.id), ['cf:app:a/one'], 'own site, no pricing page found, not junk');
  assert.deepEqual(v.junk.map((x) => x.r.id), ['cf:app:a/three']);
  assert.deepEqual(v.byRules, { 'App Store data': 1 });
  const out = build({ catalog: { records: recs } }, new Date('2026-12-25T00:00:00Z'));
  assert.match(out.html, /id="needs-url-h"/); assert.match(out.html, /id="junk-h"/); assert.match(out.html, /goatcounter/);
  assert.equal(out.json.verification.needs_url[0].id, 'cf:app:a/one');
}
console.log('fetch-more tests passed');
