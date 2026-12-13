// Offline tests for tools/pirateface.mjs (decision 105).
import assert from 'node:assert/strict';
import { parseIndex, parseSitemap, parsePage, eligible, run } from './pirateface.mjs';

const idx = '<sitemapindex><sitemap><loc>https://pirateface.co/sitemap.xml</loc></sitemap><sitemap><loc>https://pirateface.co/models/sitemap/0.xml</loc></sitemap></sitemapindex>';
assert.deepEqual(parseIndex(idx), ['https://pirateface.co/models/sitemap/0.xml']);
const sm = '<urlset><url><loc>https://pirateface.co/Qwen/Qwen3-8B</loc></url><url><loc>https://pirateface.co/zh/Qwen/Qwen3-8B</loc></url><url><loc>https://pirateface.co/meta-llama/Llama-3.1-8B</loc></url></urlset>';
assert.deepEqual(parseSitemap(sm), ['Qwen/Qwen3-8B', 'meta-llama/Llama-3.1-8B'], 'the /zh/ copies are skipped');
const page = (desc, status) => `<head><meta name="description" content="${desc}" /><meta property="og:image" content="https://pirateface.co/og/model?repo=x&amp;status=${status}&amp;v=4" /></head>`;
assert.deepEqual(parsePage(page('Download Qwen/Qwen3-8B by magnet: 15 GiB safetensors, apache-2.0 license. 6 seeders now.', 'magnet')), { status: 'magnet', size: '15 GB', format: 'safetensors', license: 'apache-2.0', seeders: 6 });
assert.equal(parsePage(page('Download a/b by magnet: 70 MiB safetensors, mit license. 1 seeder now.', 'magnet')).seeders, 1);
assert.equal(parsePage(page('Model metadata, checksum records and available torrent evidence for a/b.', 'listed')).status, 'listed');
assert.equal(parsePage('<html><head><title>Pirate Face</title></head><body><div id="root"></div></body></html>'), null, 'an empty page means busy, not "no magnet"');

const L = (id, o = {}) => ({ id: `cf:model:${id}`, license: { value: 'apache-2.0' }, distributions: [{ source: 'huggingface', native_id: id, availability: 'downloadable' }], ...o });
assert.equal(eligible(L('a/b')), null); assert.match(eligible(L('a/b', { license: { value: 'llama3' } })), /open licence/); assert.match(eligible(L('a/b', { availability: { value: 'gated' } })), /gated/);

const listings = new Map([['qwen/qwen3-8b', L('Qwen/Qwen3-8B')], ['meta-llama/llama-3.1-8b', L('meta-llama/Llama-3.1-8B', { license: { value: 'llama3.1' } })]]);
let reads = 0;
const site = { 'https://pirateface.co/sitemap-index.xml': idx, 'https://pirateface.co/models/sitemap/0.xml': sm, 'https://pirateface.co/Qwen/Qwen3-8B': page('Download Qwen/Qwen3-8B by magnet: 15 GiB safetensors, apache-2.0 license. 6 seeders now.', 'magnet') };
const getText = async (u) => { reads++; if (!(u in site)) throw new Error('HTTP 404'); return site[u]; };
const now = new Date('2026-12-13T00:00:00Z');
const out = await run({ listings, getText, now });
assert.equal(out.counts.repos, 2); assert.deepEqual(out.listed.sort(), ['Qwen/Qwen3-8B', 'meta-llama/Llama-3.1-8B']);
assert.equal(out.models['cf:model:Qwen/Qwen3-8B'].seeders, 6); assert.equal(out.skipped['not an open licence'], 1);
// Next run the same day: no sitemap reads, no page re-read within a week.
reads = 0; const again = await run({ listings, getText, prev: out, now: new Date('2026-12-13T06:00:00Z') });
assert.equal(reads, 0); assert.ok(again.models['cf:model:Qwen/Qwen3-8B']);
// An empty page keeps the last result and stops the run's reading.
const busySite = { ...site, 'https://pirateface.co/Qwen/Qwen3-8B': '<html><title>Pirate Face</title></html>' };
const busy = await run({ listings, prev: out, getText: async (u) => busySite[u], now: new Date('2026-12-21T00:00:00Z') });
assert.equal(busy.models['cf:model:Qwen/Qwen3-8B'].seeders, 6, 'kept the last result'); assert.equal(busy.errors.length, 1);
console.log('Pirate Face tests passed');
