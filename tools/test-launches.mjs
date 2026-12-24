// Offline tests for tools/launches.mjs (decision 121): free launch sources, with fixtures instead of the network.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { namesIn, visibleText, robotsAllows, modelLists, changelogs, hfMakers, bluesky, techmeme, googleNews, labGithub, launchSignals, makersIn, rssItems, request, RULES } from './launches.mjs';

const now = new Date('2026-12-24T12:00:00Z');
const wait = async () => {};
const res = (status, body, headers = {}) => ({ ok: status >= 200 && status < 300, status, headers: { get: (k) => headers[k.toLowerCase()] ?? null }, text: async () => (typeof body === 'string' ? body : JSON.stringify(body)), json: async () => (typeof body === 'string' ? JSON.parse(body) : body) });
// A fake web: path -> response (or function). robots.txt answers "allow all" unless given.
const web = (routes) => async (url) => {
  const u = String(url);
  for (const [k, v] of Object.entries(routes)) if (u === k || u.startsWith(k)) return typeof v === 'function' ? v(u) : v;
  if (u.endsWith('/robots.txt')) return res(200, 'User-agent: *\nAllow: /');
  throw new Error('unexpected ' + u);
};
const makers = [{ name: 'Acme', aliases: ['Acme', 'AcmeChat'], x: 'acme_ai', hf: ['acme'], github: ['acme-lab'] }, { name: 'Zeta', aliases: ['Zeta Labs'], hf: ['zeta'] }];

// Names from a page: visible text only, the provider's pattern, noise words dropped.
const page = `<html><head><script>var x = "claude-opus-9-9"</script></head><body><a href="/docs/claude-sonnet-8-anchor">x</a>
  <p>Models: claude-opus-5-6, claude-sonnet-5-6 and claude-haiku-5-5. See claude-opus-5-6-system-card.</p></body></html>`;
assert.deepEqual(namesIn(visibleText(page), 'claude-(?:opus|sonnet|haiku)-\\d[a-z0-9-]*'), ['claude-haiku-5-5', 'claude-opus-5-6', 'claude-sonnet-5-6'], 'scripts, links and system-card anchors are not names');
assert.deepEqual(namesIn('Use kimi-k3-quickstart or kimi-k3.1-pro, kimi-k3.', '(?:kimi-k\\d[a-z0-9.-]*)'), ['kimi-k3', 'kimi-k3.1-pro']);
assert.deepEqual(namesIn('id accounts/fireworks/models/glm-5p1 and accounts/fireworks/models/qwen4-235b', 'accounts/fireworks/models/([a-z0-9][a-z0-9.-]*\\d[a-z0-9.-]*)'), ['glm-5p1', 'qwen4-235b'], 'a capture group is the name');
assert.deepEqual(namesIn('Try acme/Acme-9B-Instruct and other/Thing-7B, or acme/docs.', '@makers', makers), ['acme/acme-9b-instruct'], '@makers: models of known makers');
assert.equal(robotsAllows('User-agent: *\nDisallow: /rss/search', '/rss/search?q=x'), false);
assert.equal(robotsAllows('User-agent: *\nDisallow: /*/search', '/rss/search'), false, 'wildcards');
assert.equal(robotsAllows('User-agent: *\nDisallow: /api', '/docs/models'), true);

// request(): 429 waits for Retry-After and tries again.
{
  let n = 0; const waited = [];
  const r = await request('https://x.test/a', { fetchImpl: async () => (++n === 1 ? res(429, '', { 'retry-after': '7' }) : res(200, 'ok')), wait: async (ms) => waited.push(ms) });
  assert.equal(r.status, 200); assert.deepEqual(waited, [7000]);
}

