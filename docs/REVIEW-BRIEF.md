# Verification review brief (CleverFox, decisions 67, 117 and 127)

How a reviewer agent reviews a batch of listings. The pages come from `tools/fetch-pages.mjs` (workflow "Fetch pages for verification", daily at 05:17 UTC, output on the `pages-cache` branch); reviews are applied with `node tools/apply-verification.mjs --pages <pages-cache dir> --date <YYYY-MM-DD> <review.json>...`, which checks every quote against the fetched pages. Listings already verified from official data by rules (`tools/autoverify.mjs`) are not in the batch.

You review listings of CleverFox (an AI catalog). For each listing in your batch file you get its current record (`record`: name, official URLs, description, `access` facts) and the text of its official pages, fetched today (`pages[].path` are local .txt files; `pages[].url` is the page's address). Read every page file for a listing before judging it.

Your job: compare every stated fact in `record.access` (and the description) with the pages, and write a review entry. Never invent facts; only the page text counts. Quotes must be copied EXACTLY (character for character, a contiguous span of 6–200 characters) from one page file; they are checked automatically against the page text (whitespace/case-insensitive), and a listing with any quote not found on its pages is rejected whole.

Review entry format (one per listing, a JSON array in your output file):
```
{ "id": "<record.id>", "file": "<file from the batch item>", "verdict": "verified" | "candidate",
  "confirmed": [ { "field": "access.free", "url": "<page url>", "quote": "<exact text>" }, ... ],
  "set": { "access.free.value": "free_tier" },            // corrections only, dotted paths, with a quote in set_quotes
  "set_quotes": { "access.free.value": { "url": "<page url>", "quote": "<exact text>" } },
  "unconfirmed": [ "access.payment_methods" ],           // stated facts the pages don't confirm
  "notes": "one short sentence" }
```
Rules:
- A listing whose price and payment facts are all "unknown" and whose pages state none stays "candidate" (there is nothing to verify). If the pages DO state a free plan or ways to pay, add them as corrections (set + set_quotes) and the listing can be verified.
- "verified" only when: the pages are clearly this listing's own official pages; every stated material fact (`access.free`, `access.payment_methods` — skip ones whose value is "unknown") is confirmed or corrected with a quote; and `unconfirmed` is empty. Otherwise "candidate" (list what couldn't be confirmed in `unconfirmed`).
- `access.free.value` vocabulary: free, free_tier, trial, paid_only, unknown (exactly these words). Payment method keys are those already used in the record (card_international, paypal, app_store_billing, bank_transfer, crypto, upi, mobile_money, …). To correct payment methods, set `access.payment_methods.value` to the full corrected array of {method, note} objects, with one quote in set_quotes covering it.
- A page that is a login wall, error, cookie notice or another company's page (e.g. github.com/pricing for a GitHub-hosted app) confirms nothing.
- Business-only routes (invoicing for enterprise, "contact sales") may be kept but add `"business_only": true` to that method object in a correction.
- Don't touch fields other than access.free, access.payment_methods, and (only if plainly wrong) description.
- Be brisk: a sentence of notes, no essays. Unclear → candidate.

Write your entries to the output file named in your task as a JSON array, then validate it yourself:
`node -e "JSON.parse(require('fs').readFileSync('<your output file>','utf8'))"`
and check your quotes with this script (it prints any quote not found):
```
node -e "
const fs=require('fs');const b=JSON.parse(fs.readFileSync('<batch file>','utf8'));const out=JSON.parse(fs.readFileSync('<your output file>','utf8'));
const n=s=>String(s||'').normalize('NFKC').replace(/[‘’]/g,\"'\").replace(/[“”]/g,'\"').replace(/\s+/g,' ').trim().toLowerCase();
for(const e of out){const it=b.find(x=>x.record.id===e.id);if(!it){console.log('unknown id',e.id);continue}const t=it.pages.map(p=>n(fs.readFileSync(p.path,'utf8')));
const qs=[...(e.confirmed||[]).map(c=>c.quote),...Object.values(e.set_quotes||{}).map(c=>c.quote)];for(const q of qs)if(!t.some(x=>x.includes(n(q))))console.log('NOT FOUND',e.id,q)}"
```
Fix or drop any quote it reports (dropping may turn the verdict into candidate). Report back only: counts (verified / candidate), and the output file path. Do not edit any repository file. Aim to finish in about 20 minutes; if short on time, write what you've reviewed (every entry you include must be complete and checked).


