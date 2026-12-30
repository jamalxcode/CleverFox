# CleverFox: business rules

Every rule the code applies, in one place. Keep this file in sync with the code: when a rule or number changes in `tools/import.mjs`, `tools/build.mjs`, `tools/benchmarks.mjs` or `render.js`, update it here in the same commit. Why each rule exists is in [DECISIONS.md](DECISIONS.md); the product design is in [SPECIFICATION.md](SPECIFICATION.md).

Last updated: 14 November 2026.

## 1. What CleverFox is (and isn't)

- A **metadata directory** of AI models, datasets, web AI apps and AI hosting, with access information built in. It links to official sources.
- It **never** hosts model, dataset or image files, runs AI, provisions servers, takes payments, or holds credentials.
- It takes **no reports from people**. Feedback comes from public posts (mainly X), linked to their source (planned, see section 10).
- It stays a **public informational directory**: no accounts, checkout or subscriptions while on GitHub Pages.

## 2. Facts and evidence

- **Never invent a fact.** Anything no source states is `unknown` and shown as "unknown". AI output is never treated as certification.
- **Key facts carry their source:** license, availability, parameters, release date, first-published date, languages, publisher country, benchmarks, and every access fact. Each has a source URL, a source type (`official`, `third_party`, `independently_verified`, `web_reported`) and the date it was checked. The page shows them as a small ⓘ link.
- **Public reports never override official facts.**
- **Descriptions are short templates** built from the source's own fields (e.g. "Text-generation model published by Qwen on Hugging Face"), never copied text.
- **Editorial rules:**
  - open weights are not open source;
  - parameter count is not a memory requirement;
  - publisher benchmarks are labeled as self-reported;
  - popularity is not quality;
  - dataset access is not a reuse license;
  - there is no universal "best model" score.

## 3. Listing types and identity

- Types: `model`, `dataset`, `app`, `host`. IDs are stable and never reassigned: `cf:model:<publisher>/<name>`, `cf:dataset:…`, `cf:app:…`, `cf:host:<provider>`.
- **One record per model across all sources:** a model's Hugging Face repo, Ollama tags and API are distributions of one record. No two public records may share a distribution URL or native ID (enforced by the build).
- **Quantized copies are not separate models.** They're skipped, except abliterated or uncensored packages (section 4).
- **Relations:** `variant_of`, `uncensored_variant_of`, `finetune_of`, `quantization_of`, `merge_of`, `adapter_of`, `successor_of`, from Hugging Face's `base_model` tags. A parent in the catalog links to its listing; otherwise to its Hugging Face page.
- **Originals (decision 76):** for a fine-tune, adapter, merge, uncensored variant or quantized copy, `tools/import.mjs` follows `base_model` upstream on Hugging Face, one model card at a time, to the model with no `base_model`: the original.
  - Each step uses the parent's `base_model` tags (finetune, adapter, merge, quantized), or its card's `base_model` field if there are no tags. A merge's first 3 parents are traced separately.
  - Up to 6 steps; loops stop. The chain also stops at a page that can't be read (deleted, private), and then says so.
  - Up to 400 model pages are read per full refresh (30 per new model in quick scans). Parents are cached in `data/imported/origins.json` and re-read after 30 days.
  - Listings show "🌱 Original:" when the original is further up than the direct parent. It links to the original's CleverFox listing if there is one, otherwise to its Hugging Face page, with how many steps up it is.
  - A model with no `base_model` keeps its own Hugging Face link: Hugging Face is often where the original is published. Its code, paper and project links come from its model card, as before. This depends on uploaders stating `base_model`.
- **Site identity (decision 112, `tools/sitekey.mjs`):** two listings may not share a site. On shared hosts the site is the page that names the app: a Hugging Face Space (3 path parts), a GitHub, GitLab or Codeberg repository (2), an F-Droid package, an App Store id, a Google Play package. Researched apps without a website use their App Store page; an app whose name has no Latin letters gets `app-<App Store id>` as its id.
- **Hand-researched seed records win:** the importer skips anything a seed record covers. Seed research notes are never published.
- **Records are never silently lost:** withdrawn or broken listings are marked, not dropped (planned for the pipeline). Imports keep last-known-good data (section 9).

## 4. What gets listed (inclusion rules)

**Curation at build time** (`curate()` in `tools/build.mjs`; nothing is silently lost: `catalog.json` lists every grouped and hidden listing, and their old pages say where they went):
- **Corrections file** `data/corrections.json`: `hide` (removed, with a reason), `merge` (listed as another version of another listing), `keep` (a dataset listed despite the quality bar), `distinct` (an app listed as its own product although another listing shares its site; decision 115). Every entry needs a reason. The identity check (one app or host per site) skips listings that `hide` or `merge` name, and accepts two apps on one site when `distinct` names one of them or both have App Store listings with different ids. Search also finds an app by the names of listings merged into it.
- **Dataset quality bar:** an imported dataset needs at least two of: a known license, a task, a size category, a paper, a language, its own summary (not the placeholder "Dataset published by … on Hugging Face."). Datasets with 100+ likes pass anyway. The importer applies the same bar and fetches the top 250 by downloads and 100 by likes, so real datasets fill the slots.
- **Re-uploads grouped under their original:** an imported model whose name is a listed model's name plus only format tags (FP8, BF16, GGUF, AWQ, GPTQ, EXL2, MLX, ONNX, OpenVINO, 4bit, Q4_K_M…), or that declares `quantization_of` a listed model, becomes one of that model's "other versions" (🔁 on the card) instead of its own listing. Fine-tunes, adapters and uncensored versions stay their own listings.

All numbers are provisional, in `tools/import.mjs`.

**Hugging Face models**, across 15 tasks (text generation, vision-language, text-to-image, speech recognition, text-to-speech, embeddings, sentence similarity, translation, image-to-text, text-to-video, image-to-image, audio-language, any-to-any, summarization, text classification):
- the most downloaded (≈250), most liked (≈120) and trending (≈120), spread across those tasks;
- **gap rule:** up to 10 models per language for 42 non-English languages (Arabic, Persian, Urdu, Hindi, Bengali, Tamil, Telugu, Marathi, Gujarati, Kannada, Malayalam, Punjabi, Swahili, Yoruba, Hausa, Igbo, Amharic, Zulu, Xhosa, Somali, Indonesian, Malay, Tagalog, Vietnamese, Thai, Burmese, Khmer, Turkish, Kazakh, Uzbek, Hebrew, Nepali, Sinhala, Portuguese, Spanish, French, Russian, Ukrainian, Polish, Japanese, Korean, Chinese), each with at least **200 downloads**;
- **uncensored rule:** up to 30 per search term ("abliterated", "uncensored", "heretic"), each with at least **500 downloads**, GGUF packages included.

**Hugging Face datasets:** the most downloaded (150) and most liked (80), plus up to 6 per gap language with at least 200 downloads. Hugging Face's own documentation-asset repos are excluded.

**Ollama library:** every family. Each is matched in this order:
1. Name plus size against imported Hugging Face models (e.g. `qwen3:14b` → `Qwen/Qwen3-14B`).
2. Otherwise, the family's original Hugging Face repo, matched by name word by word, so `gemma` doesn't match `gemma-3` and `llama3` doesn't match `llama-3.1`. Known re-packagers (bartowski, unsloth, TheBloke, lmstudio-community, mlx-community and similar) are excluded.
3. Otherwise, the publisher with at least 2 own repos named after the family, followed by a size or a variant word (instruct, mini, vision…).
4. Otherwise, listed on its own as "Listed by Ollama".

**Web AI apps and hosting providers:** hand-researched seed records for now.

**Publisher countries:** only organisations in `data/publisher-map.json` (never individuals), looked up on Wikidata by the "Publishers" workflow and reviewed before use.

## 5. Answers shown for every listing

Computed in `tools/build.mjs` (`answers`), from stated data only.

- **🎯 Good for** (chat, writing, coding, reasoning, math, analytics, images, vision, speech, video, translation, search, tools & agents) comes from the source's task, tags and capability labels (e.g. Ollama's "tools, thinking, vision"), and from the name only for clear words such as "coder" or "math". For apps it comes from their categories.
- **💻 Runs locally:** at least one downloadable local format or runtime: GGUF, MLX, ONNX, TFLite, or an Ollama tag.
- **🆓 Free:**
  - "free download" for any downloadable or gated open model or dataset;
  - otherwise free, free tier or trial from the access facts;
  - otherwise "paid" or "unknown".
- **Gate:** from Hugging Face. `none` → 🚪 "No sign-in needed"; `auto` → 🔒 "Log in and accept terms"; `manual` → 🔒 "Needs approval".
- **📜 License kind:**
  - **open:** permissive or copyleft, namely MIT, Apache-2.0, BSD, CC-BY-4.0, CC0, Unlicense, OpenRAIL, CC-BY-SA-4.0, ODC-BY, GPL-3.0, LGPL-3.0, AGPL-3.0, MPL-2.0.
  - **non-commercial:** the license name contains "nc", "non-commercial" or "research".
  - **restricted:** any other custom license (e.g. the Llama or Gemma terms).
- **"✓ commercial"** shows next to the license when the license kind is open; **"✗ commercial"** when it's non-commercial. The highlights line "Permissive license: free for commercial use" uses a stricter list: MIT, Apache-2.0, BSD, CC-BY-4.0, CC0, OpenRAIL and Unlicense.
- **🚧 Barriers**, each listed when it applies:
  - log in and accept terms;
  - needs approval;
  - license forbids commercial use;
  - custom license with conditions;
  - API only;
  - paid only;
  - paying needs a card;
  - sign-up needs phone or ID verification;
  - not available in N countries.
- **🕊️ No barriers:**
  - **models and datasets:** downloadable, no gate, and an open license;
  - **apps:** free or free tier, with no known barriers;
  - this is an access summary, not a quality score.
- **✂️ Uncensored / abliterated:** the name or tags contain abliterat-, uncensored, heretic, unfiltered, unaligned or decensored.
- **💳 Pay without a card:** at least one payment method that isn't an international or local card. A separate derived field, `no_card_needed`, is true when there's a free option or a non-card method.

## 6. Hardware advice

In `tools/build.mjs` (`hardware`) and `render.js`. All values are labeled as rough estimates, never as publisher requirements.

- **Memory needed per size:**
  - from the download size: download × 1.2 + 0.5 GB, rounded up to the next 0.5 GB;
  - from the parameter count when there's no download size: 4-bit ≈ 0.6 GB per billion parameters + 0.5 GB, and 16-bit ≈ 2 GB per billion + 1 GB.
- **Recommended memory:** the smallest standard size (4, 8, 16, 24, 32, 48, 64, 96, 128, 192, 256, 384, 512, 768, 1024 GB) that is at least the need × 1.25.
- **Fit against "Your device":**
  - ✓ fits when the need is at most 80% of the device's memory;
  - ⚠ tight when it's between 80% and 100%;
  - ✗ too big when it's over.
  - The "Fits my device" filter uses the smallest size.
- **Your computer (decision 103):** system, memory, graphics card and graphics-card memory. The memory a model can use is the larger of memory and graphics-card memory (NVIDIA or AMD); on a Mac (or Apple chip) it's the shared memory. "Runs on my computer" = runs locally, fits that, and (when the listing names its systems) runs on the chosen system.
- **Fit wording with a graphics card or a Mac:** fast when the need is at most 90% of the card's memory (or the Mac's memory); otherwise, if it's at most 80% of memory, "runs slower from your memory" (NVIDIA/AMD) or "runs on the processor, slower" (no graphics card); otherwise tight, or too big when it's over the larger of the two. Rough estimates say "May fit".
- **Device classes** (by recommended memory):
  - up to 4 GB: 📱 phone / Pi;
  - 8 GB: 💻 laptop;
  - 16 GB: 💻 laptop / Mac;
  - 24 GB: 🎮 GPU / 32 GB Mac;
  - 48 GB: 🖥️ GPU / 64 GB Mac;
  - 96 GB: 🖥️ 128 GB Mac / multi-GPU;
  - more: 🏢 server GPUs.
- **Processor advice** (same for all models):
  - a CPU works, slowly;
  - a GPU is fast if the model fits;
  - on a Mac, shared memory counts;
  - mixture-of-experts models (name has "A<n>B" or tag `moe`) run faster than their size suggests.

## 7. Where it runs

From each runtime's documented platform support (`RUNTIMES` in `tools/build.mjs`, each linked to its docs):

| Runtime | 🪟 Windows | 🍎 macOS | 🐧 Linux | 📱 Phone |
|---|---|---|---|---|
| Ollama, llama.cpp (GGUF), Transformers (safetensors/PyTorch) | ✓ | ✓ | ✓ | |
| ONNX Runtime | ✓ | ✓ | ✓ | ✓ |
| MLX | | ✓ (Apple Silicon) | | |
| Core ML (name contains "coreml") | | ✓ | | ✓ |
| TensorFlow Lite | | | | ✓ |

