# CleverFox: workflow

How the data flows, what runs when, and how changes are made. Rules and numbers are in [BUSINESS-RULES.md](BUSINESS-RULES.md); why each choice was made is in [DECISIONS.md](DECISIONS.md).

## 1. The daily pipeline

`.github/workflows/pages.yml` ("Import and deploy") runs **three times a day**. cron-job.org starts it at 03:41, 11:41 and 19:41 UTC through GitHub's API, as Flattery does: `POST https://api.github.com/repos/jamalxcode/CleverFox/actions/workflows/pages.yml/dispatches`, body `{"ref":"main"}`, with a fine-grained token limited to this repo (*Actions: read and write*). GitHub's own schedule (05:07, 13:07, 21:07) is a late backup.

Every scan (quick and full) runs discovery before X (decision 121): free launch sources find new launches (API providers' model pages, ~280 makers' Hugging Face organisations, changelogs, Bluesky, Techmeme, Google News if allowed, Chinese labs' GitHub), and X is asked only to confirm them, once per launch. `tools/discover.mjs` reads: Hugging Face new releases, llm-releases.com, GitHub new projects and watchlist releases (with the workflow's own GitHub token), and YouTube (official channels' uploads and keyword search, both through the Data API with `YOUTUBE_API_KEY`, since the channels' RSS feeds answered 404). With no sign-up, it also reads OpenRouter's new models, AI makers' news feeds, Hugging Face Daily Papers, Hacker News launches and, once a day, App Store searches in 20 countries (decision 83). Quick scans add Ollama's newest models. After the build, `tools/health.mjs` records what each source brought and flags problems, on the status page and in the run's summary. Imported records that fail validation are quarantined rather than stopping the deploy, and listings that leave the top lists are kept and re-checked (decision 86). After discovery, `tools/autoresearch.mjs` turns up to 8 queued apps a run into "not yet verified" listings with quoted facts from their App Store listing and their own website (decision 85). In full refreshes it runs before the App Store check, which then adds their countries. With `REPLICATE_API_TOKEN`, it also reads Replicate's public model list and collections; new official or used models become candidate listings (`tools/import.mjs`), and listings of the same model get Replicate under "Use it online" (decision 75). Every scan also reads ModelScope (`tools/modelscope.mjs`, before the import: its most downloaded models and the newest from watched makers; decision 105) and, after the import, Pirate Face's sitemaps and model pages (`tools/pirateface.mjs`). The build then attaches up to 3 of those videos to each listing whose name they mention (`yt_videos`, official channels first; decision 73).

`tools/mode.mjs` decides each run's mode:
- **full:** the first run 20 or more hours after the last full refresh. It does every step below.
- **x:** the other runs, a quick scan. It does the X scan, then `import.mjs --x-only` (fill in models and datasets announced on X from Hugging Face) and `providers.mjs`, then build, save and deploy.
- A manual run can force `full` or `x`.

In order:

