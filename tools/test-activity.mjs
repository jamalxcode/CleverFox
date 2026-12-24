// Offline test of the admin page (tools/activity.mjs): order, day headings, folding, "seen" marks, no X post text,
// noindex, the __BUILD__ placeholder, GoatCounter, statuses, missing or malformed inputs, and the entry cap.
import assert from 'node:assert/strict';
import { build, collect, timeline, sourceRows, RULES } from './activity.mjs';

const now = new Date('2026-12-14T12:00:00Z');
const rec = (id, extra = {}) => ({ id, type: id.split(':')[1], name: id.split('/').pop(), publisher: 'Pub', first_seen_at: '2026-12-01T00:00:00Z', ...extra });
const inp = {
  health: {
    rows: { X: { count: 3, at: '2026-12-14T09:00:00Z', every: 'scan' }, YouTube: { count: 2, at: '2026-12-14T10:00:00Z', every: 'scan' }, "Makers' news feeds": { count: 2, at: '2026-12-14T10:00:00Z', every: 'scan' },
      'Product Hunt': { count: 0, at: null, every: 'scan', skipped: 'no PRODUCT_HUNT_TOKEN' }, GitHub: { count: 0, at: null, every: 'scan' }, OpenRouter: { count: 1, at: '2026-12-14T10:00:00Z', every: 'scan' }, 'Quarantined records': { count: 1, at: '2026-12-14T10:00:00Z', bad: true } },
    flagged: { X: [], YouTube: [], "Makers' news feeds": [], 'Product Hunt': ['skipped: no PRODUCT_HUNT_TOKEN'], GitHub: ['never refreshed'], OpenRouter: [], 'Quarantined records': ['1 record(s) left out by validation'] },
  },
  announceFeeds: { feeds: [{ name: 'Maker A', feed: 'https://a.example/rss.xml' }, { name: 'Maker B', feed: 'https://b.example/rss.xml' }] },
  ytChannels: { channels: [{ handle: '@chan', name: 'Chan' }, { handle: '@gone', name: 'Gone' }] },
  disc: {
    maker_feeds: { checked_at: '2026-12-14T10:00:00Z', diag: { 'Maker A': { items: 10, recent: 2 }, 'Maker B': 'failed: fetch failed' },
      posts: [{ source: 'Maker A', title: 'Big launch', url: 'https://a.example/launch', published_at: '2026-12-13T08:30:00Z' }] },
    youtube: { checked_at: '2026-12-14T10:00:00Z', skipped: ['@gone'], feeds: { '@chan': { via: 'rss', entries: 15, recent: 3, newest: '2026-12-12T00:00:00Z' } },
      videos: [{ title: 'Launch video', url: 'https://www.youtube.com/watch?v=abc', channel: 'Chan', published_at: '2026-12-14T11:00:00Z' }], search: [] },
    hf_papers: { checked_at: '2026-12-14T10:15:00Z', papers: [{ id: '2612.1', title: 'A paper', url: 'https://huggingface.co/papers/2612.1', upvotes: 9 }] },
    github: { checked_at: '2026-12-14T10:00:00Z', new_repos: Array.from({ length: 12 }, (_, i) => ({ full_name: `o/r${i}`, url: `https://github.com/o/r${i}`, created_at: `2026-12-10T${String(10 + i).padStart(2, '0')}:00:00Z`, stars: i })), releases: [] },
    huggingface: { checked_at: '2026-12-14T10:00:00Z', models: [{ id: 'Org/Model-1', created_at: '2026-11-01T00:00:00Z', likes: 3 }], datasets: [] }, // too old: left out
  },
  x: {
    announcements: [{ kind: 'hub', url: 'https://x.com/i/status/1', author: '1418874880909586443', created_at: '2026-12-13T09:00:00Z', likes: 5, reposts: 1, text: 'SECRET POST TEXT ONE', links: { models: ['Org/Model-A'] } }],
    buzz: { 'cf:model:org/model-a': { observed_at: '2026-12-14T09:00:00Z', top: { all: [{ url: 'https://x.com/someone/status/2', author: 'someone', likes: 7, reposts: 2, created_at: '2026-12-12T10:00:00Z', tone: 'positive', text: 'SECRET POST TEXT TWO' }] } } },
  },
  catalog: { records: [
    rec('cf:model:org/model-a', { distributions: [{ source: 'huggingface', native_id: 'Org/Model-A' }], discovered_via: { source: 'x' }, import_source: 'huggingface' }),
    ...Array.from({ length: 10 }, (_, i) => rec(`cf:app:pub/app-${i}`, { first_seen_at: '2026-12-13T00:00:00Z', discovered_via: { source: 'app-store' } })),
  ] },
  appSources: { sources: { charts: { checked_at: '2026-12-14T10:00:00Z', count: 5 }, fdroid: { checked_at: '2026-12-14T10:00:00Z', error: 'HTTP 500' } } },
  mirrors: { checked_at: '2026-12-14T10:00:00Z', source: { site: 'https://openface.co/' }, models: { 'cf:model:org/model-a': { repo_id: 'Org/Model-A', verified_at: '2026-12-14T06:00:00Z', check: { ok: true } } } },
};

