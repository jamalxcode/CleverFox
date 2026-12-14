// Offline tests for tools/nostrface.mjs (decision 109).
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { manifest, idMatches, eligible, run, listingsByHf } from './nostrface.mjs';

const sign = (e) => ({ ...e, id: createHash('sha256').update(JSON.stringify([0, e.pubkey, e.created_at, e.kind, e.tags, e.content])).digest('hex'), sig: 'x' });
const ev = (repo, o = {}) => sign({ kind: 2003, pubkey: 'p'.repeat(64), created_at: 1797000000, content: '', tags: [
  ['title', repo.split('/')[1]], ['d', repo], ['x', o.x || 'c'.repeat(40)], ['i', 'btmh:1220' + 'e'.repeat(64)], ['type', o.type || 'model'], ['revision', 'r1'],
  ['tracker', 'udp://tracker.example:1337/announce'], ['license', o.license || 'apache-2.0'], ['size', '105'], ['seeders', '3'],
  ['file', 'model.safetensors', '100', 'piece-root'], ['sha256', 'model.safetensors', o.sha || 'aa'], ['file', 'config.json', '5', 'bb'], ['sha256', 'config.json', 'bb'],
  ['webseed', 'https://huggingface.co/a/b/resolve/r1/', 'flat'], ['webseed', 'https://elsewhere.example/ws/'] ] });
const tree = [{ type: 'file', path: 'model.safetensors', size: 100, lfs: { oid: 'aa' } }, { type: 'file', path: 'config.json', size: 5 }];

const m = manifest(ev('a/b'));
assert.equal(m.id_ok, true); assert.equal(idMatches({ ...ev('a/b'), content: 'changed' }), false, 'a changed record fails its id');
assert.deepEqual(m.files[0], { path: 'model.safetensors', size_bytes: 100, sha256: 'aa' }, 'the SHA-256 comes from the sha256 tag, not the piece root');
assert.match(m.magnet, /^magnet:\?xt=urn:btih:c{40}&xt=urn:btmh:1220e{64}&dn=b&tr=udp/); assert.match(m.magnet, /ws=https%3A%2F%2Fhuggingface\.co/); assert.doesNotMatch(m.magnet, /elsewhere/, 'only Hugging Face web seeds');
assert.equal(m.page, 'https://nostrface.co/model/' + 'c'.repeat(40));

const L = (id, o = {}) => ({ id, license: { value: 'apache-2.0' }, distributions: [{ source: 'huggingface', native_id: 'a/b' }], ...o });
assert.equal(eligible(m, L('cf:model:a/b')), null);
assert.match(eligible({ ...m, id_ok: false }, L('x')), /changed after/);
assert.match(eligible(manifest(ev('a/b', { license: 'other' })), L('x')), /not an open licence/);
assert.match(eligible(m, L('x', { gate: 'approval' })), /gated/);
const map = listingsByHf([L('cf:model:a/b')], [{ id: 'cf:dataset:d/e', official_urls: ['https://huggingface.co/datasets/D/E'] }]);
assert.equal(map.get('model:a/b').id, 'cf:model:a/b'); assert.equal(map.get('dataset:d/e').id, 'cf:dataset:d/e');

// run: a checked torrent is listed; a dataset is checked against the dataset tree; OpenFace's check of the same torrent is reused;
// a differing file is skipped; open-licence ones CleverFox lacks become candidates.
const calls = []; const fetchTree = async (type, id) => { calls.push(`${type}:${id}`); return tree; };
const catalog = { models: [ev('a/b'), ev('d/e', { type: 'dataset', x: 'd'.repeat(40) }), ev('new/one', { x: 'f'.repeat(40) }), ev('new/two', { license: 'other', x: '1'.repeat(40) })],
  health: [{ kind: 2005, tags: [['x', 'c'.repeat(40)], ['seeders', '9']] }] };
const listings = listingsByHf([L('cf:model:a/b')], [{ id: 'cf:dataset:d/e', official_urls: ['https://huggingface.co/datasets/d/e'], license: { value: 'cc-by-4.0' }, gate: 'none' }]);
const now = new Date('2026-12-14T00:00:00Z');
const out = await run({ catalog, listings, fetchTree, now });
assert.equal(out.listings['cf:model:a/b'].seeders, 9, 'newer tracker counts win'); assert.ok(out.listings['cf:dataset:d/e']);
assert.deepEqual(calls, ['model:a/b', 'dataset:d/e']);
assert.deepEqual(out.candidates.map((c) => c.repo_id), ['new/one']);
calls.length = 0;
const openface = { models: { 'cf:model:a/b': { infohash_v1: 'c'.repeat(40), revision: 'r1', check: { ok: true, files: 2, large_files_checked: 1, problems: [] } } } };
const viaOf = await run({ catalog, listings, openface, fetchTree, now });
assert.deepEqual(calls, ['dataset:d/e'], 'the same torrent OpenFace has, checked, is not fetched again'); assert.equal(viaOf.listings['cf:model:a/b'].also_openface, true);
calls.length = 0; await run({ catalog, listings, prev: out, fetchTree, now: new Date('2026-12-15T00:00:00Z') });
assert.equal(calls.length, 0, 'same revision within a week: not re-checked');
const bad = await run({ catalog: { models: [ev('a/b', { sha: 'zz' })] }, listings, fetchTree, now });
assert.equal(bad.listings['cf:model:a/b'], undefined); assert.equal(bad.skipped['files differ from the original'], 1);
console.log('NostrFace tests passed.');