// 1. Model lists: the first read is a baseline, a new name later is a signal; failures keep the last names.
{
  const providers = [{ name: 'Acme API', maker: 'Acme', url: 'https://docs.acme.test/models', pattern: 'acme-\\d[a-z0-9.-]*' }, { name: 'Blocked', url: 'https://blocked.test/models', pattern: 'x-\\d' }, { name: 'Gone', url: 'https://gone.test/m', pattern: 'g-\\d' }];
  let body = '<p>acme-4 and acme-4-mini</p>';
  const f = web({ 'https://docs.acme.test/models': () => res(200, body), 'https://blocked.test/robots.txt': res(200, 'User-agent: *\nDisallow: /'), 'https://gone.test/m': res(503, '') });
  const r1 = await modelLists({ now, fetchImpl: f, providers, makers, wait });
  assert.equal(r1.pages['Acme API'].baseline, true); assert.equal(r1.signals.length, 0, 'baseline: no signals');
  assert.equal(r1.pages.Blocked.status, 'robots.txt disallows it');
  assert.match(r1.pages.Gone.status, /HTTP 503/);
  body = '<p>acme-4, acme-4-mini and acme-5</p>';
  const r2 = await modelLists({ now: new Date('2026-12-25T00:00:00Z'), prev: r1, fetchImpl: f, providers, makers, wait });
  assert.deepEqual(r2.signals.map((s) => [s.name, s.maker]), [['acme-5', 'Acme']]);
  body = '<p>nothing here</p>';
  const r3 = await modelLists({ now: new Date('2026-12-26T00:00:00Z'), prev: r2, fetchImpl: f, providers, makers, wait });
  assert.ok(r3.pages['Acme API'].names.includes('acme-5') && /no model names/.test(r3.pages['Acme API'].status), 'a page without names keeps the last list');
  assert.equal(r3.signals.length, 1, 'earlier signals are kept for 14 days');
}

// 4. Changelogs: a changed page is a signal with names not seen before; sitemaps give new pages.
{
  const long = (extra) => `<main>${'Release notes for the platform. '.repeat(20)}${extra}</main>`;
  let body = long('<p>We added acme-4.</p>'); let sm = '<urlset><url><loc>https://docs.acme.test/news/a</loc></url><url><loc>https://docs.acme.test/about</loc></url></urlset>';
  const f = web({ 'https://docs.acme.test/changelog': () => res(200, body), 'https://docs.acme.test/sitemap.xml': () => res(200, sm) });
  const list = [{ name: 'Acme changelog', maker: 'Acme', provider: 'Acme API', url: 'https://docs.acme.test/changelog' }, { name: 'Acme news', maker: 'Acme', provider: 'Acme API', sitemap: 'https://docs.acme.test/sitemap.xml', match: '/news/' }];
  const providers = [{ name: 'Acme API', pattern: 'acme-\\d[a-z0-9.-]*' }];
  const c1 = await changelogs({ now, fetchImpl: f, pages: list, providers, makers, wait });
  assert.equal(c1.signals.length, 0, 'baseline');
  assert.equal(c1.pages['Acme news'].count, 1, 'only pages matching /news/');
  body = long('<p>We added acme-4 and acme-6-turbo today.</p>'); sm = sm.replace('</urlset>', '<url><loc>https://docs.acme.test/news/acme-7-launch</loc></url></urlset>');
  const c2 = await changelogs({ now: new Date('2026-12-25T00:00:00Z'), prev: c1, fetchImpl: f, pages: list, providers, makers, wait, listNames: { 'Acme API': ['acme-6-turbo'] } });
  const ch = c2.signals.find((s) => s.page === 'Acme changelog');
  assert.ok(ch && c2.pages['Acme changelog'].changed);
  assert.deepEqual(ch.new_names, [], 'names already on the model list are not new');
  const nw = c2.signals.find((s) => s.page === 'Acme news');
  assert.equal(nw.url, 'https://docs.acme.test/news/acme-7-launch'); assert.deepEqual(nw.new_names, ['acme-7']);
  const c3 = await changelogs({ now: new Date('2026-12-26T00:00:00Z'), prev: c2, fetchImpl: f, pages: list, providers, makers, wait });
  assert.equal(c3.pages['Acme changelog'].changed, false, 'unchanged page: no new signal');
  assert.equal(c3.signals.length, 2, 'earlier signals kept');
  const short = await changelogs({ now, fetchImpl: web({ 'https://docs.acme.test/changelog': res(200, '<p>Access denied</p>') }), pages: [list[0]], providers, makers, wait });
  assert.match(short.pages['Acme changelog'].status, /too short/, 'bot walls are not fingerprinted');
}

