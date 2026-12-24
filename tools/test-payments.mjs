// Offline tests for where ways to pay apply (decision 111): stated countries, exceptions, national systems, "needs a card".
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { methodFor, cardFree, payNoCard, verdicts, view, setCountries } from '../render.js';

setCountries([['KW', 'Kuwait'], ['SG', 'Singapore'], ['DE', 'Germany'], ['MY', 'Malaysia'], ['IN', 'India'], ['BR', 'Brazil'], ['KE', 'Kenya']]);
// A note naming a billing company isn't read for countries once countries are stated.
const crypto = { method: 'crypto', note: 'Stablecoin via TripleA, with Alibaba Cloud (Singapore)', except_countries: ['DE', 'MY', 'IN'] };
assert.equal(methodFor(crypto, 'KW'), true); assert.equal(methodFor(crypto, 'DE'), false); assert.equal(methodFor(crypto, undefined), true);
assert.equal(methodFor({ method: 'crypto', note: 'Stablecoin (Singapore entity)' }, 'KW'), false, 'without stated countries the note is still read');
assert.equal(methodFor({ method: 'bank_transfer', note: 'SEPA, Germany', except_countries: [] }, 'KW'), true, '[] means everywhere');
assert.equal(methodFor({ method: 'mobile_money', note: 'M-Pesa', countries: ['KE'] }, 'KW'), false);
// UPI and Pix stay at home unless stated otherwise.
assert.equal(methodFor({ method: 'upi', note: 'Via Razorpay' }, 'KW'), false); assert.equal(methodFor({ method: 'upi' }, 'IN'), true);
assert.equal(methodFor({ method: 'pix' }, 'KW'), false); assert.equal(methodFor({ method: 'pix', note: 'Brazil' }, 'BR'), true);
// A method that needs a card on file isn't card-free.
assert.equal(cardFree({ method: 'bank_transfer', needs_card: true }), false); assert.equal(cardFree({ method: 'paypal' }), true);
assert.equal(payNoCard({ payment_methods: { value: [{ method: 'card_international' }, { method: 'bank_transfer', needs_card: true }] } }, 'DE'), false);
// The case the owner hit: Alibaba Cloud Model Studio for someone in Kuwait.
const seed = JSON.parse(readFileSync(new URL('../data/seed/hosts-api.json', import.meta.url), 'utf8'));
const ali = seed.find((r) => r.name === 'Alibaba Cloud Model Studio');
view.country = 'KW'; const v = verdicts({ ...ali, type: 'host' }).map((x) => x.text).join(' | ');
assert.match(v, /Pay without a card/); assert.doesNotMatch(v, /for other countries/);
assert.equal(payNoCard(ali.access, 'KW'), true); assert.deepEqual(ali.access.payment_methods.value.filter((m) => cardFree(m) && methodFor(m, 'MY')).map((m) => m.method), [], 'Malaysia: the enterprise-only bank transfer is not a way for a person to pay without a card');
view.country = undefined;
console.log('Payment tests passed.');
