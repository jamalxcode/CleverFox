// Offline tests for tools/providers.mjs.
import assert from 'node:assert/strict';
import { fromHf, fromOpenRouter, run } from './providers.mjs';

const hf = fromHf([{ id: 'Qwen/Q-8B', inferenceProviderMapping: [
  { provider: 'groq', providerId: 'q-8b', status: 'live', task: 'conversational', providerDetails: { pricing: { input: 0.1, output: 0.3 }, context_length: 32768 } },
  { provider: 'novita', providerId: 'qwen/q-8b', status: 'staging', task: 'conversational' }] }, { id: 'x/none', inferenceProviderMapping: [] }]);
assert.deepEqual(Object.keys(hf), ['qwen/q-8b']);
assert.equal(hf['qwen/q-8b'].length, 1, 'only live providers');
assert.equal(hf['qwen/q-8b'][0].host_id, 'cf:host:groq');
assert.equal(hf['qwen/q-8b'][0].output, 0.3);

const or = fromOpenRouter([{ id: 'qwen/q-8b:free', hugging_face_id: 'Qwen/Q-8B', pricing: { prompt: '0', completion: '0' } },
  { id: 'qwen/q-8b', hugging_face_id: 'Qwen/Q-8B', pricing: { prompt: '0.0000001', completion: '0.0000004' } }, { id: 'closed/model', hugging_face_id: '' }]);
assert.equal(or['qwen/q-8b'].length, 2);
assert.equal(or['qwen/q-8b'][0].free, true);
assert.equal(or['qwen/q-8b'][1].output, 0.4);

// A failing source keeps the last data; a shrunken one too.
const prev = { huggingface: { a: [], b: [], c: [] }, openrouter: { a: [] }, sources: {} };
const out = await run({ prev, fetchImpl: async () => { throw new Error('down'); }, log: () => {} });
assert.deepEqual(Object.keys(out.huggingface), ['a', 'b', 'c']);
const fake = async (url) => ({ ok: true, status: 200, headers: { get: () => null }, json: async () => (url.includes('openrouter') ? { data: [] } : [{ id: 'a/a', inferenceProviderMapping: [{ provider: 'groq', status: 'live' }] }]) });
const out2 = await run({ prev, fetchImpl: fake, log: () => {} });
assert.deepEqual(Object.keys(out2.huggingface), ['a', 'b', 'c'], 'shrunk below 80%: kept');

// Kept (rejected) data keeps its own observation date; accepted data gets today's (review issue 20).
const prevDated = { ...prev, sources: { huggingface: { observed_at: '2026-12-01T00:00:00Z' }, openrouter: { observed_at: '2026-12-02T00:00:00Z' } } };
const out3 = await run({ prev: prevDated, fetchImpl: fake, now: '2026-12-24T00:00:00Z', log: () => {} });
assert.equal(out3.sources.huggingface.observed_at, '2026-12-01T00:00:00Z', 'a shrunken Hugging Face update keeps the old date');
assert.equal(out3.sources.openrouter.observed_at, '2026-12-02T00:00:00Z', 'a shrunken OpenRouter update keeps the old date');
const out4 = await run({ prev: { ...prevDated, huggingface: { a: [] } }, fetchImpl: fake, now: '2026-12-24T00:00:00Z', log: () => {} });
assert.equal(out4.sources.huggingface.observed_at, '2026-12-24T00:00:00Z', 'an accepted update is dated now');
assert.deepEqual(Object.keys(out4.huggingface), ['a/a']);
const out5 = await run({ prev: prevDated, fetchImpl: async () => { throw new Error('down'); }, now: '2026-12-24T00:00:00Z', log: () => {} });
assert.equal(out5.sources.huggingface.observed_at, '2026-12-01T00:00:00Z', 'a failed source keeps the old date');
console.log('All provider tests passed.');