☁️ **Cloud** applies in these cases:
- any downloadable model (it can run on a rented server);
- any model with an API or aggregator distribution;
- every web app (runs in the provider's cloud).

"Runs on" means the software exists for that system. Whether a given machine is big enough is the hardware rule (section 6).

## 8. How smart is it (benchmarks)

`tools/benchmarks.mjs`, matched to listings in `tools/build.mjs`.

- **Epoch AI** (CC BY 4.0, credited wherever shown):
  - the Epoch Capabilities Index, plus Epoch's own runs of GPQA Diamond, SWE-bench Verified, MATH Level 5, AIME (mock), FrontierMath and SimpleQA;
  - the best score across Epoch's runs of each model is kept;
  - results Epoch collected from other leaderboards keep their own licenses and are not used.
- **Artificial Analysis** (free API, attribution required): Intelligence, Coding and Math indices, only when the `AA_API_KEY` secret is set.
- **Matching:**
  - names are compared lowercase with punctuation removed, also trying the name without an instruct/it/chat/hf suffix, and the Hugging Face or API model name;
  - an uncertain match shows nothing.
- **Self-reported** results from a model card's `model-index` (up to 6) are shown separately, labeled "self-reported".
- **Links, not scores:**
  - LMArena, for chat models (its data license is unclear);
  - MTEB, for embedding models (it publishes raw results only, and an average we computed would be unofficial).
- Each source is shown separately. No combined score.

## 9. Data, freshness and safety

- **Access re-check** (`tools/recheck.mjs`, daily after the import): for every app, host and API distribution, the source pages of its access facts (free, payments, countries, sign-up, local pricing), up to 6 per listing, are fetched and their visible text fingerprinted (scripts, tags, long tokens and clock times removed; pages under 400 characters, usually bot walls, are ignored). Results in `data/imported/recheck.json`.
  - **Changed:** a page whose fingerprint changed after the facts citing it were observed gives "⚠️ Pricing page changed" on the card and a note naming the page. Facts are never changed automatically.
  - **Broken:** a source page answering 404 or 410 on 2 checks in a row shows "Source link not loading". Bot walls (401, 403, 429) and network errors never count.
  - **Fact check:** each readable source page is searched for the words of each stated payment method and for "free" (lists in `TERMS` in `tools/recheck.mjs`, many languages; short words match whole words only; "other" can't be checked). Each fact is confirmed, partly confirmed or not found; the listing shows what was found and what wasn't.
  - **No automatic verification by the page check:** the page check only reports "found on the source page" or "not found". `verified` is set by a verification review (decision 67), or since decision 127 by rules from official structured data (see "Verification from official data"; method `automated`, never "checked by hand"). A review: the listing's official pages are fetched (`tools/fetch-pages.mjs`, in GitHub Actions), every stated fact is compared with them, each confirmation or correction carries an exact quote from the page, and `tools/apply-verification.mjs` rejects a listing if any quote isn't on its page. Pages fetched: homepage, official and documentation links, every fact's source, store listings, and the extra paths, links, sitemap and help-centre pages of decision 127 (see "Verification page fetch"), up to 24 listed plus 8 found per listing. Pages that answer 200 with under 800 characters are rendered in a headless browser that identifies itself as CleverFox; refusals (401, 403, 429) are never retried by other means. Each page has a hard stop at 45 seconds; the run stops starting pages after 33 minutes, and saves and exits at 38 (decision 69). Verified needs every stated price and payment fact confirmed or corrected (decision 127: per fact, a quoted free plan alone is enough); facts the pages don't state stay unknown. Listings show "Verified (official pages read, <date>)". Common words (card, wire, wave…) can match by accident, so a match is evidence, not proof.
  - **Old facts:** access facts first observed over 180 days ago show "⏳ Access facts are old".

- **Daily import** (GitHub Actions, 03:41 UTC) imports, gathers benchmarks, builds and deploys. A push to `main` builds and deploys without importing.
- **Last-known-good:** if a source fails, or returns fewer than 80% of last time's records, the previous file is kept. This applies to models, datasets and benchmarks.
- **Storage:**
  - imports live on the `data` branch as a single commit, overwritten each time, so daily changes don't grow history;
  - generated files (`data/*.json`, `l/`, `sitemap.xml`) are built at deploy time and not committed;
  - dated snapshots are kept in `data/snapshots/` (hand-made, November) and, weekly from 13 December, as GitHub releases tagged `data-YYYY-Www` with the catalog, the imports and meta.json, compressed (decision 104; first run of each ISO week).
- **Commit only on content change:** `first_seen_at` is kept across runs, and `last_content_change_at` moves only when a record's content changes. Popularity and dates are ignored for that comparison.
- **Published only:** the page, the listing pages, the catalog data and images. Seed research notes and `img/source/` are never deployed.
- **Respect the sources:** rate limits with backoff on HTTP 429, honest User-Agent strings, attribution where required. Secrets live only in workflow secrets.

## 9a. Accuracy guards (decision 116, from the 24 December code review)

**Data branch.** A run starts with no previous imports only when the `data` branch does not exist (`git ls-remote` exit 2); any other failure to read it stops the run after 3 tries (`tools/restore-data.sh`). `tools/save-data.sh` refuses to overwrite the branch if it can't read it, if a file on it is missing locally, or if `models.json`, `datasets.json`, `apps-researched.json`, `hosts-researched.json`, `providers.json`, or the imports as a whole, are under 50% of their size on the branch. `SAVE_DATA_ALLOW_SHRINK=1` overrides this, by hand only.

**Dates mean the last success.** A fact's "checked automatically" date is the last time its source page was actually read (400+ characters), never a later failed attempt; the latest attempt is `attempted_at` and `failing` marks a page that won't load. When a provider feed fails or shrinks below 80%, the previous data keeps its original `observed_at`. Refreshes of researched apps and hosts keep the listing's id, `first_seen_at` and first discovery date; `last_content_change_at` moves only when the content changes.

**Failed checks keep the last good record.** An app or host refresh that can't read its sources keeps the last good record marked `check_failed` (reason, when, since when), retried after 1 day instead of 14; a good read clears it. When refreshed, an app's or host's own stored App Store id and website never count as a duplicate of itself. Host duplicates match by registrable domain (multi-part country suffixes such as co.za and shared hosting domains count as suffixes).

**Negative statements are not facts.** A free plan, trial or way to pay counts only from a mention that isn't negated (no negation in the few words before it in its sentence, not followed by "not available/supported/accepted/offered", "unavailable", "unsupported" or "coming soon"). When unsure, it stays unknown.

**Regional apps** are looked up in the storefront they were found in first (the CAC `country`, then up to 2 storefronts where found), the US store last.

**Verification method.** Every listing carries `verification_method`: `manual` (a hand-researched seed record, or one that passed a verification review, `verified_by`), `automated` (an importer read it from the source's own API or page) or `null` (not verified). Only `manual` is described as "Checked by hand"; automated reads "Read automatically from its official source; not checked by hand", and its facts get the ~ mark, not ✔.

**Parameters.** In a mixture-of-experts count ("30B total, 2.4B active") the active count is not a size option; memory estimates use the total. `T` means trillion.

**Withdrawn.** A listing is withdrawn when removed at its source, its availability is withdrawn, or every download is withdrawn (then the build sets availability withdrawn and `answers.withdrawn`). Withdrawn downloads never count for memory estimates; withdrawn listings are left out of guides, download ranks and picks. Imported datasets are re-checked by the Hugging Face id in their page URL (100 a run, every 7 days).

**Prices.** OpenRouter's full price list of the day wins over prices cached when a model was first seen; the free/paid claim follows it.

**App Store.** A seller confirmation is history (`ever_confirmed`, `confirmed_at`); `official_store.lookup.ok` is the latest completed lookup, and a listing whose latest lookup failed shows when it was confirmed and when the check failed, not the ✅ Official app line. Network failures change nothing. "Not in <country>'s App Store" is said only when that country is in `app_store_countries.checked_countries`; otherwise "not checked".

**Sign-up barrier.** "Sign-up needs phone or ID verification" applies only when a clause names phone verification (SMS, one-time or activation code, SIM) or an ID check (KYC, passport, government-issued ID, identity verification), says it is required (or is the first clause), isn't one of several log-in options and isn't tied to a payment method.

**Platforms** are worked out after store links and ModelScope downloads are merged.

**Paying without a card: one calculation** (`noCardRoutes` in `render.js`, used by verdicts, "In short", "Using it in", Compare, the "No card needed" filters and picks): direct card-free methods that apply in the chosen country (with no country, only those that apply everywhere), then Google Play's card-free ways there for apps sold through Google Play, labelled as such ("Direct: cards only · In the Android app: Google Play takes …"). The app filter also counts free or free-tier apps.

**Hardware on listing pages.** Listing pages restore the same setup as the main page (mem, os, gpu, vram, country, ulang) and use the same usable-memory rule. An Ollama tag's estimate is the hardware option of the same size (within 10%) at 16-bit for fp16/bf16 tags, 8-bit for q8, else 4-bit; with no match the need is "not known", never "too big". The setup command uses any GGUF Hugging Face copy, not only the first.

**Picks.** Never withdrawn or removed listings. With a language set, every lane holds only listings that state it (unknown doesn't count); an empty lane says what it required. "Free AI in Arabic" also requires free. Next and Compare follow the visible lane. Share links are built from the picks' own question: `#start=<task>,<device>,<mem>,<country>[,<lang>[,free]]`; a comparison link is `#compare=<ids>`.

**Page robustness.** A list or listing detail that fails to download shows an error with Retry, is never cached as empty, and is retried on the next tab switch; every render function copes with slim records. Search recounts the choices with the same matching as the list. Loading "Your CleverFox" data replaces the browser's data only if every part is valid; otherwise nothing changes.

**X praise scan** covers every seed file plus imported models and datasets, within the same per-run and per-day read shares.

## 9b. Accuracy guards, second review (decision 117)

**Verification needs evidence.** A `verified` verdict is applied only with at least one fetched official page for the listing, at least one quote found on it, nothing left unconfirmed, and a quote for each stated material fact (free, ways to pay); otherwise it is applied as candidate, with reasons in the report. A candidate verdict on a verified listing removes `verified` and `verified_by`. Pages are fetched for hand-researched listings first, then for automatically researched apps and hosts by reach (decision 127; before that a window of 250 that moved each day), daily at 05:17 UTC with no cap. Reviews of researched listings are kept in `data/reviews/verifications.json`; the build applies them while the listing's address and access facts are the ones reviewed, otherwise it goes back to candidate.

**A stored review lasts while its facts do (decision 131).** A review of an automatically researched listing keeps a key of the facts it confirmed: the address, the free value and the ways to pay (method, business only, the countries it applies to, needs a card), not their wording. The 14-day re-research can reword quotes and notes without touching the review; a changed fact makes it stale, so the listing shows as candidate and the page fetch takes it again at once (even within 30 days of the review, and even if it was verified). Reviews stored before 30 Dec 2026 got the key if their facts still matched; older stale ones fall back to the whole-access hash until reviewed again.

**Re-check** watches the access-fact sources of hand-researched and automatically researched apps and hosts: at most 800 pages a run, never-checked and oldest first, 6 at a time, at least 1 second apart per site, no new page after 12 minutes. A page is broken (and a homepage means "possibly discontinued") only after 2 consecutive 404 or 410 answers; any other answer restarts the count.

**X** reads count against the budget even when a later request fails. An announcement found again keeps its first-found time and re-check, so it is looked up at most once.

**Duplicates by App Store id.** An App Store id belonging to a hand-researched app (`app_store_urls` or `data/app-stores.json`) counts as already listed; earlier researched copies are marked `duplicate_of` and grouped under it.

**GPU names** match whole product names (A10 and A10G, L4, L40 and L40S all kept); a bare family name isn't added once one of its models is found. The GPU hosting guide lists only providers of kind `gpu_cloud`, or `vm`/`bare_metal` with recorded GPU types; an inference API alone doesn't qualify.

**Free online.** A route is free only when marked free or $0 for both input and output. `online_from` is 0 only when a free route exists, otherwise the lowest paid price (each route's dearer side). A route with no stated price shows "price on site". An official maker API (`api` distribution) counts as a way to use the model online ("<Publisher> (official API)"), free only on an official free or free-tier claim.

**Grouping and relations.** A listing is never its own parent; chains fold into their end and loops aren't grouped; by name, a same-publisher original comes first, never another publisher's listing derived from this publisher's model. Relations resolve to the published id (through the seed record covering the Hugging Face model, or the listing a grouped target went into); targets that reach nothing are `unresolved`, shown unlinked and counted in the build log.

**Independent scores** aren't attached to a finetune, quantization, merge, adapter or uncensored variant of another publisher's model. Each score carries `applies_to` (the size it measured); when a listing has several sizes the page says which ("score for the 684B version"), and picks rank by a score only when it measured the version that fits the visitor's memory.

**Context length** comes from the listing's own Ollama tags, never another family member; each hardware option and command shows its own when known.

**Memory and commands.** An Ollama tag's memory comes from that tag's own size or ollama.com option, else a parameter estimate, never another source's file. When the only recorded size is a full-precision file and an Ollama/GGUF copy has no size, the 4-bit parameter estimate is added, so the smallest need isn't the full-precision file. The best-fitting command is chosen from all tags, then at most 4 are shown around it.

**Downloads** in text are real numbers (30-day downloads plus Ollama pulls); the popularity score (likes weighted) is for sorting only.

**Sign-in.** Download sign-in comes from the download gate; online use through an API always needs an account with the provider, which is named.

**Ways to pay.** A method applies to a country "yes", "no" or "unknown": stated countries win, then countries named in the note; a note limiting it to unnamed regions makes every country unknown ("not stated for <country>"), and unknown never counts as card-free. Google Play's ways to pay are offered only for an app with a Play link and a stated Play billing route.

**App buttons.** "Open on the web" only for an address that runs in a browser; store and download pages get their store button once; code repositories get "Project page".

**Main page.** Search also matches stated payment methods and publisher names; suggestion counts ignore the typed words they would replace. A language is listed when the browser can name it (Lao, Ewe, Ga, Luo count). Memory applies only to models and the country only to apps, hosts and models with access facts, so datasets are never held back by the setup. A save, unsave or data load counts only when the browser keeps it (read back), otherwise an error shows and nothing changes. An open comparison is rebuilt when any setup field changes.

**Business-only ways to pay** (decision 118). A way to pay offered only to invoiced, enterprise or sales-arranged business accounts (`business_only: true`, or a note such as "only for API accounts on monthly invoicing", "enterprise … only", "arranged with sales", "contact sales", "by contract", "business accounts") is listed with 🏢 "(business accounts only)" but never counts as paying without a card. "By invoice" alone doesn't make a method business-only.

**Shared hosts aren't the app's site** (decision 118). Auto-research reads pricing, plans and FAQ pages only on the app's own site; on a shared host (GitHub, Hugging Face, GitLab, Codeberg, F-Droid) only under the app's own project path, so `github.com/pricing` is never read as a GitHub-hosted app's prices. The build resets any stored free or payment fact of a researched app or host whose source is another site's page (a subdomain of the same company counts as its own site).

**Older research records** (decision 118): any access fact a researched app or host took from another site's page is reset to unknown, and a card method whose only quote says "no credit card" is dropped (with nothing left, ways to pay are unknown). A free-limits note in plain text goes with the free fact: when free is unknown (or was just reset as another site's), the note is cleared too (GitHub Copilot's "2,000 completions per month" had been copied onto 49 GitHub-hosted apps). This runs when research saves, in the build and before verification hashes, so reviewed and published facts match.

**Verification reviews** also need at least one stated price or payment fact (a listing with nothing to check stays candidate). A review's correction takes its quote's page as the fact's source (official, review date). Reviewers' "paid" and "free_trial" are stored as `paid_only` and `trial`. A review that sets a fact to unknown clears its source (and, for the free fact, the free-limits note). A free plan for a different product of the same company (e.g. CoreWeave Forge on CoreWeave's pricing page) doesn't make the listed product free.

**App sources retry** network failures and 5xx/429 answers twice (5 then 10 seconds apart); other HTTP errors are final. A source that still fails keeps its last results and is named on the status page ("failing: china (fetch failed) (last results kept)").

## 10. Access and payment (apps, APIs, hosting)

- **One access block per listing** (global, not per country):
  - free status, with any limits;
  - payment methods from a fixed vocabulary: international card, local card, PayPal, crypto, mobile money, UPI, Pix, Alipay, WeChat Pay, bank transfer, app-store billing, official prepaid or gift card, phone bill, other;
  - countries available or unavailable;
  - sign-up requirements;
  - local-currency pricing.
- **Country limits go in the method's note**, shown with `*` and on hover (e.g. "India only").
- **What counts as paying without a card:** a payment processor (Stripe and the like), a cloud marketplace billed to an existing cloud account, or a wallet funded by a card (Google Pay, Apple Pay) is not a non-card method on its own. Methods that apply only to another version of a product (a China-only edition) aren't listed on the global listing. App-store listings written by the publisher count as `official` sources.
- **Only official payment routes**, plus clearly labeled authorized API aggregators:
  - no account resellers, gray-market top-ups, or guides to getting around country restrictions or sanctions.
- **Public feedback (planned, X first):**
  - becomes `web_reported` claims linked to the posts;
  - shown once several independent accounts report the same thing, or one authoritative source does;
  - stale after 30 days.
- **Warnings (planned):**
  - ⚠️ `reported`: credible public reports of a scam or safety problem;
  - ☠️ `dont_touch`: strong evidence such as a security advisory;
  - flagged listings stay visible with the warning.

## 10l. Guides and the weekly X post

- **Guides** (`guides/`, written by the build from the live catalog, in the sitemap): pay without a card; pay with mobile money (with Google Play's mobile-money and phone-bill countries); free AI apps; AI on an 8 GB laptop; AI on a 16 GB laptop or Mac; offline AI on your phone; AI in African languages; AI in Arabic; strong models online for free; GPU hosting near you. Up to 30 listings each, each with the fact it was picked for. Listings with warnings or possibly discontinued are left out; uncensored models are left out of the laptop guides.
- **Weekly X post** (`tools/xpost.mjs`): on Mondays' scheduled run, if the `X_POST_ENABLED` variable is `true` and the posting keys are set (`X_API_KEY`, `X_API_SECRET`, `X_ACCESS_TOKEN`, `X_ACCESS_SECRET`), one post: counts of listings new this week by type, up to 3 names (apps and hosts first, then most popular), and a link to "new this week"; within 280 characters. At most once every 6 days. Off by default.

## 10k. Paying through Google Play

- `data/store-payments.json`: the payment methods Google Play accepts in each of 72 countries, from Google Play Help (official, read 2026-11-15, one source link per country). Countries not listed take cards only. E-wallets are `other` with the brand in the note; only operator wallets (Airtel Money, MTN MoMo, Vodafone Cash) are `mobile_money`. Methods Google says are ending are left out.
- **Sold through Google Play:** an app with a Google Play link and paid plans (store billing, a free tier, a trial or paid only).
- A country missing from the table is **unknown**, not cards only (cards-only countries are stored as such).
- With a country chosen, such an app shows "🛒 If you subscribe in the Android app, Google Play in <country> accepts: …" and, when the app has no non-card method of its own, the badge "🪙 Via Google Play: <methods>". It counts as payable without a card in highlighting and picks (+1.5). Without a country, a summary with examples links to Google's page.
- The App Store table isn't included: Apple's page couldn't be read directly, and search summaries aren't good enough (decision 64).

## 10j. Gaps, discontinued listings, glossary

- **What people can't find:** a search with no results (after 2 seconds of no typing) and an empty picks column are counted as GoatCounter events (`search-empty/<tab>/<filters in use>`, `picks-empty/<column>/<task>/<device>/<country>/<language>`). The tab, filters and choices only: never the words typed, nothing about the person. These show which data to research next.
- **Possibly discontinued:** an app whose App Store listing was confirmed before and is missing on 2 checks in a row, or an app or provider whose homepage answers 404/410 on 2 checks, shows "⚠️ Possibly discontinued" with the reason, and is left out of picks. It isn't removed.
- **Glossary** (`glossary/`): plain explanations of model, local, memory, 4-bit, parameters, tokens, API, GGUF, Ollama, open weights and licenses, benchmarks, free tiers, paying without a card, uncensored, verified. The "Use it online" line links to "what's a token?".

## 10i. Your language

- **App languages from the App Store:** a confirmed App Store listing's languages fill an app's `interface_languages` when it's unknown (source: Apple's lookup, official).
- **"Your language" picker** (kept in the browser as `ulang`): the languages handled by at least 3 models or apps (two-letter codes), plus Swahili, Yoruba, Hausa, Amharic, Zulu, Igbo, Somali and Kinyarwanda always. Matching cards show "🗣️ <language>"; picks add +3 and the reason "🗣️ <language>" (models: languages handled; apps: interface languages).

## 10h. Interface languages (`i18n.js`)

- The main page interface (header, pickers, tagline, tabs, search, "Find what to use" and its columns) comes in English, Arabic (right to left), Hindi, Portuguese, Indonesian and Swahili. The language follows the browser's language unless the visitor picks one (kept in the browser as `lang`).
- Listing details, reasons and filters stay in English for now, and non-English pages say so. The translations are drafts for review by native speakers.

## 10g. Prices, new this week, compare

- **Local prices:** apps and hosts whose official pages price in local currency show "💱 Local prices" (and it counts +0.5 in app picks). Price amounts go in `access.prices` as separate observations: plan, amount, 3-letter currency, period (month, year, once, hour, million_tokens, credit_pack), optional country, and source URL, source type and time each. The validator rejects incomplete ones. None are filled in yet; they need research. "Cheapest" is never claimed.
- **New this week** (`new/`, written by the build): listings first seen in the last 7 days, by type, up to 100 per type. The catalog's first day (the initial import) doesn't count as new. **RSS** (`feed.xml`): the 50 most recent new listings.
- **Compare:** up to 3 listings of the same type, from "⚖️ Compare" on an opened card: publisher, good for, free, runs locally, memory, use online, independent benchmark, license, availability in the visitor's country, pay without a card, offline on a phone, praised on X. The choice is kept in the link (`#compare=<id>|<id>`).

## 10f. Find what to use (top picks, `picks.js`)

"I want to <task> on <my computer | my phone | the web>", with memory and country from the pickers. Up to 3 picks per column, at most one per model family; every pick shows its reasons. Uncensored models and listings with a warning are never picked. **Only listings that claim the task count for it** (no "general chat model counts for coding"). **Apps and hosts must be verified** (official page read); candidates stay off picks and guides. **Praise on X isn't part of the ordering** until its word rules are tested against hand-labelled posts. The page shows the ordering in plain words ("How picks are ordered", `ORDERING` in `picks.js`).
- **💻 Run it yourself** (computer): local models that claim the task and fit: a memory figure from the download size must need at most 80% of the visitor's memory, a rough estimate from the parameter count at most 50% (8 GB assumed if none chosen). Score: independent benchmark (ECI or AA index above 100, ×1.5 per 8 points), log of downloads and pulls, +2 × share of memory used (not for rough estimates), +2 when it fits the NVIDIA or AMD graphics card's memory (at most 90%), +3 your language. Only models for the chosen system (when the listing names its systems).
- **📱 Offline on your phone** (phone): verified on-device apps that claim the task. Score: free +3, free tier +2, open source +0.5.
- **📲 Apps**: verified apps that claim the task and aren't unavailable in the visitor's country (on phone: with a store link or on-device). Score: available there +3, made there +2, free +2.5, free tier +2, pay without a card (own or through Google Play) +1.5, local prices +0.5, App Store rating ÷ 2.5, on-device on phone +1.5, log of App Store ratings × 0.3, your language +3.
- **☁️ Use it online**: models that claim the task with API providers. Score: benchmark as above, log of popularity × 0.6, free online +2, a provider that takes payment without a card +1.5, providers (up to 6) × 0.3, your language +3.
- Model picks without an independent benchmark say "📊 no independent score yet", so popularity isn't read as quality.
- **Memory estimates:** a figure from the parameter count only is a rough estimate: the card says "≈ May fit your N GB (estimate)" instead of "✓ Fits", and "recommended" shows "≈ … (estimate)".
- **Sharing:** the choice is kept in the link (`#start=<task>,<device>,<memory>,<country>[,<language>[,free|nocard]]`); opening it shows the same picks.

## 10p. Payment chips, checklist, data budget, carrier billing and icons (decision 123)

- **Payment chips** (picks): *Free only* = the old free choice (free plans, free downloads, free online); *Pay without a card* = apps with a free plan or tier, or a card-free way to pay that applies in the chosen country (own methods or Google Play's there); local models only with a free download; online models free online or with a provider that takes payment without a card; *Any method* (default) = no filter. Remembered in `cf_you.picks.pay`; in the link as `#start=…,free` or `…,nocard`.
- **Pick checklist:** "Available in <country>" from the listing's availability facts for that country (✓ / ✗ / ? when not stated, "Choose your country" when none is chosen); "<language> interface" only from the listing's stated languages (`speaks`): ✓ when it lists the language, ✗ only when the listing states its languages and that one isn't among them, otherwise "? … not stated"; cost from `access.free` (Free plan, Free trial, Free download, Paid, or ? unknown).
- **Limit line:** `access.free_limits`, first clause, at most 44 characters with "…"; full text as tooltip and hidden text. None → no line.
- **Data budget:** 1, 2, 5, 10, 20, 50 GB or unlimited (`data_gb`; anything else counts as not set). The download size is the smallest stated one: `dl_gb` in slim records (smallest of hardware options' `download_gb` and distributions' `file_size_bytes`), or the App Store's `fileSizeBytes`. The warning shows only when a budget is set and a stated size is larger. Unknown size: nothing said on cards; "? download size not stated" in Check a download. Never estimated from parameters.
- **Carrier billing operators:** only the operators named in `data/store-payments.json` (Google Play Help, official) for that country, with its source link and observation date. None listed → "? not listed". Never from other sources or guesses.
- **My <country> counts:** apps (published, not gone) with each kind of way to pay that applies there; "No card" = `noCardOk` (free or free tier, or a card-free route that applies there).
- **App icons:** `artworkUrl100` (else `artworkUrl60`) from the App Store lookup of a confirmed official listing, kept only if it is an `https://is*-ssl.mzstatic.com/` address; linked, never stored or copied.

## 10e. App Store check (`tools/appstore.mjs`)

- **Candidates:** researched store ids in `data/app-stores.json` and apps.apple.com links in seed records.
- **Confirmation:** an Apple id is used only after Apple's lookup API shows a seller sharing a meaningful word with the researched seller or the publisher (generic words like "AI", "Technology", "Inc" don't count). Rejected and missing ids are never shown. A confirmed link replaces unconfirmed Apple links.
- **Countries:** confirmed apps are looked up in 50 App Store countries a day (rotating; about 175 storefronts, so a full pass takes about 4 days). Being in a country's App Store counts as official availability there ("yes"); being absent doesn't count as unavailable, because the web version may work.
- **Look-alikes:** 10 brands a day, App Store search in the US store: apps whose name contains the brand (first word of the app name, 4+ letters) and also an AI word (AI, chat, chatbot, GPT, bot, assistant, LLM, copilot, agent), and whose seller doesn't match, are counted. Card badge "⚠️ N look-alike apps", and a note naming the official seller. They aren't called scams.
- **Official mark:** "✅ Official app by <seller>" with the App Store rating.
- **Google Play** packages from research are shown as buttons, but aren't confirmed by an API (Google has no public one).

## 10d. Offline on your phone

- Apps with `on_device: true` run AI models on the phone itself and work offline once a model is downloaded. Badge "📱 Offline on your phone"; filter on the Apps tab. First set (10): PocketPal AI, Google AI Edge Gallery, Off Grid, MNN Chat, SmolChat, RTranslator, Layla, Private LLM, Enclave, Locally AI. Open-source ones were verified from their official READMEs; the others are candidates.

## 10c. How to start

- **Local models:** the `ollama run <tag>` command for each Ollama size (up to 4, MLX copies skipped), each with its memory need and a copy button. With the visitor's memory chosen, the biggest size needing at most 80% of it is marked "best fit"; otherwise the smallest is. A Hugging Face model with GGUF files and no Ollama entry gets `ollama run hf.co/<id>`. Point-and-click alternatives: LM Studio and Jan, searching for the Hugging Face id.
- **Apps:** buttons to open it on the web and its official store pages (App Store, Google Play, Microsoft Store) where known.

## 10m. Discovery beyond X (`tools/discover.mjs`, every scan)

- **Hugging Face new releases:** models created in the last 14 days that are in the top 300 trending, or among the 1,000 newest with 10+ likes (supported tasks only); datasets created in the last 14 days among the top 200 trending with 10+ likes. They're filled in from Hugging Face like X announcements, marked "🆕 new on Hugging Face".
- **llm-releases.com:** robots.txt is checked first, and the site is skipped if it disallows crawling. The home page and up to 25 of the site's own release pages are read, one at a time, half a second apart, only where robots.txt allows. Hugging Face models and datasets linked there (or named in embedded data) are filled in, marked "listed on llm-releases.com". Up to 20 outside links show as announcements on New this week; generic labels like "open" are replaced by the link's site and path. The first working run (16 November) found 84 models.
- **GitHub new projects:** 4 repository searches (LLM topic with 10+ stars, "dataset" with 5+, "inference" with 10+, AI-agents topic with 10+), created in the last 14 days and not archived. Remembered by repository id for 30 days, so each appears once. Shown as "🧪 New projects on GitHub", not reviewed: a new repository isn't a usable release, and stars are interest, not quality.
- **GitHub releases:** the latest release of each project in `data/github-watch.json` (local-AI tools such as Ollama, llama.cpp, vLLM, MLX, Jan) and every GitHub project linked from a seed listing. Releases from the last 7 days are shown as "📦 Releases"; kept for 30 days.
- **YouTube, official channels:** AI makers' channels listed in `data/youtube-channels.json` (by @handle). With `YOUTUBE_API_KEY`, each channel's uploads list is read through the Data API (1 quota unit a channel); without a key, its RSS feed. On 16 November the feeds answered 404 for 7 of 8 channels, so the key is the reliable route. A channel's id is taken only from its own page's canonical link (robots.txt respected), then cached; a handle that can't be confirmed is skipped and logged. Videos from the last 14 days are kept; Hugging Face models and datasets linked in their descriptions are filled in (marked "in a <channel> video"). New videos from the last 7 days show as "▶️ On YouTube" on New this week.
- **No-sign-up sources (decision 83, every scan unless noted):**
  - **OpenRouter** (`https://openrouter.ai/api/v1/models`): models whose `created` date is within 14 days. Variants (any id with `:`, such as `:free` or `:batch`, or names with "(batch)") and OpenRouter's own routers (`openrouter/…`) are skipped. The distribution's access block says free or paid from OpenRouter's prices; ways to pay, countries and sign-up stay unknown (they're OpenRouter's, on its own listing). Prices are converted to dollars per million tokens. The task comes from the modalities (image out → text-to-image, image in → vision-language, else text generation). With a `hugging_face_id`, the model is filled in from Hugging Face. Without one, it becomes a candidate listing (availability, license and size unknown; distribution `aggregator`), unless a listing with the same name and maker exists. Kept for 30 days.
  - **Makers' news feeds** (`data/announce-feeds.json`): RSS or Atom, or a page's `<link rel="alternate">`. robots.txt is respected. Posts from the last 14 days are kept. Hugging Face links in a post are filled in (marked "in its maker's news"). Per-feed diagnostics are kept.
  - **Hugging Face Daily Papers:** the 15 most upvoted of the latest 100. For each, `/api/arxiv/<id>/repos` gives up to 2 models and 5 datasets to fill in (marked "from a paper").
  - **Hacker News** (Algolia search): "Show HN" for AI and LLM, and stories for open-source models and open weights, with 30+ points in 3 days. Up to 40 are shown on New this week (not reviewed). Hugging Face links are filled in.
  - **App Store** (iTunes Search API, once every 20 hours): "AI chat" and "AI assistant" in 20 countries (KE NG GH ET ZA EG MA IN PK BD ID PH VN TR SA AE BR MX AR CO), 3 seconds apart. Apps with 1,000+ ratings that aren't listed (by App Store id or name) are shown as a research queue on New this week and never added automatically.
  - **Product Hunt** (with the `PRODUCT_HUNT_TOKEN` secret, a developer token): the 30 most-voted launches in the "artificial-intelligence" topic from the last 3 days (GraphQL API v2). Up to 25 are shown on New this week as a research queue, never added automatically. A GraphQL error (for example, a bad token) keeps the last data.
  - **Auto-research (decision 85, `tools/autoresearch.mjs`, every scan):** up to 25 queued apps per run (was 8; decision 108), taken in turn from each source (App Store searches, Product Hunt launches with a readable website, and the nine app sources below), skipping apps already listed by App Store id or name and apps already researched from another source (same App Store id or website), each re-researched after 14 days. App Store details are looked up in the storefront the app was found in (China for the CAC register). An app without an App Store listing is listed only when its own pages say AI ("AI", "LLM", "GPT", "artificial intelligence", "machine learning", "language model", 人工智能, 大模型…). A website on GitHub or GitLab names its owner as the maker. Product Hunt's `/r/` redirect links are closed by its robots.txt, so launches that give only those aren't queued (the 197 stuck ones were dropped; none had been listed).
  - **App sources (decision 108, `tools/appsources.mjs`, every scan; each source daily or weekly; a failing source keeps its last list):** up to 150 candidates per source, researched by auto-research like any other queued app; nothing is listed from a source alone.
    - **App Store charts** (daily): the top 100 free apps in Productivity, Utilities, Education and Photo & Video in the 20 App Store countries, kept when the name says AI or names a well-known AI assistant (AI, GPT, LLM, Copilot, Claude, Gemini, DeepSeek, Kimi, Qwen, 豆包, assistant, 智能, ذكاء and others).
    - **China's register of generative AI services** (daily; the Cyberspace Administration of China's announcement page and its PDF attachments, read with `pdftotext`): every filed service (about 2,200), oldest filings first, 60 a run looked up in the China App Store; kept only when an app's name (before any " - tagline") is exactly the filed name, the app is sold by a company (not a person), and its name or description says AI (a filed name can be an ordinary word: 日日新 is also a health app). Names under 2 Chinese characters or 4 letters, or only generic words, aren't looked up. Tried names wait 60 days.
    - **Model makers' own apps** (every 3 days): the 40 makers with the most models in the catalog, searched in the App Store; kept when the seller shares a meaningful word with the maker; for big companies (Google, Microsoft, Meta, Apple, Amazon, NVIDIA, IBM, Samsung, Tencent, Alibaba, Baidu, ByteDance, Xiaomi) only apps whose name says AI, for the others apps whose name or description says AI ("assistant" alone doesn't count). Universities, colleges, schools, academies and institutes aren't counted as makers (their apps are campus apps; decision 112).
    - **Same developer** (every 3 days): Apple's developer lookup for apps already listed (seed, App Store check, auto-research), 40 developers a run; their other apps whose name says AI. Summit, conference, congress and expo apps are skipped in every App Store source (decision 112).
    - **Hugging Face Spaces** (daily): the 100 most-liked and 100 trending Spaces with 300+ likes, except leaderboards, arenas and benchmarks.
    - **Homebrew** (every 3 days): casks whose description says AI (LLM, AI assistant or chat, ChatGPT, chatbot, local AI, Ollama, Stable Diffusion, speech-to-text…), not deprecated or disabled.
    - **F-Droid** (weekly): apps whose name or summary says AI ("assistant" alone doesn't count, decision 112), with a website or source code link.
    - **Wikidata** (weekly): items that are an instance of chatbot (Q870780) with an official website (not a docs, blog, model or API page).
    - **Awesome lists** (weekly): 4 hand-picked lists (steven2358/awesome-generative-ai, mahseema/awesome-ai-tools, janhq/awesome-local-ai, vince-lam/awesome-local-llms); only links in app and tool sections (not articles, papers, models, courses or news), not to GitHub, arXiv, Hugging Face, social sites or blog posts.
    - **App Store:** one US lookup per run gives name (the part before " - " or ":"), seller, website (`sellerUrl`), price ("free to download" when $0) and interface languages.
    - **Website:** the home page, plus up to 2 linked pages on the same site whose address or label mentions pricing, plans, premium, subscribe, upgrade, billing, payment, FAQ or help (pricing first). robots.txt is respected; HTTP errors and refusals are skipped.
    - **Free plan:** a free plan, tier or version, "free forever", "start for free" and the like mean "free tier"; a free or N-day trial means "trial". The first match is kept with its sentence.
    - **Ways to pay:** only from pricing or billing pages, by strict words (no bare "card", "wire" or "app store", which are download badges). Each method keeps its sentence as the note.
    - **Sign-up:** "sign up / log in / continue with Google, Apple, email, phone…", with its sentence.
    - **Apple's app page** (`apps.apple.com`, robots.txt respected): if it shows "In-App Purchases", the app gets "app store billing" as a way to pay, quoted with up to 6 plans and prices from the listing (for example "Pro Weekly $6.99").
    - **Categories:** whole-word rules on the publisher's own text (App Store title and description, the tagline, the opening of the home page); "other" when nothing matches.
    - **Publisher:** the App Store seller, or the website's own host name when there's no stated seller ("AI app from zed.app").
    - **Countries, look-alikes and more languages:** these come from the daily App Store check, which includes these listings. Countries are never inferred from a website.
    - **Output:** "Not yet verified: collected automatically from official pages"; kept out of picks and guides. Listings are never dropped: each stays until researched again.
    - **Rules version:** apps researched under an older version of the rules are researched again on the next run (now version 3).
  - **Ollama newest** (quick scans): up to 12 families from `ollama.com/library?sort=newest` that aren't in the catalog, linked to their Hugging Face original where found, else listed on their own (marked "new in the Ollama library").
- **Pipeline safety and health (decision 86):**
  - **Kept listings:** imported Hugging Face and Ollama listings that aren't fetched in a full refresh are kept with `listing_status: not_in_top_lists`. Up to 100 a run, each at most weekly, are re-checked (Hugging Face API, or the Ollama library page). A 404 sets `removed_at_source`, availability `withdrawn` and the "⚠️ Removed at its source" badge. A network error just waits for the next run. An earlier listing whose download (source and id) now belongs to a current listing counts as merged into it and isn't kept as a duplicate. One-time recovery: missing listings from `data/snapshots/*/imported-*.json` are added back once (`recovered_snapshots` in `import-state.json`).
  - **Quarantine:** validation errors in records from `data/imported/` remove those records from the build and list them in `data/imported/quarantine.json`. Errors in `data/seed/` still fail the run.
  - **Health** (`tools/health.mjs`, after each build): counts per source and when each last answered. A history entry is added for each run that pulled data, kept 30 days. Flags:
    - the count is below half the median of the last 10 runs (when that median is 5+; Hacker News is exempt because it's naturally bursty);
    - no answer for 12 hours (sources read every scan) or 30 hours (daily sources);
    - any quarantined records.

    Output: `data/imported/health.json`, `status/index.html` (linked in the top bar and footer) and the run's GitHub summary.
  - **Needs you (decision 90):** items for the owner, worked out each run:
    - a missing key: X, Replicate, YouTube, Product Hunt (from the workflow's true/false flags, or else the source's "skipped" note);
    - (X searches ask for no expansions, decision 91: links are `x.com/i/status/<id>`, authors are numeric ids.)
    - "Fix X access" when X refused the token (401 or 403) after its last good scan: `tools/x.mjs` saves X's reason as `last_error` in `x-state.json` (never the token) and keeps the last results. A 402 (credits used up) pauses X instead and is listed as optional, "X is paused: its credits are used up" (decision 121, 10o);
    - the custom domain, while the site address is on github.io;
    - apps and hosts not verified; listings with a checked fact "not found" or "partly" found, or a broken page;
    - quarantined records; flagged sources (other than quarantine); branches other than main, data and pages-cache;
    - optional: queued App Store apps auto-research skipped (not "already listed"), no Artificial Analysis key, the weekly X post off;
    - plus hand-kept items in `data/needs-you.json` that aren't marked `done`.

    Lists of names show at most 6, then "and N more". The status page is owner-only since the custom domain was set (decision 124): no public links, noindex, Disallow in robots.txt.
  - **Admin page (decision 114):** `admin/` (`tools/activity.mjs`): sources with last checked, counts and status; activity from today back 30 days, newest first, grouped by UTC day; each item at its own date, or at collection time marked "seen"; over 8 items of one kind in a day fold into one entry; at most 1,500 entries; X shows links and counts, never post text. `noindex`, out of the sitemap, disallowed in robots.txt (with `status/`), linked only from the status page.
  - **Page wording (decision 113):** downloads read "popular" at 1M+ and "very popular" at 10M+; filter choices with fewer than 5 listings fold behind "+N more"; a fact shared by every card in view is said once when 6+ cards show.
  - **Freshness line:** also shows Hugging Face new, GitHub, YouTube, OpenRouter, makers' news, papers and Product Hunt (12 hours each).
- **Yield (decision 86):**
  - **X re-check:** announcements 20 hours to 7 days old, under 25 likes and not yet re-checked, are looked up again (up to 100 posts, a quarter of the run's reads at most). Their new likes decide whether they count.
  - **Makers' news on listings:** post titles that contain a listing's name or short name (5+ characters, with a digit or a space) show as "📰 In the news" (up to 3, duplicate titles from two feeds removed).
  - **Hacker News:** a title must contain AI words (AI, LLM, GPT, model, agent, chatbot, machine learning, neural, diffusion, transformer, embedding, RAG, inference, open weights, fine-tune, speech, text-to-…).
  - **OpenRouter refresh:** the full list (id, prices, context) is kept every scan. OpenRouter listings take today's context and prices. When the list has 100+ models and one is missing, its listing is marked withdrawn; it comes back if OpenRouter lists it again.
- **Quality (decision 86):**
  - **Languages:** if a model card lists none, two-letter language tags on the model itself are used (a fixed list of real language codes).
  - **Publisher countries:** of the top 5 Wikidata hits for a mapped organisation, the first described as an organisation with a country is used.
  - **Community versions:** a model that is a fine-tune, uncensored variant, quantization, adapter or merge of a listed model, from a different publisher, is grouped under it in the list. The original's card says "+N community versions", and the details list them. The "🔁 Show community versions" filter or any search shows them all. Official variants by the same publisher are never grouped.
- **Replicate** (only with the `REPLICATE_API_TOKEN` secret, from a free Replicate account; every scan): up to 10 pages of Replicate's public model list, newest version first, and Replicate's own collections for each model's task (for example text-to-video, language models or speech-to-text; up to 20 collections). A model is new when its newest version is from the last 14 days, or when it was first seen in the last 14 days (the first run only records what exists, as a baseline). It's kept when it's official (run by its maker) or has 500+ runs. HTTP 429 waits and retries.
  - **Already listed** (same name, and the same or a related owner, such as `qwen` and `Qwen`, or `acme` and `acme-ai`): no new listing. Replicate is added under "Use it online" on that listing.
  - **Otherwise** a new listing, marked "not yet verified" (candidate): name, publisher, Replicate's description (first 22 words), GitHub, paper and license links, task from the collections, and runs. Availability, license, languages and size stay unknown: the model runs on Replicate's API, and whether its weights can be downloaded elsewhere isn't checked. It's marked "🆕 new on Replicate" on New this week. Replicate listings are kept through full refreshes, unless the model is later listed from Hugging Face.
  - **Use it online:** Replicate shows with its price unknown (it charges by run time and hardware, which isn't read). In popularity, runs count a tenth of a download, and cards show "▶ N runs".
- **YouTube search** (only with the `YOUTUBE_API_KEY` secret): 4 searches a scan ("new AI model release", "open source LLM released", "new AI app launch", "GPU cloud launch"), videos from the last 3 days. That's 400 of the free 10,000 daily quota units. Shown as "🔎 Spotted on YouTube (not reviewed)", never added to the catalog automatically.
- Each source keeps its last data when it fails.

## 10o. Free launch sources and X only to confirm (decision 121, `tools/launches.mjs`, every scan)

Run by `tools/discover.mjs` after its other sources; each writes its own key in `discover.json`. A source that fails keeps its last data; within a source, each page or account keeps its last result when it fails. robots.txt is checked before any page or feed: a missing robots.txt (an HTTP error) allows reading, one that can't be reached at all stops that read for the run. Every request has a 20-second timeout and is tried up to 3 times; HTTP 429 and 5xx wait for Retry-After or the rate-limit reset (at most 60 seconds), else 2, 4… seconds. Pages are read half a second apart. Page and post text is read only to find names and launch words; what's stored is names, links, counts and, for news, headlines (as for makers' news and Hacker News).

- **API model lists** (`data/model-lists.json`, key `model_lists`): none of OpenAI, Anthropic, Google Gemini, Mistral, DeepSeek, xAI, Groq, Together, Fireworks, Alibaba Model Studio (DashScope), Moonshot (Kimi), Zhipu (Z.ai) or MiniMax publishes a model list readable without a key, and the workflow holds no key for them, so each one's public models documentation page is read. Model names are taken from the page's visible text (no scripts, tags or link addresses) with the provider's pattern, case-insensitive; a match containing a page word (quickstart, system card, guide, pricing, api, and…) is dropped, and address words after a name (launch, release, news…) are cut. Together's page uses the Hugging Face accounts of the makers list (`@makers`), Fireworks' the `accounts/fireworks/models/<name>` form. The first read of a page is a baseline. Afterwards a name not seen before on that page is a signal; names that leave a page are kept on its list and never count as new again. A page with no names keeps its last list and says why (often a page drawn by scripts). Signals are kept 14 days. `host: true` providers (Groq, Together, Fireworks) serve other makers' models: a new name there means a model became available there, and it's never looked up on X. OpenRouter's keyless list stays in 10m.
- **Makers' Hugging Face organisations** (`data/hf-makers.json`, key `hf_makers`): 282 organisations, 150 a scan in turn (each about every other scan), `api/models?author=<org>&sort=createdAt&direction=-1&limit=20`, 150 ms apart (with `HF_TOKEN` when set). Kept: public models created in the last 14 days with a supported task (or none yet), not copies (FP8, GGUF, AWQ, MLX…), training checkpoints, merges, LoRAs or uncensored re-uploads ("abliterated", "unbound"…). Models of the 46 core makers (those in `data/launch-makers.json`) count at once; others need 5+ likes (re-read every other scan, so likes can build up). After 3 organisations in a row answer 429 the scan stops and the next one resumes there; a scan that reads nothing keeps the last list. They're import candidates like Hugging Face new releases (marked "new on Hugging Face"), with the usual import checks.
- **Bluesky** (`data/bluesky-accounts.json`, key `bluesky`): each account's last 30 posts without replies, through the public AppView (`public.api.bsky.app/xrpc/app.bsky.feed.getAuthorFeed`, no sign-in; the search endpoint needs signing in and isn't used). Reposts are skipped. Kept for 14 days: posts with a link (Hugging Face, Ollama or a site), as the post address, author handle, likes, reposts, quotes, links and whether it has launch words. Never the text. A maker account is trusted only when its handle is the maker's own domain (Bluesky proves those through DNS); `*.bsky.social` handles count as people. Hugging Face links are import candidates (marked "on Bluesky") when the post is from a trusted maker account or has 25+ likes. A handle that doesn't resolve is shown in the diagnostics. Jetstream (the live firehose) isn't read: a keyword filter would mean downloading every post on the network.
- **Changelogs** (`data/changelogs.json`, key `changelogs`): makers' changelog and release-notes pages, fingerprinted as the access re-check does (visible text, tokens and times removed; pages under 400 characters are bot walls and ignored). A changed fingerprint is a signal, with the model names on the page (by the provider's pattern) that weren't on it before and aren't on the provider's model list. Sitemap entries instead watch for new page addresses containing `match` (for example DeepSeek's `/news/` pages); names in the new address count. First read: a baseline. Signals kept 14 days.
- **Techmeme** (`techmeme.com/feed.xml`, key `techmeme`): stories from the last 14 days whose headline has AI words or names a maker in `data/launch-makers.json` (name or alias, whole words). Up to 80 kept, with the makers named and whether the headline has launch words.
- **Google News** (key `google_news`): on by the owner's choice (`RULES.googleNews`); read only if news.google.com's robots.txt allows `/rss/search`, checked every run; otherwise skipped with that reason (shown as skipped, not failed). 5 searches (for example "open-weight model release", "Chinese AI model launch") limited to the last 3 days, 2 seconds apart. Kept: headlines with AI words that name a known maker, once each, up to 80.
- **Labs' GitHub** (`github` in `data/launch-makers.json`, key `lab_github`): for each account (mostly Chinese labs: QwenLM, deepseek-ai, zai-org, MoonshotAI, MiniMax-AI, baichuan-inc, stepfun-ai, 01-ai, Tencent-Hunyuan, PaddlePaddle, XiaomiMiMo, OpenBMB, InternLM, OpenGVLab, inclusionAI, meituan-longcat, SkyworkAI, ByteDance-Seed, Wan-Video, Kwai-Kolors, FunAudioLLM), new repositories from the last 14 days (not forks or archived), and for up to 3 repositories with 100+ stars pushed in the last week, releases from the last 14 days. With the workflow's GitHub token. An account that doesn't exist shows "not found on GitHub". WeChat and Weibo aren't read. ModelScope's watch list (10m and decision 105) also covers 01ai, PaddlePaddle, baidu, Skywork, meituan-longcat, Kwai-Kolors, iflytek, OpenGVLab and Kwaipilot.
- **Launch signals** (key `launch_signals`): one list of launches from the sources above plus OpenRouter's new models and Hugging Face new releases from known makers, each launch once (the same Hugging Face id, or the same maker and name, from several sources merge, keeping the earliest time and every source), kept 14 days, up to 400, newest first. News counts only with launch words and a named maker. Shown on New this week as "🛰️ Launches spotted by free sources" (up to 40 from the last 7 days) and in the admin page's timeline.
- **X only to confirm** (`tools/x.mjs`, which now runs after discovery):
  - The broad searches (any post linking to Hugging Face or Ollama, and the launch-word search) are off (`RULES.broadSearch: false`).
  - For each launch signal from the last 2 days with a name, a maker whose X account is in `data/launch-makers.json`, not a copy or merge, and not from a host provider: one search `from:<account> ("<family name>" OR url:"huggingface.co/<id>") -is:retweet` (10 posts). The family name is the name up to its first size or variant tag, so sizes released together share one look-up. Launches seen by more sources go first, then the newest. At most 4 a scan and 60% of the scan's reads. Each launch (and family) is looked up once, found or not (remembered 14 days).
  - The most-liked post found is kept as an announcement (kind `confirm`, with the maker and the signal); the launch's Hugging Face model counts as linked, so the importer fills it in when the post has 25+ likes.
  - Per-listing reaction searches run only for listings launched in the last 7 days (the newer of first listed and the date given by the source that found it). Older listings keep their last buzz until it ages out (30 days).
- **X budget and pause:**
  - Each calendar day gets the remaining monthly budget ÷ days left (as before), split over 3 scans; a scan counts only when X answered.
  - When the month's budget (`X_MONTHLY_READS`) is used, X is paused until the 1st of next month.
  - When X answers 402 (credits used up), X is paused and tried once a day (a refused request costs no reads); the first answer ends the pause. 401 and 403 still mean "Fix X access".
  - The status page shows "⏸️ X paused until <date>…" or "X paused: its credits are used up…" with how many launches the free sources brought that week; health marks it paused (⏸️), not a problem; "Needs you" lists it as optional ("X is paused: its credits are used up").
  - Expected X reads: at most the day's share; at `X_MONTHLY_READS` 2,000 about 65 a day, typically up to 4 look-ups (40 reads) and 2 reaction searches (20). None while paused.
- **Health and admin:** each source has a row (API model lists and Changelogs count pages read, flagged only when none could be read; Makers' Hugging Face; Bluesky, Techmeme, Google News and Labs' GitHub, which are bursty and never flagged for low counts; Launch signals), and the admin page lists each watched page, Bluesky account and GitHub account as a sub-row with its last result. The freshness line also shows API model lists, Changelogs, Makers' Hugging Face and Bluesky (12 hours each).

## 10b. Use it online (`tools/providers.mjs`)

- Daily, after benchmarks. Sources: Hugging Face's Inference Providers mapping (`/api/models?inference_provider=all`, live providers only) and OpenRouter's public model list (models with a Hugging Face id). Kept in `data/imported/providers.json`; a failed or shrunken source (below 80%) keeps the last data.
- Matched to models by their Hugging Face id. Each provider shows its price per million tokens (input / output) as the source states it, "free" for OpenRouter's free variants, or "price on site" when none is given.
- Order: free first, then cheapest output price; unknown prices last. Up to 5 shown, the rest counted.
- When the provider is one of our host listings, a link goes to its payment facts, with 🪙 if it accepts a way to pay without a card.
- Card badge: "☁️ Free online", "☁️ Online from $X/M" (cheapest output price) or "☁️ Use online". Filter: "☁️ Use it online".

## 10a. X monitoring (`tools/x.mjs`)

- **Read once, shared by everyone:** visitors never cause X reads. The daily run reads X, saves the results on the `data` branch, and every visitor sees that saved copy. Embedded posts load from X's own servers at no cost to us.
- **No double spending:** each calendar day has one share of the monthly budget (remaining ÷ days left, fixed at the day's first run); another run the same day spends only what's left of it. The announcement search runs at most once a day, and a listing read in the last 24 hours isn't read again.
- Runs daily before the import, only if `X_BEARER_TOKEN` is set. Budget: `X_MONTHLY_READS` (default 10,000) per calendar month; each day spends at most remaining ÷ days left.
- **Since decision 121** X is used only to confirm launches the free sources found, and for reactions to the week's new listings; the broad announcement searches below are off (`RULES.broadSearch`), and X pauses when its budget or credits run out. See 10o.
- **Three scans a day** (started by cron-job.org at 03:41, 11:41 and 19:41 UTC; GitHub's schedule at 05:07, 13:07 and 21:07 is a backup): up to 3 announcement scans per UTC day, at least 5 hours apart. A run that isn't a scan slot reads nothing from X. Each scan gets what's left of today's share divided by the scans still to come (at least 40 reads, never more than what's left), at most a third of it for announcements.
- **Announcements, two searches per scan (off since decision 121):**
  - **hub posts** (60% of the announcement reads): `(url:"huggingface.co" OR url:"ollama.com/library") -is:retweet -is:reply`, for new models and datasets;
  - **launch posts** (40%): launch words in several languages (introducing, launching, now available, lanzamos, lançamos, kami meluncurkan, نطلق…) with "AI app", "AI assistant", "AI chatbot", "GPU cloud", "inference API", "GPU servers" or "AI model API", with a link. A launch is kept when it links to a site of its own (not X, YouTube, GitHub, other social sites or the hubs) and has 25+ likes.
  - Up to 300 announcements kept, for 30 days.
- **Filling in the rest:**
  - models and datasets announced with 25+ likes are fetched from Hugging Face (details, README, hardware, capabilities) in every run: the quick scans use `import.mjs --x-only`, which only adds; the full refresh includes them too;
  - announced datasets skip the quality bar, since the engagement vouches for them;
  - app and hosting launches are listed on "New this week" under "Spotted on X" (unless their site is already listed) until they're researched, because access facts can't be read from a post.
- **New models from X:** a Hugging Face model linked by an announcement with 25+ likes is imported even below the download floor, if it has a supported task and isn't a quantizer re-upload. Marked `discovered_via` (🆕 spotted on X).
- **Per listing:** up to 10 posts per listing, listings in a rotating order (seed first, then by popularity), resuming where the last run stopped; since decision 121 only listings launched in the last 7 days. Query: the quoted full name, OR its **short name**, OR the Hugging Face address; generic names need extra context or are skipped. No retweets.
- **Short name** (models and datasets): the name cut at its first size or variant tag (7B, A3B, 16E, Instruct, IT, Chat, Base, Preview, FP8, a 4-digit date…), versions kept: "Llama 4 Scout 17B-16E Instruct" → "Llama 4 Scout". Only if everything cut is such a tag, the listing isn't a derivative (abliterated, GGUF and other re-uploads, fine-tunes, merges, or a relation other than `variant_of`), and the result isn't a bare brand (one word needs a digit, like "Qwen3.8"). Listings sharing a short name (sizes of one family) share family buzz.
- **Retry:** listings whose last search found nothing with an older query are searched again first.
- **Tone:** positive if it has a praise word and no negation just before; critical if it has a criticism word; otherwise general. Emoji alone never set the tone. Latin-script words match whole words only; single CJK characters aren't used ("牛" alone isn't praise; "牛逼" is). Multilingual lists in `tools/x.mjs`.
- **Praised on X:** 5+ positive posts, from 4+ accounts, with 200+ likes between them. Shown as a badge and filter; not used in picks.
- **Query safety:** quotes, brackets, operators (OR, AND, NOT, leading minus) and search symbols are stripped from listing names before they go into a query.
- **Failed scans:** a scan slot counts only when an announcement search actually answered; a rate limit or error leaves it open for the next run.
- **Kept:** post URL, author handle, likes, reposts, date, language and tone; never the text. Top 3 per group (most liked, positive, critical, general). Buzz older than 30 days is dropped. On failure the last data is kept.

## 10n. Your CleverFox: return visits (decision 77, `you.js`)
- **Stored only in the browser** (localStorage key `cf_you`): saved listings, the last 20 viewed, the last picks question (task and device), the last tab, search and filters, the reminder choice, and the day of the last visit. Device, country, language and look keep their own keys. Nothing is sent to GoatCounter or anywhere else. "Download my data" gives a JSON file, "load it" restores it (it must be a CleverFox file, version 1), and "clear it" removes it.
- **New for you:** listings first seen after your previous visit (a visit is a day with the page open). Only listings without warnings; no uncensored models, community copies, LoRAs or adapters (add-ons that need a base model), or listings removed at source; the same name from two accounts shows once. Narrowed to your last picks task when it matches any, to models that fit your memory or run online, and to apps not unavailable in your country. Most popular first; up to 6 shown, then a count and a link to New this week. The panel opens by itself only when there's something new.
- **Resume:** with no link hash, the last tab, search, capability and filters come back. A "clear filters" button shows whenever any are in use. Returning visitors with a saved picks question see their picks again, refreshed with today's catalog.
- **Setup line:** ✓ or ○ for device memory and country, plus your language if set. The suggested country is the region in the browser's language (for example sw-KE → Kenya), offered as one tap and never set by itself. The hint paragraph hides once device and country are set.
- **Next steps:** after picks, the main step links to the first pick's "How to start" (`#start` on its page). Compare shows when a column has 2+ listings of one type. Picks update as the question changes; "Show my picks" stays only for keyboards (decision 122). Your CleverFox shows 6 new, 5 recent (+ up to 3 more on request). An empty column offers an alternative: "use it online" for run-it-yourself, "my computer" for phone, otherwise "chat".
- **Empty results:** each filter in use (search, capability, selects, toggles) is offered for removal with the number of results without it, most results first, up to 4. Other tabs with matches for the search are offered, plus "clear all filters".
- **Similar** (build, `addSimilar`): up to 4 listings of the same type that share capabilities (models and apps), tasks (datasets) or kinds (hosts). Shared traits score 3 each, the same main trait 2, checked listings 1, and popularity counts on a log scale. The same family, listings with warnings and uncensored models (unless this one is) are left out. Shown with what they share.
- **Reminders and feeds:** a weekly or monthly calendar event (.ics, starting a week later) linking to the site; the visitor removes it in their calendar. RSS: `feed.xml` (all new), and `feeds/<capability>.xml` for each of the 13 capabilities (newest 30 models and apps). One feed per capability, not one per filter combination.

## 11. The site

The interface rules behind these (one primary action, defaults, continuation, privacy, look, accessibility, words) are in [INTERFACE-RULES.md](INTERFACE-RULES.md).


- **Verdict strip (decision 79, `verdicts()` in `render.js`):** up to 6 plain answers per listing.
  - **Models:** memory fit when memory figures exist. With a device chosen: ✓ fits (needs at most 80%), ! tight, ✗ needs more, or ! may fit when the figure is a rough estimate. Without one: "runs on your own device, N GB or more". Also: online, and free when ≤ $0 or from $N per million tokens; free to download; for API-only models, the API in your country; no sign-up and open license, or the first barrier.
  - **Datasets:** sign-in gate, and commercial use.
  - **Apps and hosts:** your country (a data center there counts), free, pay without a card (or via Google Play in your country), and offline on your phone.
  - **Your language:** if chosen, whether it's spoken.
- **Ways to pay by country:** with a country chosen, a method counts only if its note names no country, or names that one. Notes naming countries by name, UK, US, UAE, or EEA/EU/SEPA (the EEA countries) don't count elsewhere. Used by verdicts, the "Using it in" box, picks, the highlighting, the "usable without a card" filter and compare.
- **Plain description:** template descriptions ("… model published by X on Hugging Face", "Local model in the Ollama library …", Replicate's template) become one sentence from the stated tasks and capabilities, plus "runs on your own device" or "online through API providers".
- **Badges:** every warning (not yet verified, don't touch, reported, possibly discontinued, look-alikes, pricing page changed or facts old, uncensored), then up to 3 in total with positives (independent score, praised on X, local prices). Everything else goes in the quiet facts line.
- **Default order:** suits you first, then, when no capability or search is chosen, everyday models (chat, writing, coding, images, speech, video, translation, vision) before others. Then checked listings, then popularity.
- **Picks on every visit** without a link hash: the visitor's last question, or chat on my computer.
- **"AI that speaks" picker:** the same rule as the language filter: one entry per language name the browser can name, with bare codes and repeats left out. A previously saved choice is always kept.
- **Layout rules (decision 88):**
  - **Default order:** suits you first, then (with no capability or search) everyday models that run yourself, then everyday models online, then the rest.
  - **Sort menu:** best for you (default), most popular, newest (first seen), free first (free download, free or free tier). The choice is remembered with the view.
  - **Picks:** the noise chips "no independent score yet" and "N providers" are hidden; compact picks show 2 reasons.
  - **Surprise me:** a random listing from the current tab, with no warnings, not a community version, not uncensored, not removed at its source, and suiting your device and country (or verified, when neither is set).
  - **Presets:** Student with a phone (chat, phone, 4 GB), Coding on a 16 GB laptop (coding, computer, 16 GB), Free AI in Arabic (chat, web, Arabic), Make images online (images, web).
  - **Memory bar:** needs ÷ your memory, green up to 80%, amber up to 100%, red above.
  - **Price scale:** online price per million output tokens: up to $0.50 is $, up to $3 is $$, more is $$$.
  - **Ways to pay for other countries** fold behind "+N for other countries".
  - **Where a way to pay applies (decision 111):** a method's `countries` (payer's country of residence, ISO codes) or `except_countries` (`[]` = everywhere) decide; otherwise country names in its note (and UK, US, UAE, EEA/EU/Europe/SEPA aliases) limit it to those countries; otherwise UPI is India only and Pix Brazil only; otherwise it applies everywhere. `needs_card: true` (or, in researched records, a quote matching "link/add/bind/attach a [credit/debit/bank] card to/before unlock/use/enable/pay") makes a method not card-free: it never counts for "Pay without a card", `no_card_needed` or the guides. The Paying choices count a listing for a method only where it applies for the chosen country.
- **Publisher names (decision 76 and 90):** Hugging Face accounts and Replicate owners (keyed `replicate:<owner>`) map to an organisation in `data/publisher-map.json`. Wikidata (`data/publishers.json`, from the Publishers workflow) gives the name and country. An entry with `"keep_name": true` shows the mapped name instead of Wikidata's label (xAI, whose Wikidata label is now "SpaceX Super Intelligence"). A mapped name already resolved for another account reuses that country; a name not looked up yet shows with the country unknown. Quick scans re-apply the mapping to saved listings.
- **Card rules (decision 92):**
  - **Too big for home:** a model whose minimum memory is over 128 GB gets the verdict "Too big to run at home (server hardware)" (state no) when no device memory is set.
  - **Short chips:** fixed rewrites of each verdict (for example "Fits your 8 GB" → "Fits 8 GB", any "Pay without a card…" → "No card needed"); anything unmapped is cut to 26 characters. Cards show up to 5, picks and list rows 3.
  - **Signals** (written by the build into `signals`): new this week = first seen in the last 7 days and not on the catalog's first day; trending = found trending on Hugging Face; X = recent posts saved; YouTube = reviews plus collected videos; verified = apps and hosts checked at their official pages.
  - **Today's pick:** listings with no warnings, not community versions, not uncensored, not removed at source, and everyday (models: run yourself and good for chat, writing, coding, images, speech, video, translation or vision; datasets: open license; apps and hosts: verified). With a setup, only ones that suit it. The 60 most popular, then one chosen by a hash of the date, tab and setup.
  - **Stands out (decision 95):** download rank among models with the same main task (top 5, tasks with 8+ models, not diarization); a name hint (`coreml`, `mlx`, `onnx`, `gguf`, `faster-whisper`/`ct2`, `distil`); "Built on <original>" from the model card's base model; size ("Comes in …" for several sizes; one size: under 500M very small, under 4B small, under 15B medium, else large). At most 3. Each has a short form for the card (`stand_short`, decision 120), written beside it, never cut from it: rank → "#N <task> download" (chat and writing → chat, image-and-text → image chat…), context → "<N> context", name hints → "Core ML (Apple devices)", "MLX (Apple chips)", "Faster Whisper build", "Distilled", "Few-step fast", "Quantized", "ONNX", "GGUF"; "Built on …" as is; one size → "<class> model"; several sizes → none (the sizes are on the chip row). Datasets: "#N dataset download".
  - **Embeddings and rerankers:** feature-extraction and sentence-similarity rank as one group ("embedding"); a name with "rerank" or the text-ranking task is a reranker. Context ("Reads up to N tokens at once") shows for embeddings and for chat models (text-generation, image-text-to-text), with "(long documents)" from 100K.
  - **Specific descriptions (decision 97):** name rules first (upscaler, inpainting, ControlNet, LoRA for image tasks, OCR), then the first task (image-to-text, image-to-image with edit/kontext/instruct, text-to-image, image-to-video, text-to-video, text-to-audio with music/song, audio-text-to-text, summarization, any-to-any, text-classification by name: sentiment, emotion, moderation, language detection, AI-text detection, zero-shot; token-classification, object-detection, image-classification, depth, segmentation; video-text-to-text, image-text-to-video, zero-shot-classification, audio-to-audio), then the earlier generic wording. Datasets: purposes from up to 3 tasks (not "other"), languages (names up to 3, else the count), size category as examples; the grey line then drops size and languages.
  - **Host research (decision 102):** up to 10 candidates a run (watch list first), re-read after 14 days; up to 4 pages each (home, then pricing / GPU / regions links on the same site), plus any product pages a watch-list entry names in `pages`, read first (decision 106; naming or changing them re-reads the provider at once); a listing needs GPU types or per-token pricing ("per MTok" included), or, for watch-list providers only, a stated GPU rental service in its own words (GPU-as-a-Service, GPUaaS, GPU cloud servers, cloud GPUs, GPU instances, GPU租用, GPU云服务器), listed with GPU types unknown (decision 107); already listed means a host with the same name or site domain, or an app with the exact same host name (so a company's cloud isn't mistaken for its chat app); data-center cities count only with "region", "data center", "availability zone", "located in", "location", "zone" (or 机房 / 数据中心 / 地域 / 区域) within 160 characters; GPU names count only off blog, news, press and media pages and not in quotes that compare benchmarks ("vs", "versus", "compared with", "benchmark", "throughput of"; decision 112); researched hosts are deduped by id and dropped when a seed record covers them; kinds: GPU cloud (GPUs + hourly price), bare metal, VMs (with GPUs), inference endpoint (per-token price); ways to pay only from pricing / billing pages.
  - **Sources every scan (decision 101):** torrents and mirrors run in discovery and mirrors again after the import; OpenFace candidates: open licence, model, not listed, all of them, most seeded first (a cap of 100 stalled the queue once all 100 had been tried); import takes 25 a run, each retried at most every 30 days.
  - **ModelScope (decision 105, `tools/modelscope.mjs`, every scan):** public OpenAPI `modelscope.cn/openapi/v1` (no key; 50 a page): the 1,000 most downloaded, plus the 50 newest per account in `data/modelscope-watch.json`, a quarter second apart; a run that reads under half the last one keeps the last results. Matched to listings by Hugging Face id, then by the watch list's Hugging Face account names; a matched listing gets a `modelscope` distribution (link: modelscope.cn for China, modelscope.ai otherwise). New listings: 25 a run (`modelscope-tried.json`, 30 days), task mapped to CleverFox's (e.g. text-to-image-synthesis → text-to-image), not a copy name (FP8, FP4, INT4, AWQ, GPTQ, GGUF, MLX…), not a training snapshot (step N, midtrain, stage N, checkpoint), not a copy uploader (`copies: true`: Unsloth, AMD, Comfy-Org), not gated or private, 100+ downloads within 21 days of publishing or 1,000+ after; watched makers newest first, then most downloaded. Hugging Face first (same id, then aliases): if there, listed from Hugging Face with the usual checks; if not, a ModelScope listing (`import_source: modelscope`, verified at ModelScope, kept and re-checked like Hugging Face listings, 404 = removed at its source).
  - **LM Studio (decision 130, `tools/lmstudio.mjs`, before the import, every scan):** `lmstudio.ai/hub-sitemap.xml` each scan; family pages only when new or their sitemap date changed (up to 80 a run), version pages when new or their family changed (up to 150), Hugging Face model cards of a version's files once (up to 150 lookups), 0.4 s between pages, backoff on 429 and 5xx. A version matches the listing whose Hugging Face id is its original (`base_model`) or one of its files. Import candidates: originals not in CleverFox, of language, vision, embedding or image models, newest first, 25 a run, retried after 30 days. A family gone from the sitemap stops being attached.
  - **Pirate Face (decision 105, `tools/pirateface.mjs`, after the import):** sitemaps once every 20 hours (the `/zh/` copies skipped); model pages up to 60 a run, 1 a second, re-read after 7 days; never `/api` (robots.txt). Shown only for open licences (the mirror list) and ungated models whose page says it has a magnet: a link to the page with size and seeders, labelled unchecked; no magnet. An empty page stops the run's reading and keeps the last results.
  - **hf-mirror.com (decision 105):** never read (its robots.txt disallows all). Ungated Hugging Face models show its download command in "From mainland China", open by default when the country is China.
  - **Verified mirrors (decision 100):** from OpenFace's catalog (`/api/v1/snapshot/catalog.jsonl`), matched by Hugging Face repo id; open licences only (list in `tools/mirrors.mjs`), not gated; files compared with the Hugging Face tree at the mirror's revision (LFS: SHA-256 and size; others: size; nothing added, no large file missing); up to 150 new checks a run, re-check after 7 days or a new revision; seeders = the highest of OpenFace's counts.
  - **Music and Movies (decision 110, `answers()` in `tools/build.mjs`):** Music: models whose name or description has music, musical, song(s), singing, singer, lyrics, melody, MusicGen, ACE-Step, Riffusion, Stable Audio, DiffRhythm, SongBloom (or 音乐, 歌曲, موسيقى, أغني) and that have an audio or any-to-any task or a music family name (music, song, Lyria, ACE-Step, Riffusion, DiffRhythm); the import gives text-to-audio models Music when their name says so, else Speech. Apps: music or song in the name, or a make/create/generate/compose/write/produce verb within three words of music, songs, beats or melody, or "music from prompts/text/lyrics", or "AI music". Movies: movie(s), film(s), filmmaking, cinema, cinematic, animation/animated/animate, anime, cartoon(s), storyboard(s), screenplay(s), screenwriting, trailer(s) (or 电影, 动画, فيلم, أفلام) in the name or description; models also need a video, image or any-to-any task. The apps' "music" category from App Store words no longer maps to any choice. Import tasks add text-to-audio and image-to-video; App Store search terms: AI chat, AI assistant, AI music, AI movie; chart genres add Music (6011) and Entertainment (6016).
  - **NostrFace (decision 109, `tools/nostrface.mjs`, every scan):** catalog `nostrface.co/api/catalog.json` (kind:2003 archives, kind:2005 tracker counts); per Hugging Face repo, the archive with the most seeders; the record's NIP-01 id must match its content; then decision 100's rules for models and datasets (datasets matched by their Hugging Face page, files against `/api/datasets/<id>/tree/<rev>`); SHA-256 from `sha256` tags (a `file` tag's last field is the v2 piece root); a torrent OpenFace has checked at the same revision reuses that check; up to 100 new checks a run, re-check after 7 days or a new revision or torrent; magnets keep trackers and Hugging Face web seeds only. Shown on its own only where OpenFace has no mirror; otherwise as "also indexed". Candidates: open licence, not listed, most seeded first; import takes 25 models and 25 datasets a run (`nostrface-tried.json`, 30 days).
  - **Official torrents (decision 99):** only magnets found on a page listed in `data/official-torrents.json` (makers' own pages), matched by `magnet:?xt=urn:btih:` with a 40-hex or 32-base32 info hash; one per hash; kept when the page fails; `first_seen` is the first scan that found it.
  - **Choice counts (decision 98):** for each family, the listings matching every other choice (and the typed words), then how many have each value. Values with 0 are hidden unless chosen. Within a family, choices combine with OR; families and words combine with AND. Toggles needing setup (fits my device, works in my country) show no count until it's set.
  - **The compact search area (decision 119):** a family gets a button only when it has something to choose on the tab (a choice with listings, a chosen one, or a setup link); its button shows "(n)" for the choices in use. In a family's popover, choices with 5+ listings show first (task chips: all with listings); rare ones (1–4) and ones with none left given the rest of the search sit behind "Show all", the empty ones dimmed and disabled. All filters shows every family with its rare choices; empty ones behind "Show all". Typing in a family's or All filters' find box matches the start of a word first ("Ar" → Arabic, Armenian), inside a word only when nothing starts so.
  - **Popular row (decision 119):** up to 6 choices with listings: first these, in order, when the tab has them (Models: Free, Runs on my computer, Use it online, Chat, Coding, Images; Datasets: No sign-up, No sign-in gate, Chat, Speech, Translation, Images; Apps: Free, No card needed, Works in my country, Chat, Images, Offline on my phone; Hosting: Pay without a card, Data center in my country, GPU cloud, Inference endpoints), then the biggest counts. Never the uncensored chip or "Show community versions". Setup-needing toggles show without a count, as in their family.
  - **Worded search (decision 119):** the words are read against the tab's choice names, the cap keys and a short synonym list in `app.js` (`SYN`: e.g. code/programming → Coding, M-Pesa/momo → Mobile money, no card / without a card → No card needed, offline → Runs on my computer for models and Offline on my phone for apps), longest phrase first (up to 5 words); "model(s)", "app(s)", "dataset(s)", "hosting" switch the tab first and are read with that tab's choices; "N GB" (2–512) on Models sets Your setup's memory to the largest choice at or under N and turns on Runs on my computer (elsewhere it stays as text). Little joining words (in, with, on, for, pay, speaks… `GLUE`) go only when next to a found choice; every other word stays as search text. Offered as the first suggestion ("✨ Turn into choices") when it finds 2+ choices, or a choice and leftover words, or a type or a memory size; Enter applies it. Choices needing setup that isn't set are skipped with a note.
  - **Link to a search (decision 119):** "Copy link" writes `#search:t=<type>&q=<words>&c=<caps, comma-separated>&f.<key>=1|<v1>|<v2>&s=<sort>&v=list`. Opening it restores that tab's choices, words, sort and view (unknown keys are ignored, words capped at 200 characters). The live address never changes while searching, so typed words never reach page-view counts.
  - **Power line (decision 96):** ECI share = scored models below it ÷ scored models in its pool (run-it-yourself models among themselves when 10+ are scored, else all; needs 10+ scored). Size classes from the parameter count: under 4B light, under 15B mid-size, under 80B large, else very large; several sizes show the smallest and largest class. Only for text-generation and image-text-to-text models, or models good for coding. When the power line shows, the size leaves the "stands out" line.
  - **Chat and coding extras:** coding models first add chats and writes text; then from `good_for` in this order: vision (understands images, unless the description already says images), tools, reasoning, coding, math, translation, speech; at most 3.
  - **Descriptions with languages:** one non-English language names it; 4+ languages give the count; translation uses the name's `xx-yy` pair (both real language codes, `mul` = many languages), else 2–5 listed languages, else the count. The grey line then drops the languages.
  - **New strip:** the 5 newest with the "new this week" signal in the current tab.
  - **Uncensored chip (Models):** shows models marked uncensored (abliterated, "uncensored" variants); turning it on also unfolds community versions, like a search does.
- **Language filter (models, datasets):** one entry per language name, with how many listings have it. Codes that name the same language (for example `ay`, `aym`, `ayr` for Aymara) count as one, and choosing a language matches all of them. Codes the browser can't name (bare codes such as `atj`) are left out of the list; the listing keeps them.
- **What people show on YouTube (decision 78):** a panel under "What people say on X" on every listing page except datasets.
  - **Reviews:** YouTube searches for "<name> review" (with the publisher for names of 4 characters or less), 15 listings per scan, least recently checked first. Each listing is re-checked after 7 days.
  - **Who gets searched:** every app and host, the hand-researched models, and the 80 most popular imported models. Nothing with a warning, and no uncensored models.
  - **Kept:** up to 4 videos whose titles name the listing.
  - **Quota:** 100 units per search, so 4,500 of the free 10,000 daily units at 3 scans a day. A quota error (HTTP 403) stops that scan's searches.
  - **Also shown:** videos from makers' channels and release searches that name the listing. Both lists are labeled "not reviewed by CleverFox".
  - **Links:** "Reviews on YouTube ↗" and "Latest videos ↗" searches.
  - **Playback:** a video plays in the page (youtube-nocookie.com) only when "▶ Play here" is pressed; nothing loads from YouTube before that.
- **YouTube on listings:** every listing has a "▶️ Videos on YouTube" button next to "Reactions on X": a live YouTube search for its name (with "AI", "GPU" for hosts or "dataset"), newest first, using no API quota. Videos CleverFox already collected (official channels first, then keyword search) whose titles name the listing show under "▶️ On YouTube", up to 3. Matching uses the full name or short name for models (5+ characters with a digit or space), and the name for apps and hosts.
- **Looks (decision 80):** Dark, In between (`look: dim`) and Light (`look: light`), chosen with three buttons in the header (icons only below 720 px). The page check tests contrast in all three. In between uses the same layout as Dark, with a brighter slate grey and colour-blind-safe roles (good #8fd3ff sky blue, no #ffb47f orange, warning #f5e663 yellow, links #d9ccff lavender and underlined), no scanlines, rain at 7% opacity and no glow (decision 82).
- **Look (decision 72):** dark "Matrix" by default (the browser's light/dark preference doesn't choose it); light "terminal paper" from the footer button, kept in the browser as `look: light` (the previous design's `theme` setting is ignored, so everyone starts on Matrix). Digital rain behind the header, decorative only: paused when the tab is hidden, off for reduced motion and in light mode. The page check tests contrast in both looks.

- **List records:** apps and hosts keep their whole record in the list (sources, payment notes, prices, App Store countries); only internal notes and the evidence list are left out (`tools/slim.mjs`). Every card loads its full record (`record.json`) when opened. Models keep the slim list.
- **Verified first:** apps and hosts that aren't verified show "⚠️ Not yet verified: facts from search results" as their first badge, with a dashed card border.
- **Freshness line** in the footer: when each source last refreshed (Hugging Face models and datasets, Ollama, X, API providers, benchmarks, App Store check, re-check), flagged ⚠️ when older than 48 hours (X: 24, benchmarks and App Store: 72) or never.
- **X embeds** on listing pages load only when the visitor clicks "Show the posts".
- **Links:** every link that becomes an href (official, documentation, evidence, paper, store, distribution URLs and `url`) must be http(s); the validator rejects anything else.
- **Before every deploy:** `npm test` (including `tools/test-slim.mjs`, which reads a slim app back as the browser does) and `tools/ui-check.cjs` (no sideways scrolling at 320 and 375 px, axe colour contrast in light and dark, on 8 pages). A failure stops the deploy.

- **Page weight:** list files are slim (claim values without sources, a popularity total, hardware minimum and recommendation only, platform names, headline benchmarks, up to 3 distributions). Full records are fetched per listing when a card opens. Models list: about 0.9 MB raw, about 70 KB compressed (was 3.1 MB).

- **Built around the questions people ask:**
  - good for;
  - runs locally;
  - free;
  - payments;
  - where it runs;
  - hardware;
  - how smart;
  - highlights;
  - uncensored;
  - gatekeeping;
  - no barriers.
- **Details layout:** emoji-led lines with several related facts each. Sources sit behind ⓘ, and unknown fields are gathered into one "❓ Unknown:" line.
- **Highlighting what suits you:** with a device memory and/or country chosen, listings that suit are sorted first and marked ⭐ with a green outline. A hint under the pickers explains this.
  - **Models:** the smallest size fits (needs at most 80% of the chosen memory).
  - **Apps, hosting and paid APIs:** available in the chosen country (a hosting data center there counts), and free, free tier, or payable without a card.
  - Unknown availability isn't highlighted, and listings that don't suit (too big, or not offered there) go last.
- **Choices remembered in the browser:**
  - a country picker, which filters availability;
  - a device memory picker, which drives the fit marks.
- **Every listing has its own page** at `l/<type>/<publisher>/<name>/`, with link-preview tags, a share row (copy, share menu, X, WhatsApp) and a live X search for reactions. `sitemap.xml` lists every page.
- **No pages for filter combinations.** Each tab loads only its own data, 50 listings at a time, and details are built when a card opens.
- **Phones:** no sideways scrolling on four phone sizes (`tools/phone-check.cjs`). Light and dark themes.
- **Brand:** the fox mascot. 🕊️ for no barriers, 🚪 for no sign-in, 🔒 only for real gates.
- **Licenses:** code is MIT, catalog data is CC BY 4.0. GoatCounter analytics through the shared sala.company snippet.

## Search engines (decision 125)
- JSON-LD only from stated facts: Dataset licence only when stated (not `unknown`); an app's zero-price Offer only when its free value is `free` or the answer is `free_download`; creator/publisher/provider is the listing's publisher name; `sameAs` is the listing's own URLs (at most 5).
- Sitemap `lastmod`: a listing's `last_content_change_at`, else `first_seen_at`; the main page and guides use the build date; New this week and the glossary have none.
- Not indexed: `admin/`, `status/` (robots.txt Disallow and noindex) and the redirect pages of hidden and merged listings (noindex, canonical to the target).
- Every generated page carries the shared GoatCounter snippet.

## Verification page fetch (decision 117, refined 25 Dec 2026)
- Hidden or merged listings are not fetched for review.
- /pricing, /plans, /faq and /terms are added only on a listing's own site, never on shared sites (Hugging Face, GitHub, GitLab, Codeberg, F-Droid, the App Store, Google Play).
- (decision 127) Extra paths on a listing's own site: `/pricing`, `/plans`, `/faq`, `/terms`, `/billing`, `/premium`, `/upgrade`, `/subscribe`, `/help/billing`, `/legal/terms`, `/tos`; hosts also `/docs/billing`, `/docs/payment-methods`, `/help/payment`. Up to 24 listed addresses per listing, then up to 8 found: links on the home page whose address or text matches pricing, plans, premium, upgrade, billing, subscribe, payment, FAQ (or tarif, preise, precios, preços); help-centre links (help.<domain>, support.<domain>, docs.<domain> of the same registrable domain, <x>.zendesk.com, intercom.help, helpscoutdocs.com, freshdesk.com) whose address or text mentions free, price, plan, payment, pay, billing, refund, subscription, charge or invoice, or the help centre's front page (then up to 4 such articles from it); and from the sitemap (robots.txt `Sitemap:` lines, else `/sitemap.xml`; an index followed one level, 3 files at most) up to 4 pages whose path is pricing, plans, faq, help, billing, payment(s), terms, premium, subscribe or upgrade (not under /blog, /news, /changelog), pricing and plans first.
- robots.txt is respected for every page (rules for `*` and CleverFox). A 200 page under 3,000 characters whose title or start reads like a bot challenge ("Just a moment...", "Attention required", "verify you are human", "checking your browser", captcha, "access denied") is a **bot wall**: a refusal, never rendered.
- Pages under 800 characters are rendered in Chromium (identifying as CleverFox), waiting up to 12 s for the network to settle, scrolling once and waiting 1.5 s; nothing is clicked.
- **Payment logos:** image `alt`, `aria-label`, image `title` and image file names that name a way to pay (Visa, Mastercard, American Express, PayPal, Apple Pay, Google Pay, Alipay, WeChat Pay, UnionPay, UPI, RuPay, Paytm, PhonePe, M-Pesa, Pix, Boleto, Mercado Pago, GCash, GoPay, OVO, DANA, MoMo, Airtel Money, Orange Money, JCB, Discover, Klarna, SEPA, iDEAL, Bancontact, bitcoin, USDT, USDC, crypto, KakaoPay, Naver Pay, LINE Pay, Toss, Maestro, Diners) are added to the page text as `[payment logo] alt: …`, `[payment logo] aria-label: …` or `[payment logo] file: …` (30 at most), so a review can quote them.
- **Retries:** a technical failure (no answer, timeout, DNS, 5xx, or 200 with nothing readable even rendered) is tried again on a later run after 1, 2, 4, then 8 days, and given up after 6 failures; a success clears it. Refusals (401, 403, 429, bot walls, robots.txt) and 404 are never retried. A listing reviewed in the last 30 days is fetched again when one of its pages is due a retry or a maker suggested a new page. The list is kept as `retries.json` on the `pages-cache` branch.
- **Archived copies:** only for technical failures, never for refusals, and never for a site that refused the checker on any page in the same run; only if archive.org's robots.txt allows the availability API and web.archive.org's allows the copy. The latest snapshot (`archive.org/wayback/available`, status 200) is read and labelled `ARCHIVED: <date>`; its address is `https://web.archive.org/web/<timestamp>/<url>`. A fact quoted from it is official, with the archived address and the copy's date as observed date; the re-check (`tools/recheck.mjs`) watches the live page instead, so a change there is flagged as usual.
- **Order (reach):** seed listings first (+5), then +3 for a stated free, free-tier or card-free payment fact (what guides use), + log10(1 + App Store ratings) for a confirmed App Store id, + 2 × log10(1 + X posts); ties by id. GoatCounter isn't used (no API key).
- **Check before review (likely junk):** apps whose name is an event or device-management app (summit, conference, congress, expo, Intune, MDM), whose publisher is a university, college, school, academy or institute, whose App Store id was found but never matched the seller (look-alike), or, when found through makers' apps, same-developer apps, F-Droid, Homebrew, App Store searches or charts, with no AI words in the name or description (the "AI app by <maker>" prefix doesn't count). They are listed on the admin page and not fetched; nothing is hidden automatically.
- **Cadence:** the fetch workflow runs daily at 05:17 UTC with no listing cap (every listing that is due, highest reach first, within the 33-minute budget and 38-minute hard stop); manual runs can set `max_listings` and `offset`.

## Verification from official data (decision 127, `tools/autoverify.mjs`, every full scan)
Applies to apps and hosts that are not verified and not hidden or merged. Each source states facts in structured form; a fact the data doesn't state stays as it is, and a stated fact the data contradicts is left for a review (recorded as a conflict in `autoverify.json`).
- **App Store** (only ids the App Store check confirmed by seller): Apple's lookup `price` (stored as `price_value`, with `currency` and `formattedPrice`) and the listing page, read in English (`?l=en-GB` outside the US store) and only counted as read when it has its Information section and names the seller or developer. The "In-App Purchases" line (Information section first) is quoted with its first plan and price. Mapping: price 0 + in-app purchases = `free_tier`; price 0, none listed, page read = `free`; price > 0 = `paid_only`. In-app purchases or a price = `app_store_billing` (quote: the in-app purchases line, or `"formattedPrice":"<price>"`). The free fact's quote is `"formattedPrice":"<price>"` with the lookup address; the in-app purchases line is kept as evidence. Store-only listings (address on apps.apple.com) take the free fact when it is unknown or agrees; listings with their own website only get a stated free fact confirmed when it agrees. Pages are re-read after 7 days.
- **Google Play** (listings with a play.google.com address): the listing page in English, when robots.txt allows, read only when it names the publisher and shows Install or a price with Buy; "Install" = price 0, "<price> Buy" = paid; "In-app purchases" as for the App Store; same mapping and website rule; way to pay `app_store_billing`.
- **Code repositories** (listings whose address is the repository: github.com/<owner>/<repo>, gitlab.com/<path>, codeberg.org/<owner>/<repo>): the API's licence (GitHub `/repos/<o>/<r>/license`, with `GITHUB_TOKEN` when set; GitLab `?license=true`; Codeberg's `licenses` when it names one). An OSI-approved licence (SPDX ids in `OSI`: MIT, Apache-2.0, BSD-2/3-Clause, GPL, LGPL, AGPL, MPL-2.0, ISC, Unlicense, Zlib, BSL-1.0 (Boost), EPL, EUPL, MIT-0, 0BSD, UPL-1.0, OSL-3.0, MulanPSL-2.0 and others) = `free`, quote the licence name, source the licence file; free-limits note "Open-source code (<licence>)". Not open source: NOASSERTION, "other", BUSL-1.1, PolyForm, Elastic-2.0, SSPL, Commons Clause, Creative Commons non-commercial and anything else not on the list. A 404 = no licence.
- **Hugging Face Spaces:** each run reads https://huggingface.co/docs/hub/spaces-zerogpu and needs the sentence "ZeroGPU Spaces are available to use for free to all users". A Space is confirmed `free_tier` (source the docs page, quote that sentence; evidence the Hub API's `"stage":"RUNNING"` and `"current":"zero-…"`) when the Hub API says it is public, not gated, not disabled, running, on ZeroGPU hardware. Free-limits note: "A daily GPU time quota per visitor (Hugging Face ZeroGPU); Hugging Face PRO gives more". Paused, sleeping, erroring, CPU and paid-GPU Spaces stay unchecked.
- **F-Droid** (listings found on F-Droid, or with an f-droid.org/packages address): the `license` F-Droid's index states for the package (kept by `tools/appsources.mjs`) = `free`, quote the licence, source the package page; F-Droid lists only free and open-source apps.
- **Facts:** one per kind, from the first source that states it (App Store, Google Play, F-Droid, licence, Spaces). Fetching: CleverFox identifies itself; robots.txt is checked for web pages (documented APIs are called as APIs); 0.6 s between requests to one host; a 429 (or GitHub's rate limit) waits for Retry-After or 30 s, and the host is left for the run after 2; at most 200 reads per source and 10 minutes a run. A source that fails keeps its last good answer for 14 days (last-known-good).
- **Applied by the build:** an unknown fact takes the official value (source type official, observed at the data's date, free-limits note only if none); a stated fact that agrees gets a check; a store way to pay is added to a stated list. Listings verified by a review are left alone.

## Verified, per fact (decision 127)
- Every checked price or payment fact carries `check: { by, at, url, quote }` (`by`: review, app_store, google_play, f_droid, licence, hf_space; `archived` when from an archived copy); for ways to pay, `check.methods` names the methods confirmed. Reviews store their checks in `data/reviews/verifications.json` (`checks`) or on the seed record.
- **A listing is verified** when at least one of its price or payment facts (`access.free`, `access.payment_methods`) is stated and every stated one is checked; a ways-to-pay list counts as checked only when every method in it is. A quoted free plan alone is enough (ways to pay unknown stay unknown). Verified by rules sets `verified_by_rules` ("App Store data, <date>") and `verification_method: automated`; only a review sets `verified_by` (manual).
- A fact is never downgraded silently: a rule-checked fact keeps its last good source for 14 days when its source fails; a review's candidate verdict or a changed fact removes verification as before (decision 117).

## Maker-suggested pages (decision 127, `tools/suggested-pages.mjs`, every full scan)
- "Is this your app?" on unverified app and host pages opens `https://github.com/jamalxcode/CleverFox/issues/new?template=official-page.yml&title=…&listing=<id>` (form `.github/ISSUE_TEMPLATE/official-page.yml`, label `official-page`).
- The scan reads open issues (up to 300) with that label, or titled "Official pricing page:", and takes only the two form answers. An address is accepted only when it is http(s), at most 300 characters, a site name (not an IP), not on a shared site (Hugging Face, GitHub, GitLab, Codeberg, F-Droid, the App Store, Google Play, apple.com, google.com), and on the same registrable domain as the listing's url or official_urls; a listing on a shared site has no own site and accepts none. Accepted addresses are kept in `data/imported/suggested-pages.json` and fetched right after the listing's home page. Nothing else from the issue is used; no issue is commented on or closed by the pipeline.

## Admin page lists (decision 127)
- **Verification:** verified of all apps and hosts, by review and by rules (per source), and how many have some facts checked.
- **Needs a URL:** up to 30 unverified listings on their own site, not likely junk, with no maker-suggested page and no pricing, plans, billing, premium, subscribe, upgrade or payment page among the pages read for them, by reach.
- **Check before review:** up to 60 likely-junk listings with the reason.