// 2. Makers' Hugging Face organisations: newest models, in batches, copies and old models skipped, 429 stops early.
{
  const asked = [];
  const f = async (u) => {
    asked.push(u); const org = new URL(u).searchParams.get('author');
    if (org === 'busy') return res(429, '', { 'retry-after': '1' });
    if (org === 'gone') return res(404, '');
    return res(200, [
      { id: `${org}/New-9B`, createdAt: '2026-12-22T00:00:00Z', likes: 5, pipeline_tag: 'text-generation' },
      { id: `${org}/New-9B-FP8`, createdAt: '2026-12-22T00:00:00Z', likes: 1, pipeline_tag: 'text-generation' },
      { id: `${org}/robot-policy`, createdAt: '2026-12-22T00:00:00Z', pipeline_tag: 'robotics' },
      { id: `${org}/Old-1B`, createdAt: '2026-10-01T00:00:00Z', pipeline_tag: 'text-generation' },
    ]);
  };
  const h1 = await hfMakers({ now, fetchImpl: f, orgs: ['acme', 'gone', 'zeta'], batch: 2, wait, token: '' });
  assert.deepEqual(h1.models.map((m) => m.id), ['acme/New-9B'], 'copies, other tasks and old models are skipped');
  assert.equal(h1.cursor, 2); assert.equal(h1.read, 1); assert.ok(h1.failed[0].startsWith('gone'));
  assert.ok(asked[0].includes('sort=createdAt') && asked[0].includes('direction=-1'));
  const h2 = await hfMakers({ now, prev: h1, fetchImpl: f, orgs: ['acme', 'gone', 'zeta'], batch: 2, wait, token: '' });
  assert.deepEqual(h2.models.map((m) => m.id).sort(), ['acme/New-9B', 'zeta/New-9B'], 'the next batch follows; earlier finds kept');
  const h3 = await hfMakers({ now, prev: { cursor: 1 }, fetchImpl: f, orgs: ['acme', 'busy', 'busy', 'busy', 'zeta'], batch: 5, wait, token: '' }).catch((e) => e);
  assert.ok(h3 instanceof Error && /rate limited/.test(h3.message), 'nothing read and rate limited: throws, so the last data is kept');
  const h5 = await hfMakers({ now, fetchImpl: async (u) => res(200, [{ id: `${new URL(u).searchParams.get('author')}/Small-1B`, createdAt: '2026-12-22T00:00:00Z', likes: 1, pipeline_tag: 'text-generation' }, { id: `${new URL(u).searchParams.get('author')}/Model-uncensored`, createdAt: '2026-12-22T00:00:00Z', likes: 90, pipeline_tag: 'text-generation' }]), orgs: [{ org: 'acme', core: true }, { org: 'someone' }], batch: 2, wait, token: '' });
  assert.deepEqual(h5.models.map((m) => m.id), ['acme/Small-1B'], 'other organisations need 5 likes; uncensored re-uploads never count');
  const h4 = await hfMakers({ now, fetchImpl: f, orgs: ['acme', 'busy', 'busy', 'busy', 'zeta'], batch: 5, wait, token: '' });
  assert.equal(h4.stopped_early, true); assert.equal(h4.cursor, 3, 'stopped at the third 429 in a row; resumes there');
}

