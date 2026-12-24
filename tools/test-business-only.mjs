// Ways to pay offered only to invoiced / enterprise / sales-arranged business accounts don't count as paying without a card.
import { businessOnly, cardFree } from '../render.js';
const ok = (c, m) => { if (!c) { console.error('FAIL: ' + m); process.exit(1); } };
ok(businessOnly({ note: 'ACH, only for API accounts on monthly invoicing and self-serve Enterprise' }), 'Anthropic ACH is business only');
ok(!cardFree({ method: 'bank_transfer', note: 'ACH, only for API accounts on monthly invoicing and self-serve Enterprise' }), 'so it is not card-free');
ok(businessOnly({ note: 'Business invoicing for transactions over $5,000 (ACH, wire), arranged with sales' }), 'arranged with sales');
ok(businessOnly({ note: 'Enterprise plans only: invoicing options by contract' }), 'enterprise plans only');
ok(!businessOnly({ note: 'By invoice, in any currency' }), 'plain invoice is not business only');
ok(!businessOnly({ note: 'M-Pesa, only in Kenya' }), 'a country limit is not business only');
ok(cardFree({ method: 'upi' }), 'UPI stays card-free');
ok(!businessOnly({ business_only: false, note: 'business accounts welcome' }), 'an explicit false wins');
console.log('business-only tests passed');
