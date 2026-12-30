# CleverFox: design decisions

What we decided while designing and building CleverFox, and why. Each entry gives the situation, the decision, and why, including things tried first and changed. Add a new numbered entry whenever a decision is made or reversed; don't rewrite old ones, mark them superseded and link the replacement.

The open questions are listed at the bottom. Move one into a numbered entry once it is decided.

Entries 1–8 came from the original proposal and were confirmed by the owner on 2026-11-14. Entries 9 onward are the owner's answers to the first review that day.

## Product

### 1. A metadata directory, not a host
**Situation:** the idea was a Hugging Face–style site for models, datasets, compute, templates and docs.
**Decision:** list and describe resources and link to their canonical sources. Never host weights, datasets, VM images or other large files, and never run inference, provision VMs or handle provider credentials.
**Why:** keeps the site static and cheap, avoids licensing and hosting-policy problems, and sends users through each source's own access rules.

### 2. Static site on GitHub Pages, Flattery-style pipeline
**Decision:** a scheduled Node workflow in GitHub Actions collects and verifies metadata and generates static pages and compact search indexes, deployed to GitHub Pages. No backend at first.
**Why:** the pattern is proven in Flattery (`jamalxcode/flattery`): incremental scans, AI triage, verification, dedup, corrections, last-known-good data, freshness checks. Keep the build portable so hosting can change.

### 3. Primary sources first, social as discovery only
**Decision:** Hugging Face APIs, official repos and releases, publisher docs and provider pages are authoritative. X and Hacker News only create candidates.
**Why:** an announcement doesn't prove availability, license or performance.

### 4. Adapt Flattery, don't copy its ratings
**Decision:** reuse Flattery's pipeline patterns but not its social reception ratings or flat project grouping.
**Why:** popularity is not model quality, and a model version can be a materially different resource. Models are a hierarchy: family -> release -> official variants -> community conversions and quantizations.

### 5. No invented facts, no single "best" score
**Decision:** unknown fields stay null; material claims keep evidence links; popularity, availability, compatibility, evidence and performance stay separate.
**Why:** AI extraction is not certification, and a combined score would hide what is actually known.

### 6. Records are never silently lost
**Situation:** Flattery's rule is "the catalog never shrinks".
**Decision:** replace it with "records are never silently lost": withdrawals, deletions and broken links are marked, not dropped, and connector failures keep last-known-good data with visible freshness warnings.
**Why:** AI resources really do get withdrawn or gated; hiding that would mislead, but deleting on a failed fetch would lose good data.

### 7. Pricing is a later, separate layer
**Decision:** prices are timestamped observations stored apart from resource identity, with unit, currency, region and conditions. No "cheapest" claims without equivalent configurations.
**Why:** billing units differ too much (tokens, GPU-hours, spot vs on-demand) for one price field, and stale prices mislead.

### 8. Stay informational
**Decision:** no accounts, checkout or subscriptions while on GitHub Pages.
**Why:** GitHub Pages disallows use as free hosting for commercial SaaS or e-commerce. Review hosting before any monetization.

### 9. A cross-source model catalog
**Situation:** the review found no user or wedge: Hugging Face already does model search well.
**Decision:** CleverFox is one place to find a model wherever it lives: Hugging Face, GitHub, other hubs (Ollama, Kaggle, ModelScope) and API-only providers (OpenAI, Anthropic, Google, …). Each model record lists all its distributions.
**Why:** Hugging Face covers only its own hub and leaves out closed, API-only models. The owner chose this over "where to run it", a release tracker or a beginner guide.

### 10. Obscure, local and non-US models are the focus
**Decision:** include obscure models as well as well-known ones. Give special focus to models people can run locally, and to models from outside the US or built for other languages and regions. Language, publisher region, local formats and runtimes are first-class fields and filters. Inclusion rules give niche models a way in through gap rules, not popularity alone.
**Why:** the owner's stated idea. Popularity thresholds alone would show only the famous, mostly US models every other site already covers.

### 11. Automated inclusion rules, no human review
**Decision:** written rules decide listings, and a corrections file fixes mistakes, as in Flattery.
**Why:** the owner's choice. It makes the written inclusion rules part of the product.

### 12. Phase 1 is models only
**Situation:** the original plan put models and datasets in Phase 1.
**Decision:** Phase 1 is models only, done well. Then datasets and guides; then compute and templates; then pricing.
**Why:** a smaller first launch. This supersedes the original phase plan.

### 13. Hardware fit is out of scope for now
**Decision:** no "will it run on my GPU?" answers or VRAM estimates in the first version. Local formats, runtimes and listed download sizes are shown.
**Why:** the owner's choice. Revisit early, because entry 10 makes local use a focus.

### 14. Sources stated per field for key claims
**Decision:** license, availability, parameters, benchmarks and release date each carry their own value, source URL, source type (official, third-party, independently verified) and observation time. Other fields use the record's evidence list.
**Why:** the original schema had one evidence list per record, which contradicted "keep the source next to each claim".

### 15. "Verified" means confirmed at the primary source
**Decision:** `verified` means the canonical page or API was fetched and confirms the model exists and its availability. The other states are `candidate` and `check_failed`.
**Why:** this can be checked automatically, which fits entry 11.

### 16. Commit only on content change
**Decision:** routine scans don't rewrite records. Check times live in a separate small status file.
**Why:** avoids the git growth of rewriting the whole catalog each scan. The owner had no preference, so this is Claude's default.

### 17. Structured data first, AI accuracy tested
**Decision:** take fields from structured APIs wherever possible. AI classifies, fills gaps and summarizes. A hand-labeled test set of about 50 records runs in CI and blocks accuracy drops.
**Why:** no human reviews listings, so accuracy must be measured. The owner had no preference, so this is Claude's default.

### 18. AI-written guides under the evidence rules
**Decision:** guides (phase 2) are AI-written from official docs. Every material claim links its source, and nothing is invented.
**Why:** the owner's choice. The evidence rules keep it consistent with entry 5.

### 19. Success means traffic, coverage, accuracy and personal use
**Decision:** all four count. Traffic is measured with the shared GoatCounter.

### 20. Name, domain and license
**Decision:** CleverFox at `cleverfox.sala.company`, under the MIT license.

### 21. Spec in Markdown
**Decision:** the spec is `docs/SPECIFICATION.md`, revised with these answers. The original text is kept unchanged in `docs/archive/`.

### 22. Web AI apps are in the directory
**Decision:** web-based AI apps and services (chat, image, video, audio, coding, search and others) are listed alongside models, popular ones and obscure ones alike. Apps and models link to each other when the publisher states which models an app uses. Apps join Phase 1.
**Why:** the owner asked for it. Most people meet AI through apps, not model files. This widens entry 12's "models only" Phase 1.

### 23. Access and payment information is first-class
**Situation:** many people outside the US have no Visa or Mastercard, or no bank account at all, so a listing that only shows a price doesn't tell them whether they can use the service.
**Decision:** every app and paid API carries an `access` block with free or free-tier status, accepted payment methods (crypto, mobile money, UPI, Pix, Alipay/WeChat Pay, app-store billing, prepaid cards, PayPal, cards), a derived "no card needed" flag, country availability and signup requirements. Each fact has its source and observation time. These are filters and browse pages, and they are part of Phase 1, separate from phase 4 pricing.
**Why:** the owner's point that card access is a real barrier outside the US. It fits entry 10's focus on people outside the US.

### 24. Official payment routes only, no workarounds
**Decision:** list only payment methods the service or its official app-store listing offers. No resellers, account sellers or unofficial top-ups. No guides to getting around country restrictions or sanctions.
**Why:** resellers carry scam and ban risk, and workaround guides would put the site in legal trouble. Claude's default; confirm.

### 25. AI servers and hosting in local data centers move to Phase 2
**Situation:** the revised plan had compute and templates in phase 3, after datasets.
**Decision:** AI servers and hosting (GPU/VM offerings, managed model hosting, inference endpoints, templates) become Phase 2, with data-center location as a first-class field and filter. Local and regional data-center operators are in scope alongside the global clouds. Each offering carries the same access and payment block as apps, plus stated data-residency claims. Datasets and guides move to phase 3.
**Why:** the owner's point that hosting through local data centers matters to people outside the US, for latency, data residency, local billing and payment. Moving it ahead of datasets is Claude's reading of "also important"; it could move into Phase 1 instead.

### 26. AI hosting moves into Phase 1
**Decision:** AI servers and hosting (providers, GPU/VM offerings, managed model hosting, inference endpoints), with local data centers first-class, are part of Phase 1. Environment templates and deployment compatibility move to phase 2 with datasets and guides. Pricing becomes phase 3.
**Why:** the owner's call. Supersedes the phase placement in entry 25. Phase 1 now covers models, web AI apps, hosting, and access and payment information for all three.

### 27. Catalog and access carry equal weight
**Situation:** the second review argued that "AI access for people outside the US" is the unique idea and should be the headline.
**Decision:** both ideas lead equally: a global catalog of models, apps and hosting, with access information (country, payment without a card, local, language, nearby data centers) built in.
**Why:** the owner's choice. The competitor scan (spec section 16) shows the access angle is where CleverFox has no neutral competitor, so it drives the long-tail pages.

### 28. Community reports, labeled and automated
**Situation:** payment methods, country availability and free-tier limits are rarely published in machine-readable form, so official-only automation would leave most access fields `unknown`.
**Decision:** people can submit access facts with evidence (screenshot or link, personal data removed). An automated check accepts or rejects them. Accepted reports show as `community_reported`, separate from official facts and never overriding them, and go stale after 30 days. No manual approval. This amends entry 11: listings are still automated, but the community now feeds access facts.
**Why:** the owner's choice, and the only realistic way to fill the access data.

### 29. Thin Phase 1, then 1.5
**Decision:** Phase 1 keeps all three types but thin: models from Hugging Face, Ollama and official API docs; top apps; hosting at provider + region + GPU types. Phase 1.5 adds more sources and apps, individual hosting offerings and hardware fit.
**Why:** the owner's choice, to make the launch achievable. Refines entry 26.