## Added in decision 127

**Per-fact checks (items 12, 13).** Confirm each fact on its own: every quote you give for `access.free` or `access.payment_methods` becomes a ✔ check on that fact, even when the listing stays "candidate". So always list what you did confirm in `confirmed`, also for a candidate verdict. A listing is "verified" when at least one price or payment fact is stated and every stated one is confirmed with a quote:
- A quoted free plan ("Free plan", "Free forever", "Start for free", "$0 / month") is enough for `access.free` = `free_tier` (or `free` when nothing is paid) even if the pages name no way to pay: leave `access.payment_methods` as "unknown" (don't list it in `unconfirmed` when its value is "unknown"). Such a listing can be verified.
- A free trial is `trial`, not a free plan. A free plan of another product of the same company doesn't count.

**Payment logos (item 14).** Page files end with lines like `[payment logo] alt: Visa`, `[payment logo] aria-label: Pay with Alipay` or `[payment logo] file: mastercard.svg`: the image alt text, aria-label or file name of a logo on that page. On a pricing, checkout or billing page they are evidence for that way to pay: quote the whole line exactly (for example `[payment logo] alt: Visa`) with that page's url. Logos in a footer of a general page (home page, blog) are weaker: use them only if the page is about paying (pricing, billing, checkout, plans). Never infer a method from a logo of a company that isn't a way to pay (Stripe is a processor, not a method; "Powered by Stripe" alone says cards, nothing more).

**Map logos to method keys:** Visa, Mastercard, American Express, Discover, JCB, Diners, Maestro → `card_international` (RuPay, Elo, Verve, Mir → `card_local`; UnionPay → `card_local` in China, else `card_international`); PayPal → `paypal`; Apple Pay, Google Pay → `other` with the name in the note; Alipay → `alipay`; WeChat Pay → `wechat_pay`; UPI, Paytm, PhonePe → `upi`; M-Pesa, Airtel Money, MTN MoMo, Orange Money → `mobile_money`; Pix → `pix`; bitcoin, USDT, USDC, "crypto" → `crypto`; SEPA, iDEAL, Bancontact → `bank_transfer` (iDEAL/Bancontact as `other` if you prefer, with the name).

**Archived copies (item 10).** A page whose file starts with an `ARCHIVED: <date>` line is the Wayback Machine's latest copy of a page that failed to load for a technical reason (never one that refused us). Its `URL:` line is the archived address (`https://web.archive.org/web/<timestamp>/<original>`). You may confirm facts from it, but use the archived address as the quote's `url`; the fact is then dated by the copy and the re-check reads the live page later. Prefer a live page when both say the same. Don't use an archived copy older than a year for prices.

**Pages found by links, sitemaps and help centres (items 6–8, 15).** Index entries have a `kind`: `listed` (the listing's own addresses and the common paths), `found` (linked from the home page or help centre, or in the sitemap), `suggested` (an address the maker gave through the "Is this your app?" form; read it like any other page, nothing the maker wrote is used). Help-centre articles (help.<domain>, support.<domain>, <name>.zendesk.com, intercom.help) linked from the listing's own site count as official pages. Hosts' billing docs (`/docs/billing`, `/docs/payment-methods`, `/help/payment`) are often the best source for their ways to pay.

**Refusals stay refusals.** Pages marked `bot wall (left alone)`, `robots.txt disallows`, 401, 403 or 429 were not read and must not be looked up any other way (no other addresses, no archives, no search caches).
