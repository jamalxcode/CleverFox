// A review's correction keeps provenance: the corrected value takes the review quote's page as its source (decision 118 follow-up).
import { applyVerifications, factsHash, factsKey, reviewStale } from './apply-verification.mjs';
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
{ // A refresh that only rewords notes keeps the review; a changed fact makes it stale (30 Dec).
  const base = () => ({ id: 'cf:app:x/z', type: 'app', url: 'https://z.app', access: { free: { value: 'trial', source_url: 'https://z.app' }, free_limits: '"7-day trial"', payment_methods: { value: [{ method: 'app_store_billing', note: '"Pro $2.99"' }] } } });
  const set = { 'access.free.value': 'free_tier' }, set_quotes = { 'access.free.value': { url: 'https://z.app', quote: 'Free plan' } };
  const after = base(); after.access.free.value = 'free_tier';
  const v = { verification_status: 'verified', verified_by: 'x', reviewed_at: '2026-12-30', set, set_quotes, facts_key: factsKey(after) };
  const reworded = base(); reworded.access.free_limits = '"A new install starts with a trial"'; reworded.access.payment_methods.value[0].note = '"Pro $2.99, Pro yearly $19.99"';
  ok(!reviewStale(reworded, v), 'reworded notes keep the review');
  const r3 = reworded; applyVerifications([r3], { 'cf:app:x/z': v }); ok(r3.verification_status === 'verified' && r3.access.free.value === 'free_tier', 'still verified after a reworded refresh');
  const changed = base(); changed.access.payment_methods.value.push({ method: 'paypal', note: 'PayPal' });
  ok(reviewStale(changed, v), 'a new way to pay makes the review stale'); }
console.log('verify-apply tests passed');
