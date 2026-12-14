# CleverFox: outstanding tasks

What's still to do, as of 14 December 2026. Decisions behind each item are in [DECISIONS.md](DECISIONS.md); open design questions are in [spec section 19](SPECIFICATION.md#19-open-decisions). Tick items off here (or delete them) when they're done, in the same commit.

## For the owner (needs your accounts or money)

- [x] **Replicate token:** added 19 November; 144 models seen, 139 candidate listings with publisher names mapped.
- [ ] **X costs:** watch the X developer console's Usage after 22 November (expanded objects are now billed; CleverFox no longer asks for any, decision 91). The monthly spend cap is shared with the owner's other app, so keep it above both apps' use.
- [ ] **Publisher countries still unknown** for Recraft, Pruna AI, Bria AI, Ideogram and Ultralytics (no Wikidata company entry with a country); add a `qid` in `data/publisher-map.json` if one appears.

- [x] **YouTube key:** added 16 November; it powers both official channels (the RSS feeds answered 404) and keyword search.

- [x] **cron-job.org timer:** done 12 December (below). Steps are in [WORKFLOW.md](WORKFLOW.md) section 1.
- [ ] **Renew the "cleverfox cron" GitHub token** in the cron-job.org job before it expires.
- [x] **X credits ran out (11 December):** X answered "402: credits depleted" from 21 November; the owner added credit and X was read again at 07:44 UTC on 12 December.
- [x] **cron-job.org job created (12 December):** "CleverFox scan", 03:41, 11:41 and 19:41 UTC, with its own fine-grained token "cleverfox cron" (CleverFox only, Actions read and write); the test run answered 204 and started a scan. Renew the token before it expires.
- [ ] **X credits** are shared with another project:
  - set a billing cycle cap in the X developer portal;
  - decide on auto-recharge. The balance was about $81 with roughly $10 a day of spend on 15 November.
- [ ] **Artificial Analysis benchmarks:** add the free `AA_API_KEY` repo secret. This gives more models an independent score, which helps picks.
- [ ] **Weekly X post (optional):** add `X_API_KEY`, `X_API_SECRET`, `X_ACCESS_TOKEN` and `X_ACCESS_SECRET` (read and write), and set the variable `X_POST_ENABLED` to `true`.
- [ ] **Custom domain:**
  - add the DNS record for `cleverfox.sala.company`;
  - then add the `CNAME` file back and change `SITE` in `tools/build.mjs`, and the `og:image` and canonical links in `index.html` and `glossary/index.html`;
  - then make status an admin page (decision 90): take the Status link out of the public top bar and page headers, and move the status page and its "Needs you" list off the public site.
- [ ] **Translations:** ask native speakers to review the Arabic, Hindi, Portuguese, Indonesian and Swahili interface text in `i18n.js`.
- [ ] **Network for research sessions:** the 14 December re-check was blocked on most official sites. To finish the research items below, allow these hosts in the research environment's network settings (or say which to skip):
  - payments and facts: support.apple.com, dala.gebeya.com, gebeya.com, docs-dala.gebeya.com, www.tencentcloud.com, static.deepseek.com, mate.kanana.ai, wenxin.baidu.com, www.lintasarta.net, www.cloudeka.id, kb.biznetgio.com, docs.vultr.com, inference-docs.cerebras.ai, docs.siliconflow.com, docs.z.ai, chat.z.ai, www.kimi.com, ulesson.com, ivira.ai, wrtn.ai, falconllm.tii.ae, voice.botnoi.ai, hyperbolic.ai, cloud4u.com, qwen.ai, copilot.com, lmstudio.ai, pocketpal.dev, openrouter.ai, stripe.com;
  - hosting: aws.amazon.com, docs.aws.amazon.com, www.oracle.com, docs.oracle.com, www.minimax.io, www.morohub.com;
  - makers' feeds and channels: www.deepseek.com, cohere.com, x.ai, www.sarvam.ai, www.g42.ai, mbzuai.ac.ae, www.upstage.ai, www.ai21.com, z.ai, stability.ai, bfl.ai, news.microsoft.com.

## Scheduled fetching (cron): finish, check and document

**How it's done.** cron-job.org calls GitHub's API at 03:41, 11:41 and 19:41 UTC, which starts `.github/workflows/pages.yml`; GitHub's own schedule (05:07, 13:07, 21:07) is a late backup. `tools/mode.mjs` picks the run type:
- **full refresh:** the first run 20 or more hours after the last one;
- **quick scan:** the other runs.

