# CLAUDE.md

This file guides Claude Code when working in this repository.

## Overview

CleverFox (live at https://cleverfox.sala.company/ since decision 124; the old https://jamalxcode.github.io/CleverFox/ address redirects there) is a global catalog of AI models, web AI apps and AI hosting, with access information built in. The two carry equal weight:
- **Catalog:** models from every source (Hugging Face, Ollama, GitHub, Kaggle, ModelScope, API-only providers), web AI apps, and hosting providers by data-center location. Obscure listings sit alongside well-known ones.
- **Access from anywhere:** for people outside the US, whether a listing is available in their country, how to pay without an international card (crypto, mobile money, UPI, Pix, app-store billing and others), what's free, whether a model runs locally, language support, and local data centers.

It is a metadata directory: it links to official sources and never hosts model files, runs inference, provisions servers or takes payments.

Read `docs/TODO.md` (outstanding tasks), `docs/SPECIFICATION.md` (the spec, including user journeys, competitors and what we're aiming for), `docs/WORKFLOW.md` (the daily pipeline, data flow and how changes and research are made), `docs/BUSINESS-RULES.md` (every rule and number the code applies), `docs/INTERFACE-RULES.md` (how pages look and behave), `docs/DESIGN-IDEAS.md` (built, planned, open and turned-down ideas), `docs/LESSONS.md` (lessons learned) and `docs/DECISIONS.md` before design or data decisions. `docs/archive/` is history only.

## Current state

The site is live with about 5,140 listings: about 3,430 models, 840 datasets, 760 apps and 110 hosts. **573 of the 853 apps and hosts are verified** (first full scan with decision 127, 25 Dec 2026): by review, their facts compared with their official pages with quotes (decisions 67, 117, 118), or by rules from official data (App Store, open-source licences, Hugging Face ZeroGPU docs; 154 listings); every checked price or payment fact shows ✔ on its own, and the rest are flagged "not yet verified" and kept out of picks and guides. It combines:
- researched seed records;
- daily imports from Hugging Face and the Ollama library;
- independent benchmarks (Epoch AI);
- Wikidata publisher countries;
- API providers per model (Hugging Face Inference Providers, OpenRouter);
- an App Store check and Google Play payment methods per country;
- a daily re-check of access pages;
- LM Studio's model catalog (every scan; matched listings get "Open in LM Studio" and `lms get`, new originals added 25 a scan; decision 130);
- ModelScope (every scan; matched listings get a ModelScope download, new models added 25 a scan), a labelled Pirate Face link and a "From mainland China" fold with hf-mirror.com (decision 105);
- discovery: X, Hugging Face new releases, llm-releases.com, GitHub new projects and releases, YouTube, Replicate (new models become candidate listings, with publisher names mapped as `replicate:<owner>`; token set 19 November), and with no sign-up: OpenRouter's new models, AI makers' news feeds (`data/announce-feeds.json`), Hugging Face Daily Papers, Hacker News launches, App Store searches in 20 countries, and Ollama's newest in quick scans (decision 83); free launch sources with X only to confirm (decision 121: API providers' model pages, ~280 makers' Hugging Face organisations, changelogs and docs sitemaps, Bluesky accounts, Techmeme, Google News if its robots.txt allows, Chinese labs' GitHub; X looks each launch up once on the maker's account, reads reactions only for the week's new listings, and pauses plainly when its budget or credits run out); for apps also App Store charts, China's register of generative AI services, makers' own apps, same-developer apps, Hugging Face Spaces, Homebrew, F-Droid, Wikidata and awesome lists, all researched from the apps' own pages (decision 108);
- pipeline safety and health: listings are never dropped (kept, re-checked, marked removed at source), bad imported records are quarantined, and a status page (`status/`) flags sources that drop or stop (decision 86) and lists what needs the owner under "Needs you" (decision 90; owner-only since decision 124);
- downloads by torrent: official magnet links from makers' own pages (decision 99) and verified community mirrors from OpenFace and NostrFace (decision 109; NostrFace also gives datasets), each file checked against the maker's Hugging Face original, open licences only (decision 100); both re-read every scan, and OpenFace's open-licence models that CleverFox lacks are imported 25 a scan (decision 101);
- on each listing, "Reactions on X" and "Videos on YouTube" buttons, plus up to 3 collected YouTube videos that name it (decision 73), and on listing pages a "What people show on YouTube" panel with reviews (decision 78).

cron-job.org starts the workflow 3 times a day, and `tools/mode.mjs` picks a full refresh or a quick scan. The site gives:
- picks ("Find what to use");
- how to start, and use it online;
- compare;
- guides and a glossary;
- New this week (with GitHub new projects and releases) and RSS (all new, plus one feed per capability under `feeds/`);
- return visits: a setup line, picks remembered, one next step, saved and recently viewed, "new for you", similar listings, and help for empty results (decision 77);
- answers at a glance: a verdict strip on every card and listing page, one question bar, picks first, folded filters, "Using it in [country]" with country-aware ways to pay, and labelled facts (decision 79);
- two titled sections on the main page, "Find what to use" and "Browse the catalog" (decision 87), side by side on wide screens under a top bar to every section (decision 89); three looks, Dark, In between and Light (decisions 80–82); community versions grouped under their originals (decision 86);
- cards with short verdict chips, maker monograms and signals (new, trending, X, YouTube), a Cards / List switch, Today's pick, keyboard shortcuts and fox reactions (decision 92), in a calm layout: one typeface, emojis only where they mean something, a More menu, one toolbar row, picks as tabs, shadows instead of borders (decision 93);
- a compact Find pane (decision 122): the question on one line with live picks, the top pick as a compact card and the rest as one-line rows, Your CleverFox folded into one line with tabs, and the question pinned on wide screens;
- after the owner's mockup (decision 123): country and language pickers in the top bar, navigation by intent (Find AI · Free AI · My country · Browse), payment chips, three picks side by side with a checklist (availability, language from evidence, cost), "My <country>" with ways to pay and Google Play carrier billing, a data budget with "Check a download", App Store icons for apps, a warm accent and a fox hero; the Find area spans the page with Browse below;
- compact cards (decision 120): name, maker, signals and buttons on one line, a short "sets it apart" line, the memory bar inside the fit chip, two or three columns, and List as the one-line view that opens in place;
- a Spotlight-like search: chosen choices as pills in the search box, suggestions as you type, and choices by family with live counts (decision 98, after the owner's Laserdot+ app), made compact in decision 119 (type switch in the search box, family buttons with popovers, a Popular row, worded search such as "free coding model in arabic", All filters sheet, sticky search, Copy link); call-outs that explain each choice (decision 94);
- cards that say what each listing is for and what sets it apart (languages, translation pairs, download rank for its task, what its name says it is, what it's built on, size; decisions 95 and 97), and how capable it is (an independent Epoch AI score in plain words, or a size class labelled as a rough guide; decision 96);
- ways to pay that state where they apply (`countries`, `except_countries`, `needs_card` on a payment method), with the Paying choices following the chosen country (decision 111);
- apps on shared sites (Hugging Face Spaces, GitHub, F-Droid, store-only apps) told apart by their page, and junk from the new app sources filtered and hidden with reasons (decision 112);
- capability choices including 🎵 Music and 🎞️ Movies, for apps and models, from each listing's own words (decision 110);
- "Your computer" in Your setup (system, memory, graphics card and its memory), which drives "Runs on my computer", the fit verdicts and the picks (decision 103);
- a friendlier page with the same depth: a country bar, an "In short" answer, friendly names, jargon tips, calm notes, ✔ ~ ? marks, one main button, a jump bar, sources by name (decision 113);
- an unlisted admin page (`admin/`): sources, verification ("Needs a URL", "Check before review", decision 127) and a 30-day activity timeline, newest first (decision 114);
- search-engine friendly pages (decision 125): JSON-LD from stated facts, canonical links, full preview tags, a dated sitemap, the address cleverfox.sala.company in every header, GoatCounter on every page;
- a freshness line;
- an interface in 6 languages (text added since decision 92 is English only for now).

Every deploy is gated by tests and a page check. What's left to do is in `docs/TODO.md`; open design questions are in spec section 19. Don't present them as decided.

## Commands

Node 22, no dependencies.

```sh
NODE_USE_ENV_PROXY=1 node tools/import.mjs [--quick]  # import from Hugging Face + Ollama into data/imported/ (the env var only matters behind a proxy)
npm test            # offline tests (X, re-check, providers, App Store, X post, run mode, slim records, discovery), then node tools/build.mjs --check: validate seed + imported records
node tools/ui-check.cjs --root .  # page check (phone widths, contrast); needs Playwright and axe-core (npm i --no-save axe-core)
node tools/benchmarks.mjs  # independent benchmarks into data/imported/benchmarks.json (Epoch AI; Artificial Analysis if AA_API_KEY is set)
npm run build       # validate and write data/meta.json, data/{models,datasets,apps,hosts}.json, data/catalog.json, listing pages under l/ and sitemap.xml
npm run serve       # python3 -m http.server 8000, then open http://localhost:8000
node tools/phone-check.cjs  # with the server running: no sideways scrolling on four phone sizes (needs Playwright)
```

## Files

- `img/`: the fox mascot (`fox.webp`), logo (`fox-logo.webp`), favicons and link-preview image (`og.jpg`; its URL in `index.html` is absolute, on cleverfox.sala.company). `img/source/` keeps the original artwork and the transparent cut-out; it isn't deployed.
- `i18n.js`: interface languages (en, ar, hi, pt, id, sw) for the main page chrome via `data-i18n` attributes; drafted translations, to be reviewed by native speakers.
- `you.js`: "Your CleverFox": saved listings, recently viewed, resume, "new for you since your last visit", calendar reminder, and data download, load and clear. Kept only in localStorage (`cf_you`); used by `app.js` and every listing page (decision 77).
- `picks.js`: top picks for "Find what to use" (task, device, country), from stated facts with reasons; imported by `app.js`.
- `index.html`, `style.css`, `app.js`, `render.js`: the page. Vanilla, no build step. `render.js` holds the listing rendering (pure string functions), shared by `app.js` and `tools/build.mjs`, which writes a static page for every listing under `l/` plus `sitemap.xml` and `robots.txt` (generated, not committed). The site address is `SITE` at the top of `tools/build.mjs` (https://cleverfox.sala.company/, with the `CNAME` file, decision 124). Keep `?v=__BUILD__` on asset links (to be replaced by CI, as in Flattery).
- `data/seed/*.json`: hand-entered records, the source of truth for now. Each record keeps `research_notes` (caveats, unconfirmed facts), which the build strips from the published catalog.
- `data/imported/*.json`: written by `tools/import.mjs`; not committed to main. CI stores them on the `data` branch (one commit, overwritten) and restores them before each build.
- `data/*.json`: generated by `npm run build` and not committed. The page loads `meta.json`, then one slim type file per tab (only what cards, filters, search and sorting need; `slim()` in `tools/build.mjs`). Opening a card fetches that listing's full record from `l/<type>/<publisher>/<name>/record.json`. `catalog.json` is the full download.
- `data/snapshots/<date>/`: frozen copies of the data collected (catalog, imports, benchmarks), for the record; not used by the build. Weekly snapshots are now automatic, as GitHub releases tagged `data-YYYY-Www` (`tools/snapshot.sh`, decision 104), so new dated folders are only for one-off requests.
- `data/corrections.json`: hand corrections (`hide`, `merge`, `keep`, `distinct` for apps sharing a site, decision 115; each with a reason) applied by the build's curation step, which also hides datasets below the quality bar and groups format re-uploads under their original (BUSINESS-RULES section 4).
- `data/store-payments.json`: payment methods Google Play accepts per country (official, Google Play Help); shown on apps sold through Google Play. `data/app-stores.json`: candidate official store ids for the App Store check. Both are hand-kept and listed as exceptions in `.gitignore`.
- `data/publisher-map.json` (hand-made: Hugging Face account -> organisation; organisations only) and `data/publishers.json` (generated from Wikidata by `tools/publishers.mjs` via the manual "Publishers" workflow; review changes before relying on them).
- `tools/benchmarks.mjs`: independent benchmarks (Epoch AI's own data, CC BY 4.0; Artificial Analysis if `AA_API_KEY` is set) into `data/imported/benchmarks.json`, matched to listings by name in the build. Credit the source wherever scores show.
- `tools/x.mjs`: X monitoring (needs the `X_BEARER_TOKEN` secret; skipped without it; runs after discovery). Since decision 121 only one look-up per launch the free sources found (the maker's own account, from `data/launch-makers.json`) and per-listing posts for listings launched in the last 7 days, within the `X_MONTHLY_READS` budget (paused until the 1st when it's used, or tried once a day after a 402), tone by word rules, into `data/imported/x.json` (links and counts only, never post text) and `x-state.json` (budget and cursor). Tested offline by `tools/test-x.mjs` (part of `npm test`). The build attaches `x_buzz` to listings; listing pages show the "What people say on X" panel.
- `tools/recheck.mjs`: daily re-check of access facts' source pages (fingerprints visible text) into `data/imported/recheck.json`; the build adds `access_check` (changed pages, gone pages, fact age) and listings show warnings. Tested offline by `tools/test-recheck.mjs` (part of `npm test`). It never edits facts.
- `tools/providers.mjs`: "use it online": API providers per model with prices (Hugging Face Inference Providers mapping, OpenRouter model list) into `data/imported/providers.json`; the build attaches `online` to models. Tested by `tools/test-providers.mjs`.
- `tools/appstore.mjs`: App Store check (confirms official ids by seller, countries per storefront, look-alike counts) into `data/imported/appstore.json`; candidates in `data/app-stores.json`. Tested by `tools/test-appstore.mjs`.
- `tools/xpost.mjs`: weekly X post of what's new (Mondays, off unless `X_POST_ENABLED` is `true` and the posting keys are set). Tested by `tools/test-xpost.mjs`.
- `glossary/index.html`: plain-language glossary (static). `guides/`, `new/` and `feed.xml` are written by the build.
- `tools/mode.mjs`: decides each workflow run's mode (full refresh if the last was 20+ hours ago, else a quick X scan; `none` on push). Tested by `tools/test-mode.mjs`. cron-job.org starts the workflow at 03:41, 11:41 and 19:41 UTC.
- `tools/slim.mjs`: the slim list records (models slimmed; apps and hosts keep their access block). Tested by `tools/test-slim.mjs`, which reads them back with `render.js` as the browser does.
- `tools/ui-check.cjs`: page check before deploy (phone widths 320 and 375, axe contrast in the three looks: light, in between and dark); needs Playwright and axe-core, which the workflow installs (`npm i --no-save`).
- `tools/save-data.sh`: saves `data/imported/` to the `data` branch with the checkout's credentials.
- `tools/fetch-pages.mjs` (workflow "Fetch pages for verification", daily at 05:17 UTC and by hand, output on the `pages-cache` branch with `retries.json`; seed listings first, then researched apps and hosts by reach, no cap on scheduled runs; extra paths, links, sitemaps, help centres, payment logos, retries and Wayback copies of pages that failed technically, decision 127) and `tools/apply-verification.mjs` (applies a review only with fetched pages and checked quotes; reviews of researched listings persist in `data/reviews/verifications.json`): the verification review (decisions 67, 117).
- `tools/autoverify.mjs` (decision 127, every full scan after `tools/appstore.mjs`): verification from official data by rules (App Store price and in-app purchases for confirmed ids, Google Play listing, F-Droid licence, the listing's own repository licence via the GitHub/GitLab/Codeberg API, Hugging Face's ZeroGPU statement plus the Space's Hub status) into `data/imported/autoverify.json`; the build applies it (`applyAutoVerify`): per-fact `check` on claims, verified (method automated, `verified_by_rules`) when every stated price or payment fact is checked. Tested by `tools/test-autoverify.mjs`.
- `tools/suggested-pages.mjs` (decision 127, every full scan): reads the "Is this your app?" issues (`.github/ISSUE_TEMPLATE/official-page.yml`, label `official-page`) and keeps only addresses on the listing's own site in `data/imported/suggested-pages.json`, which `tools/fetch-pages.mjs` reads. `tools/priority.mjs`: review order by reach and the "likely junk" rules, used by `tools/fetch-pages.mjs` and the admin page ("Needs a URL", "Check before review"). Tested by `tools/test-fetch-more.mjs`. `docs/REVIEW-BRIEF.md` is the brief for reviewer agents.
- `tools/discover.mjs`: Hugging Face new releases, llm-releases.com (robots.txt respected), GitHub new projects and watchlist releases (`data/github-watch.json`), YouTube official channels (`data/youtube-channels.json`; read through the Data API with the `YOUTUBE_API_KEY` secret, which also runs keyword search; RSS fallback), Replicate (public model list and collections, with the `REPLICATE_API_TOKEN` secret; `tools/import.mjs` turns new models into candidate listings), into `data/imported/discover.json` with per-source diagnostics; every scan (decisions 68, 70, 71, 75). Tested by `tools/test-discover.mjs`.
- `tools/launches.mjs`: free launch sources (decision 121), run by `tools/discover.mjs` every scan into `discover.json`: API providers' public models pages (`data/model-lists.json`; none has a keyless list), makers' Hugging Face organisations (`data/hf-makers.json`, 150 a scan), Bluesky author feeds (`data/bluesky-accounts.json`, links and counts only), changelogs and docs sitemaps (`data/changelogs.json`, fingerprinted like the re-check), Techmeme's feed, Google News searches (only if its robots.txt allows), labs' GitHub accounts (`github` in `data/launch-makers.json`), merged into `launch_signals` for X's look-ups, New this week and the admin page. Tested by `tools/test-launches.mjs`.
- `tools/health.mjs`: pipeline health after each build: per-source counts, a 30-day history, flags, the "Needs you" list (decision 90; hand-kept items in `data/needs-you.json`), `data/imported/health.json`, the `status/` page and the run's GitHub summary (decision 86). Tested by `tools/test-health.mjs`. The status page is unlisted and owner-only like `admin/` (no public links, noindex, Disallow in robots.txt; decision 124).
- `tools/torrents.mjs`: official torrents (decision 99): reads the makers' own pages in `data/official-torrents.json` every scan and keeps the magnet links found there, into `data/imported/torrents.json`; listings show them as "🧲 Official torrent". Never torrent indexes or third-party magnets. Tested by `tools/test-torrents.mjs`.
- `tools/mirrors.mjs`: verified community mirrors (decision 100): OpenFace's torrent catalog, kept only for open-licence, ungated models whose files match the maker's Hugging Face original at the same revision, into `data/imported/mirrors.json`; listings show "🧲 Community torrent mirror". Runs every scan (before and after the import); its open-licence models that CleverFox lacks become import candidates (decision 101). Tested by `tools/test-mirrors.mjs`.
- `tools/nostrface.mjs`: NostrFace (decision 109): its signed index of model and dataset torrents (`/api/catalog.json`), checked like OpenFace's (record id, open licence, ungated, every file against the Hugging Face original; OpenFace's checks reused for the same torrent), into `data/imported/nostrface.json`; shown where OpenFace has no mirror, else as "also indexed"; its open-licence models and datasets CleverFox lacks are imported 25 each a scan. Tested by `tools/test-nostrface.mjs`.
- `tools/modelscope.mjs`: ModelScope (decision 105): public OpenAPI, the 1,000 most downloaded plus the newest from the makers in `data/modelscope-watch.json` (with their Hugging Face account names), into `data/imported/modelscope.json`, every scan; the build attaches ModelScope downloads, `tools/import.mjs` adds 25 new models a run (from Hugging Face when there). Tested by `tools/test-modelscope.mjs`.
- `tools/lmstudio.mjs`: LM Studio (decision 130): `lmstudio.ai/hub-sitemap.xml`, the pages of new or changed model families and their versions, and the Hugging Face model cards of the files they use (for the original model), into `data/imported/lmstudio.json`, every scan before the import; the build attaches "Open in LM Studio" and `lms get` to matching listings, `tools/import.mjs` adds originals CleverFox lacks (25 a run, `lmstudio-tried.json`). Tested by `tools/test-lmstudio.mjs`.
- `tools/pirateface.mjs`: Pirate Face (decision 105): sitemaps and model pages only (its `/api` is closed to programs), into `data/imported/pirateface.json`; listings show a labelled link, never a magnet, for open-licence ungated models. hf-mirror.com is never read (robots.txt), only linked in "From mainland China". Tested by `tools/test-pirateface.mjs`.
- `tools/hostresearch.mjs`: hosting providers found automatically (decision 102): the regional watch list `data/host-watch.json` (Asia, MENA, China first; entries can name their AI product pages in `pages`, read first, decision 106), OpenRouter's API providers and hosting launches spotted on X, researched from their own pages by rules (GPU types, or for the watch list a stated GPU rental service, decision 107; data-center cities, kinds, free tier, ways to pay incl. regional ones) into `data/imported/hosts-researched.json` as "not yet verified" listings; every scan. Tested by `tools/test-hostresearch.mjs`.
- `tools/activity.mjs`: the admin page (decision 114): `admin/index.html` and `admin/activity.json` from the imported files: sources table and activity from today back 30 days. Tested by `tools/test-activity.mjs`.
- `tools/sitekey.mjs`: the identity key of a listing's site (decision 112): host name, or on shared hosts (Hugging Face, GitHub, F-Droid, App Store, Google Play) the page that names the app. Used by the build's identity check; tested by `tools/test-identity.mjs`.
- `tools/appsources.mjs`: nine more places apps are found (decision 108): App Store top charts in 20 countries, China's CAC register of generative AI services (PDFs read with `pdftotext`, matched to China App Store apps by exact name), model makers' own apps, other apps by listed developers, Hugging Face Spaces, Homebrew casks, F-Droid, Wikidata chatbots and four awesome lists, into `data/imported/app-sources.json`; candidates only, researched by `tools/autoresearch.mjs`. Tested by `tools/test-appsources.mjs`.
- `tools/autoresearch.mjs`: auto-research of queued apps, rules only (decision 85; 25 a scan, from every source in turn, decision 108): App Store listing and the app's own pricing, plans and FAQ pages, into `data/imported/apps-researched.json` as "not yet verified" listings with a quote for every fact. Tested by `tools/test-autoresearch.mjs`.
- `tools/import.mjs --x-only`: quick mode that only adds models and datasets announced on X.
- `tools/import.mjs`: bulk importer with inclusion and gap rules. It skips anything a seed record covers and keeps previous files if a source fails or shrinks.
- `.github/workflows/pages.yml`: on push, restores imports and deploys. Three times a day (cron-job.org, GitHub's schedule as backup) it runs discovery, then X (confirming launches, decision 121), imports (full refresh once a day, quick X-only fill-in otherwise) and saves to the `data` branch. Only public files are deployed. `data/seed/` stays out because it holds research notes.
- `tools/build.mjs`: the validator and catalog builder. It enforces vocabularies, claim provenance, ISO country codes, identity tests and access blocks, and derives `no_card_needed`.

## Flattery

`jamalxcode/flattery` is a **reference only**, not part of this project. Reuse its lessons and patterns (pipeline shape, last-known-good data, corrections file, freshness checks, GoatCounter snippet, accessibility checks), but never include it in CleverFox's environments, commits or scope.

## Intended architecture (from the spec)

- Static files on GitHub Pages at the custom domain `cleverfox.sala.company` (`CNAME` file, decision 124). Vanilla HTML/CSS/JS like Flattery. First load under 200 KB, excluding the search index. English interface with a country picker.
- A scheduled Node pipeline in GitHub Actions, modeled on Flattery (`jamalxcode/flattery`): scan -> extract -> normalize -> resolve identity -> verify at the primary source -> merge community reports and corrections -> persist (commit only on content change) -> pages, index, feeds -> deploy. No backend.
- Records share a base schema (spec 7.1) and come in three types: `model`, `app`, `host`. Apps, paid API distributions and hosts have an `access` block (spec 8a). It is global per listing, with country limits in each method's note.
- Automated inclusion rules, with gap rules for obscure, regional and no-card listings. A corrections file. No reports from people: X is the main source for announcements and feedback (replies and quotes), plus Reddit, forums, app-store reviews and news. Public feedback becomes `web_reported` claims linked to the posts; credible public scam reports drive `reported` and `dont_touch` warnings.
- Structured API data first (Hugging Face and other directories in bulk: models, datasets, documentation and external links). Whether AI classifies posts is an open decision. A labeled test set guards any extraction.
- Phases: 1 thin (models from HF, Ollama and API docs; top apps; hosting providers), 1.5 (more sources, offerings, hardware fit), 2 (templates, datasets, guides), 3 (pricing).

## Rules that must hold

- Never commit or publish model weights, datasets, VM images or other large resource files. Store only small metadata, original content and site assets.
- Never invent metadata. Unknown values stay `null` or explicitly unknown; AI output is not certification. Material claims keep their evidence URLs.
- Every record has a stable internal ID (`cf:model:<publisher>/<slug>`, never reassigned), `schema_version`, one entry per distribution (source, native ID, URL), availability and `verification_status` (`candidate`, `verified` = confirmed at the primary source, or `check_failed`).
- License, availability, parameters, benchmarks and release date carry their own source URL, source type (official / third_party / independently_verified) and observation time.
- Language, publisher region, formats and local readiness come from evidence or are `unknown`.
- Availability values are distinct: announced, downloadable, gated, API-only, discontinued/withdrawn, unknown. Announced is never shown as available.
- One model record per model across all sources; no two public records share a distribution URL or native ID. Models are hierarchical with typed relations (`variant_of`, `finetune_of`, `quantization_of`, `merge_of`, `adapter_of`, `successor_of`). Don't flatten versions or treat a quantization as a new family.
- Keep popularity, availability, compatibility, evidence and performance separate. No universal "best model" score. Open weights is not open source; parameter count is not a VRAM requirement; publisher benchmarks are not verified results; dataset access is not a reuse license.
- Records are never silently lost: mark withdrawals, deletions and broken links instead of dropping them. Connector or AI failures keep last-known-good data and surface freshness warnings. A successful scan must not imply every source refreshed.
- Secrets live only in workflow secrets; never in generated files, logs or client bundles. Respect each source's terms, rate limits (handle HTTP 429 with backoff) and attribution.
- Access facts carry a source, source type (`official`, `third_party`, `independently_verified`, `web_reported`) and observation time, or are `unknown`. Public (`web_reported`) claims never override official ones. List official payment routes and labeled authorized API aggregators only: no account resellers, gray-market top-ups or guides to getting around country restrictions or sanctions.
- Prices (later) are separate observations with source, timestamp, currency, billing unit, region and conditions. Never claim "cheapest" without equivalent configurations.
- Stay a public informational directory. No accounts, checkout, subscriptions or provisioning without a hosting-policy review (GitHub Pages disallows commercial SaaS/e-commerce use).
- Don't generate a page per filter combination; generate detail pages and compact indexes, and load full records only when needed.

## Conventions

- Design notes live in `docs/`:
  - `docs/BUSINESS-RULES.md`: every rule and number the code applies. Update it in the same commit whenever a rule or threshold changes.
  - `docs/SPECIFICATION.md`: the product spec. Update it when a decision changes the design.
  - `docs/DECISIONS.md`: numbered decisions with situation, decision and why. Add an entry whenever something is decided or reversed (mark old ones superseded, don't rewrite them), and move items out of its open list as they're settled.
  - `docs/INTERFACE-RULES.md`: interface rules (primary actions, defaults, continuation, privacy, look, accessibility, words). Update it when an interface rule changes.
  - `docs/DESIGN-IDEAS.md`: ideas by status; move an idea when it's built, decided or turned down.
  - `docs/LESSONS.md`: add a lesson when something broke, surprised us or took more than one try.
  - `docs/CONVERSATIONS.md`: a brief log of each design conversation or working session, newest first. Add an entry at the end of any session that discusses or changes the design. When the user pastes notes from another conversation, summarize them here and move lasting decisions into DECISIONS.md.
- Keep the shared GoatCounter snippet (endpoint `https://salacompany.goatcounter.com/count`) on every page once the site exists.
- Update this file with real commands (install, test, scan, build) once code exists.