1. **Restore** the last imports from the `data` branch into `data/imported/`.
2. **Discovery, then X** (decision 121). `tools/discover.mjs` (with ModelScope and the other discovery tools) runs first; its free launch sources (`tools/launches.mjs`: API providers' model pages, makers' Hugging Face organisations, changelogs, Bluesky, Techmeme, Google News if its robots.txt allows, labs' GitHub) write `launch_signals` into `discover.json`. Then the **X step** (`tools/x.mjs`, needs the `X_BEARER_TOKEN` secret; the read budget is the `X_MONTHLY_READS` variable) looks each new launch up once on its maker's own X account and reads posts about listings launched in the last week (tone, likes, "praised"). The old broad X searches are off. When the month's budget is used, X pauses until the 1st; when X answers 402 (credits used up), it pauses and tries once a day. Output: `x.json`, `x-state.json`.
3. **Import** (`tools/import.mjs`). Hugging Face models and datasets and the Ollama library, with the inclusion, gap and quality rules. New models announced on X, archived by OpenFace or published on ModelScope can come in too (25 a run each; ModelScope ones from Hugging Face when they're there). Output: `models.json`, `datasets.json`.
4. **Benchmarks** (`tools/benchmarks.mjs`): Epoch AI, plus Artificial Analysis if `AA_API_KEY` is set. Output: `benchmarks.json`.
5. **Use it online** (`tools/providers.mjs`): which API providers serve each model, with prices, from Hugging Face's provider mapping and OpenRouter's model list. Output: `providers.json`.
6. **App Store check** (`tools/appstore.mjs`): confirms official App Store ids by seller, checks which countries' App Stores carry them (rotating), and counts look-alike apps. Output: `appstore.json`.
7. **Access re-check** (`tools/recheck.mjs`). It fingerprints the source pages of every access fact (pricing, payments, countries) and notes changes and pages that are gone. Output: `recheck.json`.
8. **Test and build** (`npm test`, `npm run build`):
   - validate every record;
   - curate: apply the corrections file, the dataset quality bar, and group re-uploads under their original;
   - attach benchmarks, X buzz and re-check results;
   - derive answers and hardware;
   - write the slim list files, `catalog.json`, a page and `record.json` per listing, the sitemap, and pages for grouped or hidden listings.
9. **Save** `data/imported/*.json` to the `data` branch as one overwritten commit, so daily changes don't grow the history. Once a week (the first run of each ISO week) `tools/snapshot.sh` also saves the catalog, imports and meta as a GitHub release tagged `data-YYYY-Www` (decision 104).
10. **Assemble and deploy** the public files only (`data/seed/` stays private because it holds research notes), with `__BUILD__` replaced by the commit id.

**Safety rules:**
- Every step keeps the last good data if a source fails or shrinks below 80%.
- X and the re-check are skipped or degrade quietly without their secrets or network.
- A push to `main` runs only steps 1, 8 and 10: it builds and deploys what's committed, without importing.

## 2. Data flow

```
free launch sources ──┐
Hugging Face, Ollama,─┤
ModelScope, OpenFace, │
NostrFace,            │
Pirate Face           │
X (confirmations) ────┼─> data/imported/*.json ─┐
Epoch / AA ───────────┤   (data branch)         │
source pages ─────────┘                         ├─> tools/build.mjs ─> data/*.json, l/**, sitemap ─> GitHub Pages
data/seed/*.json (researched, in main) ─────────┤
data/corrections.json (hand fixes, in main) ────┘
```

- **Seed records** (`data/seed/`): researched apps, hosts, API providers and some models. These are the source of truth for access facts. Each record has `research_notes`, which are stripped before publishing.
- **Imported records**: regenerated daily and never edited by hand. To fix one, use `data/corrections.json`.
- **Generated files** (`data/*.json`, `l/`, `new/`, `feed.xml`, `sitemap.xml`): built at deploy time and not committed. `.gitignore` ignores `data/*.json`, so a hand-kept file there (like `corrections.json` or `app-stores.json`) needs an exception line, or it never reaches the repo.

## 3. How changes are made

Work happens in Claude Code sessions and is pushed straight to `main`, which deploys within minutes.

**Code or design change:**
1. Change the code.
2. Run `npm test`, plus `npm run build` and a browser check (`npm run serve`, `node tools/phone-check.cjs`).
3. Update the docs in the same commit:
   - BUSINESS-RULES for any rule or number;
   - DECISIONS for what was decided and why;
   - SPECIFICATION if the design changed;
   - CONVERSATIONS for the session;
   - CLAUDE.md for new files or commands.
4. Push to `main` and check the deploy succeeded.

**Researching new listings** (apps, hosts, API providers):
1. Brief researchers in parallel, one per region or kind. Each writes records in the seed format with a source for every fact, and validates them with `node tools/build.mjs --check` in a scratch copy.
2. Review before merging. Remove anything that breaks the access rules:
   - card checkouts presented as non-card payment;
   - methods that only apply to another edition of a product;
   - generic wrapper apps;
   - guesses.
   Note each removal in the record's `research_notes`.
3. Records are `verified` only when the official page was actually read; otherwise they're `candidate`. The daily re-check then watches their source pages.

**Adding a hosting provider to automatic research** (decisions 102 and 106): add its own site to `data/host-watch.json`, and in `pages` its GPU server, AI cloud or API pricing pages (found by searching its site, never a reseller or news story). The next scan reads them; check `hostresearch-state.json` on the `data` branch for why a provider was skipped (not readable, no GPU names or per-token prices found). A page drawn by scripts reads as empty, so pick a plain product or docs page where there is one. Before changing the rules for a skipped provider, read its page and see why (decision 107: no GPU model named, prices on another page, a moved site, or a new way of writing prices).

**Adding a launch source** (decision 121): a maker's models page goes in `data/model-lists.json` (with a pattern for its model names; check it on the page's visible text), a changelog or docs sitemap in `data/changelogs.json`, a Hugging Face organisation in `data/hf-makers.json` (`core: true` only for makers in `data/launch-makers.json`), a Bluesky account in `data/bluesky-accounts.json` (a maker only on its own domain handle), a maker's X account, aliases and GitHub accounts in `data/launch-makers.json`. Check robots.txt first. The first read is a baseline; the admin page shows each page's and account's last result.

**Verifying listings** (decision 67):
1. Start **Fetch pages for verification** in GitHub Actions. It renders JavaScript-only pages in a headless browser, never gets around sites that refuse bots, and saves what it has after 35 minutes. (tick "all" to include verified listings for a re-check). It saves each listing's official pages as readable text to the `pages-cache` branch.
2. Bring them into the session: `git fetch origin pages-cache` and `git archive FETCH_HEAD | tar -x -C <dir>`.
3. Review in groups, comparing every stated fact with the pages and quoting each confirmation or correction exactly.
4. Apply with `node tools/apply-verification.mjs --pages <dir> --date <YYYY-MM-DD> <review files>`, which rejects any listing with a quote that isn't on its page.
5. Run `npm test`, which includes the 30-word description limit, then commit.

**Fixing or removing a listing:** add an entry with a reason to `data/corrections.json`:
- `hide` to remove a listing;
- `merge` to list it as another version of another listing;
- `keep` to list a dataset despite the quality bar.

Its old page then explains where it went.

**Saving the data on request:** copy the current catalog, imports and benchmarks into `data/snapshots/<date>/`. Weekly copies are automatic, as GitHub releases (decision 104).

## 4. Settings

| Setting | Where | What it does |
|---|---|---|
| `X_BEARER_TOKEN` | repo secret | Turns on X scanning |
| `X_MONTHLY_READS` | repo variable | Monthly X read budget (default 10,000; set to 2,000) |
| `HF_TOKEN` | repo secret (optional) | Higher Hugging Face rate limits |
| `AA_API_KEY` | repo secret (optional) | Artificial Analysis benchmarks |
| `PRODUCT_HUNT_TOKEN` | repo secret (optional) | Product Hunt: top AI launches for the app research queue (a developer token from producthunt.com/v2/oauth/applications) |
| `REPLICATE_API_TOKEN` | repo secret (optional) | Replicate: new models and their tasks (a free account's API token; reading the model list costs nothing) |
| `YOUTUBE_API_KEY` | repo secret (optional) | YouTube official channels' uploads and keyword search (RSS fallback without it, which currently answers 404) |
| `X_POST_ENABLED` | repo variable (optional) | `true` turns on the weekly X post |
| `X_API_KEY`, `X_API_SECRET`, `X_ACCESS_TOKEN`, `X_ACCESS_SECRET` | repo secrets (optional) | X posting keys (OAuth 1.0a, read and write) for the weekly post |

X credits are shared with another project on the same X account, so keep the read budget modest and set a billing cap in the X developer portal. Since decision 121 X is only asked to confirm launches (a few look-ups a day); when credits run out it pauses by itself and the free sources keep finding launches.
