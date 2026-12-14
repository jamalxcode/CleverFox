// Offline tests for tools/hostresearch.mjs (decision 102).
import assert from 'node:assert/strict';
import { hostFacts, isHosting, hostLinks, hostRecord, research, queueFrom } from './hostresearch.mjs';

const page = (text, billing = true) => ({ url: 'https://gpu.example.sa/pricing', text, billing });
const f = hostFacts([page('Rent NVIDIA H100 and H200 GPUs from $2.10 per GPU hour. Our data centers in Riyadh and Jeddah keep your data in the Kingdom. Pay with mada or Visa. Start with $10 free credits.')]);
assert.deepEqual(f.gpus.map((g) => g.name), ['H200', 'H100']);
assert.deepEqual(f.dcs.map((d) => `${d.city_or_region}:${d.country}`), ['Riyadh:SA', 'Jeddah:SA']);
assert.ok(f.kinds.has('gpu_cloud')); assert.equal(f.free.value, 'free_tier');
assert.deepEqual(f.payment_methods.map((m) => m.method).sort(), ['card_international', 'card_local']);
assert.ok(isHosting(f));
// A city without data-center words around it is not a data center.
assert.equal(hostFacts([page('Our team in Dubai loves coffee. We sell H100 servers.')]).dcs.length, 0);
// Per-token API pricing counts as hosting; a plain app page doesn't.
assert.ok(isHosting(hostFacts([page('DeepSeek-V3 at $0.27 per million input tokens.')])));
assert.equal(isHosting(hostFacts([page('The best AI writing assistant. Sign up free.')])), false);
// Links: pricing, GPU and regions pages on the same site.
assert.deepEqual(hostLinks('<a href="/pricing">Pricing</a><a href="/gpu-cloud">GPU</a><a href="https://other.com/pricing">x</a><a href="/blog">Blog</a>', 'https://www.example.sa/'), ['https://www.example.sa/pricing', 'https://www.example.sa/gpu-cloud']);
// The record: a candidate with quotes; ids from the website.
const rec = hostRecord({ cand: { name: 'Example GPU', from: 'host-watch' }, site: 'https://www.example.sa/', pages: [page('x')], f, now: '2026-12-12T00:00:00Z' });
assert.equal(rec.id, 'cf:host:example-sa'); assert.equal(rec.verification_status, 'candidate'); assert.equal(rec.data_centers.value[0].country, 'SA');
assert.ok(rec.research.quotes.some((q) => q.field === 'gpu_types'));
// The queue: watch list first; OpenRouter providers by their own site; X launches.
const q = queueFrom({ watch: [{ name: 'W', site: 'https://w.example/' }], openrouter: [{ name: 'P', slug: 'p', privacy_policy_url: 'https://p.example/privacy' }], x: [{ kind: 'launch', url: 'https://x.com/i/status/1', links: { sites: ['new.example'] } }] });
assert.deepEqual(q.map((c) => `${c.from}:${c.site}`), ['host-watch:https://w.example/', 'openrouter:https://p.example/', 'x:https://new.example/']);
// research: a hosting site is listed, a non-hosting site is skipped, a known one is left alone.
const html = { 'https://w.example/': '<a href="/pricing">Pricing</a> Welcome', 'https://w.example/pricing': 'NVIDIA A100 at $1.20/hr in our Mumbai data center.', 'https://p.example/': 'A notes app.' };
const fetchImpl = async (u) => (u.endsWith('/robots.txt') ? new Response('') : html[u] ? new Response(html[u], { status: 200 }) : new Response('no', { status: 404 }));
const out = await research({ queue: q, known: (c) => c.site === 'https://new.example/', fetchImpl, now: '2026-12-12T00:00:00Z', log: () => {} });
assert.equal(out.records.length, 1); assert.equal(out.records[0].data_centers.value[0].country, 'IN');
assert.equal(out.state.hosts['openrouter:p'].skipped, 'no AI hosting found on its pages');
// Already listed: hosts by site, apps only by exact host name.
{ const { mkdtempSync, mkdirSync, writeFileSync } = await import('node:fs'); const { join } = await import('node:path'); const { tmpdir } = await import('node:os');
  const { knownCheck } = await import('./hostresearch.mjs');
  const d = mkdtempSync(join(tmpdir(), 'hr-')); mkdirSync(join(d, 'seed'));
  writeFileSync(join(d, 'seed', 'x.json'), JSON.stringify([{ type: 'app', name: 'ERNIE Bot', url: 'https://yiyan.baidu.com/' }, { type: 'host', name: 'Alibaba Cloud', official_urls: ['https://www.alibabacloud.com/'] }]));
  const k = knownCheck(d);
  assert.equal(k({ name: 'Baidu AI Cloud', site: 'https://intl.cloud.baidu.com/' }), false, 'a cloud on the same company domain as an app is not known');
  assert.equal(k({ name: 'x', site: 'https://yiyan.baidu.com/' }), true);
  assert.equal(k({ name: 'Alibaba Model Studio', site: 'https://www.alibabacloud.com/product/' }), true, 'a listed host by its site'); }
