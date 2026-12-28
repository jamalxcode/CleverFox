// Offline tests for tools/lmstudio.mjs (decision 130) and the "In LM Studio" line on listings.
import assert from 'node:assert/strict';
import { parseSitemap, parseFamily, parseVersion, parseCount, baseModelsOf, matchVersion } from './lmstudio.mjs';
import * as R from '../render.js';

assert.equal(parseCount('1.2M'), 1200000); assert.equal(parseCount('97.4K'), 97400); assert.equal(parseCount('812'), 812); assert.equal(parseCount('n/a'), null);

const sm = parseSitemap(`<urlset><url><loc>https://lmstudio.ai/models/qwen4</loc><lastmod>2026-12-04T16:11:05.379Z</lastmod></url>
<url><loc>https://lmstudio.ai/models/deepseek/deepseek-r1-0528-qwen3-8b</loc></url><url><loc>https://lmstudio.ai/blog/x</loc></url></urlset>`);
assert.deepEqual(sm, [{ slug: 'qwen4', url: 'https://lmstudio.ai/models/qwen4', lastmod: '2026-12-04T16:11:05.379Z' }], 'only family pages');

const fam = parseFamily(`<meta name="description" content="Distilled version &amp; more."/><a href="/models">All</a><h1>deepseek-r1</h1><div>1.2M</div><div>Downloads</div>
<a href="/models/deepseek/deepseek-r1-0528-qwen3-8b">x</a><a href="/models/deepseek/deepseek-r1-distill-qwen-7b">y</a><a href="/models/deepseek/deepseek-r1-0528-qwen3-8b">x</a>
<p>To run the smallest</p><p>deepseek-r1</p><p>, you need at least</p><p>4 GB</p><h2>Capabilities</h2><p>deepseek-r1 models support tool use and reasoning.</p><p>They are available in gguf and mlx.</p>
<h2>License</h2><p>DeepSeek-R1 is provided under the MIT license.</p><footer>👾 Element Labs, Inc. © 2026</footer><script>var a="License"</script>`, 'deepseek-r1');
assert.deepEqual(fam.versions, ['deepseek/deepseek-r1-0528-qwen3-8b', 'deepseek/deepseek-r1-distill-qwen-7b']);
assert.equal(fam.downloads, 1200000); assert.deepEqual(fam.capabilities, ['tool_use', 'reasoning']); assert.deepEqual(fam.formats, ['gguf', 'mlx']);
assert.equal(fam.license_text, 'DeepSeek-R1 is provided under the MIT license.'); assert.equal(fam.description, 'Distilled version & more.');

const ver = parseVersion(`<div>Model type</div><div>Language model</div><div>1.2M</div><div>Downloads</div><h3>Capabilities</h3><div>Trained for tool use</div><div>Reasoning</div><div>Supports reasoning</div>
<h3>Minimum system memory</h3><div>4</div><div>GB</div><h3>Tags</h3><div>8B</div><div>qwen3</div><div>Report</div><div>Updated on May 29, 2025</div>
<a href="https://huggingface.co/lmstudio-community/DeepSeek-R1-0528-Qwen3-8B-GGUF">g</a><a href="https://huggingface.co/datasets/allenai/x">d</a>`, 'deepseek/deepseek-r1-0528-qwen3-8b');
assert.equal(ver.min_memory_gb, 4); assert.deepEqual(ver.capabilities, ['tool_use', 'reasoning']); assert.equal(ver.size, '8B'); assert.equal(ver.updated_at, '2025-05-29');
assert.equal(ver.model_type, 'Language model'); assert.deepEqual(ver.sources, ['lmstudio-community/DeepSeek-R1-0528-Qwen3-8B-GGUF'], 'datasets are not model files');

assert.deepEqual(baseModelsOf({ base_model: 'deepseek-ai/DeepSeek-R1-0528-Qwen3-8B' }), ['deepseek-ai/DeepSeek-R1-0528-Qwen3-8B']);
assert.deepEqual(baseModelsOf({ base_model: ['a/b', 'not an id', 3] }), ['a/b']); assert.deepEqual(baseModelsOf(undefined), []);

const listing = { id: 'cf:model:deepseek/r1-0528-qwen3-8b', type: 'model', name: 'DeepSeek-R1-0528-Qwen3-8B', distributions: [{ source: 'huggingface', native_id: 'deepseek-ai/DeepSeek-R1-0528-Qwen3-8B' }] };
const byHf = new Map([['deepseek-ai/deepseek-r1-0528-qwen3-8b', listing]]);
assert.equal(matchVersion({ ...ver, base_models: ['deepseek-ai/DeepSeek-R1-0528-Qwen3-8B'] }, byHf), listing, 'matched by its original');
assert.equal(matchVersion({ ...ver, base_models: [] }, byHf), null, 'a copy alone does not match another listing');

// The listing's "Run it on your computer" shows LM Studio's page and command.
const html = R.startBlock ? R.startBlock({ ...listing, local_ready: true, lmstudio: { id: ver.id, url: ver.url, min_memory_gb: 4 } }) : null;
if (html != null) {
  assert.match(html, /Open in LM Studio/); assert.match(html, /lms get deepseek\/deepseek-r1-0528-qwen3-8b/); assert.match(html, /needs at least 4 GB/);
  const html2 = R.startBlock({ ...listing, local_ready: false, lmstudio: { id: ver.id, url: ver.url } });
  assert.match(html2, /the easiest way is LM Studio/);
}
console.log('lmstudio tests passed');
