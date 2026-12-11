// Offline tests for tools/torrents.mjs (decision 99).
import assert from 'node:assert/strict';
import { magnetsIn, merge, run } from './torrents.mjs';

const H = '5f96d43576e3d386c9ba65b883210a393b68210e';
const page = "You can download the weights using a torrent client and this magnet link:\n```\nmagnet:?xt=urn:btih:" + H + "&tr=https%3A%2F%2Facademictorrents.com%2Fannounce.php&dn=grok-1\n```\n(again: magnet:?xt=urn:btih:" + H.toUpperCase() + ")";
const m = magnetsIn(page);
assert.equal(m.length, 1, 'one magnet per info hash'); assert.equal(m[0].btih, H); assert.equal(m[0].name, 'grok-1');
assert.ok(m[0].magnet.startsWith('magnet:?xt=urn:btih:') && !m[0].magnet.includes('`'), 'stops before the code fence');
assert.deepEqual(magnetsIn('magnet:?xt=urn:btih:nothex'), [], 'a bad hash is not a magnet');
// First seen stays; a new hash is dated now.
assert.deepEqual(merge([{ btih: H, first_seen: '2026-01-01' }], [{ btih: H }, { btih: 'b'.repeat(40) }], '2026-12-11').map((t) => t.first_seen), ['2026-01-01', '2026-12-11']);
// A failed page keeps the last magnets.
const watch = [{ model: 'cf:model:xai/grok-1', maker: 'xAI', url: 'https://example.org/readme', page: 'https://github.com/xai-org/grok-1' }];
const ok = await run({ watch, fetchImpl: async () => new Response(page), now: '2026-12-11T00:00:00Z' });
assert.equal(ok.models['cf:model:xai/grok-1'][0].page, 'https://github.com/xai-org/grok-1'); assert.equal(ok.pages['https://example.org/readme'].ok, true);
const bad = await run({ watch, prev: ok, fetchImpl: async () => new Response('gone', { status: 404 }), now: '2026-12-12T00:00:00Z' });
assert.equal(bad.models['cf:model:xai/grok-1'].length, 1, 'kept'); assert.equal(bad.pages['https://example.org/readme'].ok, false);
console.log('Official torrents tests passed.');