// 3. Bluesky: links and counts only; maker domain handles trusted, *.bsky.social needs 25 likes; reposts skipped.
{
  const post = (rkey, text, likes, uri, at = '2026-12-23T10:00:00Z') => ({ post: { uri: `at://did:plc:x/app.bsky.feed.post/${rkey}`, author: { handle: 'hf.co' }, likeCount: likes, repostCount: 2, quoteCount: 0, record: { text, createdAt: at, facets: uri ? [{ features: [{ $type: 'app.bsky.richtext.facet#link', uri }] }] : [] } } });
  const f = async (u) => {
    const actor = new URL(u).searchParams.get('actor');
    if (actor === 'hf.co') return res(200, { feed: [post('a1', 'Introducing Acme 9B', 3, 'https://huggingface.co/acme/Acme-9B'), post('a2', 'no link here', 50), post('a3', 'old', 99, 'https://acme.test', '2026-10-01T00:00:00Z'), { ...post('a4', 'repost', 500, 'https://huggingface.co/zeta/Z-1'), reason: { $type: 'repost' } }] });
    if (actor === 'fan.bsky.social') return res(200, { feed: [{ post: { ...post('b1', 'cool model', 3, 'https://huggingface.co/zeta/Zeta-2').post, author: { handle: 'fan.bsky.social' } } }] });
    return res(400, { error: 'InvalidRequest', message: 'Profile not found' });
  };
  const b = await bluesky({ now, fetchImpl: f, accounts: [{ handle: 'hf.co', name: 'Hugging Face', kind: 'maker' }, { handle: 'fan.bsky.social', name: 'Fan', kind: 'maker' }, { handle: 'nobody.example', name: 'Nobody', kind: 'person' }], wait });
  assert.deepEqual(b.posts.map((p) => p.url).sort(), ['https://bsky.app/profile/fan.bsky.social/post/b1', 'https://bsky.app/profile/hf.co/post/a1']);
  const a1 = b.posts.find((p) => p.url.endsWith('a1'));
  assert.equal(a1.trusted, true); assert.equal(a1.launch, true); assert.ok(!('text' in a1), 'post text is never stored');
  assert.equal(b.posts.find((p) => p.url.endsWith('b1')).trusted, false, 'a *.bsky.social handle is not trusted as a maker');
  assert.deepEqual(b.hf_models, ['acme/Acme-9B'], 'untrusted posts under 25 likes are not imported');
  assert.match(b.diag['nobody.example'], /Profile not found/);
  await assert.rejects(bluesky({ now, fetchImpl: async () => res(500, ''), accounts: [{ handle: 'hf.co', kind: 'maker' }], wait }), /no Bluesky account/);
}

// 5. Techmeme and 6. Google News: AI stories matched to makers; robots.txt decides for Google News.
{
  const feed = `<rss><channel>
    <item><title>Acme launches AcmeChat 5, an open-weight model (Jane Doe/Example News)</title><link>https://www.techmeme.com/261223/p1</link><pubDate>Tue, 23 Dec 2026 10:00:00 GMT</pubDate></item>
    <item><title>Phone maker posts record quarter</title><link>https://www.techmeme.com/261223/p2</link><pubDate>Tue, 23 Dec 2026 11:00:00 GMT</pubDate></item>
    <item><title>Some AI startup raises money</title><link>https://www.techmeme.com/261223/p3</link><pubDate>Tue, 23 Dec 2026 12:00:00 GMT</pubDate></item>
  </channel></rss>`;
  assert.equal(rssItems(feed).length, 3);
  const t = await techmeme({ now, fetchImpl: web({ 'https://www.techmeme.com/feed.xml': res(200, feed) }), makers, wait });
  assert.deepEqual(t.items.map((i) => i.url), ['https://www.techmeme.com/261223/p3', 'https://www.techmeme.com/261223/p1'], 'AI stories only');
  assert.deepEqual(t.items[1].makers, ['Acme']); assert.equal(t.items[1].launch, true);
  assert.deepEqual(makersIn('Zeta Labs unveils model', makers), ['Zeta']); assert.deepEqual(makersIn('Acmes and others', makers), [], 'whole words only');
  RULES.googleNews = false; { const off = await googleNews({ now, fetchImpl: async () => { throw new Error('must not be read'); }, makers, wait }); assert.match(off.skipped, /terms/, 'Google News is off by default'); }
  RULES.googleNews = true;
  await assert.rejects(googleNews({ now, fetchImpl: async () => { throw new Error('offline'); }, makers, wait }), /robots\.txt could not be reached/, 'no robots.txt answer: not read');
  const blocked = await googleNews({ now, fetchImpl: web({ 'https://news.google.com/robots.txt': res(200, 'User-agent: *\nDisallow: /rss/search') }), makers, wait });
  assert.equal(blocked.allowed, false); assert.match(blocked.skipped, /robots\.txt/);
  const gfeed = `<rss><channel><item><title>Acme releases open-weight model - Example News</title><link>https://news.google.com/rss/articles/abc</link><pubDate>Tue, 23 Dec 2026 10:00:00 GMT</pubDate><source url="https://example.test">Example News</source></item>
    <item><title>Unrelated AI story - Paper</title><link>https://news.google.com/rss/articles/def</link><pubDate>Tue, 23 Dec 2026 10:00:00 GMT</pubDate></item></channel></rss>`;
  const g = await googleNews({ now, fetchImpl: web({ 'https://news.google.com/rss/search': res(200, gfeed) }), makers, queries: ['q1', 'q2'], wait });
  assert.equal(g.items.length, 1, 'only stories naming a known maker, once across queries'); assert.equal(g.items[0].source, 'Example News');
}