Each run reads its sources, builds, checks the pages, saves the data to the `data` branch and deploys. A separate manual workflow, "Fetch pages for verification", reads official pages for the verification reviews. Details are in WORKFLOW.md section 1.

**Sources, by run type:**

| Source | What it gives | Quick scan | Full refresh | Tool |
|---|---|---|---|---|
| X (API v2 recent search) | announcements (Hugging Face and Ollama links, app and hosting launch posts), posts about listings | ✓ | ✓ | `tools/x.mjs` |
| Hugging Face new releases | models and datasets created in the last 14 days with early interest | ✓ | ✓ | `tools/discover.mjs` |
| llm-releases.com | Hugging Face links and release announcements (robots.txt respected) | ✓ | ✓ | `tools/discover.mjs` |
| GitHub search | brand-new AI projects (4 searches, last 14 days) | ✓ | ✓ | `tools/discover.mjs` |
| GitHub releases | latest releases of the watchlist and projects linked from listings | ✓ | ✓ | `tools/discover.mjs` |
| YouTube official channels (Data API, RSS fallback) | new videos from AI makers; Hugging Face links in descriptions | ✓ | ✓ | `tools/discover.mjs` |
| YouTube search (with `YOUTUBE_API_KEY`) | recent AI release videos, not reviewed; reviews of 15 listings a scan | ✓ | ✓ | `tools/discover.mjs` |
| Replicate (with `REPLICATE_API_TOKEN`) | new models (newest version or first seen in 14 days; official or 500+ runs), tasks from Replicate's collections | ✓ | ✓ | `tools/discover.mjs`, listings by `tools/import.mjs` |
| OpenRouter (public) | new models; API-only ones become candidate listings | ✓ | ✓ | `tools/discover.mjs`, `tools/import.mjs` |
| AI makers' news feeds | official posts; Hugging Face links filled in (`data/announce-feeds.json`) | ✓ | ✓ | `tools/discover.mjs` |
| Hugging Face Daily Papers | models and datasets linked to top papers | ✓ | ✓ | `tools/discover.mjs` |
| Hacker News (Algolia) | AI launches, not reviewed | ✓ | ✓ | `tools/discover.mjs` |
| App Store searches (20 countries) | popular AI apps not yet listed: research queue | once a day | once a day | `tools/discover.mjs` |
| Ollama newest | new local models within hours | ✓ | | `tools/import.mjs --x-only` |
| Product Hunt (with `PRODUCT_HUNT_TOKEN`) | top AI launches, as an app research queue | ✓ | ✓ | `tools/discover.mjs` |
| Auto-research (rules only) | queued apps become "not yet verified" listings with quoted official facts | ✓ | ✓ | `tools/autoresearch.mjs` |
| Hugging Face (fill-in) | details for models and datasets found above | ✓ (`--x-only`) | ✓ | `tools/import.mjs` |
| Hugging Face Inference Providers, OpenRouter | API providers per model, with prices | ✓ | ✓ | `tools/providers.mjs` |
| Hugging Face (bulk) and the Ollama library | top, liked, trending and gap-rule models and datasets; local models | | ✓ | `tools/import.mjs` |
| Epoch AI (Artificial Analysis with a key) | independent benchmarks | | ✓ | `tools/benchmarks.mjs` |
| Apple's iTunes lookup and search | official apps, App Store countries, look-alikes | | ✓ | `tools/appstore.mjs` |
| Official access pages | page changes, gone pages, payment and free words | | ✓ | `tools/recheck.mjs` |
| Official pages, store listings (manual workflow) | text for verification reviews | | | `tools/fetch-pages.mjs` |

