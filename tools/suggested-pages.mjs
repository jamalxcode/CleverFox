// "Is this your app?" (decision 127, item 19): makers tell CleverFox the address of their official pricing or plans
// page through a GitHub issue form (.github/ISSUE_TEMPLATE/official-page.yml, label `official-page`). This step reads
// open issues and accepts an address ONLY if it is on the listing's own site: the same registrable domain as the
// listing's url or official_urls, and not a shared site (Hugging Face, GitHub, the app stores...). Accepted addresses
// join that listing's fetch list (tools/fetch-pages.mjs). Nothing else in the issue is used, and no issue is commented
// on or closed. Accepted addresses are kept (never silently lost); a failed read keeps the last file.
//
// Usage: node tools/suggested-pages.mjs    (GH_TOKEN or GITHUB_TOKEN; GITHUB_REPOSITORY, default jamalxcode/CleverFox)
// Output: data/imported/suggested-pages.json
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { domainOf, SHARED_SITE } from './sitekey.mjs';
import { registrableDomain } from './autoresearch.mjs';
import { loadListings } from './autoverify.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(root, 'data', 'imported', 'suggested-pages.json');
export const LABEL = 'official-page';
export const RULES = { perPage: 100, maxPages: 3, maxUrlLength: 300 };

// The two answers of the issue form ("### Listing", "### Official pricing or plans page").
export function parseIssue(body) {
  const field = (label) => String(body || '').match(new RegExp(`###\\s*${label}[^\\n]*\\n+([^\\n]+)`, 'i'))?.[1]?.trim();
  const listing = field('Listing'); const page = field('Official pricing or plans page');
  return { listing: listing && listing !== '_No response_' ? listing.replace(/[`\s]/g, '') : null, page: page && page !== '_No response_' ? page.replace(/^<|>$/g, '').trim() : null };
}

// Accepted only when the address is on the listing's own site.
export function acceptPage(rec, page) {
  if (!rec) return 'no such listing';
  let u; try { u = new URL(page); } catch { return 'not an address'; }
  if (u.protocol !== 'https:' && u.protocol !== 'http:') return 'not a web address';
  if (page.length > RULES.maxUrlLength) return 'address too long';
  if (/^\d+\.\d+\.\d+\.\d+$|^\[/.test(u.hostname) || u.username || u.password) return 'not a site name';
  const host = domainOf(u.href);
  if (host in SHARED_SITE || /(^|\.)huggingface\.co$|(^|\.)github\.com$|(^|\.)apple\.com$|(^|\.)google\.com$/.test(host)) return 'on a shared site, not the listing\'s own';
  const own = new Set([rec.url, ...(rec.official_urls || [])].map((x) => { const d = domainOf(x); return d && !(d in SHARED_SITE) ? registrableDomain(d) : null; }).filter(Boolean));
  if (!own.size) return 'the listing has no website of its own';
  if (!own.has(registrableDomain(host))) return `not on the listing's own site (${[...own].join(', ')})`;
  return null;
}

export function intake(issues, listings, prev = {}, now = new Date().toISOString()) {
  const byId = new Map(listings.map((r) => [r.id, r]));
  const out = { checked_at: now, listings: JSON.parse(JSON.stringify(prev.listings || {})), rejected: [] };
  for (const is of issues) {
    if (is.pull_request) continue;
    const labelled = (is.labels || []).some((l) => (l.name || l) === LABEL);
    if (!labelled && !/^Official pricing page:/i.test(is.title || '')) continue;
    const { listing, page } = parseIssue(is.body);
    if (!listing || !page) { out.rejected.push({ issue: is.number, reason: 'listing or address missing' }); continue; }
    const why = acceptPage(byId.get(listing), page);
    if (why) { out.rejected.push({ issue: is.number, listing, reason: why }); continue; }
    const url = new URL(page).href;
    const list = out.listings[listing] ||= [];
    if (!list.some((x) => x.url === url)) list.push({ url, issue: is.number, accepted_at: now });
  }
  return out;
}

export async function readIssues({ repo = process.env.GITHUB_REPOSITORY || 'jamalxcode/CleverFox', token = process.env.GH_TOKEN || process.env.GITHUB_TOKEN, fetchImpl = fetch, sleep = (ms) => new Promise((r) => setTimeout(r, ms)) } = {}) {
  const all = [];
  for (let page = 1; page <= RULES.maxPages; page++) {
    let res;
    for (let i = 0; i < 3; i++) {
      res = await fetchImpl(`https://api.github.com/repos/${repo}/issues?state=open&per_page=${RULES.perPage}&page=${page}`, { headers: { accept: 'application/vnd.github+json', 'user-agent': 'CleverFox/1.0 (+https://cleverfox.sala.company/)', ...(token ? { authorization: `Bearer ${token}` } : {}) } });
      if (res.status !== 429 && !(res.status === 403 && res.headers?.get?.('x-ratelimit-remaining') === '0')) break;
      await sleep(Math.min(+(res.headers?.get?.('retry-after') || 30) * 1000, 120000));
    }
    if (!res.ok) throw new Error(`GitHub issues: HTTP ${res.status}`);
    const batch = await res.json(); all.push(...batch);
    if (batch.length < RULES.perPage) break;
  }
  return all;
}

async function main() {
  mkdirSync(dirname(OUT), { recursive: true });
  const prev = existsSync(OUT) ? JSON.parse(readFileSync(OUT, 'utf8')) : {};
  try {
    const out = intake(await readIssues(), loadListings(root).concat(), prev);
    writeFileSync(OUT, JSON.stringify(out, null, 1) + '\n');
    console.log(`Suggested pages: ${Object.values(out.listings).flat().length} accepted addresses for ${Object.keys(out.listings).length} listings; ${out.rejected.length} not accepted`);
  } catch (e) { console.warn(`Suggested pages not read, keeping the last file: ${e.message}`); }
}
if (process.argv[1] === fileURLToPath(import.meta.url)) main();