// Product pages in the watch list are read even when the home page shows nothing; adding them changes the key so the host is read again at once.
{ const q2 = queueFrom({ watch: [{ name: 'T', site: 'https://t.example/', pages: ['https://t.example/business/gpu/'] }] });
  assert.equal(q2[0].key, 'watch:https://t.example/|https://t.example/business/gpu/');
  const h2 = { 'https://t.example/': 'Mobile plans and broadband.', 'https://t.example/business/gpu/': 'Sovereign AI cloud on NVIDIA H100 GPUs in our Doha data center.' };
  const f2 = async (u) => (u.endsWith('/robots.txt') ? new Response('') : h2[u] ? new Response(h2[u], { status: 200 }) : new Response('no', { status: 404 }));
  const o2 = await research({ queue: q2, known: () => false, fetchImpl: f2, now: '2026-12-12T00:00:00Z', log: () => {} });
  assert.equal(o2.records.length, 1, 'listed from its product page'); assert.ok(o2.records[0].research.pages.includes('https://t.example/business/gpu/')); }
// Decision 107: a stated GPU rental service lists a watch-list provider (GPU models unknown), but not a site found elsewhere; "per MTok" is per-token pricing.
{ const svc = hostFacts([{ url: 'https://t.example/ai', text: 'RE:AI: a sovereign AI cloud with GPU-as-a-Service offerings.', billing: false }]);
  assert.ok(svc.gpuService && svc.gpus.length === 0);
  assert.equal(isHosting(svc, { from: 'host-watch' }), true); assert.equal(isHosting(svc, { from: 'x' }), false);
  const r2 = hostRecord({ cand: { name: 'T', from: 'host-watch' }, site: 'https://t.example/', pages: [{ url: 'https://t.example/ai', text: '' }], f: svc, now: '2026-12-13T00:00:00Z' });
  assert.equal(r2.gpu_types.value, 'unknown'); assert.ok(r2.kinds.includes('gpu_cloud')); assert.match(r2.description, /models not named/);
  assert.ok(r2.research.quotes.some((q) => /GPU-as-a-Service/.test(q.quote)));
  assert.ok(hostFacts([{ url: 'u', text: 'Kimi K3: $2.50 input. All prices above are per MTok consumed.' }]).kinds.has('inference_endpoint'));
  assert.equal(hostFacts([{ url: 'u', text: 'Professional Hardware Data center-class M60 GPUs and Ascend' }]).gpus.map((g) => g.name).join(), 'Ascend,M60'); }
// Blog and news pages, and benchmark comparisons, don't make a GPU listing (decision 112).
{ const { hostFacts: hf, isHosting: ih } = await import('./hostresearch.mjs');
  assert.equal(ih(hf([{ url: 'https://maker.example/blog/m4', text: 'M4 on our chips delivers 3x the throughput of a rival on NVIDIA GB300.' }])), false);
  assert.equal(ih(hf([{ url: 'https://maker.example/gpus', text: 'Our model is faster vs. H100 in this benchmark.' }])), false);
  assert.equal(ih(hf([{ url: 'https://cloud.example/gpu', text: 'Rent NVIDIA H100 80GB servers by the hour.' }])), true); }
console.log('Host research tests passed.');