**To do:**
- [x] **Owner:** set up the cron-job.org job (12 December). Still to check: the first three runs in a day show "full", "x", "x".
- [x] First runs on GitHub checked (14 December): llm-releases 102 models, GitHub 577 new repos and 31 releases, Hugging Face new 110 models and 29 datasets, Replicate 132 models, YouTube 8 channels and 198 reviews, OpenRouter 466, papers 15, Hacker News 4, App Store 44 apps in 20 countries, Product Hunt 20.
- [x] Make "Fetch pages for verification" finish reliably: hard stops at 45 seconds per page and 38 minutes overall. The 16 November run finished, with 395 pages for the remaining 40.
- [x] Review the remaining 40 listings against those pages: 26 more verified, so 82 of 96 are now verified.
- [x] Freshness: discovery sources are in the footer's "Last refreshed" line (llm-releases and Replicate added 14 December).
- [ ] Decide whether quick scans should run more often than 3 times a day (each run rebuilds the site; X reads stay within the same daily share).
- [ ] Open a listing on the live site (for example ChatGPT) and confirm the "Videos on YouTube" button and the "On YouTube" line show; the 16 November session couldn't reach the site.
- [ ] YouTube matches: only 6 listings matched on the first build. Watch the count in the build log ("YouTube: videos naming N listings") as scans collect more videos, and check that matches stay correct (no listing linked to a video about a different model).
- [x] Replicate's first runs: 10 pages, 250 seen, 14 collections matched, 132 new models, shown on 220 listings.
- [x] Originals (decision 76): 702 models traced; 374 community versions under 138 originals.
- [ ] Translate the new return-visit text (setup line, Your CleverFox panel, next steps, empty-result help) into `i18n.js` (decision 77).
- [ ] Return visits: after a week live, check GoatCounter page views for returning patterns. Consider adding an anonymous event for "Next: How to start" clicks, to see whether the next step helps (no personal data).
- [ ] YouTube reviews (decision 78): after a day of scans, check `discover.json` → `youtube.reviews` (how many listings have videos) and a few listings' panels for wrong matches (a video about a different product with the same name).
- [ ] Translate the clarity-pass text (verdicts, "Using it in", fact labels, Filters) into `i18n.js` (decision 79).
- [ ] Guides and the build's `pay_without_card` answer are still country-blind (fine for global guides). Revisit if a guide becomes per-country.
- [ ] Makers' feeds (decision 83): Microsoft AI's feed fails in CI ("fetch failed"); check it from a session that can reach news.microsoft.com, and drop it if it stays down. Anthropic and Meta AI were dropped (no feed; their YouTube channels cover them). Bluesky needs signing in, so it stays off.
- [ ] Research the App Store queue ("Popular AI apps not yet listed" on New this week) and the Hacker News launches: add real AI apps to `data/seed/` with sourced access facts.
- [ ] Add more makers' feeds (Cohere, xAI, Sarvam, G42 and regional labs) once their feed URLs are confirmed on their own sites. DeepSeek and Moonshot publish none (checked 14 December).
- [ ] Auto-research (decision 85): after the first runs, review the new listings' quotes (`research.quotes` in each record) for false matches, and promote good ones with the decision 67 review. Tune the word rules if needed.
- [ ] Optional AI step for auto-research: Claude reads the official pages and proposes facts with quotes, and the tool rejects any quote not on the page. Needs an Anthropic API key and a spending cap (an open decision).
- [ ] Health (decision 86): read the status page after a few days of history, and tune the drop and stale thresholds if they flag too much or too little.
- [ ] Publishers: the smarter matching (run 17 November) gives 49 publishers a country, up from 46. Review two: Hugging Face shows France while Wikidata describes it as an American company, and SYSTRAN shows South Korea (a French company owned by a Korean group). Wikidata has no country for Liquid AI, Nous Research, Poolside, ModelBest and Comfy Org, so they stay unknown.
- [ ] Recovered listings: after the next full refresh, check how many of the 92 came back and how many were marked removed at their source.
- [ ] Keep this table and WORKFLOW.md in step whenever a source is added or removed.

## Data to research

- [ ] **App and hosting launches spotted on X** ("New this week" → "Spotted on X"): research each at its official site and add it to `data/seed/` with sources.
- [ ] **App Store payment methods per country:** read Apple's page (support.apple.com/en-us/111741) directly and add an `app_store` table to `data/store-payments.json`. The search summaries contradicted each other (decision 64); support.apple.com was blocked on 14 December.
- [ ] **Price amounts:** 60 prices on 8 listings so far (Claude, Mistral Vibe, Hetzner, OVHcloud with INR, Nebius, Hugging Face, Alibaba Model Studio, DeepSeek with CNY), read on official pages on 15 November. Still missing: Gemini, ChatGPT, RunPod, Vast and most regional apps (their pages were blocked or price by script). Amounts seen only in search snippets are kept out.
- [ ] **Mobile money:** now 3 listings (adding Dala Studio in Ethiopia, and Servercore in Kenya), all candidates. Look for services that take M-Pesa, MTN MoMo or Airtel Money directly, for example through Paystack or Flutterwave checkouts.
- [ ] **More regional hosting:** Cassava AI, OneCloud (Morocco) and Servernah (Kenya) are on the watch list (14 December); check what the researcher makes of them. AWS and Oracle are still held back: add them only with all their GPU regions from AWS's "instance types by Region" page and Oracle's pages (Oracle may not publish per-region GPUs; then `unknown`). Not yet confirmed on their own sites: Chipverse (Cairo), UduTech / Africa GPU Hub (Lagos), Chassis (Nigeria).
- [ ] **App Store ids to check** (Jais Chat and Locally AI done 14 December):
  - PocketPal AI: seller Gooya UG isn't confirmed as the maker's company (check pocketpal.dev or the GitHub README for the store link);
  - Qwen Chat: id 6757738627 ("Qwen - Alibaba AI Assistant", seller Nth Power Global Tech Singapore, website qwen.com) presents itself as Alibaba's official app; confirm with a link from qwen.ai before adding;
  - Microsoft Copilot: the only "Microsoft Copilot" in the store is the work app (541164041); the consumer app's id needs copilot.com/download;
  - uLesson has no iOS app; Hailuo AI has none either (the "Hailuo AI" apps in the store are look-alikes from other sellers).
