// Offline tests for tools/mirrors.mjs (decision 100).
import assert from 'node:assert/strict';
import { compareFiles, eligible, run } from './mirrors.mjs';

const tree = [{ type: 'file', path: 'model.safetensors', size: 100, lfs: { oid: 'aa' } }, { type: 'file', path: 'config.json', size: 5 }, { type: 'directory', path: 'onnx' }];
const files = [{ path: 'model.safetensors', size_bytes: 100, sha256: 'aa' }, { path: 'config.json', size_bytes: 5, sha256: 'x' }];
assert.equal(compareFiles(files, tree).ok, true); assert.equal(compareFiles(files, tree).large_files_checked, 1);
assert.equal(compareFiles([{ ...files[0], sha256: 'bb' }, files[1]], tree).ok, false, 'a changed weight file fails');
assert.equal(compareFiles([files[1]], tree).ok, false, 'a missing weight file fails');
assert.equal(compareFiles([...files, { path: 'evil.py', size_bytes: 9 }], tree).ok, false, 'an added file fails');
assert.equal(compareFiles([files[0], { ...files[1], size_bytes: 6 }], tree).ok, false, 'a changed small file fails');
const L = (o = {}) => ({ id: 'cf:model:a/b', license: { value: 'apache-2.0' }, distributions: [{ source: 'huggingface', native_id: 'a/b', availability: 'downloadable' }], ...o });
const E = (o = {}) => ({ manifest: { repo_id: 'a/b', repo_type: 'model', license: 'apache-2.0', revision: 'r1', magnet_uri: 'magnet:?xt=urn:btih:' + 'c'.repeat(40), files, ...o } });
assert.equal(eligible(E(), L()), null);
assert.match(eligible(E({ license: 'other' }), L()), /not an open licence/);
assert.match(eligible(E(), L({ license: { value: 'llama3' } })), /listing licence/);
assert.match(eligible(E(), L({ availability: { value: 'gated' } })), /gated/);
assert.equal(eligible(E(), undefined), 'not in CleverFox');
// run: verified ones are listed; a differing one is skipped; a checked one isn't re-fetched until its revision changes.
let calls = 0; const fetchTree = async () => { calls++; return tree; };
const catalogText = [JSON.stringify({ ...E(), tracker_seeders: 7 }), JSON.stringify(E({ repo_id: 'c/d', license: 'other' }))].join('\n');
const listings = new Map([['a/b', L()]]);
const now = new Date('2026-12-12T00:00:00Z');
const out = await run({ catalogText, listings, fetchTree, now });
assert.equal(out.models['cf:model:a/b'].seeders, 7); assert.equal(calls, 1); assert.equal(out.skipped['not in CleverFox'], 1);
const again = await run({ catalogText, listings, prev: out, fetchTree, now: new Date('2026-12-13T00:00:00Z') });
assert.equal(calls, 1, 'same revision within a week: not re-checked'); assert.ok(again.models['cf:model:a/b']);
const bad = await run({ catalogText, listings, fetchTree: async () => [{ type: 'file', path: 'model.safetensors', size: 100, lfs: { oid: 'zz' } }], now });
assert.equal(bad.models['cf:model:a/b'], undefined); assert.equal(bad.skipped['files differ from the original'], 1);
const cand = await run({ catalogText: [JSON.stringify(E()), JSON.stringify(E({ repo_id: 'new/one' })), JSON.stringify(E({ repo_id: 'new/two', license: 'other' }))].join('\n'), listings, fetchTree, now });
assert.deepEqual(cand.candidates.map((c) => c.repo_id), ['new/one'], 'open-licence models not yet listed become candidates');
console.log('Mirror tests passed.');
