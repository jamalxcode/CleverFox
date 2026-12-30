// Offline test of the status page's "Needs you" list (tools/health.mjs).
import assert from 'node:assert/strict';
import { needsYou, statusPage } from './health.mjs';

const titles = (l) => l.map((n) => n.title);
// Missing keys: from the workflow's true/false flags, or else the source's own "skipped" note.
let l = needsYou({ env: { HAS_REPLICATE_API_TOKEN: 'false', HAS_YOUTUBE_API_KEY: 'true', HAS_PRODUCT_HUNT_TOKEN: 'true', HAS_X_BEARER_TOKEN: 'true' } });
assert.deepEqual(titles(l), ['Add the Replicate token']);
assert.match(l[0].todo, /REPLICATE_API_TOKEN/);
l = needsYou({ disc: { replicate: { skipped: 'no REPLICATE_API_TOKEN' }, youtube: { skipped: [] } } });
assert.deepEqual(titles(l), ['Add the Replicate token']);
// Never a secret value: only names appear.
assert.ok(!JSON.stringify(needsYou({ env: { HAS_REPLICATE_API_TOKEN: 'false', REPLICATE_API_TOKEN: 'r8_secret' } })).includes('r8_secret'));
// Data-driven items.
l = needsYou({
  site: 'https://jamalxcode.github.io/CleverFox/',
  records: [{ type: 'app', name: 'A', verification_status: 'candidate' }, { type: 'app', name: 'B', verification_status: 'verified' },
    { type: 'app', name: 'C', verification_status: 'verified', access_check: { facts: [{ status: 'not_found' }], broken: [] } }],
  quarantine: { records: [{ id: 'cf:app:x/y' }] },
  research: { apps: { 'apple:1': { skipped: 'no website' }, 'apple:2': { skipped: 'already listed (same website)' }, 'apple:3': { record: {} } } },
  disc: { app_store: { apps: [{ id: '1', name: 'Some App' }] } },
  branches: ['main', 'data', 'pages-cache', 'old-work'],
  env: { HAS_AA_API_KEY: 'false', X_POST_ENABLED: '', HAS_X_POST_KEYS: 'true' },
  hand: [{ title: 'Hand item', todo: 'Do it' }, { title: 'Done item', done: true }],
});
assert.deepEqual(titles(l), ['Point cleverfox.sala.company at the site', 'Check 1 apps and hosts at their official pages', 'Re-check 1 listings whose pages no longer show a listed fact', 'Look at 1 records left out by validation', 'Research 1 queued apps by hand', 'Delete 1 old branch', 'Add an Artificial Analysis key', 'Turn on the weekly X post', 'Hand item']);
assert.equal(l.find((n) => n.title.startsWith('Research')).items, 'Some App (no website)');
assert.match(l.find((n) => n.title.startsWith('Turn on')).todo, /^Set the repository variable X_POST_ENABLED/);
assert.deepEqual(l.filter((n) => n.optional).map((n) => n.title.split(' ')[0]), ['Research', 'Add', 'Turn']);
// X refusing the token: a "Fix X access" item, but not once a later scan worked.
l = needsYou({ xState: { last_scan: '2026-11-18T13:44:00Z', last_error: { at: '2026-11-19T04:03:00Z', status: 401, message: 'X rejected the request (401: Unauthorized)' } } });
assert.deepEqual(titles(l), ['Fix X access']); assert.match(l[0].todo, /X_BEARER_TOKEN/);
assert.match(needsYou({ xState: { last_error: { at: '2026-11-19T04:03:00Z', status: 402, message: 'X rejected the request (402: CreditsDepleted)' } } })[0].todo, /credits/);
assert.deepEqual(needsYou({ xState: { last_scan: '2026-11-19T05:00:00Z', last_error: { at: '2026-11-19T04:03:00Z', status: 401, message: 'x' } } }), []);
l = needsYou({ xState: { last_error: { at: '2026-11-19T04:16:00Z', status: 403, message: 'X rejected the request (403: Forbidden: Your monthly spend cap has been reached.)' } } });
assert.match(l[0].todo, /spend cap/); assert.match(l[0].why, /\(403: Forbidden: Your monthly spend cap has been reached\.\), so/);
// Nothing set up wrong: an empty list and a calm page.
assert.deepEqual(needsYou({ site: 'https://cleverfox.sala.company/' }), []);
const html = statusPage({ at: new Date().toISOString(), rows: {}, flagged: {}, problems: 0 }, [], new Date(), l);
assert.match(html, /Needs you/); assert.match(html, /1 thing\(s\)|8 thing\(s\)|6 thing\(s\)/);
console.log('health tests passed');

// Decision 121: X paused by its budget or by credits (402) is a calm state, not a failure, and the page says so.
{
  const { measure, report, xPaused, flags } = await import('./health.mjs');
  const now = new Date('2026-12-24T12:00:00Z');
  const st = { reads: 705, day_reads: 0, day_share: 161, last_scan: '2026-12-19T00:13:50Z', last_error: { at: '2026-12-24T12:18:57Z', status: 402, message: 'X rejected the request (402: Payment Required: credits depleted)' }, paused: { reason: 'credits', since: '2026-12-20T00:00:00Z', retry_at: '2026-12-25T12:00:00Z' } };
  assert.match(xPaused(st, now), /^X paused: its credits are used up \(HTTP 402\) since 20 December; tried again once a day/);
  assert.match(xPaused({ paused: { reason: 'budget', until: '2027-01-01T00:00:00Z' } }, now), /^X paused until 1 January: this month's read budget is used/);
  assert.equal(xPaused({}, now), null);
  const rows = measure({ xState: st, disc: { launch_signals: [{ at: new Date(Date.now() - 86400000).toISOString() }, { at: new Date(Date.now() - 23 * 86400000).toISOString() }], model_lists: { checked_at: now.toISOString(), pages: { A: { status: 'ok' }, B: { status: 'HTTP 403' } }, signals: [] } } });
  assert.deepEqual(flags(now, rows.X, [], 'X'), [`paused: ${rows.X.paused}`]);
  assert.match(rows.X.note, /launches meanwhile from free sources: 1 this week/);
  assert.equal(rows['API model lists'].count, 1); assert.match(rows['API model lists'].note, /not read: B \(HTTP 403\)/);
  const rep = report({ now, rows: { X: rows.X }, history: [] });
  assert.equal(rep.problems, 0, 'a paused X is not a problem');
  const page = statusPage(rep, [], now, []);
  assert.match(page, /⏸️ X paused: its credits are used up/); assert.match(page, /New launches still come in from the free sources \(1 this week\)/);
  const n = needsYou({ xState: st });
  assert.equal(n[0].title, 'X is paused: its credits are used up'); assert.equal(n[0].optional, true, 'optional: free sources cover launches');
  console.log('X paused health tests passed');
}