- [ ] **Facts not found on their source pages:** 19 on 14 December. ChatGPT's bank debit, Gemini's free use (worded "without an AI plan") and GPT-6.1 Sol's cards were confirmed by hand. The other 16 were on blocked sites: uLesson, Falcon Chat, Vira, Wrtn, Gebeya, Kimi, DeepSeek API (FAQ moved to static.deepseek.com), Cerebras, SiliconFlow (billing page gone), Z.ai, Vultr, Tencent, Lintasarta, Biznet, Cloud4U.
- [ ] **Unverified listings:** 14 of 96 after the two reviews of 16 November (decisions 67 and 69). What blocks each:
  - **Sites refuse automated visitors** (they stay unverified; don't get around it):
    - ChatGPT: help pages return 403, so Pix, UPI, Korean payments and local prices can't be confirmed;
    - HUMAIN Chat: 403;
    - Vultr: 403 on marketing pages, so its regions and some GPUs are unconfirmed;
    - K2 Think: MBZUAI's pages return 403;
    - Akamai: its locations page returns 403, so its US region is unconfirmed;
    - Tencent Yuanbao: a "change your browser" page.
  - **No readable page at all:** Karnak Chat, BelMasry.
  - **Facts not on the readable pages:**
    - Z.ai Chat: free status;
    - Kimi: free plan, and "chat";
    - Botnoi Voice: PromptPay and cards, since the FAQ answer isn't in the page text;
    - DeepSeek API: payment methods, for the same reason;
    - Hyperbolic: crypto, whose blog post returned HTTP 500.
  - **May be discontinued:** Kanana, now apparently part of KakaoTalk; decide whether to mark it withdrawn.

  Options: confirm these facts from another official page, mark facts unknown when official pages are clearly silent, or leave them unverified.
- [ ] **Listings that may have changed** (Locally AI updated and Jais Chat checked, 14 December):
  - Kanana: its notice page (mate.kanana.ai/notices, 15 September) reportedly ends the app on 15 October 2026; read it, then mark the listing withdrawn;
  - ERNIE Bot: Baidu's web products reportedly became 百度文心助手 (Wenxin Assistant) in June 2026; read wenxin.baidu.com, then rename;
  - Lintasarta's Deka GPU page moved to lintasarta.net/en/deka-gpu;
  - OpenRouter: Stripe agreed to buy it (August 2026); no closing notice found, so no change.
- [ ] **Country lists for apps:** many apps still show "unknown" outside the App Store check. Use official availability pages where they exist.
- [ ] **Publisher countries:** extend `data/publisher-map.json` beyond the first 59 organisations.

## Development

- [ ] **Ways to pay (decision 111):** Gebeya Dala Studio's wallets (M-Pesa, Telebirr, Airtel Money, MTN MoMo) have no stated countries, so they count everywhere: find which countries each one serves on Gebeya's pages (its docs reportedly only say methods "vary depending on your location"; if so, leave them). Tencent Cloud's WeChat Pay is "only for accounts contracted with Tencent Cloud International": find which residents that is, as was done for Alibaba. New seed records: state `countries` / `except_countries` for any method that isn't worldwide.
- [ ] **Music and Movies (decision 110):** check the first listings the new import tasks (text-to-audio, image-to-video) and App Store searches ("AI music", "AI movie") bring in, tighten the word rules if anything is mis-tagged, then add both to the picks' tasks and translate their labels.
- [ ] **NostrFace (decision 109):** look at the records skipped as "files differ from the original" (7 in the first scan) to see whether they're older revisions or real differences.
- [ ] **New app sources (decisions 108 and 112):** 26 junk apps were hidden and the filters tightened on 14 December; after the next scans, look over the newly published apps (now about 185) for more junk, and verify good ones (decision 67). Consider hiding other mainstream apps where AI is a side feature as they appear. Consider winget if a searchable list appears.
- [ ] **Host research (decision 102):** review the first researched hosts (and verify them, decision 67); MiniMax is hidden (its GB300 came from a blog benchmark) and blog pages no longer count; add MiniMax's API to the API providers once its pricing page is read. JD Cloud, stc and KT Cloud have `pages` now (check KT Cloud's work without JavaScript); Moro Hub has no GPU product page, only news. Grow `data/host-watch.json` with more North African providers (Egypt, Tunisia, Algeria) and Gulf telcos' GPU clouds once their official pages are confirmed.
- [ ] **Mirrors (decision 100):** OpenFace's datasets now reach listings through NostrFace's index, which carries them (decision 109, matched by Hugging Face page); OpenFace models not in CleverFox are now imported 25 a scan when their licence is open (decision 101).
- [ ] **Official torrents (decision 99):** add makers' own pages that publish magnets as they appear (check each is the maker's own; never an index). Consider Mistral's official direct downloads with md5 checksums (mistral-inference README) as "official direct download", and spotting magnets in makers' official X posts once X credits are back.