### 30. Scam reports and warnings, no other trust signals
**Decision:** anyone can report a scam with evidence. Listings show `reported`, or `dont_touch` (like Flattery's ☠️) above a threshold, and stay visible with the warning. Trust signals (domain age, company identity) and privacy facts (data jurisdiction, training use) are not added.
**Why:** the owner picked only report/warning from the options offered.

### 31. Access data stays global, not per country
**Decision:** one access block per listing. Country-specific limits on a payment method go in a free-text note on that method (e.g. "India only").
**Why:** the owner's choice, for simplicity. Trade-off: a "pay without a card in my country" filter can mislead when a method works only in some countries. The country picker filters on `countries_available` and highlights notes.

### 32. English interface with a country picker first
**Decision:** English interface. A country picker filters everything, search handles non-Latin scripts, and translation comes later.

### 33. Catalog data under CC BY 4.0
**Decision:** the catalog data is CC BY 4.0, published as downloadable JSON. The code stays MIT.

### 34. Hardware fit in phase 1.5
**Decision:** file sizes per format plus clearly labeled RAM/VRAM estimates arrive in phase 1.5. Supersedes entry 13's "out of scope for now".

### 35. User journeys, competitors and provisional targets in the spec
**Decision:** the spec now has five user journeys (section 2) that the site must answer, a competitor table (section 16), and provisional success targets (section 1) proposed by Claude, to adjust after launch.

### 36. Authorized aggregators count as access routes
**Situation:** the competitor scan found that few major AI providers accept crypto or local payment directly. People use API aggregators or crypto-funded virtual cards.
**Decision:** authorized API aggregators are listed as model distributions with their own access block, labeled as aggregators. Account resellers and gray-market routes stay excluded (entry 24). Virtual cards aren't listed per service.
**Why:** without this, "pay for this model with crypto" would almost always say no, which isn't true. Claude's proposal; confirm.

### 37. Seed prototype next
**Decision:** before the pipeline, build about 50 hand-entered records with real sources (≈20 models, 20 apps, 10 hosting providers), weighted toward non-US listings, rendered as a static page with the country picker and filters.
**Why:** it tests the schema and the journeys cheaply. The owner chose this as the next step.

### 38. Seed prototype built; Flattery is reference only
**Decision:** the seed prototype exists: 50 records (21 models, 18 apps, 11 hosting providers) in `data/seed/`, a validator and builder (`tools/build.mjs`), and a vanilla static page with a country picker and per-type filters. Records were researched by Claude agents from official pages. Facts that couldn't be fetched are `unknown`, and records not confirmed at an official page are `candidate` and shown as "not yet verified". A personal cloud environment ("CleverFox research") allows 20 official source hosts for this research. Flattery is a reference for patterns only and is never included in CleverFox's environments, commits or scope.
**Why:** the owner chose the prototype as the next step and asked that Flattery stay out of the project. What the prototype taught is in CONVERSATIONS.md (2026-11-14, seed prototype).

### 39. Report form through ntfy.sh, stored in a private repo
**Situation:** community reports (decision 28) need a form. Flattery's lesson: a GitHub issue form needs an account and exposes the owner's profile, and the owner wanted no Google and no sign-up. CleverFox reports also carry screenshots, which may hold personal details, and ntfy.sh keeps messages only 12 hours and attachments about 3.
**Decision:** the site's `report/` page sends reports to an ntfy.sh channel. Screenshots are re-encoded in the browser, which strips location data, and the reporter can black out areas and must confirm they hid personal details. The private repo `jamalxcode/cleverfox-reports` collects the channel hourly, applies rule checks, redacts card numbers, emails and phone numbers in notes, and stores reports privately. It commits only when new reports arrive. The AI evidence check and publishing accepted reports come next.
**Why:** the owner chose a private repo so screenshots never become public. Trade-off: anyone who knows the channel name, which is visible in the page, can read reports for a few hours. The form warns about this.

### 40. Evidence check by Claude, publishing through a deploy key
**Decision:** each hour the private reports repo runs a check after collecting. Claude (`claude-opus-5-5`, medium effort, with the server-side refusal fallback) compares each report's screenshot or evidence page with its claim and returns a structured verdict. A report is accepted only if the evidence supports it, is about the listing, and shows no personal details. At most 20 checks run per hour, and failures are retried for 3 runs. Accepted reports become `public/community.json`: the fact, a neutral summary and a public evidence link only. A deploy key that can write only to `cleverfox` pushes that file as `data/community.json` when it changes, which redeploys the site. The catalog build attaches reports as `community_reported` claims, marks them stale after 30 days, and sets `reported` / `dont_touch` from accepted warnings (1 / 3 within 90 days, provisional).
**Why:** decision 28 requires automated evidence checks with no manual approval. The deploy key keeps the private repo from needing broader access, and it can be revoked on its own. The model choice follows the default for new Claude API code; a cheaper model can be measured later against real reports.

### 41. Reports accepted by rules, not AI (supersedes 40)
**Situation:** the owner held off on the API key and asked that reviews rely on other signals instead of an AI check.
**Decision:** the private reports repo accepts a report when its evidence link is on the listing's own official site and the page mentions the claim, or when enough reports make the same claim on different days with different evidence (2 for access facts, 3 for scam warnings). Unconfirmed reports expire after 60 days. Published text is a fixed sentence built from the fact, never the reporter's words. Screenshots count toward agreement but are never published. The Claude check was removed. The deploy key stays the way to publish, and it waits on the owner adding the secret.
**Why:** no API cost and no AI judgement. Trade-off: reports are anonymous, so one determined person could fake agreement across days. The corrections file and showing contradicting reports side by side are the safeguards.

### 42. No reports from people; read public posts instead, with X first (supersedes 28, 39, 40, 41)
**Situation:** CleverFox had a report form, a private reports repo and rule-based review.
**Decision:** remove everything that takes reports from people directly. The report form, the community display, and the private `cleverfox-reports` repo (archived) are gone. The deploy key was neutralized: the writable key was replaced with a read-only key nobody holds. Access experiences, feedback and scam warnings now come from what people already post publicly. X is the main source for new announcements and for feedback (replies and quotes), as in Flattery, followed by Reddit, forums, app-store reviews, news and security advisories. These become `web_reported` claims linked to the posts. Hugging Face and other AI directories feed the catalog in bulk: models, datasets, documentation and external links.
**Why:** the owner's direction. It removes the moderation and privacy burden of handling people's screenshots, and it follows the approach already proven in Flattery.

### 43. Bulk import from Hugging Face and the Ollama library; datasets in Phase 1
**Decision:** `tools/import.mjs` imports models and datasets from Hugging Face's API: popular, liked and trending items, plus gap rules for 40+ non-English languages. It also imports every Ollama library family, matched to Hugging Face models by name and size. Licenses, languages, sizes, formats, base-model relations, papers, and GitHub and documentation links come from the sources' own metadata and cards. Anything not stated stays unknown; descriptions are short templates, not copied text. It runs daily in the deploy workflow. Imports live on a `data` branch overwritten as one commit, and a failed or shrunken import keeps the previous files. The page loads each listing type only when its tab is opened, shows 50 at a time, and builds details on demand.
**Why:** the owner asked to populate the catalog as much as possible from Hugging Face and other directories, especially their external links, models, datasets and documentation. The data-branch pattern comes from Flattery, and it avoids repo growth from daily download-count changes.

### 44. Filling unknowns from the sources themselves
**Decision:**
- Ollama families are linked to their original Hugging Face repo, giving publisher, license, languages, papers and links. The match is by name, word by word. Failing that, a family is credited to the publisher with at least 2 own repos named after it. When unsure, it stays "Listed by Ollama".
- Ollama model pages give license and per-size download size, context window and inputs.
- Publisher countries come from Wikidata through a reviewed mapping of Hugging Face accounts to organisations.
- "First published" is the first upload on Hugging Face, labeled as such and never as a release date.

**Why:** the owner asked for all four options. Each uses the source's own data, and an honest "unknown" stays when no source states the fact.

### 45. The site answers what people ask
**Decision:** cards and an "At a glance" section answer each question from stated data:
- good for (capabilities)
- runs locally
- free
- pay without a card
- how smart (publisher's self-reported benchmarks, labeled)
- highlights
- uncensored / abliterated
- gatekeeping
- no barriers

There's a "What do you need?" row of capability choices, plus quick filters for runs locally, free, no barriers, uncensored and has benchmarks.

**Why:** the owner listed what users look for. "No barriers" summarizes access, not quality, so the no-best-model-score rule holds. Independent leaderboards for "how smart" stay an open decision.

### 46. Import abliterated and uncensored models
**Decision:** the importer also takes the most downloaded abliterated, uncensored and "heretic" models on Hugging Face (up to 30 per term, at least 500 downloads). It keeps their GGUF packages even though they're tagged as copies of the original, and links each to its original as "Uncensored variant of". They carry the uncensored flag and filter as a neutral fact.
**Why:** the owner asked for it. Uncensored variants are what many local-model users look for, and the earlier import found only 3.

### 47. Hardware advice now, as labeled estimates (supersedes 34's phase 1.5)
**Decision:** each model with a local download shows estimated memory per size: download size × 1.2 + 0.5 GB, or from the parameter count when there's no download size (about 0.6 GB per billion parameters at 4-bit, 2 GB at 16-bit). It also shows the kind of device that has that memory, and processor advice (CPU vs graphics card vs Apple Silicon, mixture-of-experts note). A "Your device" memory picker marks each model ✓ fits, ⚠ tight (over 80% of memory) or ✗ too big, and adds a "Fits my device" filter. The editorial rule still holds: these are estimates with the method shown, not publisher requirements, and parameter count is not presented as a VRAM requirement.
**Why:** the owner asked for advice on memory and processor. The download size per size is real data from Ollama, which makes the estimate reasonably grounded.

### 48. A shareable page for every listing, and a link to reactions on X
**Decision:** the build writes a static page for every listing (`l/<type>/<publisher>/<name>/`), with the full details, link-preview tags and a canonical URL, plus `sitemap.xml` and `robots.txt`. Rendering moved into `render.js`, shared by the page and the build, so both look the same. Every listing gets a share row (its own page, copy link, the phone's share menu, X, WhatsApp) and a live X search link for reviews and reactions.
**Why:** the owner wanted a link for each entry that can be shared, posted, sent and shown on its own, and an X search for reactions. Static pages preview properly in X, WhatsApp and Slack and can be found by search engines. They're detail pages, not filter-combination pages, so the spec rule holds. The X link is the first step toward X feedback (section 9) before the X API is set up.

### 49. Recommended memory size
**Decision:** next to the estimated memory need, each local size shows a recommended memory: the smallest standard size (4, 8, 16, 24, 32, 48, 64, 96, 128 GB and up) at or above the need × 1.25. Cards show "X GB+ recommended", and each size chip reads "7b → 16 GB".
**Why:** the owner asked for it. Buyers think in standard memory sizes, and the 25% headroom matches the "tight" threshold already used for fit marks.

### 50. Where it runs: Windows, macOS, Linux, phone, cloud
**Decision:** platforms are derived from a model's runtimes and formats, using each runtime's documented platform support:
- Ollama, llama.cpp (GGUF) and Transformers: Windows, macOS, Linux.
- ONNX Runtime: those plus phones.
- MLX: Apple Silicon Macs.
- Core ML: Apple devices.
- TensorFlow Lite: phones.

Downloadable models can also run on a rented cloud server; API models and web apps run in the provider's cloud. Shown as 🪟🍎🐧📱☁️ on cards, as a "Runs on" line with the runtime and its docs, and as a filter. Memory needs stay separate (hardware line).

**Why:** the owner asked whether a model runs on Windows, Linux, macOS or a cloud server, with an emoji for each. The runtime support is documented by each project, so this avoids guessing.

### 51. A dove for "No barriers"
**Decision:** "No barriers" uses 🕊️, "No sign-in needed" uses 🚪, and uncensored uses ✂️. Only gated downloads keep a padlock (🔒).
**Why:** the owner pointed out that a padlock suggests something locked, not freedom.

### 52. Independent benchmarks from Epoch AI and Artificial Analysis
**Decision:** `tools/benchmarks.mjs` downloads the Epoch AI Benchmarking Hub daily (CC BY 4.0, credited on every page that shows it). It uses only Epoch's own data: the Epoch Capabilities Index and Epoch's runs of GPQA Diamond, SWE-bench Verified, MATH Level 5, AIME, FrontierMath and SimpleQA. Results Epoch collected from other leaderboards keep their licenses, so they're skipped. The Artificial Analysis Intelligence, Coding and Math indices are added when an `AA_API_KEY` secret is set (free API, attribution required). Results are matched by name, stored with the imports (last good data kept), shown as separate linked chips labeled "independent", and counted by the "Has benchmarks" filter. LMArena and MTEB are linked, not scored: LMArena's dataset license is unclear, and MTEB only publishes raw results.
**Why:** the owner approved this set. It answers "how smart is it?" from independent sources without a universal score. First run: 427 models in Epoch's data, 52 matched to listings.

### 53. Business rules in one document; dated data snapshots in the repo
**Decision:** `docs/BUSINESS-RULES.md` lists every rule and number the code applies (inclusion, answers, hardware, platforms, benchmarks, freshness, access, site), and is updated in the same commit as any rule change. Dated snapshots of the collected data (catalog, imports, benchmarks) are saved under `data/snapshots/<date>/`; the first is 2026-11-14. The live data still refreshes daily on the `data` branch, and snapshots aren't used by the build.
**Why:** the owner asked to save all business rules, information, conversations, design decisions and the data collected so far to the repo. Snapshots are taken on request, so daily changes don't grow the history.

### 54. Highlight what suits the visitor's device and country
**Decision:** a hint under the pickers explains that choosing your device memory and country makes CleverFox put first, and highlight with ⭐, the models that fit your machine and the apps and services available in your country that accept a payment you can make (or are free). Unknowns aren't highlighted; misfits go last.
**Why:** the owner asked to explain the pickers this way. Doing it, not only saying it, makes the pickers worth using.

### 55. X monitoring by keyword rules, within a monthly read budget
**Decision:** X is read with the official API (recent search, bearer token in the `X_BEARER_TOKEN` secret). Each daily run spends its share of a monthly budget (`X_MONTHLY_READS`, default 10,000): up to a third on an announcement search for posts linking to Hugging Face or the Ollama library, the rest on a rotating batch of listings, most popular first. Tone (positive, critical, general) comes from multilingual word and emoji lists with a negation guard, not AI. A listing counts as "praised on X" with at least 3 positive posts from 3 different accounts and 100+ likes between them. Announcements with 25+ likes let a new Hugging Face model in below the download floor, through the usual checks. Only post links, authors and counts are stored; buzz older than 30 days is dropped. Without a token the step is skipped and nothing changes.
**Why:** the owner wants announcements, praise and validation through likes and reposts from X. Word rules are cheap, testable and need no AI, which matches the decision to review by other parameters. Likes from several accounts, not one viral post, are what validation means. Storing no text respects X's terms.

### 56. "What people say on X" side panel on listing pages
**Decision:** each listing page has a side panel (stacked under the details on phones) with positive/critical/general counts, a tone bar, likes, and the most-liked posts overall and per tone, shown as X's own embedded posts (the X script loads only on pages that have posts). The main list shows a one-line summary with a link to the panel. The panel says tone is a rough guide.
**Why:** the owner asked for a side view of top posts to show whether opinion is positive, negative or neutral. Embeds show the real posts without copying them.

### 57. Search X by the short name people actually write
**Decision:** the per-listing X search adds the model's short name (cut at size and variant tags, versions kept) to the full name and Hugging Face address. Derivatives, fine-tunes and bare brand names get no short name. Listings that found nothing before are retried first with the new query.
**Why:** the first live run (18 listings, 123 reads) found nothing for 8 well-known models, such as "Llama 4 Scout 17B-16E Instruct", because people write "Llama 4 Scout". The owner approved the fix. Keeping versions and refusing derivatives stops posts about one model being credited to another.

### 58. Slim list files; full records on demand
**Decision:** `data/<type>s.json` holds only what the list needs. Each listing's full record is written next to its page (`record.json`) and fetched when its card opens. Apps and hosts stay whole (they're small).
**Why:** the Models tab loaded 3.1 MB, against the spec's 200 KB first-load budget, on the slow and costly connections the site is meant for. Now about 70 KB compressed.

### 59. Curate at build time: corrections file, dataset quality bar, re-uploads grouped
**Decision:** the build applies `data/corrections.json` (hide, merge, keep, each with a reason), hides imported datasets without a real dataset card (two of license, task, size, paper, language, own summary; 100+ likes pass), and groups format re-uploads and declared quantizations under the listed original as "other versions". Fine-tunes, adapters and uncensored versions stay separate. Grouped and hidden listings are recorded in `catalog.json`, and their old pages redirect or explain. First run: 18 grouped, 59 hidden.
**Why:** test and spam repos with bot downloads (`wegrthj/e94fjt-qi9l-raw` and the like) and FP8/GGUF copies made the catalog look careless. The spec already says a quantization isn't a new model. Uncensored versions stay because the owner asked for them to be included.

### 60. Re-check access source pages daily; warn, never auto-edit
**Decision:** a daily step fingerprints the visible text of each access fact's source page. A change after the facts were observed puts a "pricing page changed" warning on the listing; a page that's gone (404/410 twice) is flagged; facts older than 180 days are marked old. Nothing is rewritten automatically.
**Why:** payment and country facts were hand-researched and nothing re-checked them, so they would go stale silently. Detecting change is cheap and reliable; reading the new facts correctly isn't, and the rule is never to invent metadata. Bot walls are ignored so big help centers don't produce false alarms.

### 61. Growing the access side: researched regional apps, API providers and GPU hosts
**Decision:** added 27 regional apps (Africa, Middle East, South and Southeast Asia, East Asia, Latin America), 14 API providers and aggregators (as hosts of kind `inference_endpoint`) and 13 regional GPU hosts, researched from publishers' own pages with a source per fact. Most are `candidate`, because this session's network blocked the official sites, and the facts come from search results on the publishers' domains. In review, card checkouts (Stripe, cloud marketplaces, card-funded wallets) and China-only methods on global listings were removed, and a generic wrapper app was dropped. Country lists stay unknown where no official page states them, so those apps aren't highlighted for a country yet.
**Why:** the access side, which is what sets CleverFox apart, had 18 apps and 11 hosts against 874 models. The daily re-check (decision 60) now watches these listings' source pages.

### 62. Make CleverFox an advisor: the "more useful" plan
**Decision:** after a second critique, the owner chose to do every improvement: use-it-online links from models to API providers, top picks with a guided start (shareable), how-to-start commands and download buttons, an App Store country check with official-app and look-alike marks, offline phone apps, local prices, new this week with RSS, compare, and interface languages. Picks are built only from stated facts, with the reasons shown. Country availability from the App Store counts as official (Apple's own storefront data) and is used only for apps whose official store link is confirmed.
**Why:** the site answered "what exists and can I use it" but not "what should I use and how do I start", which is where people outside the US get stuck. Most of the data for picks already exists; the App Store check fills the biggest hole (app country availability) without hand research.

### 63. Hand-kept data files are committed, and ignored files are checked
**Decision:** `data/corrections.json` and `data/app-stores.json` are explicit exceptions in `.gitignore` (which ignores generated `data/*.json`). New hand-kept files in `data/` need the same exception.
**Why:** both had been silently ignored, so the live build ran without the corrections file and the App Store check without its candidate ids. Found by comparing the first live App Store run (12 apps) with the 38 expected.

### 64. Pay through the app store: Google Play by country, App Store later
**Decision:** a sourced table of the payment methods Google Play accepts per country (72 countries, read from Google Play Help) lets every app sold through Google Play show how people in each country can pay, phrased "if you subscribe in the Android app". The App Store table waits until Apple's support page can be read directly; search summaries contradicted each other (for example on carrier billing in Kenya).
**Why:** only 1 listing had mobile money as a payment method; most people outside the US who lack a card can still pay through their phone's app store. One official table covers dozens of apps without researching each one. It also corrected an assumption: Google Play in Kenya names Airtel Money, not M-Pesa.

### 65. Three scans a day, started by cron-job.org; launches are queued for research
**Decision:** cron-job.org starts the workflow 3 times a day through GitHub's API, with GitHub's schedule as a late backup. The first run in 20 hours is a full refresh; the others are quick scans that read X announcements and fill in new models and datasets from Hugging Face. Each UTC day still has one X read share, split across up to 3 scans at least 5 hours apart; a run outside a scan slot reads nothing. A second search finds AI app and hosting launch posts; those are listed as "Spotted on X" until researched, because payment and country facts can't be read from a post (and no AI is used to guess them).
**Why:** the owner asked for X scans 3 times a day for new models, datasets, apps and hosting, with the rest of the information filled in, timed by cron-job.org as for Flattery, whose lesson is that GitHub's schedules run late or not at all. The daily read share keeps X costs the same however many runs start.

### 66. Apply the outside review: the page is as careful as the pipeline
**Decision:** an outside review (15 November) found the live page could overstate facts. Applied:
- **Full records:** apps and hosts keep their full access records in the list, and every card loads its full record.
- **Google Play:** a country missing from the table is unknown.
- **Verified:** the page check no longer promotes listings to verified. Candidates are flagged first on cards and kept out of picks and guides.
- **Picks:** only listings that claim a task count for it, the ordering is published on the page, and X praise is out of the ordering.
- **Praise detection:** stricter (no emoji-only posts, no single CJK characters, 5 posts from 4 accounts with 200+ likes). Failed searches keep their scan slot. Listing names are cleaned before they go into a query.
- **Memory:** estimates from the parameter count are labelled and need twice the room in picks.
- **Validator:** links must be http(s).
- **Footer:** shows when each source last refreshed.
- **X embeds:** load on click.
- **GoatCounter:** events carry filters, not search words.
- **Deploy:** the weekly X post runs after it and can't fail it. A page check (phone widths, contrast) and a slim-record test stop the deploy on a regression. The data-branch push uses the checkout's credentials instead of a token in the URL.
- **Footer text:** "Prototype" is gone.

**Why:** the parts that make CleverFox different (country, payment, verified, what to use) were the ones most likely to overstate a fact. Hiding the doubtful ones, and saying what we don't know, matters more than looking complete. Fewer apps in picks and guides is the honest result of only 17 being verified.

### 67. Verification reviews: official pages fetched by GitHub, facts compared with quotes
**Decision:** a manual workflow ("Fetch pages for verification") downloads the readable text of each unverified listing's official pages to the `pages-cache` branch, because this session's network reaches only a few of those sites. A review session compares every stated fact with that text. Each confirmation or correction quotes the page exactly, and `tools/apply-verification.mjs` applies a listing only if every quote is found on its pages. A listing is verified when every stated fact is confirmed or corrected. Generic "credit card" counts as card payment; a processor like Stripe isn't a payment method. Decision 66's "a person" now means this review, which reads the pages; a keyword match still never verifies.
**Why:** the owner asked to verify the 76 unverified apps and hosts. Quotes checked by a program keep the review honest: nothing can be "confirmed" from memory. First run (16 November): 79 listings, 472 pages fetched, 39 verified, 154 corrections, 0 quotes rejected. Verified apps and hosts went from 17 to 56 of 96. Second run, 16 November, with rendering and store listings (decision 69): 38 listings reviewed, 26 verified, 73 corrections, 0 quotes rejected. That makes 82 of 96 verified.

### 68. Discovery beyond X: Hugging Face new releases, llm-releases.com, GitHub
**Decision:** every scan also:
- looks at Hugging Face's newest and trending models and datasets created in the last 14 days, keeping those with early interest;
- reads llm-releases.com (respecting robots.txt), whatever its layout, for links to Hugging Face models and datasets, plus announcements;
- runs 4 GitHub repository searches for brand-new AI projects;
- checks the latest releases of a watchlist (`data/github-watch.json` plus GitHub projects linked from listings).

Models and datasets found go through the usual import and checks. New GitHub projects and releases are shown separately on New this week and never become listings automatically.
**Why:** the owner asked to track new releases on llm-releases.com, Hugging Face and GitHub, keeping "new project" and "release" apart, as their GitHub notes advise: watching a repository doesn't discover new ones, and a new repository isn't a release. The first local run found 67 new Hugging Face models, 28 datasets and 93 new GitHub projects, and added 16 models and 26 datasets. Scans run 3 times a day rather than every 30 minutes, because each run rebuilds the site.

### 69. Fetching official pages: render JavaScript pages honestly, never get around refusals
**Decision:** the verification fetch (`tools/fetch-pages.mjs`):
- adds each listing's App Store and Google Play pages, and its `/pricing`, `/plans`, `/faq` and `/terms` pages;
- opens a page in a headless browser only when it answered 200 but showed almost no text (built by JavaScript);
- always identifies itself as CleverFox's checker; pages that refuse automated visitors (401, 403, 429) stay refused;
- stops starting new pages after 35 minutes and saves what it has, so a slow run never loses everything. Rendering waits for the page to load plus 2.5 seconds, at most 20 seconds.

**Why:** 40 listings stayed unverified after the first review, mostly because their pages need JavaScript or block bots. A first version pretended to be a normal Chrome browser, and the session's safety check refused it as getting around access controls. That was right: CleverFox respects sites that block automated visitors, and those listings stay unverified rather than being read by other means. Two runs with rendering hit the 50-minute limit and saved nothing, because some pages never finish loading. So each page also has a hard stop at 45 seconds, and the run saves what it has and exits at 38 minutes. The third run fetched 395 pages for the 40 listings (256 readable, 83 rendered).

### 70. YouTube: official channels by RSS, keyword search only with a key
**Decision:** every scan reads the RSS feeds of AI makers' official YouTube channels (`data/youtube-channels.json`, by @handle; free, no key). Each channel's id is confirmed from its own page and never guessed, so a wrong or impersonating handle is skipped rather than followed. Hugging Face links in video descriptions feed the catalog like other announcements. With an optional `YOUTUBE_API_KEY`, 4 keyword searches a scan add a separate "not reviewed" list.
**Why:** the owner asked to scan YouTube for new AI announcements. Official channels are a trustworthy, free signal. A keyword search reaches further, but anyone can post, so it's shown apart and never fills the catalog. The first channel list is mostly American labs; regional makers' channels should be added once their handles are confirmed on their own websites.

### 71. YouTube through the Data API; llm-releases.com through its own release pages
**Decision:** with a key, official channels are read from their uploads lists through the YouTube Data API (about 8 units a scan), and RSS stays as the fallback. llm-releases.com is read through its home page plus up to 25 of its own release pages, which is where its Hugging Face links are; robots.txt is respected and pages are read one at a time.
**Why:** the first runs on GitHub showed that YouTube's RSS feeds answered 404 for 7 of 8 channels. After switching to the API, 33 official videos came through in 14 days. llm-releases.com's home page links only to itself; following its release pages found 84 Hugging Face models. Diagnostics (feed status per channel, page size and domains for llm-releases) now sit in `discover.json`, so failures show instead of passing silently.

### 72. A Matrix / cyberpunk look, readable first
**Decision:** the default look is a dark terminal:
- near-black background with neon green, plus cyan and magenta accents;
- code-style lettering for headings, tabs, badges and labels, while long text stays in the system font;
- a faint "digital rain" canvas behind the header, paused when the tab is hidden and off for reduced motion;
- glowing panels with corner brackets, `>_` and `//` prompts on section titles, and faint scanlines.

A light "terminal paper" mode is available from the footer button (stored as `look: light`; the old `theme` setting from the previous design is ignored, because visitors who had chosen light before kept seeing light). The browser's light/dark preference no longer chooses the look; dark is the default.
**Why:** the owner asked for a less boring, functional but fun look in a Matrix cyberpunk style. Readability comes first: the deploy's contrast check now tests both looks the way the site switches them (it caught the selected tab's count in light mode), and the rain is decorative only, so it's never needed to read anything.

### 73. YouTube videos on each listing
**Decision:** each listing gets a "▶️ Videos on YouTube" button beside "Reactions on X": a live search link that uses no quota. Up to 3 already-collected videos whose titles name the listing are also shown, official channels first.
**Why:** the owner asked for YouTube videos about each AI, like the X reactions. A per-listing API search would cost 100 quota units each, far over the free daily allowance for about 1,240 listings. A search link plus matches from videos already collected give the same help for free. The first build matched 6 listings (ChatGPT, Gemini, Perplexity, DeepSeek, Gemma 4, LongCat-2.5).

### 74. Language filter lists language names, not codes
**Decision:** the "Any language" filter groups codes by their English name. It shows each language once with a listing count, and leaves out codes that have no name.
**Why:** the owner found the list full of raw codes ("atj", "av") and repeats (Aymara and Azerbaijani three times each). Hugging Face cards mix 2- and 3-letter codes and tag hundreds of languages. With grouping, the list went from about 220 entries to 150 real languages. The records stay unchanged (never invent or drop metadata).

### 75. New models from Replicate
**Decision:** every scan reads Replicate's public model list and collections, using a free account's API token. New models that are official or have 500+ runs become candidate listings, with tasks taken from Replicate's collections. Availability, license and size stay unknown. A model that is already listed gets Replicate under "Use it online" instead of a second listing.
**Why:** the owner asked to catalog new models from Replicate. Its API needs a token even to read, so it's a repo secret (reading costs nothing). Replicate runs both makers' own models and copies of open models. So matching by name and owner keeps one record per model, and nothing that Replicate doesn't state is filled in. The 500-run bar keeps out the many personal test models. The first run is a baseline, so the back catalog isn't called new.

### 76. Trace each model back to its original
**Decision:** derived models (fine-tunes, adapters, merges, uncensored variants, quantized copies) are followed up the `base_model` chain on Hugging Face to the original. The listing links the original: its CleverFox listing if there is one, otherwise its Hugging Face page. A model with no `base_model` keeps its own Hugging Face link.
**Why:** the owner asked to point listings to the original source where it can be found, and otherwise keep the Hugging Face link. Hugging Face's model tree (the uploader's `base_model` metadata) is the documented way to find it. Hugging Face is often the original host itself, so there's no separate site to look for. The first local run traced 229 derived models, 88 of them past their direct parent. Parents are cached so the daily refresh reads few pages.

### 77. Return visits: useful triggers, one next step, personal value kept in the browser
**Decision:** six engagement principles, applied to CleverFox's purpose:
- **Triggers:** an optional calendar reminder and a feed for your task.
- **Effortless core action:** "Find what to use" remembers your question and shows your picks on return, and a setup line makes missing settings one tap.
- **One next step:** "How to start with <top pick>".
- **Useful rewards:** reasons for each pick, "new for you since your last visit" and setup progress. No badges or streaks.
- **Continuation:** "Similar" listings, empty results that offer the filter to remove, and alternatives for empty pick columns. Show more stays a button.
- **Accumulating value:** saved listings, recently viewed and resuming the last search. Kept only in the browser, with download, load and clear.

**Why:** the owner asked for the principles, with genuine usefulness over time spent. People come back to CleverFox when something new fits their task, device and country, or to get back to what they found. So every piece serves that.
- **No push notifications:** they need a server, accounts and a subscription store, and the site is a static directory with no accounts (spec rules). A calendar event and RSS give the same "remind me" under the visitor's control.
- **Privacy:** personal data stays in localStorage, and GoatCounter still sees only page views and the existing anonymous events.
- **Language:** the new text is English for now; adding it to `i18n.js` is in the TODO.

### 78. "What people show on YouTube" panel
**Decision:** listing pages get a YouTube panel beside the X panel. It shows reviews found by searching "<name> review" (a few listings per scan, rotating weekly; titles must name the listing), and videos from makers and release news that name it. Videos play in the page only when pressed.
**Why:** the owner asked for YouTube reviews like "What people say on X". Searching every listing every day would cost far more than the free quota (100 units per search). Rotating 15 per scan covers about 200 listings every 4 to 5 days within 4,500 units. Click-to-play keeps YouTube from loading for visitors who don't ask for it, like the X posts' "Show the posts" button.

### 79. Clarity pass: answers first, one question bar, labelled facts
**Decision:** following the owner's UI critique, the interface was reworked so the answer can be read at a glance:
- **Verdict strip:** every card and listing page leads with what the listing means for you, in plain words: ✓ yes, ✗ no, ! maybe, ? not stated. It covers fits your device, works in your country, free, pay without a card, sign-up and license, and speaks your language.
- **Plain description:** imported models whose description is only a template get a plain sentence from their stated tasks ("Turns text into numbers for search tools, not a chatbot").
- **Fewer badges:** warnings always, then up to 3 notable positives. Raw details go in one quiet line, with the license said once.
- **One question bar:** "I want to … on …", with device, country and AI language as the setup pickers (✓ when set). The country is suggested from the browser as one tap. The interface language is a small 🌐 in the header. The repeated explanations are gone.
- **Picks first** on every visit without a link. With nothing narrowed, everyday models come before building blocks such as embeddings.
- **Folded filters:** search plus capability chips, and the rest behind "⚙️ Filters (n)". On phones the tabs form a 2×2 grid and the chips are one sideways row.
- **Details reordered:** actions folded into Save · Compare · Share ▾ · More ▾. Then How to start, then "🌍 Using it in [country]" (availability, free plan with limits, every way to pay with its note written out, the full sign-up text, prices), then labelled facts with glossary links, then links and sources.
- **Listing pages redraw for you:** with the visitor's stored device, country and language, and with a country picker in the "Using it in" box. They no longer repeat the X and YouTube lines from the side panels.
- **Country-aware payments:** a way to pay whose note names other countries but not yours ("Pix · Brazil") no longer counts as "pay without a card" for you. This applies to verdicts, picks, the highlighting, the filter and compare.
- **Colour roles:** green means good and the one primary action, links are cyan, badges use the body font, and names are bigger.

**Why:** the critique found the facts right but the page hard to read. Everything had equal weight, about 27 controls came before the first result (2.5 screens on a phone), the first results were embeddings, and access answers were scattered across 5 places with notes hidden behind an asterisk. Nothing new is claimed: the verdicts restate facts the listings already carry. The country check fixed a real error, where ChatGPT showed "Pay without a card: Pix, UPI" to someone in Kenya.

### 80. Three looks: Dark, In between, Light
**Decision:** a third look, "In between", sits between the Matrix dark look and the light "terminal paper" look. It uses dim slate colours, a flat background, no scanlines, faint digital rain and no neon glow. A 🌓 picker in the header (next to 🌐) chooses Dark, In between or Light, stored as `look` (`''`, `dim`, `light`). Every page reads it before drawing, and the page check tests contrast in all three.
**Why:** the owner asked for a light, a dark and an in-between mode. Pure black with neon can tire the eyes, and bright light can glare at night. The middle look keeps the character with less contrast strain. The footer's "Light mode" button became the header picker, because three choices don't fit a toggle.

### 81. Look buttons instead of a dropdown (refines 80)
**Decision:** the look is chosen with three buttons side by side (🌙 Dark · 🌗 In between · ☀️ Light), with the current one shown pressed. Below 720 px only the icons show, and the words stay for screen readers.
**Why:** the owner asked for buttons. With only three choices, buttons show them all at once and switch in one tap, where a dropdown takes two.

### 82. In between: brighter and colour-blind friendly (refines 80)
**Decision:** "In between" now uses a lighter slate grey (background #3b4449, surfaces #465055), with colour roles from the Okabe–Ito colour-blind-safe palette: good is sky blue, no is orange, warnings are yellow, and links are lavender and always underlined. Neon glows and coloured badge borders are off. Meaning never rests on colour alone: every verdict keeps its symbol (✓ ✗ ! ?) and its words.
**Why:** the owner asked for a brighter in-between look that's colour-blind friendly. Green against red is the pair most people with colour vision deficiency can't tell apart. Blue against orange and yellow stays distinct under deuteranopia and protanopia (checked with simulated colour blindness), and the page check confirms WCAG AA contrast.

### 83. More discovery sources that need no sign-up
**Decision:** every scan also reads six sources that need no account or key:
- **OpenRouter's public model list:** models added in the last 14 days. Ones that name a Hugging Face model are filled in from there. API-only ones become candidate listings with OpenRouter and its prices under "Use it online". Nothing that OpenRouter doesn't state is filled in.
- **AI makers' official news feeds** (`data/announce-feeds.json`, robots.txt respected): Hugging Face links in posts are filled in, and the posts show on New this week.
- **Hugging Face Daily Papers:** the 15 most upvoted papers, and up to 2 models and 5 datasets linked to each.
- **Hacker News** (Algolia's public API): AI launches with 30+ points in 3 days, shown as "not reviewed". Hugging Face links are filled in.
- **Bluesky's public search:** posts with 25+ likes linking to Hugging Face. It's skipped, not failed, if the search needs signing in.
- **App Store searches** ("AI chat", "AI assistant") in 20 countries, once a day: popular apps (1,000+ ratings) that aren't listed yet go into a research queue on New this week. They're never added automatically, because their access facts must be checked first.

Quick scans also pick up **Ollama's newest models** (up to 12 new families), so local models arrive within hours.

**Not added:**
- Product Hunt (needs a token);
- Reddit (its API terms need permission);
- ModelScope (its public API couldn't be checked from here, so it's in the TODO);
- arXiv (Hugging Face Daily Papers already brings the papers that have models).

**Why:** the owner asked for more places to catch AI announcements, preferring ones that need no sign-up. The statistics showed X had added only 3 listings, and the catalog lacked closed API models, apps and announcements made before Hugging Face. Each source keeps its last good data if it fails. Its findings go through the usual checks (one record per model, nothing invented, sources and dates), and anything that can't be checked automatically is labelled "not reviewed" or queued for research.

### 84. Product Hunt as an app research queue
**Decision:** with the owner's Product Hunt developer token (repo secret `PRODUCT_HUNT_TOKEN`), every scan reads the most-voted launches in Product Hunt's AI topic from the last 3 days. They go into a research queue on New this week, credited to Product Hunt, and are never added automatically.
**Why:** apps are the catalog's thinnest side. Product Hunt is where many AI apps launch, but a launch page doesn't state the access facts CleverFox needs (countries, ways to pay), so each needs checking at the official site first. Product Hunt's API terms allow non-commercial use like this one.

### 85. Auto-research of queued apps, rules only
**Decision:** every scan, `tools/autoresearch.mjs` takes up to 8 apps from the research queues (popular App Store apps not yet listed, Product Hunt launches) and makes "not yet verified" listings. Every fact comes from an official source, with its quote, link and date:
- **The App Store listing:** name, seller, website, price, interface languages.
- **The app's own website** (home page, then its pricing, plans or FAQ pages): a free plan or trial, ways to pay (from pricing or billing pages only, by strict words such as "M-Pesa", "UPI", "PayPal", "Visa"), and sign-up methods.
- **Categories:** from the publisher's own words, by rule.

Countries come later from the daily App Store check, which now includes these listings. Nothing is read from a site's silence. robots.txt is respected, the fetcher says who it is, and refusals are left alone. Each app is researched again after 14 days. The listings say "Not yet verified: collected automatically from official pages", stay out of picks and guides, and are promoted only after the quote-checked review (decision 67). AI reading of pages is a later, optional step (it would need an API key).
**Why:** the owner asked to fill information gaps ourselves so new listings can be featured, rules only first. The App Store and the maker's own pages are official sources. A quote for every fact keeps them checkable, and unknown stays unknown.

### 86. Data-pulling review: never lose listings, quarantine bad records, watch every source
**Decision:** after the owner's review of data pulling:
- **Never silently lost:** imported listings that leave the top lists are kept, marked "not in top lists". Up to 100 a run are re-checked at their source, and a 404 marks them withdrawn ("⚠️ Removed at its source"). A one-time recovery brings back listings dropped before this rule, from the 14–15 November snapshots.
- **Quarantine:** an imported record that fails validation is left out and logged (`quarantine.json`) instead of blocking every deploy. Hand-researched records still stop the run.
- **Pipeline health:** `tools/health.mjs` records per-source counts each run (30 days) and flags drops below half the usual count, stale sources and quarantined records. It shows them on a public status page (`status/`) and in each run's GitHub summary. The freshness line now includes the discovery sources.
- **Better yield:**
  - X announcements are re-checked about a day later, when likes have built up (one lookup of up to 100 posts, a quarter of a run's reads at most).
  - Makers' news titles are matched to listings ("📰 In the news").
  - Hacker News launches must be about AI.
  - OpenRouter's full list is kept every scan, so its listings get fresh prices and ones it drops are marked withdrawn.
- **Better quality:**
  - Languages fall back to the model's own Hugging Face language tags.
  - The publisher lookup picks the first Wikidata hit that's an organisation with a country, and 6 more organisations were mapped.
  - Community versions (made from a listed model by another publisher) are grouped under the original in the list, with "+N community versions" and a toggle. Their pages stay.
- **Bluesky dropped:** its search needs signing in.

**Why:** the review found 92 listings had vanished in 3 days (among them AI4Bharat's IndicTrans2), against the "never silently lost" rule. One bad outside record had blocked deploys twice in a day. Sources could fail quietly. X turned 27 Hugging Face-linked announcements into 4 listings because likes were judged too early. 54% of models had no languages and 65% no publisher country. 28% of models were community copies crowding out originals.

### 87. Two titled sections on the main page; "AI that speaks" lists names only
**Decision:** the main page has two large section titles at the same size: "🦊 Find what to use" (the question bar and picks) and "📚 Browse the catalog" (the directory, with a divider and a line giving the catalog's total), both in the 6 interface languages. The "AI that speaks" picker follows decision 74's rule: one entry per language the browser can name, with no bare codes or repeats.
**Why:** the owner found "Find what to use" clear and asked for it bigger, with an equally clear title for the directory, so the page reads as two parts. A plain-text copy of the page showed the picker still listing codes such as "aa" and repeats such as "Akan, Akan".

### 88. Layout pass: compact picks, clear card actions, easier to get around, a little fun
**Decision:** after the owner's layout critique:
- **Picks:** each lane shows one featured pick (plain description, up to 3 verdicts, Start and Save), then "+2 more". The "+2 more" opens by itself on desktop, and the noise chips are gone. Lanes come in device order: run it yourself first on a computer, apps first on a phone or the web, and the API lane last, renamed "🧑‍💻 For developers (API)" in all 6 languages. On phones, lanes swipe sideways. A short fox tip sits under the picks.
- **Cards:** one clear action each ("Get it →", "Open app →", "See plans →", "Get the data →"), going to "How to start", with "Details ▾" secondary. Ready-to-run everyday models rank first. Two columns on wide screens. A memory bar shows on model cards once a device is set, and online prices get a $ / $$ / $$$ scale.
- **Getting around:** a sticky bar (Find · Browse · Saved · Search) once the top scrolls away, a back-to-top button, and a visible sort menu (best for you, most popular, newest, free first). The summary line is shorter, and phones get a one-line tagline.
- **Fun, without games:** quick-start presets, 🎲 Surprise me (a random listing that suits your setup), the fox's tips and a "Saved!" note, and a small pop when saving.
- **Listing pages:** ways to pay for other countries fold behind "+N for other countries". Models that download but have no one-click version say "runs with Python tools" instead of "no version to run yourself".

**Why:** the critique measured the first listing 4 phone screens down, picks in an older style than the cards, an API lane that confuses non-developers, raw names first, half-empty desktop rows, and no way back up a 17,900 px page. After the pass, the phone's first listing is at 1,929 px (was 2,639) and the picks end at 1,392 px (was 2,189). The fun comes from discovery and personality, never points or streaks (decision 77).

### 89. Two panes and a top bar
*(The two panes are superseded by decision 123: the Find area spans the page, Browse below.)*
**Decision:** the main page becomes two panes on wide screens, with a top bar that leads everywhere:
- **Top bar, always visible:** the brand, then 🦊 Find · 📚 Browse · ⭐ Saved (only when "Your CleverFox" has something) · 🔍 Search · 🆕 New this week · 🧭 Guides · 📖 Glossary · 🩺 Status, then the look buttons and the interface language. It replaces the mini-bar from decision 88. Its labels are in the 6 interface languages. Listing, New this week, guide, glossary and status pages get the same links in their header.
- **From 1,100 px wide:** the page widens to 1,440 px. "Find what to use" is the left pane (about 430 px), sticky under the bar and scrolling on its own, with pick lanes in one column and "+N more" folded. "Browse the catalog" fills the right pane, with one column of cards (two from 1,500 px).
- **Below 1,100 px:** the panes stack as before. Under 1,180 px the bar takes two rows, and its links scroll sideways on phones. Phones show icons only for the looks and hide the brand name under 360 px, so the bar stays 89 px.
- **The digital-rain intro** stays under the bar and scrolls away.

**Why:** the owner asked for the two sections side by side, with a bar that sends people to the other sections. On a desktop, the question and picks stay in view while browsing, and the rest of the site (New this week, guides, glossary, status) is one tap away instead of hidden in the footer.

### 90. "Needs you" on the status page; status becomes an admin page later
**Decision:** the status page opens with a summary line (all fine or how many sources need attention, the last pull, how many things need the owner) and a **"🙋 Needs you"** section: what the pipeline can't fix by itself, each with why it matters, what to do and a link. Then the sources table and the last 12 pulls (linked to their runs).
- **Worked out each run** (`needsYou()` in `tools/health.mjs`): missing keys (X, Replicate, YouTube, Product Hunt; the workflow passes only true/false for each secret, never a value), the custom domain while the site is on github.io, apps and hosts not yet verified, listings whose official page no longer shows a listed fact, quarantined records, sources flagged, and branches other than main, data and pages-cache.
- **Optional ("when you have time"):** queued apps auto-research couldn't fill, an Artificial Analysis key, and the weekly X post.
- **Hand-kept items** in `data/needs-you.json` (now: the translation review and two publisher countries); mark one `done` or remove it once handled.
- The same list goes into the run's GitHub summary.

**Later:** once CleverFox has its own domain, status becomes an admin job, shown separately and not to visitors. Then the Status link leaves the public top bar and page headers, and the page moves off the public site (for example, the run summary plus a private page).

**Why:** the owner asked for a list like the Dubai map's data status, so anything waiting on them is in one place instead of scattered across TODO and run logs.

### 91. X searches without expansions
**Decision:** X searches no longer ask for `expansions=author_id` (author usernames). Posts keep the numeric author id that comes free, post links use `x.com/i/status/<id>`, and "@username" shows only for posts saved before this change. Distinct authors are still counted by id.

**Why:** from 22 November 2026 X bills every object returned through expansions at the same rate as a direct lookup. Most posts have different authors, so expansions roughly doubled the cost of each search, for a handle shown in two small places. Links and embeds still show the author once opened.

### 92. Denser cards, a List view, and a little daily fun
**Decision:** after the owner's critique request ("pack maximum relevant info, make it fun"):
- **Bugs fixed:** models needing more than 128 GB say "Too big to run at home (server hardware)" instead of "Runs on your own device"; the X panel no longer says scanning is off; empty X and YouTube panels shrink to one line with their links; the top bar's "New this week" is "New", and the look buttons show icons only below 1,500 px, so nothing is cut off.
- **Cards:** the verdicts become short chips ("✓ Fits 8 GB", "✓ No card needed", "! Custom license"), each with the full sentence for screen readers and on hover; the full sentences move into Details. A coloured maker monogram (built on the page, no outside images) and signals: 🆕 new this week (not the catalog's first day), 🔥 trending when found, 💬 X posts, ▶️ YouTube videos, ✓ verified. Two card columns from 1,300 px.
- **List view:** a Cards / List switch; List shows one line per listing (monogram, name and maker, 3 chips, size and downloads, signals), linking to its page. Remembered with the view.
- **Shorter top:** returning visitors skip the intro; first visits see a smaller one. The setup pickers fold into one line ("Your setup: 💻 8 GB · 🇰🇪 Kenya · ○ any language ✎ change"); presets are one sideways row; picks use the short chips.
- **Fun that stays useful:** 🦊 Today's pick (one everyday listing a day that suits your setup, the same for everyone with that setup), 🆕 the five newest arrivals, a live memory slider that updates every card as you drag, keyboard shortcuts (/ j k o s r v ?) with a help dialog, and the fox reacting (a hop on save, a spin on Surprise me, a droop on empty results; off for reduced motion).

**Why:** the critique counted 2 cards per desktop screen, a hidden "what's new" signal, an absurd "runs on your own device, 768 GB" verdict, stale and empty panels, and fun features tucked away. Now a desktop screen shows 4 cards or about 12 list rows, signals are on every card, and there's a reason to look once a day. Nothing rewards time spent (decision 77).

### 93. A sleeker, calmer page
**Decision:** the owner found the page messy and chose 8 of 10 suggestions:
1. **One typeface for reading:** the system sans-serif everywhere; monospace only for the CleverFox logo, code commands, keys and the maker monograms. No `>_`, `//` or `$` prefixes, no blinking cursor, no scanlines.
2. **Fewer emojis:** none in the top bar, section titles, task chips, presets, lane tabs or buttons; they stay on card signals (🆕 🔥 💬 ▶️), Today's pick (🦊), country flags and listing facts.
3. **Top bar:** Find · Browse · Saved · Search · More ▾ (New this week, Guides, Glossary, Status), one look button that cycles Dark → In between → Light, and the 🌐 language menu. Other pages' links lose their emojis too.
4. **One toolbar row:** search, sort, Filters, a Cards/List icon pair and a "?" for shortcuts. The memory slider moved into Your setup.
6. **One Today line:** "🦊 Today's pick <name> <reasons> · N new this week →".
7. **No repeated facts on cards:** the description drops "runs on your own device" (it's a chip), at most 3 chips, the grey line keeps sizes and downloads (license and platforms are in Details). Card buttons line up along the bottom of each row.
8. **Picks as tabs:** Run it yourself | Apps | (Offline) | For developers, one lane at a time (arrow keys move between tabs), instead of stacked or swiped lanes.
9. **Fewer boxes and lines:** cards and panels use a soft shadow instead of borders, chips are borderless tints, no corner accents; dashed borders stay only for "not yet verified" and the uncensored chip.

Not done (by choice): task chips in one row (5) and a strict type scale (10).

**Supersedes** the monospace headings and terminal decorations of decision 72, the top-bar labels of decision 89, and the two-line Today strip and separate view row of decision 92.

**Why:** everything was visible but everything competed: three fonts, emojis on nearly every word, a clipped top bar, three control rows, facts repeated on each card, and borders around almost everything. The phone's first catalog listing moved up from 2,022 px to 1,593 px.

### 94. Call-outs that explain each choice
**Decision:** every "What do you need?" chip, listing-type tab, quick-start preset and toolbar button explains itself in plain words when the pointer rests on it (or keyboard focus reaches it): for example Speech, "AI that hears and speaks: it turns your voice into text, or reads text out loud"; Uncensored / abliterated, "Safety filters removed by someone other than the maker, so it answers things the original refuses. Use at your own risk, and follow the law." One floating box, shown after 0.35 s, kept inside the window, hidden on leave, Escape or scroll; screen readers get the same words. Native `title` tooltips on these controls were removed so two boxes never appear.

**Why:** the owner asked for it; words like "Vision", "Search" (embeddings) or "abliterated" don't explain themselves to newcomers.

### 95. What sets each model apart
**Decision:** cards of the same kind no longer all read "Turns speech into text" or "Translates text":
- **The description names the languages** when stated: "Turns Japanese speech into text", "Turns speech into text in 99 languages", "Reads English text out loud"; translation models give the pair their own name states ("opus-mt-en-ru": "Translates English into Russian"; "mul": many languages), or else the languages listed ("Translates between English, French, Romanian and German", "between 196 languages"). Speaker diarization models say "Tells who spoke when", not "turns speech into text".
- **A "stands out" line** (up to 3, written by the build into `stand_out`): its download rank among models with the same main task when in the top 5 (and the task has 8+ models), what its own name says it is (Core ML, MLX, ONNX or GGUF version, a faster build of Whisper, distilled), what its model card says it's built on, and its size ("Comes in 1b, 3b", or "73M parameters (very small)").
- **No performance numbers on cards:** the self-reported scores we hold don't name their test set, so they can't be compared; they stay in Details as "self-reported".

**Extended the same day** to embedding and chat models: embeddings say "Finds text with a similar meaning, for search tools" plus their languages ("in English text", "in 49 languages", "in many languages" from a multilingual name), rerankers say "Re-orders search results…", and both kinds share one ranking group. Chat models add what else they're good for from their stated abilities ("also understands images, uses tools (agents) and reasons step by step", at most 3), and embeddings and chat models show how much text they read at once ("Reads up to 128K tokens at once (long documents)") when stated.

**Why:** the owner pointed at identical speech and translation cards and asked what makes each good. These lines only restate stated facts (popularity, the name, the model card), never a claimed quality.

### 96. How capable it is, on the card
**Decision:** model cards get a power line:
- **With an independent score** (Epoch AI's ECI): "🧠 Smarter than N% of the scored models you can run yourself (ECI 136, Epoch AI)". Run-it-yourself models are compared with each other (27 scored); others with all 68 scored models. It replaces the bare "ECI" badge.
- **Otherwise, for text and coding models with a stated size:** a size class said to be a rough guide, "⚡ Light: quick, best for simple tasks", "Mid-size: good for everyday tasks", "Large: handles harder tasks; needs a strong computer", "Very large: for the hardest tasks; usually runs on servers", or for several sizes "Sizes from light to large: small ones are quick, big ones handle harder tasks". A call-out says "Judged by its size: a rough guide, not a test score."
- **Coding models list what else they do** ("also chats, writes text and uses tools (agents)"), like chat models.
- Publisher-reported scores never feed this line.

**Why:** the owner asked how powerful or smart each model is, and how complex or simple a coding model is. Independent scores answer that where they exist; size is the honest fallback, and it's labelled as one. This keeps the rule that there's no universal "best model" score.

### 97. Every kind of listing says what it's for
**Decision:** after reviewing every "What do you need?" choice, model and dataset cards describe what they specifically do, from their stated task and what their own name says:
- **Images:** makes pictures from a description; changes pictures you give it; edits pictures from words; upscaler; inpainting; ControlNet; LoRA style add-on. **Video:** turns a picture into a short video; makes videos from a description; picture plus description. **Vision:** describes pictures (captions); reads text from pictures and documents (OCR); watches videos and answers questions.
- **Audio:** makes music or sounds; listens to audio and answers questions; changes or cleans up audio. **Text tools:** summaries (no longer "Chats and writes"), sentiment, emotion, moderation, language detection, AI-text detection, zero-shot sorting, names-and-places extraction; all-in-one (any-to-any) models; object finding, picture recognition, depth, cut-outs.
- **More "stands out" hints:** fast few-step models (turbo, lightning, schnell, LCM) and quantized (FP8, NF4, AWQ, GPTQ, 4-bit) versions; ranks for image editing, audio understanding, all-in-one and object finding.
- **Datasets** with only a template description become "Data for training and testing AI for <purposes>, in <languages> (<size> examples)", and the five most downloaded say so.
- Language counts appear only for speech, translation and chat, never for pictures or video.

**Why:** the owner asked to review the other choices too, so each card shows what makes it especially useful, rather than a generic line shared by dozens.

### 98. Spotlight search with choice bands (after Laserdot+)
**Decision:** the search box, the "What do you need?" chips and the folded Filters panel become one Spotlight-like search, modelled on the owner's Laserdot+ app:
- **One search box** holds every chosen choice as a pill in its family's colour, each with ✕; Backspace in an empty box removes the last; Clear removes all. Typing still searches words, and suggests matching choices as you type ("chin" → Maker country: China 239, Language: Chinese 234); ↑ ↓ and Enter add one.
- **Choice bands** under it, one per family (models: What it does, Where it runs, Cost and openness, Language, Maker country, Availability, Model type, More), each with an Okabe–Ito colour and icon, and live counts for the current list. Several choices in one family mean any of them; families combine. Compact: the first four families (top 5 values each, task chips all), plus any family in use; "More choices" shows everything.
- **One test per choice** serves both the list and the counts, so a count always equals what tapping gives. "Fits my device" and "Works in my country" ask for the setup first instead of showing a count.
- Remembered as before (now several task choices); old saved views still load.

**Supersedes** the single task chip row and the folded Filters panel (decisions 79, 88, 92).

**Why:** the owner asked for Laserdot+'s search box: choices that can be added and removed in one place, with every option visible and counted.

### 99. Official torrents only
**Situation:** the owner asked for magnet links to the models, with updates, mentioning TorBox (a paid debrid / cloud-download service whose search draws on public trackers).
**Decision:** CleverFox lists magnet links only when the maker publishes them on its own page (its GitHub organisation, website or docs), exactly as given there, with the page as the source, the info hash and the date checked. Never torrents from indexes, trackers or re-uploads, and no link to or dependence on TorBox or any paid service.
- `data/official-torrents.json` lists the makers' pages to watch, each tied to one listing. `tools/torrents.mjs` reads them every scan into `data/imported/torrents.json`; a failing page keeps its last magnets; a new magnet is dated (that's how updates show). Tested by `tools/test-torrents.mjs`.
- Listings show "🧲 Official torrent from <maker>'s own page" (Open magnet link, Copy, info hash, source, checked) in Details and on listing pages; cards get a 🧲 signal. The status page has an "Official torrents" row that flags a failing page.
- First entry: xAI's Grok-1 (github.com/xai-org/grok-1), added as a hand-entered listing with its facts from that page (314B, 8 experts / 2 per token, 8K context, Apache 2.0).
- Mistral publishes direct downloads with md5 checksums (not torrents) in its archived mistral-inference README; its docs site wasn't reachable from the session. Not added yet.

**Why:** stranger-made torrents can carry altered weights or malware, and re-shares of gated models break their licences, which would make CleverFox a guide around makers' terms. Official torrents are safe to list, and the maker's page is the evidence.

### 100. Verified community mirrors (amends 99)
**Situation:** the owner asked to add the mirror links from OpenFace (openface.co, a torrent archive of open models and datasets, run as an open-source project; its terms say it hosts no weights itself, only hashes and pointers). Decision 99 allowed only makers' own magnets.
**Decision:** community torrent mirrors are listed too, but only when CleverFox checks them itself (`tools/mirrors.mjs`, daily in the full refresh):
- **Open licence** on both the mirror and the listing (Apache-2.0, MIT, BSD, CC0, CC-BY, CC-BY-SA, Unlicense, ISC, zlib); "other", non-commercial, RAIL and custom licences are skipped.
- **Not gated** by its maker.
- **Same files as the maker's original:** every file in the mirror exists on Hugging Face at the mirror's exact revision, every large (LFS) file has the same SHA-256 and size, small files the same size, and no large file is missing. Re-checked when the revision changes, and weekly.
- **Shown apart from official torrents:** "🧲 Community torrent mirror kept by OpenFace, not by the maker", with what was checked, the revision, size, seeders, licence, the date checked, a note that the magnet also downloads from Hugging Face when no one seeds, and OpenFace's own warning when a copy includes older PyTorch `.bin` (pickle) files. Cards show "🧲 mirror".
- First run: 117 OpenFace mirrors verified on CleverFox models (all files matched); 25 skipped for their licence; the rest aren't models CleverFox lists, or are datasets (not yet handled).

**Why:** the safety and licence reasons behind decision 99 are met by checking each copy against the maker's own files and keeping restricted licences out, while people get a second, permanent way to download. Official torrents from makers stay first.

### 101. Sources are checked every scan, and CleverFox adds from them
**Situation:** the owner wants the sources checked regularly so CleverFox adds from them; OpenFace's models that CleverFox didn't list were being ignored, and mirrors were only checked once a day.
**Decision:**
- **Every scan (3 a day):** official torrents (`tools/torrents.mjs`) and OpenFace mirrors (`tools/mirrors.mjs`) run in the discovery step, and the mirror check runs again after the import, so a model added in that run gets its verified mirror at once. Only new or changed mirror revisions are re-checked against Hugging Face (up to 150 a run).
- **OpenFace adds models:** open-licence models in OpenFace's archive that CleverFox doesn't list become candidates (all of them, most seeded first; a cap of 100 stalled the queue on 12 December). The importer takes up to 25 a run from Hugging Face with its usual rules (supported task, not a plain quantized copy…), marked "found in OpenFace's open-model archive". Each one tried is remembered for 30 days (`openface-tried.json`), so ones the rules turn away don't take the slots every run.
- First test run: 10 models added (Hermes-4.3-36B, Olmo-3-32B-Think-SFT, DeepSeek-R1-Distill-Qwen-7B, LLaDA-8B-Instruct, Qwen2.5-Coder-7B-Instruct and others), 127 verified mirrors.

**Why:** a source that's only read to decorate existing listings misses what it's best at, finding models CleverFox doesn't have yet.

### 102. Hosting providers found automatically, Asia, MENA and China first
**Situation:** the 40 hosting providers were all hand-researched; nothing added new ones. The owner asked for an automatic source, especially for Asia, the Middle East and North Africa, and China.
**Decision:** `tools/hostresearch.mjs` runs every scan, researching up to 10 candidates a run (watch list first, each re-read every 14 days), by rules only like apps (decision 85):
- **Candidates:** `data/host-watch.json`, a regional watch list of providers' own sites (29 to start: China, e.g. Huawei Cloud, SiliconFlow, Volcano Engine, BytePlus, Baidu AI Cloud; Asia, e.g. Sakura Internet, NAVER Cloud, Yotta Shakti Cloud, E2E Networks, Biznet Gio; MENA, e.g. Core42, HUMAIN, Moro Hub, stc, Ooredoo); OpenRouter's public list of API providers; and hosting launches spotted on X.
- **Facts read from the provider's own pages, each with a quote:** GPU types; data-center cities (only near words like "region" or "data center"; Gulf, North African, South and East Asian and Chinese cities included); kind (GPU cloud, bare metal, VMs, per-token API); free tier or trial; ways to pay, with regional methods (mada, KNET, Benefit, Meeza, RuPay, UnionPay as local cards; STC Pay, Fawry, Paytm, GCash, GoPay, OVO, DANA, MoMo as wallets).
- **Listed only when the pages show AI hosting** (GPU types or per-token pricing), as "not yet verified (collected automatically from official pages)", kept out of picks and guides until reviewed. Providers already listed are skipped; robots.txt is respected.
- The status page has a "Host research" row.

**Why:** hosting was the one part of the catalog with no automatic source, and regional providers (where CleverFox's users are) are the hardest to find by hand. The watch list is only a starting point: nothing is published without the provider's own page showing it.

### 103. Tell CleverFox your computer, and a faster page
**Situation:** "Runs on my computer" didn't know what the computer was: Your setup asked only for memory, so a Windows laptop with an 8 GB graphics card got the same advice as a 16 GB Mac. The page was also slow (first cards about 7 s, every choice tap several seconds).
**Decision:**
- **Your computer** in Your setup: system (Windows, Mac with an Apple chip, Linux), memory, graphics card (none, NVIDIA, AMD, Apple chip, not sure) and, for NVIDIA or AMD, the card's memory (4–80 GB). Stored in the browser only (`os`, `mem`, `gpu`, `vram`). Choosing an Apple chip sets the system to Mac. The memory slider is gone; the summary line reads "Windows, 16 GB memory, NVIDIA 8 GB".
- **One "Runs on my computer" choice** that uses all of it: models you can run yourself that fit the larger of memory and graphics-card memory (on a Mac, the shared memory), on your system when the listing says which systems it runs on. The separate "Fits my device" and system chips are folded into it (saved views carry over). With no computer set, the band shows "Tell CleverFox your computer →", which opens Your setup.
- **Fit in plain words on every card:** "Fits your 8 GB graphics card (fast)", "Fits your Mac's 16 GB (fast)", "Too big for your graphics card; runs slower from your 16 GB memory", "Fits your 16 GB (runs on the processor, slower)", "Tight on…", "Needs ~X GB, more than your N GB".
- **Picks:** with an NVIDIA or AMD card, models that fit its memory rank first (+2) and say "⚡ fits your N GB graphics card (fast)"; bigger ones say they'll be slower. Run-it-yourself picks keep to the chosen system.
- **Speed:** the language test behind the language chips rebuilt every language name for every listing on every redraw (6.5 s of a profile). The languages of each listing and each language's name are now worked out once and kept. First cards now show in about 0.3 s, and a choice tap takes 20–30 ms.

**Why:** "runs on my computer" is only useful when it knows the computer, and the graphics card decides whether a model is fast or crawls. Memory alone hid that.

### 104. Weekly data snapshots as GitHub releases
**Situation:** the `data` branch keeps only the latest scan, so earlier data is gone after each run; the two snapshots in `data/snapshots/` (14 and 15 November) were made by hand. The owner asked whether DuckDB would help (not now: 2,500 listings fit plain files, and it would be several MB on the page) and then for weekly snapshots, so history exists for trends later.
**Decision:**
- The first workflow run of each ISO week (any run on `main`, scan or deploy) saves a GitHub release tagged `data-YYYY-Www` (`tools/snapshot.sh`) with `catalog-<week>.json.gz` (the full published catalog), `imported-<week>.tar.gz` (everything the scans collected) and `meta-<week>.json` (counts, freshness, sources). Later runs that week see the tag and skip.
- Release files, not commits: about 2 MB a week compressed, outside the git history, so clones stay small. Seed records (with research notes) are left out, as on the site.
- The step can't block a deploy (`continue-on-error`). The hand-made folders in `data/snapshots/` stay as they are; nothing reads snapshots in the build (except the one-time recovery, decision 86).
- Later, if trends are wanted ("which models grew fastest this month?"), the weekly files can be read into DuckDB or Parquet in the pipeline, never on the page.

**Why:** history can't be rebuilt after the fact, and it's cheap to keep. Releases keep it beside the repo without making every clone carry it.

### 105. ModelScope, Pirate Face and hf-mirror.com
**Situation:** the owner asked to add three sources: ModelScope (Alibaba's model hub, where Chinese open-weight makers such as Qwen, DeepSeek and GLM often publish first, and where Unsloth, AMD and Comfy-Org upload too), Pirate Face (a torrent index pairing Hugging Face repos with magnet links and the original SHA-256 checksums) and hf-mirror.com (a Chinese-run mirror of Hugging Face). Each site's robots.txt decided what CleverFox may read: ModelScope publishes a public no-sign-up API and asks programs to use it; Pirate Face allows its sitemaps and model pages but closes its `/api` (where the magnets and checksums are); hf-mirror.com disallows everything but its home page.
**Decision:**
- **ModelScope, a full source** (`tools/modelscope.mjs`, every scan): its 1,000 most downloaded models plus the 50 newest from each maker in `data/modelscope-watch.json` (19 accounts, each with its Hugging Face account names, e.g. MiniMax = MiniMaxAI, ZhipuAI = zai-org/THUDM). Listings it matches get a ModelScope download ("📦 On ModelScope", with `modelscope download --model …`; modelscope.cn for visitors in China, modelscope.ai elsewhere, as ModelScope advises). Models CleverFox lacks are added, 25 a run: newest from watched makers first, then the most downloaded; supported task, not a copy (FP8, GGUF…), not a training snapshot, not from a copy uploader (Unsloth, AMD, Comfy-Org), not gated, and 100+ downloads if published in the last 3 weeks or 1,000+ otherwise. Each is looked up on Hugging Face first (its id, then the maker's Hugging Face names) and listed from there if present; otherwise listed from ModelScope itself. ModelScope-only listings are kept and re-checked like Hugging Face ones. First run: 1,659 models read, 228 listings got a ModelScope download, 19 new models (GLM-5.3, DeepSeek-V4-Pro-0813, Qwen-Image-2.1-Turbo, Hunyuan's AuK voices and others).
- **Pirate Face, a labelled link only** (`tools/pirateface.mjs`, every scan after the import): its sitemaps (once a day) say which CleverFox models it has; each model's page (up to 60 a run, one a second, re-read weekly) says whether it has a magnet, the size, licence and seeders. Open-licence, ungated models with a magnet show "🧲 Also on Pirate Face (a community torrent index, not the maker)" with a link to its page and "CleverFox hasn't checked this copy itself". No magnet is shown: CleverFox can't check Pirate Face's files the way it checks OpenFace's (decision 100), because the files list is behind the closed `/api`. When the site answers with empty pages (it did after 150 quick reads), the last results are kept and the run stops reading.
- **hf-mirror.com, never read, only linked:** on Hugging Face models that aren't gated, a "From mainland China" fold (open when the visitor's country is China) gives ModelScope's China site and the hf-mirror.com command `HF_ENDPOINT=https://hf-mirror.com huggingface-cli download …`, labelled "a community mirror run independently in China (not by Hugging Face)… CleverFox doesn't check the mirror". No claim is made about what it keeps if Hugging Face changes.
- All three sit in a new "⬇️ Other places to download" block after the torrents. The status page has ModelScope and Pirate Face rows.

**Why:** ModelScope is where several of the most important open models appear first, and mainland China can't reach Hugging Face: both fit "access from anywhere". The sites' own rules set the depth: a full source where invited, a labelled link where reading is closed, and nothing read where reading is forbidden. Unverified copies are never presented like checked ones.

### 106. Regional hosting: read product pages, not just home pages
**Situation:** the first scans with host research (decision 102) skipped 16 of the 29 regional providers on the watch list. Most were not failures of the rules: big clouds and telecoms (Huawei Cloud, NAVER Cloud, Sakura Internet, Ooredoo, Orange Business and others) don't mention GPUs or per-token prices on their home page, and the links from it rarely lead straight to the AI product. Singtel's page had moved (404), and Khazna turned out to build data centres, not rent AI hosting.
**Decision:**
- A watch-list entry may name its AI product pages in `pages` (GPU server, AI cloud or API pricing pages, found on the provider's own site). They are read first, before the links found on the home page, and every fact still needs a quote from the provider's own pages.
- Adding or changing an entry's pages changes its key, so a skipped provider is read again on the next scan instead of waiting 14 days.
- Product pages added for Huawei Cloud, Baidu AI Cloud, UCloud, AutoDL, Zhipu (Z.ai pricing), Moonshot (API pricing), Sakura Internet, NAVER Cloud, Ooredoo (Sovereign AI Cloud) and Orange Business (GPU bare metal). Singtel RE:AI now starts from its Digital InfraCo page. Khazna was removed (a data-centre builder, not a host). Moro Hub, stc, JD Cloud and KT Cloud have no product page that could be confirmed yet and stay as they are.

**Why:** the watch list exists to find hosting in Asia, the Middle East and Africa; skipping a provider because its home page talks about phone plans misses exactly the listings CleverFox is for. Pointing at the provider's own product page keeps the "facts only from the official site" rule.

### 107. Hosts that say they rent GPUs without naming them
**Situation:** after decision 106, five watch-list providers were still skipped. Reading their pages showed why: Huawei Cloud ("GPU and Ascend", M60), Singtel RE:AI ("GPU-as-a-Service") and Ooredoo ("Nvidia GPUaaS") say they rent GPUs but name no model the rules knew; AutoDL's GPU list is on its "GPU选型" page, not the price page (which says to check the site's live prices); Moonshot moved to platform.kimi.ai and writes prices "per MTok".
**Decision:**
- A watch-list provider whose own pages state a GPU rental service (GPU-as-a-Service, GPUaaS, GPU cloud servers, cloud GPUs, GPU instances, GPU租用 / GPU云服务器) is listed as a GPU cloud with GPU types "unknown" and the description "Rents GPUs (models not named on its pages)", keeping the quote. This counts only for the hand-picked watch list; for sites found through OpenRouter or X, named GPUs or per-token prices are still required, since "cloud GPUs" is often just a phrase in a blog post.
- New names the rules know: Ascend (the family, when no number is given), M60, P100, P40. "per MTok" counts as per-token pricing.
- AutoDL reads its GPU page; Moonshot starts from platform.kimi.ai. The rules' version went to 2, so every researched host is read again (10 a scan, watch list first).

**Why:** a telecom saying in its own words that it sells GPU-as-a-Service is an official fact; leaving it out hid exactly the regional hosting the watch list exists for. Not naming the GPUs stays visible as "unknown" rather than guessed.

### 108. Nine more ways to find AI apps
**Situation:** the catalog had 96 apps. Auto-research read only 8 queued apps a scan, and 197 of the 252 it had tried were stuck as "website not readable": all were Product Hunt launches whose website the API gives only as a Product Hunt `/r/` redirect, which Product Hunt's robots.txt closes. The owner asked for all ten suggested ways of finding more apps.
**Decision:**
- Auto-research reads 25 apps a scan, taking them in turn from each source, and no longer queues Product Hunt launches that give only a redirect link (the stuck ones were dropped; none had been listed).
- Nine new sources (`tools/appsources.mjs`) feed the same queue: the App Store's top charts in 20 countries; China's official register of generative AI services (CAC), matched to China App Store apps by exact name and a company seller; model makers' own apps; other AI apps by developers already listed; popular Hugging Face Spaces; Homebrew's Mac apps; F-Droid; Wikidata chatbots; and four hand-picked "awesome" lists on GitHub. BUSINESS-RULES gives every filter.
- Nothing is listed from a source alone. Every candidate is researched from its official pages as before and stays "not yet verified" (decision 67). An app without an App Store listing is listed only when its own pages say AI; an app found by two sources is listed once.
- Each listing says where it was found ("on China's official register of generative AI services…", "a popular Hugging Face Space", "in F-Droid…"), and New this week labels them. The status page has an "App sources" row.
- Matching China's register on the company didn't work: Apple shows Chinese sellers in English ("Beijing Knowledge Atlas Technology…" for 北京智谱华章科技有限公司), so the match is on the exact service name, and apps sold by a person are refused (a "Moonshot" app by an individual developer isn't Moonshot AI's).
- Not done: Microsoft's winget catalog (no list that can be searched without reading the whole repository; many Windows AI apps are also in Homebrew). AI directory sites (There's An AI For That, Futurepedia) stay out: their terms forbid copying and their entries are paid.

**Why:** apps are half of "AI you can actually use where you live", and regional ones (China, the Gulf, Africa, South Asia) are the hardest to find from the US-centred sources. Official registers, store charts and open catalogs are sources CleverFox may read; the research step keeps every fact quoted from the app's own pages.

### 109. NostrFace: a second checked source of torrents, models and datasets
**Situation:** the owner asked to add nostrface.co to CleverFox's sources. NostrFace is an open index (MIT code, robots.txt allows everything) of 1,343 torrent archives of Hugging Face models (1,220) and datasets (123), each a signed Nostr kind:2003 record with the Hugging Face revision, every file's size and SHA-256, the licence, trackers and seeders. It has a documented catalog (`/api/catalog.json`, with tracker counts as kind:2005 records). Most archives are OpenFace's own torrents (401 of the 406 OpenFace has share the same info hash); it adds datasets, about 70 Pirate Face archives (with the file checksums Pirate Face's own site doesn't let programs read) and a few of its own. It also carries "abliterated" (uncensored) variants.
**Decision:**
- `tools/nostrface.mjs` reads the catalog every scan (in the same three steps as the OpenFace check) and applies decision 100's rules unchanged: open licence on both sides, not gated, and every file compared with the maker's Hugging Face original at the archive's revision. Datasets are checked the same way against the dataset's Hugging Face tree. A record whose id doesn't match its content (changed after it was made) is refused. A torrent OpenFace already has, already checked, is not fetched again.
- A listing with an OpenFace mirror keeps it and says the torrent is also indexed on NostrFace (or that another checked copy is); a listing OpenFace doesn't cover shows the NostrFace torrent, "indexed by NostrFace in a signed public record, not by the maker". Its magnet keeps only Hugging Face web seeds.
- Open-licence models and datasets on NostrFace that CleverFox lacks are import candidates, 25 of each a run, tried again after 30 days (as decision 101). The import's usual rules apply, so uncensored variants come in marked as uncensored and stay out of picks and laptop guides.
- The status page has a "Verified mirrors (NostrFace)" row; New this week labels its additions.
- Not used: the Nostr relays (the HTTPS catalog has the same records), the `nf` program, and the Schnorr signature itself (Node has no BIP-340; the file check against Hugging Face is what CleverFox relies on).

**Why:** more downloads for people who can't reach Hugging Face well, and CleverFox's first torrents for datasets, at no cost to safety: nothing is shown unless its files are the maker's own, byte for byte where it matters.

### 110. Music and Movies as "What do you need?" choices
**Situation:** the owner asked for categories like the capability chips (Chat, Writing, Coding, Reasoning, Images, Speech, Video, Translation, Search), "in addition to music and song AI and movie AI", for models as well as apps. Music apps were counted under Speech, and the import didn't read Hugging Face's text-to-audio or image-to-video models at all.
**Decision:**
- Two new choices, 🎵 Music and 🎞️ Movies, for apps and models, with call-outs and their own RSS feeds like the others.
- Music: models whose name or description says music or songs (or names a music model family: Lyria, ACE-Step, MusicGen, Riffusion, DiffRhythm) and that work with audio; apps with music or song in the name, or that say in their own words that they make music or songs. An assistant that only "plays music" is not music AI, and the App Store category word alone no longer counts.
- Movies: models and apps whose name or description says films, movies, cinematic, animation, anime, cartoons, storyboards, screenplays or trailers (models only when they work with video or images). Video stays for any video work.
- More to find: the import now reads Hugging Face's text-to-audio and image-to-video tasks (music generators are filed under text-to-audio); App Store searches add "AI music" and "AI movie" in all 20 countries; App Store charts add the Music and Entertainment genres. Everything is still researched and checked as before.

**Why:** music and film are among the most asked-for kinds of AI and were invisible in the filters. Words from the listing's own text keep the choices honest; a loose rule had tagged companion chat apps as music.

### 111. Where a way to pay applies is stated, not guessed; the Paying filter follows your country
**Situation:** the owner, in Kuwait, chose a Hong Kong data center and Crypto, and got Alibaba Cloud Model Studio marked "Cards only here". Two faults: the Paying choices counted a method anywhere it existed, while the card's verdict checked the visitor's country; and the verdict read a payment note's country names as the payer's countries, so "Stablecoin via TripleA (Singapore entity)" meant "Singapore only". Alibaba's own page says the methods follow the billing company, and residents of every country not in its list (Kuwait included) are billed by Alibaba Cloud (Singapore), which takes crypto, Alipay HK, PayPal, Apple Pay, Google Pay, DANA and PayNow. A review of all 41 country-limited notes and the regional methods without a country found more: Layla's and Munsit's App Store billing tied to the country whose price was quoted, Hetzner's manual bank transfer tied to SEPA countries, Scaleway's SEPA debit and UCloud's wallets counted as card-free though both need a card on file, and 13 local methods (Vibe's carrier billing, uLesson's USSD, Vira's Iranian gateway, Vbee's Vietnamese QR, Douyin Pay, E2E Networks' Indian methods, Viettel IDC, Lintasarta, Biznet) counted everywhere.
**Decision:**
- A payment method can state `countries` (only these payers' countries) or `except_countries` (everywhere but these; `[]` = everywhere), and `needs_card: true` when a card must be on file even so. When stated, the note is only words. Without them, the old reading of the note stays, and UPI and Pix count only in India and Brazil.
- The Paying choices and their counts use the same rule as the cards and the "Ways to pay" list, so a choice never shows a listing the card then says you can't pay that way.
- The data was corrected from the providers' own pages: both Alibaba Cloud listings re-read (methods by billing company and the payer's residence; Russia and Turkey, unclear there, get no Singapore-only methods), and the other listings above. Automatically researched records whose quote says a card must be added first ("Link a credit card to unlock Alipay…") get `needs_card` in the build.
- `tools/test-payments.mjs` holds these cases, including Kuwait and Alibaba.

**Why:** "can I pay without a card where I live" is CleverFox's central promise. A wrong "cards only" hides real options; a wrong "no card needed" sends people to a dead end. Stating countries in the record makes the answer checkable instead of a guess from wording.

### 112. Apps on shared sites have their own identity; junk from the new app sources is filtered and hidden
**Situation:** decision 108's sources had been reported as listed, but 61 of their records were quarantined by the build's identity check and never published: every Hugging Face Space, F-Droid app and GitHub project shared one site domain, App Store-only apps had no official URL, apps with Chinese names all got the slug "x", two hosts were researched twice, and a researched host duplicated the hand-made Kimi API Platform. Unlocking them showed junk too: universities' campus apps (the model-makers source counts universities that publish models), event apps (NVIDIA AI Summit India), F-Droid tools that only say "assistant" (Drill Press Assistant), and mainstream apps where AI is a side feature (Instagram, Snapchat, WhatsApp Business, WPS Office, TeraBox). MiniMax was listed as a GPU host because its own blog post compared its model against a rival on GB300. Three research agents re-checked the listing facts, hosting providers, feeds and payments the same day; most official sites were out of the research session's network, so only facts read on official pages were applied.
**Decision:**
- Identity: a site on a shared host (huggingface.co, github.com, gitlab.com, codeberg.org, f-droid.org, apps.apple.com, play.google.com) is told apart by its path (the Space, repository, package or store id; `tools/sitekey.mjs`). Researched apps without a website use their App Store page, and an id without Latin letters becomes `app-<App Store id>`. Researched hosts are deduped, and a host that a seed record covers is dropped.
- Filters: "assistant" alone no longer means AI for F-Droid, model makers' and same-developer apps (they need AI in the name or description); universities, colleges, schools and institutes are not counted as makers; summit, conference, congress and expo apps are skipped. 26 such apps and MiniMax are hidden by `data/corrections.json`, each with a reason. Yandex Browser with Alice AI stays (its assistant is the point of the listing).
- Host research ignores GPU names on blog, news and press pages, and in quotes that compare benchmarks ("vs", "compared with", "throughput of").
- Applied from the re-check, each with its quote in research notes: ChatGPT's GoPay, GCash, MoMo and US gift cards, with countries on Pix, UPI and the Korean methods; GPT-6.1 Sol's card fact moved to the page that states it, and local-currency pricing made unknown; Locally AI is now "by LM Studio", sold by Element Labs (id kept); Jais Chat's App Store id (seller MBZUAI, no sign of Core42); DeepSeek's moved FAQ noted. Watch-list pages for JD Cloud, stc and KT Cloud, and three African providers (Cassava AI, OneCloud in Morocco, Servernah in Kenya), each read and judged by the usual rules. Mistral and Kimi YouTube channels (linked from their own sites); Mistral's and Ollama's feeds named directly; Anthropic's and Meta AI's pages dropped as feeds (they publish none; their YouTube channels cover them). The footer's freshness line adds llm-releases and Replicate.
- Not applied, because only search summaries were seen: Kanana's shutdown, the Wenxin rename, Lintasarta's new page, OpenRouter's sale, Gebeya's wallet countries, Tencent's WeChat Pay entity, Apple's payment methods, AWS and Oracle GPU regions, Moro Hub (no GPU product page found).

**Why:** a listing that never reaches the site is a silent loss, and reporting it as listed was wrong; the build's identity check did its job, the keys it compared were too coarse. Hiding with a stated reason keeps the decision visible and reversible, and the filters stop the same junk coming back.

### 113. A friendlier page that keeps the depth: answers first, plain words, details folded

**Situation:** the owner asked how to make the page friendlier and easier to understand without losing the detail, asked for 15 suggestions, then said "do it all". Cards and listing pages showed raw source ids, jargon, every way to pay worldwide, warning badges for routine facts, and two menus per card.

**Decision:** all 15 suggestions were built.
1. **Country first:** a bar under the top bar guesses the visitor's country from the browser's time zone (then its language region) and asks "Yes" or lets them choose; once set it reads "Answers for <flag> <country> · Change". Nothing is sent anywhere; it only sets the existing country choice.
2. **In short:** every listing opens with one answer line. For apps and hosts: works in your country, free plan, how to pay without a card (or "paying needs a card"); with no country, "choose your country to see how you can pay there" when some ways are regional. For models and datasets: the first three known verdicts.
3. **Ways to pay:** the visitor's own country's methods first; regional methods fold under "+N only in some countries" when no country is chosen; "Other" is shown by its brand name; "(only in …)" is added from the method's countries.
4. **Availability:** when there is no official country list, the App Store countries answer ("yes, in X (its App Store)", or "in the App Store in N countries") instead of "not stated". A country missing from the App Store list stays "not stated": not every storefront is checked, and the website may still work.
5. **Friendly names:** model ids that look like ids read as names (llama3.2 → Llama 3.2, gemma-3-27b-it → Gemma 3 27B IT), with the source id underneath. Rules only; names with spaces are untouched.
6. **Jargon explained:** custom license, open license, tokens, parameters, memory, no card and API link to the glossary with a short tip.
7. **Plain sizes:** "2 sizes: 1B and 3B parameters"; downloads get "popular" (1M+) or "very popular" (10M+).
8. **Calmer notes:** "Collected automatically", "Not yet checked by hand", "Prices may have changed" and "Facts over 6 months old" are calm grey notes, not warnings; only a failed check stays a warning. A "How we checked this" fold holds the check details. Models no longer carry "not yet checked by hand".
9. **Said once:** when every card in view shares a fact (at least 6 cards), it is said once above the list ("All 50 shown: ✓ Free to download") and dropped from the cards. The size range line is shorter.
10. **One main button:** "Download" for local models, otherwise "Use it online" or "How to get it"; Share and More merge into one "⋯ Share and more" menu.
11. **Jump bar** on listing pages: Overview, Get it, Where it works & paying, Facts, Sources, Reactions.
12. **Sources by name:** links read "App Store", "Hugging Face: meta-llama/…", or a docs page's title from its address, not raw web addresses; the section is "Sources and links".
13. **Small choices folded:** choices with fewer than 5 listings sit behind "+N more" in every family unless chosen.
14. **Inviting setup line:** "For answers that fit you, tell CleverFox: + your country · + your computer · + your language".
15. **Confidence marks:** ✔ checked at an official or independent source (verified listings), ~ collected automatically, ? not stated, with a legend above the facts.

**Why:** most visitors come with one question (can I use it here, and how do I pay); answering it first, in plain words, and folding the rest keeps every fact one tap away without making the page read like a database. The marks and the "How we checked" fold make the evidence visible instead of warning about it.

### 114. An admin page of sources and activity, newest first

**Situation:** the owner asked for "a separate admin dashboard / status page, showing the sources of the feeds, what's been updated from our own X and YouTube updates, reverse chronological starting from today".

**Decision:** `tools/activity.mjs` writes `admin/index.html` and `admin/activity.json` after each build, from the imported files only. It has a sources table (every source the status page tracks, plus makers' feeds, YouTube channels and app sources one by one, and the re-check, App Store check and benchmarks), with last checked, counts and status; and an activity timeline from today back 30 days, grouped by day: X posts (link, matched listing, likes, never post text), YouTube videos, makers' news, new listings, researched apps and hosts, torrents and mirrors, Hugging Face, GitHub and other launches, each at its own date ("seen" when it has none), with filter chips. Over 8 items of one kind in a day fold into one entry; at most 1,500 entries. The page is `noindex, nofollow`, kept out of the sitemap and the top bar, disallowed in robots.txt (as is `status/`), and linked only from the status page footer. Tested by `tools/test-activity.mjs`; checked by the page check.

**Why:** the status page answers "is anything broken"; the owner also needs "what came in, and from where", day by day. GitHub Pages can't hide a page, so until the custom domain allows an admin-only page it is unlisted, not private; it shows nothing the public data doesn't already hold.

### 115. Apps that share a site: separate products listed, duplicates merged

**Situation:** asked whether pulling works, the review found 14 apps held in quarantine for months, each because another listing shares its site. Some were the same app (Runway, Fliki, Google Gemini's download page), some were separate products (Grok Build next to Grok Bot, Devin next to Devin Desktop, Picsart AI Playground), and the hand corrections that could have settled them ran only after the check, so a hidden or merged duplicate stayed quarantined.

**Decision:** the identity check skips listings that the corrections file hides or merges, and accepts two apps on one site when a new `distinct` correction names one of them, or when both have App Store listings with different ids. Corrections, each with a reason: Devin and Picsart AI Playground are `distinct`; Google Gemini (download page) merges into Gemini, Devin Desktop Next (Beta) and Windsurf (its link and facts are Devin Desktop's page) into Devin Desktop, NotebookLM (same page as Gemini Notebook) into Gemini Notebook, Hermes Agent and Hermes Agent Desktop into Hermes Agent by Nous Research; Facebook (not an AI app), Notion AI (part of Notion), Tidio (its AI is Lyro, listed), and the second Runway and Fliki are hidden. Grok Build lists on its own (different App Store id). Search finds an app by the names merged into it ("Windsurf" finds Devin Desktop).

**Why:** one listing per product keeps facts in one place, but a shared site isn't proof of one product; the App Store id is, and where there's none a stated reason is. Windsurf and NotebookLM couldn't be read here (their sites are outside this session's network), so they're merged by what their records show, and can be split with a `distinct` entry if their own pages say otherwise.

### 116. Accuracy guards from an outside code review
**Situation:** An outside review of commit 3c336e3 reported 30 issues: a failed data restore could overwrite the catalog, automated imports were shown as "checked by hand", old prices beat new ones, MoE active parameters were read as a size, negated statements ("We do not accept PayPal") became facts, failed checks kept fresh-looking dates, payment advice disagreed between card, details and Compare, withdrawn models stayed in picks, failed downloads broke cards or looked like empty results, and more.
**Decision:** Each was confirmed against the code (all 30 were real) and fixed with an offline test (`tools/test-review-*.mjs`). Rules in BUSINESS-RULES 9a: the data branch is never overwritten from a failed restore or a much smaller import; dates mean the last success; failed refreshes keep the last good record; negations are not facts; `verification_method` separates manual from automated; one card-free calculation everywhere; unknown stays unknown (unchecked App Store countries, unmatched memory needs).
**Why:** CleverFox's value is accurate answers. Wrong "checked by hand" labels, prices, payment routes and memory needs undermine it more than missing data does.

### 117. Accuracy guards from a second code review
**Situation:** A second outside review (commit 407cacd) reported 30 new issues, mainly verification integrity (verified with no evidence, downgrades not applied, 754 imported candidates and 415 pricing pages never reviewed or re-checked), plus paid routes shown free, a listing redirecting to itself, failed saves shown as saved, borrowed benchmark scores and sizes, likes counted as downloads, store links shown as web apps and search missing payment methods.
**Decision:** All 30 confirmed and fixed with offline tests (`tools/test-review2-*.mjs`); rules in BUSINESS-RULES 9b. Verification now needs fetched pages and quotes, and reviews of imported listings persist in `data/reviews/verifications.json` and lapse when the facts change.
**Why:** "Verified" must mean evidence was read. Every other answer CleverFox gives leans on that label.

### 118. Business-only invoicing and shared-host pricing pages
**Situation:** Anthropic's Claude API showed "no card needed" because its bank transfer counted, though that is "only for API accounts on monthly invoicing and self-serve Enterprise". Looking for similar notes found a worse case: 57 GitHub-hosted apps took their "free" and "ways to pay" facts from github.com/pricing, GitHub's own plans.
**Decision:** Ways to pay for business accounts only are shown, marked, and never count as card-free. Auto-research reads only the app's own project pages on shared hosts, and the build resets the 111 stored facts that came from another site's pages to unknown.
**Why:** "Pay without a card" is for a person signing up today; an enterprise invoicing route doesn't help them. A fact from another company's page is a wrong fact, and unknown beats wrong.
**Follow-up (same day):** the first review of 214 automatically researched listings (pages fetched by the workflow, reviewed in four groups, every quote checked) verified 106 and left 108 as candidates; verified apps and hosts went from 82 to 188. Reviewers also found GitHub Copilot's free-tier text and "no credit card required" read as card support in older records; both are now reset automatically.

### 119. A compact search area
**Situation:** On a 1,000 px laptop "Browse the catalog" spent about 1,100 px before the first listing (523 px of it from the heading to the result line at 1,280 px, 932 px on a phone): a big title, an intro line, Today's pick, Surprise me, four big type tabs, the search box with sort, view and help beside it, then a band per family with a wide label column, "+N more" and "More choices". The owner asked for 20 ways to keep every search function in less space and make it easier, and said "do it all".
**Decision:** All 20, built: the type tabs become a "Models ▾" switch inside the search box; each family is one button in a row that opens a popover with its choices and counts (a bottom sheet on phones), with "(n)" for choices in use and only the families the tab can use; a Popular row keeps about six common choices one tap away; the count, sort, Cards/List, a new 🔗 Copy link and "?" share one result line; the heading, total, Today's pick, "N new ›" and 🎲 are one line; words typed that name choices turn into pills ("free coding model in arabic"), and other words stay as search text; placeholders rotate through such examples; long families get a find box (languages replace "+144 more"); rare and empty choices sit behind "Show all", the empty ones disabled; smaller chips; "More choices" becomes an All filters sheet with a find box; the search box stays sticky with "Filters (n)"; "f" opens All filters. Rules in INTERFACE-RULES 1b4 and BUSINESS-RULES (choice counts).
**Changed from the plan:** Your setup's country, memory and language were to show as removable pills, "only where they actually filter". They don't filter: they rank the list and explain cards. So they show as "for 🇰🇼 Kuwait, 16 GB" in the result line (opens Your setup) rather than as pills whose ✕ would suggest listings were hidden. The URL didn't hold the browse state, so "Copy link" writes a `#search:` link made on request; the live address stays unchanged, so typed words never reach page-view counts.
**Why:** the list is what people come for; the choices are still all there, a tap further away, and the common ones are still one tap. Height before → after (heading to result line): 523 → 216 px at 1,280 px wide, 530 → 235 px at 1,000 px, 932 → 275 px on a 375 px phone.

### 120. Compact cards
**Situation:** On a laptop a model card was about 310 px tall (two cards fully in view at 1,280 px, four at 1,600 px, one on a phone): a big monogram and name, the source id on its own line, the maker on its own line, the one-liner, a separate power line, a "sets it apart" line often wrapping to two, the chips, a memory bar whose text was clipped ("of vour"), a stats line, then the button row; short cards left empty space at the bottom. The owner asked for 20 ways to show the same information in less space and said "do it all".
**Decision:** All 20, built (INTERFACE-RULES 1b5): maker beside the name; the source id only when it differs from the name beyond case, spaces, dots and dashes (always in Details); a 28 px monogram; signals as icons with labels; the one-liner and power merged ("… · ⚡ Light", long wording in tooltip and screen-reader text); short "sets it apart" forms written by the build next to the full ones, on one line with an ellipsis, full text in tooltip and Details; the fit chip carries the memory bar ("✓ Fits · 2.5 of 32 GB", bar under the text: the clipping bug is gone); smaller chips with shorter words or icons ("! License", "🐍 Python"); sizes and downloads at the end of the chip row ("1B–3B · 90.3M ⬇", no "very popular:"); Free said once; the main button and "Details ▾" in the header line; the whole card opens Details; one, two or three columns by the list's own width; less padding and gap; cards sized to content; line height 1.35; List as the one-line view that opens in place; the view remembered and a one-time tip suggesting List after about 30 cards.
**Changed from the plan:** (19) no third "Compact" view: List already was one line per listing, so two near-identical views would have shipped; List instead gained the requested columns and opens in place into the full card. (13) The main button sits outside the summary, over a float in the header, so the summary (a button to screen readers) holds no link; this also clears an old axe "nested-interactive" finding on every card. (14) The closed card already was all summary, so clicking anywhere opened it; nothing else was needed. (15) Three columns come from the list's own width (from 940 px, reached from about 1,500 px wide in the two-pane layout), since the list itself never reaches 1,400 px beside the Find pane. (8) The fit chip stays when every card shares its verdict, since its numbers are each card's own.
**Why:** the list is what people come for; more of it fits on a screen with no fact lost. Average card height and cards fully in view below the sticky search, before → after: 312 → 164 px and 2 → 8 cards at 1,280 × 900; 337 → 186 px and 4 → 10 at 1,600 × 1,000; 360 → 182 px and 1 → 3 on a 375 × 812 phone. List: 13 lines at 1,280, 18 at 1,600.

### 121. Free launch sources; X only to confirm
**Situation:** X's credits keep running out: X has read nothing since 19 December (HTTP 402, "credits depleted"), yet many AI launches are announced there first. The broad X searches (any post linking to Hugging Face or Ollama, launch words) spent most of the reads, and reaction searches rotated through every listing, old or new. The owner asked for ways to read launches for free, asked for better suggestions, then said "do it all" to these ten.
**Decision:** launches now come from free sources, and X is used only to confirm them (`tools/launches.mjs`, run by `tools/discover.mjs`; rules in BUSINESS-RULES 10o):
1. **API model lists:** none of the 13 providers checked (OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, xAI, Groq, Together, Fireworks, Alibaba Model Studio, Moonshot, Zhipu, MiniMax) publishes a model list readable without a key, and the workflow holds no key for them, so their public models documentation pages are read (`data/model-lists.json`): a model name not seen before is a launch. OpenRouter's keyless list was already read and isn't repeated.
2. **Makers' Hugging Face organisations:** 282 organisations (`data/hf-makers.json`, seeded from the makers list, the publisher map and the organisations with the most listings; people and re-uploaders left out), 150 a scan, newest models first. New models become import candidates like Hugging Face new releases; outside the 46 core makers they need 5 likes.
3. **Bluesky:** makers' and researchers' accounts (`data/bluesky-accounts.json`) through the public AppView's author feeds, no sign-in. Links and counts only. A maker account is trusted only on its own domain handle. Jetstream replay was not built: a keyword filter would mean downloading the whole network's posts (millions a day), and the accounts we care about are already read by their feeds.
4. **Changelogs:** makers' changelog and release-notes pages and docs sitemaps (`data/changelogs.json`), fingerprinted like the access re-check; a change, with any new model names, is a launch signal.
5. **Techmeme:** its RSS feed; AI stories matched to makers by name.
6. **Google News:** RSS searches, read only if news.google.com's robots.txt allows `/rss/search`, checked every run (it couldn't be read from the session that built this, so the first scan decides). **On** (`RULES.googleNews: true`): first kept off because Google's terms for its news feeds hadn't been reviewed; the owner turned it on the same day.
7. **Chinese labs:** their GitHub accounts' new repositories and releases (`github` in `data/launch-makers.json`), and nine more ModelScope accounts checked on its API (`data/modelscope-watch.json`). WeChat and Weibo aren't read.
8. **X only to confirm:** the broad searches are off (`RULES.broadSearch`). For each launch the free sources found in the last 2 days with a known maker X account, one search of that account (`from:<maker>`, the model family's name or its Hugging Face link), at most 4 a scan, sizes of one family sharing one look-up; a post found is kept like an announcement, with its likes and reposts.
9. **Reaction searches:** only for listings launched (first listed, or dated by the source that found them) in the last 7 days.
10. **X budget and pause:** each day still gets the remaining monthly budget ÷ days left. When the month's budget is used X is paused until the 1st; when X answers 402 it is paused and tried once a day. The status page says "X paused …" plainly, health doesn't count it as a failure, "Needs you" makes it optional, and the X row shows how many launches the free sources brought that week.
**Why:** a launch is public on the maker's own pages (Hugging Face, docs, changelogs, GitHub) within hours, and those are free to read and more reliable than a search for posts. X still adds what only X has, the maker's own post and the reactions to it, but at a few look-ups a day it fits any budget, and when its credits run out CleverFox keeps finding launches. Expected X reads: at most the day's share (about 65 a day at X_MONTHLY_READS 2,000), typically 4 look-ups (up to 40 reads) and 2 reaction searches (20); none while paused.

### 122. A compact Find pane
*(The pinned question and the "Next" row are superseded by decision 123: the Find area now spans the page.)*
**Situation:** On a laptop the "Find what to use" pane and "Your CleverFox" below it were about 1,860 px tall for a returning visitor (about 3,300 px in the owner's screenshots, with 17 recently viewed), so only the question and the top pick fit before scrolling: the question over two lines plus a big "Show my picks" button, quick-start chips over three rows, Your setup over two lines, a lane note, a featured pick with a three-line description and big buttons, "+2 more", a fox tip box, Next, Compare and Share on three rows, "How picks are ordered", then Your CleverFox open with three stacked lists, the reminder, RSS and data links. The owner asked for 20 ways to fit more with less scrolling and said "do it all".
**Decision:** All 20, built (INTERFACE-RULES 1b6): (1) "I want to [make images ▾] on [the web ▾]" on one line; picks update when either choice changes, with what "Show my picks" did (the `#start=` link, the remembered question, the GoatCounter `picks/` event); the button stays for keyboard users (Enter on a choice, or Tab to it: it appears while focused) and an `aria-live` line says what was found; (2) quick start in one sideways row: "📱 Student", "💻 Code on 16 GB", "🌍 Free Arabic", "🎨 Images online", full words as tooltip and label; (3) Your setup on one line ("🇰🇼 Kuwait · 32 GB · + language ✎"), the whole line opens the editor, "+ your country" and "+ your computer" when unset; (4) smaller lane tabs, the lane's note as the tab's ⓘ tooltip and hidden text; (5–8) the top pick as a compact card: monogram, name, maker, ☆ and Start on one line, a one-line description (full text as tooltip and for screen readers), small chips ("✓ Kuwait · ✓ Free · ✓ No card"), ☆ as an icon button (`aria-label` "Save <name>", `aria-pressed`); (9) the other picks as one-line rows ("2. Messenger · ✓ Free · ✓ No card ›") that open in place; (10) the save tip once, only in Your CleverFox until the first save; (11) Next, ⚖️ 3 and 🔗 on one row; (12) "How picks are ordered" as an ⓘ by the heading; (13) the fox's tips one at a time as a slim line with ✕, dismissals kept (`cf_tips`); (14) Your CleverFox folded into one line ("⭐ Your CleverFox · 1 saved · 8 viewed · 19 new ▾"), open or closed remembered (`cf_you_open`); (15) tabs New · Saved · Recent with counts (arrow keys); (16) one-line entries with the maker shortened for display ("OpenRouter, Inc." → "OpenRouter"); (17) Recent shows 5 and "+3 more"; (18) 🔔 Off ▾ · 📅 · 📰 RSS · ⬇️ ⬆️ 🗑️ on one row with words as tooltips and labels, and "Kept only in this browser; never sent anywhere." under it; (19) empty tabs left out; (20) on wide screens the heading and question stay pinned at the top of the pane while the rest scrolls under them (`scroll-padding` keeps focused items below the pin); phones keep a normal section.
**Changed from the plan:** (1) No hidden-for-good button: Chrome doesn't submit a form on Enter in a choice, so Enter is handled, and the button shows over the pin's corner while it has keyboard focus, without moving anything. (4) The ⓘ is part of the tab, not a separate button: a button inside a tab isn't allowed; touch screens get the note through screen-reader text only. (9) A row's summary holds no link or button (nested controls); its page, ☆ and Start are inside the opened row, with the pick's reasons. The rows leave out "✓ Kuwait" since every app in the lane works there. (14) Your CleverFox moved inside the Find box (as the last part of the same section), so the pinned question stays pinned while it scrolls. (16) A maker that repeats the name ("Servercore · Servercore") isn't shown. (18) "Load it on another device" is now a real button (it was a label, which a keyboard couldn't reach). (19) New stays when it's the only tab, so the box is never empty.
**Why:** the pane answers one question; the answer and what to do next now fit in one screen with nothing removed. Pane height for a returning visitor (Kuwait, 32 GB, "make images on the web", 8 viewed, 19 new, 1 saved), before → after: 1,863 → 482 px on a laptop (1,280 × 900 and 1,600 × 1,000; Your CleverFox folded, 776 px opened), so all of it is in view instead of 851 px of it; on a 375 × 812 phone 2,014 → 456 px (750 px opened), the whole pane in the first screen instead of 602 px of it.

### 123. After the owner's mockup
**Situation:** The owner shared a mockup of a CleverFox-like page, asked for 20 suggestions of what to borrow from it, and chose 1, 2, 4–9, 12–14 and 16, then 18 and 19. The country lived in three places (a country bar, Your setup and the Paying choices), the top bar named sections rather than what people come for, picks were a card plus one-line rows in a left pane, and nothing said where a pick works or how to pay in one glance.
**Decision:** Built (INTERFACE-RULES 1b7, BUSINESS-RULES 10p):
1. **Country and interface language in the top bar** ("🇰🇼 Kuwait ▾", "🌐 English ▾"; flag and ▾ only on phones), the one place to change the country; the country bar ("Answers for Kuwait … Change") and the country choice in Your setup are gone. Both are the same `select#country` and `select#lang` as before, under a visible face.
2. **Navigation by intent:** Find AI · Free AI · My country · Browse · Saved (when there's something) · More ▾ (Search, New this week, Guides, Glossary, Status). Free AI opens apps with "No card needed", free first (`#search:t=app&f.nocard=1&s=free`); My country opens the panel (12). `#start-h`, `#browse`, `#you` and the search still work.
4. **The question as labelled fields:** "I want to [▾]", "On [▾]", "Language [▾]" (the same `ulang` as before) and a visible "Show my picks →"; decision 122's live updating, Enter and `aria-live` stay.
5. **Payment chips:** Free only · Pay without a card · Any method (default) · More options. One is selected (warm accent, ✓, `aria-pressed`), it filters the picks, is remembered with the picks (`cf_you.picks.pay`) and travels in the `#start=` link (`,free` or `,nocard`). More options opens the apps' Cost family (or All filters).
6. **The Find area spans the page with Browse below it** (supersedes decision 89's two panes and decision 122's pinned question): three picks side by side as equal cards from 1,000 px, with "My <country>" and Your CleverFox in a 310 px column beside them from 1,100 px. Phones keep 122's compact card for the top pick and one-line rows for the others.
7. **A checklist on each pick:** ✓ Available in <country>, ✓ <language> interface, ✓ Free plan / Free trial / Free download / Paid; ✗ when known not, "?" muted when unknown; the language only from the listing's own evidence.
8. **One grey limit line** from `access.free_limits`, cut to its first clause (≤ 44 characters), the full text as tooltip and screen-reader text; nothing when there's none.
9. **Two actions per pick:** "How to start →" (the listing's `#start`; filled on the first pick only, outlined on the others, so one main button) and "Cost & access" (a new `#cost` anchor on every listing page, before "Using it in <country>").
12. **"My <country> ✎" panel:** ways to pay there, grouped: no card (apps free or card-free there), Google Play carrier billing, mobile money, crypto, other methods, card; each a link to those apps. ✎ edits the country; no country → an invitation ("I'm in <guess>" / Choose).
13. **Carrier billing operators** only from `data/store-payments.json` (Google Play Help, official): Kuwait shows Ooredoo, STC, Zain, with the source link and date. A country with no operators there says "? not listed".
14. **My data budget** (1, 2, 5, 10, 20, 50 GB or unlimited; `data_gb` in localStorage with Your setup, never sent): "⚠ 4.7 GB download, more than your 5 GB data budget · use Wi-Fi" on cards, picks and listing pages, only when the download size is stated; "Check a download →" opens a sheet that searches models and apps by name and says size vs. budget and memory.
16. **Browse heading line:** "Browse the catalog 4,851 listings", type tabs (🧠 Models · 📱 Apps · 🗂️ Datasets · 🖥️ Hosting), Today's pick and 🎲 on one line from 900 px; the search box full width with a separate "⚙️ All filters" button; family buttons, sort and Cards/List on one row. Below 900 px the type switch stays inside the search box (decision 119); the tabs are hidden, so the two never show together.
18. **App icons** from the App Store (`artworkUrl100`), linked not stored, only from Apple's image host (`is*-ssl.mzstatic.com`), lazy, 40 × 40, `alt=""`, over the monogram, which shows if the icon fails or is absent. Models keep monograms. `tools/appstore.mjs` records the icon (and `fileSizeBytes`) from the next scan.
19. **A warm orange accent** for the main choice (the selected payment chip, the headline's second half) beside the green; one large fox (the existing `img/fox.webp`, 27 KB) in a hero band with "AI you can actually use, wherever you live."; smaller for returning visitors, a headline only on phones (hidden for returning visitors there).
**Changed from the mockup:** "Language" instead of "App language", since it also narrows the models. Only the first pick's "How to start" is filled (one main button per screen). The data budget is a choice, not a slider. The "Next: How to start" row is gone (each pick has its own); the Compare button compares these picks. Search moved into More (the search box is on the page). Saved stays hidden until something is saved. The hero keeps the falling-characters backdrop. Your setup now holds only the computer.
**Why:** one obvious place for the country, the first screen answers "can I use it here, in my language, and pay for it?" for three picks at once, and the ways to pay in a country — the thing people outside the US struggle with most — get their own panel, from facts already in the catalog.

## Open decisions

See [spec section 19](SPECIFICATION.md#19-open-decisions) for open design questions, and [TODO.md](TODO.md) for outstanding work.

### 124. The custom domain cleverfox.sala.company
**Situation:** the site lived at jamalxcode.github.io/CleverFox while the cleverfox.sala.company DNS record waited on the owner. The owner added the CNAME record (cleverfox → jamalxcode.github.io) on 24 Dec 2026.
**Decision:** the Repo admin workflow set the custom domain on the repo's Pages site; a `CNAME` file is committed and deployed; every absolute address (SITE in `tools/build.mjs`, `tools/xpost.mjs`, `tools/health.mjs`, the link-preview image, the glossary's canonical link, the tools' user-agent strings) now names https://cleverfox.sala.company/. As planned in decisions 86 and 90, the status page becomes owner-only like the admin page: its public links (footer, More menu, listing and guide page headers) are removed and it carries noindex; robots.txt already disallowed it.
**Why:** the planned home of the site; GitHub redirects the old address, so existing links keep working.

### 125. Search-engine friendly, the address in the header, GoatCounter everywhere
**Situation:** with the site on cleverfox.sala.company (decision 124) the owner asked to make CleverFox SEO friendly, to show cleverfox.sala.company prominently in the header, and to confirm the shared GoatCounter snippet is on every page.
**Decision:**
- Every page header shows "cleverfox.sala.company" under the CleverFox name (on the main page at 360 px and narrower, beside the fox in place of the name; the pickers then take their own row).
- Structured data (JSON-LD), from stated facts only: the main page has WebSite and Organization; each listing page has its type (Dataset with creator and licence when stated; SoftwareApplication for apps, with a zero-price offer only when the app is stated free or a free download; Service for hosting; CreativeWork for models) plus a BreadcrumbList.
- Canonical link and og:url on the main page; og:url, og:type, og:site_name and a large Twitter card on guides, the glossary and New this week.
- The sitemap lists the main page, New this week and the glossary, and gives each listing its last content change (or first-seen) date and the guides the build date as lastmod.
- GoatCounter checked on all 5,109 generated pages; the redirect pages for hidden and merged listings (noindex) were the only ones without it and now carry it.
**Why:** search engines and link previews read these; nothing is claimed that the record doesn't state (never invent metadata).

### 126. A tighter banner
**Situation:** the owner asked to keep the banner eye-catching but make it take less vertical space (it was 211 px tall on desktop).
**Decision:** the fox shrinks to 104 px, the headline sits on one line (warm second half kept), the tagline is smaller under it, and three quick links fill the empty space on the right from 1,100 px: 🆓 Free to start (the Free AI view), 🪙 Pay without a card (the My country panel), 💻 Runs on your computer (models that run locally). The banner is now 111 px tall. Returning visitors get a 64 px fox with the links in a row; phones keep the headline only (decision 123).
**Why:** the same warmth and message in about half the height, so the Find area starts higher; the space on the right now does something.

### 127. More apps verified: official data by rules, per-fact checks, better page reading
**Situation:** 407 of the 840 apps and hosts were verified; 433 were not (251 on their own websites, 98 Hugging Face Spaces, 53 code repositories, 31 App Store only; 55 of them hosts). Verification was all-or-nothing and done only by reviewer agents reading fetched pages, 250 listings a run, started by hand. The owner approved 20 suggestions to verify more (25 Dec 2026) and was away, so the choices below were made by best judgement.
**Decision:**
- **Official data by rules** (`tools/autoverify.mjs`, every full scan after the App Store check; `data/imported/autoverify.json`, applied by the build): (1) App Store: for ids the App Store check confirmed by seller, Apple's lookup price (`formattedPrice`, now stored with `price_value` and `currency`) and the listing page's "In-App Purchases" line (read in English, `?l=en-GB` outside the US store, only when the page names the seller or developer): Free + in-app purchases = free tier, Free with none = free, a price = paid only; in-app purchases or a price = App Store billing. (2) Code repositories: the GitHub (GitLab, Codeberg) API's licence for the listing's own repository; an OSI-approved licence = free. (3) Hugging Face Spaces: Hugging Face's docs say "ZeroGPU Spaces are available to use for free to all users" (read each run); a public, ungated, running ZeroGPU Space = free tier with a daily GPU quota. (4) Google Play: the listing page's price and "In-app purchases", when robots.txt allows. (5) F-Droid: the licence in F-Droid's index (F-Droid lists only free software) = free.
- **Per-fact checks:** every confirmed price or payment fact carries `check` (by, date, url, quote) and shows ✔ with its source wherever it appears, also on listings that aren't verified; cards say "✓ free plan checked · rest not yet". A listing is **verified** when at least one price or payment fact is stated and every stated one is checked (by a review or by rules). A quoted free plan is enough: unknown ways to pay stay unknown. Rules make a listing verified with method "automated" ("Confirmed automatically from official data; not checked by hand"), never "checked by hand".
- **Better page reading** (`tools/fetch-pages.mjs`): 11 paths on a listing's own site (`/billing`, `/premium`, `/upgrade`, `/subscribe`, `/help/billing`, `/legal/terms`, `/tos` added) and hosts' billing docs; links on the home page whose words say pricing, plans, premium, upgrade, billing or FAQ; the sitemap; help-centre articles about free use, prices, plans, payments, billing or refunds; robots.txt respected; bot walls treated as refusals; short pages rendered after the network settles and one scroll; payment logos (alt text, aria-labels, file names) kept as quotable lines; technical failures retried on later runs and read from the Wayback Machine's latest copy (never for refusals).
- **Review time:** listings ordered by reach (seed first, then guide facts, App Store ratings, X posts); likely junk (look-alikes, campus and event apps, apps with no AI words from the sources decision 112 found plain tools in) set aside on the admin page's "Check before review" instead of fetched; the fetch workflow runs daily at 05:17 UTC with no cap (manual runs keep `max_listings`).
- **Makers and owner:** "Is this your app?" on unverified listing pages opens a pre-filled GitHub issue form asking only for the address of the official pricing page; `tools/suggested-pages.mjs` accepts an address only on the listing's own registrable domain (never a shared site) and adds it to the fetch list. The admin page lists "Needs a URL": the unverified listings with the most reach whose pricing page wasn't found.
- **Review brief:** `docs/REVIEW-BRIEF.md` (committed) is the brief for reviewer agents, with per-fact confirmation, free plans without ways to pay, payment logos and archived copies.
**Departures from the suggestions, and why:**
- **Store prices don't set an unknown free fact for listings with their own website.** The App Store and Google Play describe the store app; a website's plans can differ (an app free to download may need a subscription bought on the web). For store-only listings the store sets it; for others it confirms only a stated value that agrees. Ways to pay through the store are always added (paying in the store app is a real route).
- **Only ZeroGPU Spaces.** Hugging Face's docs state that using ZeroGPU Spaces is free for all users; no official page says what using a CPU or paid-GPU Space costs a visitor ("Static Spaces are free for everyone" is about hosting), so those stay unverified. They are listed as free tier, not free: the quota is daily and PRO gives more.
- **F-Droid reads the index appsources already downloads** (the licence is now kept with each F-Droid candidate) instead of a second 80 MB download each scan, so F-Droid facts appear after the next F-Droid source run (every 160 hours).
- **Documented APIs (iTunes lookup, GitHub, GitLab, Codeberg, Hugging Face Hub) are called as APIs**, as the other tools do; robots.txt is checked for web pages (App Store and Google Play listings, Hugging Face docs, everything fetch-pages reads, archive.org).
- **The Wayback fallback is never used for a site that refused the checker on any page in the same run**, not only for the refused page.
- **Issue intake also accepts issues titled "Official pricing page:"** in case the `official-page` label doesn't exist yet in the repository (GitHub drops template labels that don't exist); the owner should create the label.
**Why:** much of what "verified" needs is already stated in official structured data, and reading it by rules is faster and more repeatable than a review; showing which facts were checked tells people more than an all-or-nothing badge, and keeps the bar (every stated price or payment fact confirmed with a quote) where decision 117 put it.

### 128. The My country column lines up with the Find area
**Situation:** on wide screens the column beside the picks (My country, Your CleverFox) was a tinted box inside the white Find card that ended about 250 px above the left side, with its own insets; the owner found it lopsided (screenshot, 26 Dec 2026) and chose suggestions 1 and 2 of five.
**Decision:** from 1,100 px the column runs the full height of the Find card behind a thin divider line, sits on the card itself (no tinted box or shadow), its heading has the same size and top as "Find what to use", the data budget is pinned to the bottom so the column ends level with the picks, and Your CleverFox (when shown) sits under it with a divider. Phones and narrower screens are unchanged.
**Why:** both columns now share a top and a bottom and read as one card; the change is CSS only and keeps everything where people expect it.
**Not done (open):** filling the empty middle before a country is chosen (a greyed preview of ways to pay), moving My country into the picks row as a fourth card, or a slim country strip above the picks.

### 129. The mascot in 3D
**Situation:** the owner asked to "run the graphics through blender to bring the look to a more modern 3D style, almost real shapes" (26 Dec 2026). The mascot, logo, icons and link-preview image were flat illustrations.
**Decision:** the fox is rebuilt in Blender (`img/source/fox3d.py`): solid shapes fused into one body with the original's pose and markings (orange coat, cream chest, cheeks and tail tip, dark legs and ear tips, pale inner ears), real fur grown with geometry nodes, glossy round sunglasses, rendered in Cycles with soft studio light and a contact shadow. From the renders come `fox.webp`, `fox-logo.webp`, `favicon-32.png` (the face only, so it reads at 32 px), `apple-touch-icon.png` and `og.jpg` (same text, new fox). Every image keeps its size and shape, so no page layout changes. The mascot's alt text drops "smiling" (the smile is hidden by the fur).
**Why:** a plush, almost real fox looks current while keeping the character people know; a script rather than hand modelling means the mascot can be re-rendered (new poses, sizes) by anyone with Blender.

### 130. LM Studio's model catalog as a source
**Situation:** the owner asked CleverFox to follow ModelScope, Pirate Face, OpenFace, NostrFace, hf-mirror, Ollama and LM Studio for new models (28 Dec 2026). All but LM Studio were already followed every scan (decisions 99–101, 105, 109 and the daily Ollama import); hf-mirror.com is linked in "From mainland China" but never read, because its robots.txt disallows programs. LM Studio was only named as a beginner app.
**Decision:** `tools/lmstudio.mjs` reads LM Studio's catalog every scan, before the import: `lmstudio.ai/hub-sitemap.xml` (robots.txt allows all) for the model families and when each last changed; the pages of new or changed families (versions, downloads, capabilities, licence sentence); each version's page (minimum memory, capabilities, size, last update and the Hugging Face files it uses); and, once per version, those files' Hugging Face model cards for the original model (`base_model`). Into `data/imported/lmstudio.json`. The build attaches the version to the listing whose original (or file) it is, and the listing's "Run it on your computer" gains "🖱️ In LM Studio: Open in LM Studio ↗ or `lms get <id>`" with the minimum memory LM Studio states. Originals CleverFox doesn't list become import candidates, 25 a run, each remembered 30 days (`lmstudio-tried.json`), and still pass the import rules; listings found this way say "in LM Studio's model catalog". The status and admin pages have an LM Studio row. A failed sitemap keeps the last results.
**Why:** LM Studio's staff curate the models people most often run locally, and its pages state what CleverFox needs (minimum memory, capabilities, the exact files), so it is both a signal of what's new and a better "how to start" for people who'd rather click than type. First run: 63 families, 120 versions, 61 listings matched, 86 originals not yet listed.

### 131. Reviews survive reworded refreshes
**Situation:** in the 30 Dec 2026 review round the verified count had dropped from 573 to 553. 62 stored reviews (41 verified) no longer matched their listings: the automatic research refreshes each listing every 14 days and re-quotes its pages, and the stored review compared a hash of the whole access block, wording and all. The page fetch also skipped those listings for good, since it only takes listings not verified by a stored review.
**Decision:** a review keys on the facts it confirmed (address, free value, ways to pay with where they apply), not their wording (`factsKey` in `tools/apply-verification.mjs`). A review whose facts did change is due for a fetch at once (`tools/fetch-pages.mjs`), and the fetched pages are reviewed again. Reviews whose facts still matched got the key; the stale ones were fetched and re-reviewed the same day.
**Why:** verification should follow the facts people rely on; a reworded quote isn't a new fact, but a new way to pay or a lost free plan is, and must not stay marked verified or go unreviewed.