// 7. Labs' GitHub: new repositories and recent releases of busy repositories.
{
  const f = web({
    'https://api.github.com/users/acme-lab/repos?sort=created': res(200, [{ full_name: 'acme-lab/Acme-9', html_url: 'https://github.com/acme-lab/Acme-9', created_at: '2026-12-20T00:00:00Z', stargazers_count: 900 }, { full_name: 'acme-lab/fork', fork: true, created_at: '2026-12-20T00:00:00Z' }, { full_name: 'acme-lab/old', created_at: '2025-01-01T00:00:00Z' }]),
    'https://api.github.com/users/acme-lab/repos?sort=pushed': res(200, [{ full_name: 'acme-lab/acme-cli', pushed_at: '2026-12-23T00:00:00Z', stargazers_count: 5000 }, { full_name: 'acme-lab/tiny', pushed_at: '2026-12-23T00:00:00Z', stargazers_count: 3 }]),
    'https://api.github.com/repos/acme-lab/acme-cli/releases': res(200, [{ tag_name: 'v2.0', name: 'Acme CLI 2', html_url: 'https://github.com/acme-lab/acme-cli/releases/tag/v2.0', published_at: '2026-12-22T00:00:00Z' }]),
    'https://api.github.com/users/ghost-org/': res(404, {}),
  });
  const g = await labGithub({ now, fetchImpl: f, makers: [{ name: 'Acme', github: ['acme-lab', 'ghost-org'] }], token: '', wait });
  assert.deepEqual(g.new_repos.map((r) => r.full_name), ['acme-lab/Acme-9']);
  assert.deepEqual(g.releases.map((r) => r.tag), ['v2.0']);
  assert.equal(g.diag['ghost-org'], 'not found on GitHub');
}