- [ ] **From the 30 November critique (waiting for the owner's go-ahead):**
  - shorter cards: merge the power and "stands out" lines into one line of at most 2 facts (the country bar, friendly names, one main button and shared facts said once were built in decision 113);
  - Apps as the default tab when the question is "on my phone" or "the web";
  - hide uncensored models unless their choice is on, like community versions;
  - one primary button in the Find pane (fold Compare and Share; cards already have one, decision 113);
  - translate the text added since decision 92 (chips, call-outs, power and "stands out" lines, Today, setup, bands, and decision 113's country bar, "In short", jargon tips, notes, marks and jump bar) in `i18n.js`;
  - admin page (decision 114): make it admin-only once the custom domain is set, with the status page;
  - fill size and task from model cards' config for the 590 models without a size and 69 without a task; a quality bar for task-less, little-downloaded uploads;
  - slim `models.json` (1.76 MB raw) and `apps.json`; a tap-friendly ⓘ for call-outs on phones;
  - Pirate Face: about 70 of its archives now reach CleverFox checked, through NostrFace's index (decision 109). For the rest, ask its owners whether CleverFox may read `/api` (file lists and checksums); then check its copies like OpenFace's and show them as verified mirrors (decision 105);
  - trends from the weekly snapshots (decision 104): "grew fastest this month", read in the pipeline (DuckDB or plain Node), once a few weeks exist;
  - Your computer: suggest it from the browser where it can be read (system from the user agent; graphics card name via WebGL is often hidden, so ask, don't guess); a "how do I find my graphics card memory?" help line per system.

- [ ] **YouTube channels:** Mistral and Moonshot (Kimi) added 14 December. Add Qwen, DeepSeek, Sarvam, G42, MBZUAI, Cohere, Stability AI, Black Forest Labs and Zhipu once their handles are linked from their own websites (none of their Hugging Face or GitHub pages link one).

- [x] **Check the first llm-releases.com read:** robots.txt allows it; its release pages give 84 Hugging Face models (decision 71).

- [ ] **Tone test set:** label about 200 real posts by hand, measure the praise and criticism rules, and only then consider putting praise back into the ordering.
- [ ] **Translation review first:** native speakers review the interface translations before more text or languages are added.

- [x] **Checks before deploy:** phone widths and axe contrast in light and dark (`tools/ui-check.cjs`) stop the deploy (decision 66).
- [x] **Freshness:** the footer shows when each source last refreshed, with ⚠️ when stale (decision 66).
- [x] **Click-to-load X embeds** (decision 66).
- [ ] **Public feedback from X:**
  - turn credible posts about access and payment into `web_reported` claims, shown separately and never overriding official facts;
  - add `reported` and `dont_touch` warnings from public scam reports, with thresholds still to decide (spec section 19).
- [ ] **A labeled test set for tone:** check the positive / critical / general word rules against hand-labelled posts before relying on them more.
- [ ] **More sources that link out:** Kaggle and API providers' own model lists (ModelScope and GitHub releases are done).
- [ ] **Translate more:** listing details, reasons and filters are English only.
- [ ] **Google Play availability per country:** there's no public API. Revisit if one appears.
- [ ] **Re-check JavaScript-only pages:** some source pages render only with JavaScript and can't be fingerprinted or fact-checked. Consider a headless browser for those few.
- [ ] **LMArena ranks:** show them once the leaderboard dataset's license is confirmed (link only for now).
- [ ] **Guides:** add more as the "no results" events in GoatCounter show what people look for.
- [ ] **Snapshots:** save a dated copy in `data/snapshots/` when asked.
