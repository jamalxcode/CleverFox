// Offline tests for tools/modelscope.mjs (decision 105).
import assert from 'node:assert/strict';
import { normLicense, mapTask, isCopyName, isCheckpointName, normalize, hfIdsFor, matchListing, candidates, collect, msUrl } from './modelscope.mjs';

assert.equal(normLicense('Apache License 2.0'), 'apache-2.0'); assert.equal(normLicense('MIT License'), 'mit'); assert.equal(normLicense('apache-2.0'), 'apache-2.0'); assert.equal(normLicense(''), 'unknown');
assert.equal(mapTask(['text-to-image-synthesis']), 'text-to-image'); assert.equal(mapTask(['auto-speech-recognition']), 'automatic-speech-recognition'); assert.equal(mapTask(['face-detection']), null);
assert.ok(isCopyName('Qwen3.6-35B-A3B-FP8')); assert.ok(isCopyName('Llama-3-8B-GGUF')); assert.ok(!isCopyName('Qwen3.6-27B'));
assert.ok(isCheckpointName('NCP_ArchPreview_dolma3_8.9B_Stage1_Step1300000')); assert.ok(isCheckpointName('MiniCPM5-15B-Midtrain')); assert.ok(!isCheckpointName('DeepSeek-V4-Pro-Base'));
assert.equal(msUrl('Qwen/Qwen3-8B', 'CN'), 'https://www.modelscope.cn/models/Qwen/Qwen3-8B'); assert.equal(msUrl('Qwen/Qwen3-8B', 'KW'), 'https://www.modelscope.ai/models/Qwen/Qwen3-8B');

const watch = [{ owner: 'MiniMax', aliases: ['MiniMaxAI'] }, { owner: 'Qwen', aliases: ['Qwen'] }, { owner: 'unsloth', aliases: ['unsloth'], copies: true }];
const n = normalize({ id: 'MiniMax/MiniMax-M2.5', downloads: 377295, license: 'Apache License 2.0', tasks: ['text-generation'], params: 229e9, tags: ['library:transformers'], created_at: '2026-02-12T00:00:00Z' }, 'MiniMax');
assert.equal(n.owner, 'MiniMax'); assert.equal(n.task, 'text-generation'); assert.equal(n.license, 'apache-2.0'); assert.ok(n.watched); assert.deepEqual(n.formats, ['safetensors']);
assert.deepEqual(hfIdsFor(n, watch), ['MiniMax/MiniMax-M2.5', 'MiniMaxAI/MiniMax-M2.5']);
const listing = { id: 'cf:model:minimaxai/minimax-m2.5' };
const byHf = new Map([['minimaxai/minimax-m2.5', listing]]);
assert.equal(matchListing(n, byHf, watch), listing, 'matched through the maker\'s Hugging Face account name');

// Candidates: new ones from watched makers first (newest first), then popular; copies, snapshots, gated, unused and tried ones are left out.
const now = Date.parse('2026-12-13T00:00:00Z');
const M = (id, o = {}) => normalize({ id, downloads: 5000, license: 'MIT', tasks: ['text-generation'], created_at: '2026-06-01T00:00:00Z', ...o }, o.w ? id.split('/')[0] : null);
const list = [
  n, // already listed
  M('Qwen/Qwen3.6-27B', { w: 1, created_at: '2026-04-22T00:00:00Z' }),
  M('Qwen/Qwen4-New', { w: 1, created_at: '2026-12-10T00:00:00Z', downloads: 150 }), // new: 100+ is enough
  M('Qwen/Qwen-Old-Unused', { w: 1, downloads: 300 }), // old and little used
  M('Qwen/Qwen3.6-35B-A3B-FP8', { w: 1 }), // a copy
  M('unsloth/Something', { w: 1 }), // a copy uploader
  M('Qwen/Gated', { w: 1, gated: true }),
  M('Qwen/NoTask', { w: 1, tasks: ['face-detection'] }),
  M('iic/speech_paraformer', { downloads: 9e6, tasks: ['auto-speech-recognition'] }),
  M('someone/tried-recently', { downloads: 8e6 }),
];
const c = candidates(list, byHf, { watch, now, tried: { 'someone/tried-recently': '2026-12-01T00:00:00Z' } });
assert.deepEqual(c.map((m) => m.id), ['Qwen/Qwen4-New', 'Qwen/Qwen3.6-27B', 'iic/speech_paraformer']);
assert.equal(candidates(list, byHf, { watch, now, n: 1 }).length, 1);

// collect: most downloaded pages, then each watched maker; a failing maker is reported, the rest still read.
const pages = { 1: [{ id: 'a/one', tasks: ['text-generation'] }], 2: [] };
const getJson = async (url) => {
  if (url.includes('owner=Bad')) throw new Error('HTTP 500');
  if (url.includes('owner=')) return { total_count: 1, models: [{ id: 'Qwen/q', tasks: ['text-generation'] }] };
  const p = +new URL(url).searchParams.get('page_number'); return { models: pages[p] || [] };
};
const got = await collect({ getJson, watch: [{ owner: 'Qwen' }, { owner: 'Bad' }], sleep: async () => {} });
assert.deepEqual(got.models.map((m) => m.id).sort(), ['Qwen/q', 'a/one']); assert.equal(got.owners.Qwen, 1); assert.match(String(got.owners.Bad), /failed/); assert.equal(got.errors.length, 1);
assert.ok(got.models.find((m) => m.id === 'Qwen/q').watched);
console.log('ModelScope tests passed');