// Launch signals: every free source in one list, merged by launch, newest first, old ones dropped.
{
  const disc = {
    model_lists: { signals: [{ provider: 'Acme API', maker: 'Acme', name: 'acme-9b', url: 'https://docs.acme.test', found_at: '2026-12-24T00:00:00Z' }] },
    hf_makers: { models: [{ id: 'acme/Acme-9B', org: 'acme', created_at: '2026-12-22T00:00:00Z' }] },
    changelogs: { signals: [{ page: 'Acme changelog', maker: 'Acme', url: 'https://docs.acme.test/changelog', new_names: [], found_at: '2026-12-23T00:00:00Z' }] },
    bluesky: { posts: [{ url: 'https://bsky.app/profile/hf.co/post/1', author: 'hf.co', name: 'Hugging Face', kind: 'maker', trusted: true, likes: 1, launch: true, links: { models: ['acme/Acme-9B'] }, created_at: '2026-12-23T00:00:00Z' }] },
    lab_github: { new_repos: [{ full_name: 'acme-lab/Acme-9', url: 'https://github.com/acme-lab/Acme-9', created_at: '2026-12-20T00:00:00Z', maker: 'Acme', org: 'acme-lab' }], releases: [] },
    techmeme: { items: [{ title: 'Acme launches X', url: 'https://www.techmeme.com/1', published_at: '2026-12-23T00:00:00Z', makers: ['Acme'], launch: true }, { title: 'Acme earnings', url: 'https://www.techmeme.com/2', published_at: '2026-12-23T00:00:00Z', makers: ['Acme'], launch: false }] },
    openrouter: { models: [{ id: 'acme/acme-9b', owner: 'acme', name: 'Acme 9B', url: 'https://openrouter.ai/acme/acme-9b', created: '2026-12-21T00:00:00Z' }] },
  };
  const prev = [{ key: 'url:https://old.test', source: 'techmeme', url: 'https://old.test', at: '2026-11-01T00:00:00Z' }];
  const s = launchSignals(disc, prev, now, makers);
  const hf = s.find((x) => x.key === 'hf:acme/acme-9b');
  assert.deepEqual(hf.sources.sort(), ['bluesky', 'hf-maker'], 'the same Hugging Face model from two sources is one launch');
  assert.equal(hf.at, '2026-12-22T00:00:00.000Z', 'the earliest time is kept');
  const merged = s.find((x) => x.key === 'acme:acme9b');
  assert.deepEqual(merged.sources.sort(), ['model-list', 'openrouter'], 'the same maker and name from two sources is one launch');
  assert.ok(s.some((x) => x.source === 'changelog' && !x.name), 'a changed page without names is still a signal');
  assert.ok(s.some((x) => x.source === 'techmeme' && x.title === 'Acme launches X') && !s.some((x) => x.title === 'Acme earnings'), 'news counts only with launch words');
  assert.ok(!s.some((x) => x.url === 'https://old.test'), 'signals older than 14 days are dropped');
  assert.ok(s.every((x, i) => !i || s[i - 1].at >= x.at), 'newest first');
}

// The data files are valid and complete.
{
  const read = (f) => JSON.parse(readFileSync(new URL(`../data/${f}`, import.meta.url), 'utf8'));
  const ml = read('model-lists.json').providers; const cl = read('changelogs.json').pages; const mk = read('launch-makers.json').makers;
  const bs = read('bluesky-accounts.json').accounts; const orgs = read('hf-makers.json').orgs;
  assert.ok(ml.length >= 10 && ml.every((p) => p.name && /^https:\/\//.test(p.url) && p.pattern));
  for (const p of ml) if (p.pattern !== '@makers') new RegExp(p.pattern, 'gi');
  assert.ok(!ml.some((p) => /openrouter/i.test(p.url)), 'OpenRouter is read by discover.mjs, not twice');
  assert.ok(cl.every((c) => c.name && (c.url || c.sitemap) && (!c.provider || ml.some((p) => p.name === c.provider))), 'every changelog names a known provider');
  assert.ok(mk.every((m) => m.name && Array.isArray(m.aliases) && (!m.x || /^\w{1,15}$/.test(m.x))));
  assert.ok(bs.every((a) => a.handle && ['maker', 'person'].includes(a.kind)));
  assert.ok(orgs.length >= 250 && orgs.length <= 320, `about 300 maker organisations (${orgs.length})`);
  assert.equal(new Set(orgs.map((o) => o.org.toLowerCase())).size, orgs.length, 'no duplicates');
  assert.ok(RULES.hfBatch * 3 >= orgs.length / 2, 'every organisation is read at least every second day');
}
console.log('Free launch source tests passed.');
