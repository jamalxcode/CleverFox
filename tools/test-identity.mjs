// Identity keys (decision 112): apps on shared hosts are told apart by their page, other sites by host name.
import assert from 'node:assert/strict';
import { siteKey } from './sitekey.mjs';
import { tidyRecords } from './autoresearch.mjs';
assert.equal(siteKey('https://www.example.com/pricing'), 'example.com');
assert.notEqual(siteKey('https://huggingface.co/spaces/a/one'), siteKey('https://huggingface.co/spaces/b/two'));
assert.equal(siteKey('https://huggingface.co/spaces/A/One?x=1'), 'huggingface.co/spaces/a/one');
assert.notEqual(siteKey('https://github.com/a/one'), siteKey('https://github.com/a/two'));
assert.equal(siteKey('https://github.com/a/one/releases'), 'github.com/a/one');
assert.equal(siteKey('https://f-droid.org/en/packages/org.x.app/'), 'f-droid.org/org.x.app');
assert.equal(siteKey('https://apps.apple.com/us/app/zap/id42'), siteKey('https://apps.apple.com/gb/app/zap-ai/id42'));
assert.notEqual(siteKey('https://apps.apple.com/us/app/a/id1'), siteKey('https://apps.apple.com/us/app/b/id2'));
assert.equal(siteKey('https://play.google.com/store/apps/details?id=com.x'), 'play.google.com/com.x');
assert.equal(siteKey('not a url'), null);
// Researched apps: a store-only app gets its App Store page as its site; names without Latin letters get the app id.
const t = tidyRecords([
  { id: 'cf:app:baidu/x', app_store_urls: ['https://apps.apple.com/cn/app/x/id537923517'], official_urls: [] },
  { id: 'cf:app:baidu/x', app_store_urls: ['https://apps.apple.com/cn/app/y/id99'], official_urls: [] },
  { id: 'cf:app:zap/zap', app_store_urls: [], official_urls: ['https://zap.example/'] },
  { id: 'cf:app:zap/zap', app_store_urls: [], official_urls: ['https://zap.example/'] },
]);
assert.deepEqual(t.map((r) => r.id), ['cf:app:baidu/app-537923517', 'cf:app:baidu/app-99', 'cf:app:zap/zap']);
assert.equal(t[0].official_urls[0], 'https://apps.apple.com/cn/app/x/id537923517');
console.log('Identity tests passed.');
