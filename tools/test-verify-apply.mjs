// A review's correction keeps provenance: the corrected value takes the review quote's page as its source (decision 118 follow-up).
import { applyVerifications, factsHash } from './apply-verification.mjs';
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
const rec = () => ({ id: 'cf:app:x/y', type: 'app', official_urls: ['https://y.app'], access: { free: { value: 'unknown', source_url: null, source_type: null, observed_at: '2026-12-01T00:00:00Z' } } });
const after = rec(); Object.assign(after.access.free, { value: 'free_tier', source_url: 'https://y.app/pricing', source_type: 'official', observed_at: '2026-12-24T00:00:00Z', quote: 'Free plan' });
const verifs = { 'cf:app:x/y': { verification_status: 'verified', verified_by: 'official pages read, 2026-12-24', reviewed_at: '2026-12-24', set: { 'access.free.value': 'free_tier' }, set_quotes: { 'access.free.value': { url: 'https://y.app/pricing', quote: 'Free plan' } }, facts_hash: factsHash(after) } };
const r = rec(); const n = applyVerifications([r], verifs);
ok(n.applied === 1 && n.stale === 0, 'review applies');
ok(r.access.free.value === 'free_tier' && r.access.free.source_url === 'https://y.app/pricing' && r.access.free.source_type === 'official', 'corrected value has the quote as its source');
ok(r.verification_status === 'verified', 'verified');
{ const r2 = rec(); Object.assign(r2.access.free, { value: 'trial', source_url: 'https://y.app/sandbox', source_type: 'official' }); r2.access.free_limits = 'Sandboxes only';
  const v2 = { 'cf:app:x/y': { verification_status: 'candidate', reviewed_at: '2026-12-24', set: { 'access.free.value': 'unknown' }, set_quotes: { 'access.free.value': { url: 'https://y.app/pricing', quote: 'Forge $0' } } } };
  applyVerifications([r2], v2);
  ok(r2.access.free.value === 'unknown' && r2.access.free.source_url === null && r2.access.free_limits === null, 'set to unknown clears the source and the free-limits note'); }
console.log('verify-apply tests passed');