const out = build(inp, now);
const { html, json, tl, rows } = out;

// Never X post text, in the page or the JSON; numeric author ids never shown as handles.
for (const s of [html, JSON.stringify(json)]) { assert.ok(!s.includes('SECRET POST TEXT')); assert.ok(!s.includes('@1418874880909586443')); }
assert.match(html, /Post by @someone/);
assert.match(html, /Announcement on X/);
// Page basics.
assert.match(html, /<meta name="robots" content="noindex, nofollow">/);
assert.match(html, /\.\.\/style\.css\?v=__BUILD__/);
assert.match(html, /salacompany\.goatcounter\.com\/count/);
assert.match(html, /gc\.zgo\.at\/count\.js/);
assert.match(html, /id="adm-chips"[^>]*hidden/); // chips hidden without JS

// Days: newest first, Today / Yesterday headings, nothing older than the window.
const labels = tl.days.map((d) => d.label);
assert.equal(labels[0], 'Today · Monday, 14 December 2026');
assert.equal(labels[1], 'Yesterday · Sunday, 13 December 2026');
assert.equal(labels[2], 'Saturday, 12 December 2026');
const dayKeys = tl.days.map((d) => d.day);
assert.deepEqual(dayKeys, [...dayKeys].sort().reverse());
assert.ok(!JSON.stringify(json).includes('Org/Model-1'), 'items older than the window are left out');
assert.ok(html.indexOf('Today · Monday') < html.indexOf('Yesterday · Sunday'));
// Within a day, newest first.
const today = tl.days[0].entries.map((e) => e.at.toISOString());
assert.deepEqual(today, [...today].sort().reverse());
// Folding: 12 GitHub repos on 10 Dec become one entry naming 8 "and 4 more"; 10 new listings on 13 Dec fold too.
const d10 = tl.days.find((d) => d.day === '2026-12-10');
assert.equal(d10.entries.length, 1); assert.ok(d10.entries[0].folded); assert.equal(d10.entries[0].items.length, RULES.foldAfter); assert.equal(d10.entries[0].more, 4); assert.equal(d10.count, 12);
assert.match(html, /and 4 more/);
const fold13 = tl.days.find((d) => d.day === '2026-12-13').entries.find((e) => e.kind === 'listing');
assert.ok(fold13.folded); assert.equal(fold13.count, 10); assert.deepEqual(fold13.by, [['App Store searches', 10]]);
assert.match(html, /href="\.\.\/l\/app\/pub\/app-0\/"/);
// Seen: the paper has no date of its own, so it sits at collection time and is marked; date-only values show no time.
const paper = tl.days[0].entries.find((e) => e.title === 'A paper');
assert.ok(paper.seen); assert.equal(paper.at.toISOString(), '2026-12-14T10:15:00.000Z');
assert.match(html, /A paper<\/a>[^<]*<span class="muted">[^<]*<\/span> <span class="ev-seen"/);
const listingA = tl.days.find((d) => d.day === '2026-12-01').entries.find((e) => e.kind === 'listing');
assert.ok(listingA.dateOnly && !listingA.seen);
assert.match(html, /found by X/);
// Mirror labelled as checked against the maker's files; X post matched to its listing.
assert.match(html, /OpenFace mirror: model-a/); assert.match(html, /checked against the maker&#39;s files/);
const xAnn = collect(inp, now).find((i) => i.url === 'https://x.com/i/status/1');
assert.deepEqual(xAnn.listings.map((l) => l.path), ['l/model/org/model-a/']);
// Counts per kind for the chips.
assert.equal(tl.counts.github, 12); assert.equal(tl.counts.x, 2);
assert.match(html, /data-kind="github" aria-pressed="false">.*GitHub <span class="cnt">12<\/span>/);

// Statuses.
const st = Object.fromEntries(rows.map((r) => [r.name, r.status]));
assert.equal(st.X, 'ok'); assert.equal(st['Product Hunt'], 'skipped'); assert.equal(st.GitHub, 'failed'); assert.equal(st['Quarantined records'], 'look');
assert.equal(st['Maker A'], 'ok'); assert.equal(st['Maker B'], 'failed');
assert.equal(st['Chan (@chan)'], 'ok'); assert.equal(st['Gone (@gone)'], 'skipped');
assert.equal(st['App Store top charts'], 'ok'); assert.equal(st['F-Droid'], 'failed'); assert.equal(st['Wikidata chatbots'], 'look');
assert.equal(st['Access re-check'], 'failed'); assert.equal(st.Benchmarks, 'failed');
// Sub-rows follow their parent.
const names = rows.map((r) => r.name);
assert.equal(names.indexOf('Maker A'), names.indexOf("Makers' news feeds") + 1);
assert.equal(names.indexOf('Chan (@chan)'), names.indexOf('YouTube') + 1);
assert.equal(json.summary.failed, rows.filter((r) => r.status === 'failed').length);
assert.match(html, /⚠️ \d+ failed · \d+ need/);

// Missing and malformed inputs never throw.
for (const bad of [{}, { disc: 'nonsense', x: { announcements: 'x', buzz: [1, 2] }, catalog: { records: [null, 5, { id: 7 }] }, health: { rows: 3 } },
  { disc: { github: { new_repos: [null, { created_at: 'not a date' }] }, youtube: { videos: [{ url: 'javascript:alert(1)', published_at: '2026-12-14T00:00:00Z' }] } } }]) {
  const o = build(bad, now);
  assert.ok(o.html.includes('noindex')); assert.ok(!o.html.includes('javascript:alert'));
}
assert.doesNotThrow(() => sourceRows(undefined, now));

// Cap: never more than RULES.maxEntries entries, newest kept.
// 2,000 items, 8 per kind per day (so none fold): the oldest are cut.
const capped = timeline(Array.from({ length: 2000 }, (_, i) => ({ kind: ['x', 'youtube', 'news', 'github', 'launch', 'torrent', 'huggingface', 'listing', 'researched'][i % 9], at: new Date(+now - Math.floor(i / 72) * 86400000 - (i % 72) * 60000), title: `t${i}`, meta: [], listings: [], url: '' })), now);
assert.equal(capped.entries, RULES.maxEntries); assert.ok(capped.truncated > 0);
assert.equal(capped.days[0].day, '2026-12-14');

console.log('activity: all tests passed');

// Decision 121: free launch sources get sub-rows (pages, accounts) and their launches show in the timeline; a paused X
// is shown as paused, not failed.
{
  const now = new Date('2026-12-24T12:00:00Z');
  const disc = {
    model_lists: { checked_at: '2026-12-24T10:00:00Z', pages: { Anthropic: { url: 'https://platform.claude.com/docs/en/models/overview', status: 'ok', count: 4, names: ['a'], new_names: ['claude-x-1'], checked_at: '2026-12-24T10:00:00Z' }, OpenAI: { url: 'https://developers.openai.com/x', status: 'HTTP 403', tried_at: '2026-12-24T10:00:00Z' } } },
    bluesky: { checked_at: '2026-12-24T10:00:00Z', diag: { 'hf.co': { items: 30, recent: 5, kept: 2 }, 'nobody.test': 'HTTP 400: Profile not found' } },
    launch_signals: [{ key: 'hf:acme/acme-9b', source: 'hf-maker', sources: ['hf-maker', 'bluesky'], maker: 'Acme', name: 'Acme-9B', hf_id: 'acme/Acme-9B', url: 'https://huggingface.co/acme/Acme-9B', at: '2026-12-23T08:00:00Z' }],
  };
  const health = { rows: { X: { count: 3, at: '2026-12-19T00:00:00Z', note: '' }, 'API model lists': { count: 1, at: '2026-12-24T10:00:00Z' }, Bluesky: { count: 2 } }, flagged: { X: ['paused: X paused: its credits are used up (HTTP 402)'], 'API model lists': [], Bluesky: [] } };
  const rows = sourceRows({ disc, health }, now);
  assert.equal(rows.find((r) => r.name === 'X').status, 'skipped', 'paused X is not a failure');
  assert.match(rows.find((r) => r.name === 'X').reason, /^X paused/);
  const ant = rows.find((r) => r.name === 'Anthropic' && r.parent === 'API model lists');
  assert.ok(ant && ant.status === 'ok' && /claude-x-1/.test(ant.reason));
  assert.equal(rows.find((r) => r.name === 'OpenAI' && r.parent === 'API model lists').status, 'failed');
  assert.equal(rows.find((r) => r.name === 'nobody.test' && r.parent === 'Bluesky').status, 'failed');
  const items = collect({ disc }, now).filter((i) => i.key.startsWith('sig:'));
  assert.equal(items.length, 1); assert.equal(items[0].title, 'Acme: Acme-9B'); assert.match(items[0].meta[0], /hf-maker, bluesky/);
  console.log('activity: free launch sources tests passed');
}
