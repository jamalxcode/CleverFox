// Review 2 (build): offline checks for issues 1, 2, 15, 16, 22, 23, 24 (import side) and 25.
import assert from 'node:assert/strict';
import { slim, onlineFrom, isFreeRoute } from './slim.mjs';
import { groupParent, normName, benchAppliesTo, ownContext, rentsGpus, derivedElsewhere, hardware } from './build-rules.mjs';
import { resolveRelations, relationIndex, importId } from './import.mjs';

// 1. Paid on one side is paid: $0.04 in / $0 out is not free, and its "from" price is never 0.
const half = { provider: 'openrouter', input: 0.04, output: 0, free: false };
assert.equal(isFreeRoute(half), false);
assert.equal(isFreeRoute({ ...half, free: true }), false, 'a free flag never beats a stated price');
assert.equal(isFreeRoute({ input: 0, output: 0 }), true);
assert.equal(isFreeRoute({ input: null, output: null, free: true }), true, 'marked free, no price stated');
assert.equal(onlineFrom([half]), 0.04);
assert.equal(onlineFrom([half, { input: 0.1, output: 0.3 }]), 0.04);
assert.equal(onlineFrom([{ input: null, output: null, free: false }]), undefined, 'unknown price is not free');
assert.equal(onlineFrom([half, { input: 0, output: 0 }]), 0);
assert.equal(slim({ id: 'cf:model:a/b', type: 'model', name: 'b', online: [half] }).online_from, 0.04);

// 2 and 23. Curation: never its own parent; same publisher first; never under a derivative of its own model.
const mk = (id, name, extra = {}) => ({ id, type: 'model', name, import_source: 'huggingface', publisher: id.split(':')[2].split('/')[0], relations: [], ...extra });
const index = (list) => { const byName = new Map(); for (const r of list) { const k = normName(r.name).join(' '); if (!byName.has(k)) byName.set(k, []); byName.get(k).push(r); } return { byId: new Map(list.map((r) => [r.id, r])), byName }; };
const self = mk('cf:model:soya/q4-gguf', 'Q4-GGUF', { relations: [{ type: 'quantization_of', target: 'cf:model:soya/q4-gguf' }] });
assert.equal(groupParent(self, index([self])), null, 'a listing is never its own parent');
const bfl = mk('cf:model:black-forest-labs/flux.2-klein-9b', 'FLUX.2-klein-9B');
const bflFp8 = mk('cf:model:black-forest-labs/flux.2-klein-9b-fp8', 'FLUX.2-klein-9b-fp8');
const comfy = mk('cf:model:comfy-org/flux-2-klein-9b', 'Flux-2-Klein-9B', { relations: [{ type: 'finetune_of', target: bfl.id }] });
assert.equal(groupParent(bflFp8, index([bfl, comfy, bflFp8])), bfl, 'same publisher first');
assert.equal(groupParent(bflFp8, index([comfy, bfl, bflFp8])), bfl, 'order does not matter');
assert.equal(groupParent(bflFp8, index([comfy, bflFp8])), null, "never under another publisher's derivative of the maker's model");
const other = mk('cf:model:someone/q-gguf', 'Q-GGUF'); const orig = mk('cf:model:maker/q', 'Q');
assert.equal(groupParent(other, index([orig, other])), orig, 'a third-party GGUF still groups under the original');

// 15. Another publisher's finetune doesn't take the original's score; the maker's own instruct release does.
assert.equal(derivedElsewhere({ id: 'cf:model:davidau/qwen4-35b-a3b', relations: [{ type: 'finetune_of', target: 'cf:model:qwen/qwen4-35b-a3b' }] }), true);
assert.equal(derivedElsewhere({ id: 'cf:model:qwen/qwen3-4b', relations: [{ type: 'finetune_of', target: 'https://huggingface.co/Qwen/Qwen3-4B-Base' }] }), false);
assert.equal(derivedElsewhere({ id: 'cf:model:x/y', relations: [{ type: 'variant_of', target: 'cf:model:z/y' }] }), false);

// 16. The score applies to the listing's own size: DeepSeek R1 (684B) is measured on 671b / the full repo, not 1.5b.
const r1 = { type: 'model', parameters: { value: '684B' }, distributions: [{ source: 'huggingface', native_id: 'deepseek-ai/DeepSeek-R1', availability: 'downloadable' },
  { source: 'ollama', native_id: 'deepseek-r1:1.5b', availability: 'downloadable', file_size_bytes: 1.1e9, url: 'u1' }, { source: 'ollama', native_id: 'deepseek-r1:671b', availability: 'downloadable', file_size_bytes: 404e9, url: 'u2' }] };
r1.hardware = hardware(r1);
const a = benchAppliesTo(r1);
assert.deepEqual(a.options, ['671b']);
assert.ok(a.memory_gb > 400 && r1.hardware.min_memory_gb < 4, 'applies_to memory is the measured version, not the smallest');
assert.equal(benchAppliesTo({ type: 'model', parameters: { value: 'unknown' }, hardware: r1.hardware }).memory_gb, null, 'unknown size: unknown');

// 22. Context from the listing's own Ollama tag, kept per option.
const q = { type: 'model', distributions: [{ source: 'ollama', native_id: 'qwen3:4b', availability: 'downloadable', context: '256K', file_size_bytes: 2.5e9, url: 'u' }], ollama: { context: '40K' } };
assert.equal(ownContext(q), '256K');
assert.equal(hardware(q).options[0].context_tokens, '256K');
assert.equal(ownContext({ distributions: [{ source: 'ollama', availability: 'downloadable' }] }), null);

// 24 (import side) and 2. Relations resolve to a seed record's id and never to the listing itself.
const seeds = [{ id: 'cf:model:qwen/qwen3-8-27b', type: 'model', distributions: [{ source: 'huggingface', native_id: 'Qwen/Qwen3.8-27B' }] }];
const idx = relationIndex([], seeds);
const dup = { id: 'cf:model:adventists-ai/duplexjev-27b', distributions: [{ source: 'huggingface', native_id: 'adventists-ai/DuplexJev-27B' }], relations: [{ type: 'finetune_of', target_hf: 'Qwen/Qwen3.8-27B' }, { type: 'quantization_of', target_hf: 'adventists-ai/DuplexJev-27B' }] };
assert.deepEqual(resolveRelations(dup, idx), [{ type: 'finetune_of', target: 'cf:model:qwen/qwen3-8-27b' }]);
assert.equal(importId('Qwen/Qwen3.8-27B'), 'cf:model:qwen/qwen3.8-27b', 'the id the build maps back to the seed record');

// 25. GPU hosting guide: only providers that rent GPUs.
assert.equal(rentsGpus({ kinds: ['inference_endpoint'], gpu_types: { value: 'unknown' } }), false);
assert.equal(rentsGpus({ kinds: ['gpu_cloud'] }), true);
assert.equal(rentsGpus({ kinds: ['vm'], gpu_types: { value: ['A100'] } }), true);
assert.equal(rentsGpus({ kinds: ['vm', 'inference_endpoint'], gpu_types: { value: [] } }), false);

console.log('review2-build: all tests passed');
