# Design ideas

Ideas for CleverFox: what's been built, what's planned, what's still open, and what was considered and turned down (with why). Settled choices are numbered in [DECISIONS.md](DECISIONS.md), tasks are in [TODO.md](TODO.md), and open product questions are in the [spec](SPECIFICATION.md) section 19. When an idea is decided, record the decision there and update its status here.

## The idea in one line

A catalog of AI you can actually use where you live. Every model, app and host comes with the answers people outside the US need: does it work in my country, can I pay without a card, is it free, does it run on my device, does it speak my language.

## Built

- **LM Studio as a source** (130): new models from LM Studio's catalog (originals traced through Hugging Face, 25 a scan), and "Open in LM Studio" with `lms get` and its minimum memory on the listings it offers (63 after the first scan).
- **The mascot in 3D** (129): the fox rebuilt in Blender with real fur and glossy sunglasses, used for the banner, logo, icons and link preview.
- **An even Find card** (128): the My country column runs the full height beside the picks behind a thin divider, its heading level with "Find what to use", the data budget at the bottom level with the picks, no tinted box inside the card.
- **More apps verified** (127): facts confirmed by rules from official data (App Store price and in-app purchases, Google Play, F-Droid licences, repository licences, free ZeroGPU Spaces), per-fact ✔ checks on every listing, a review brief, more pages read per listing (paths, links, sitemaps, help centres, payment logos, retries, archived copies of pages that failed), review order by reach, likely junk set aside, daily page fetches, "Is this your app?" for makers and a "Needs a URL" list for the owner.
- **A tighter banner** (126): fox at 104 px, the headline on one line, a smaller tagline and three quick links on the right (Free to start, Pay without a card, Runs on your computer); 211 px down to 111 px.
- **Search-engine friendly, the address in the header** (125): JSON-LD from stated facts (Dataset, SoftwareApplication, Service, CreativeWork, breadcrumbs), canonical links, full preview tags, a dated sitemap, cleverfox.sala.company under the name on every page, GoatCounter on all generated pages.
- **The custom domain** (124): cleverfox.sala.company with a `CNAME` file; the status page owner-only like the admin page.

- **After the owner's mockup** (123): country and language pickers in the top bar, navigation by intent (Find AI · Free AI · My country · Browse · Saved), the question as labelled fields, payment chips, three picks side by side with a checklist, a limit line and two actions, a "My <country>" panel with ways to pay and Google Play carrier billing operators, a data budget with "Check a download", a one-line Browse heading with type tabs and All filters beside the search, App Store icons for apps, a warm accent and a fox hero. Not built from the 20 suggestions (not chosen): 3, 10, 11, 15 (beyond Check a download), 17 and 20.
- **A compact Find pane** (122): the question on one line with live picks, presets in one row, setup on one line, the top pick as a compact card and the others as one-line rows, Next · ⚖️ · 🔗 on one row, ⓘ for how picks are ordered, slim fox tips one at a time, Your CleverFox folded with New · Saved · Recent tabs and icon buttons, the question pinned on wide screens. Owner's 20 suggestions, all built.
- **Compact cards** (120): maker beside the name, source id only when it differs, signals as icons, one line of what it does and how capable, a short "sets it apart" line, the memory bar inside the fit chip, sizes and downloads on the chip row, buttons in the header, two or three columns, cards sized to content, List as the expandable one-line view, and a one-time tip suggesting List. Owner's 20 suggestions, all built (no separate Compact view: List is it).
- **Free launch sources; X only to confirm** (121): API providers' model pages, ~280 makers' Hugging Face organisations, changelogs and docs sitemaps, Bluesky accounts, Techmeme, Google News (if its robots.txt allows) and Chinese labs' GitHub find launches for free; X looks each up once on the maker's account and reads reactions only for the week's new listings; X pauses plainly when its budget or credits run out.
- **A compact search area** (119): type switch in the search box, family buttons with popovers (bottom sheets on phones), a Popular row, one result line with Copy link, worded search ("free coding model in arabic" → choices), rotating examples, a language finder, All filters sheet, sticky search with Filters (n). Owner's 20 suggestions, all built.
- **Music and Movies choices** (110): 🎵 Music and 🎞️ Movies in "What do you need?" for apps and models, from each listing's own words; the import reads music-making (text-to-audio) and image-to-video models, and the App Store is searched for "AI music" and "AI movie".
- **NostrFace** (109): a second checked source of community torrents, the first for datasets, shown as "also indexed" where OpenFace has the same torrent; its open models and datasets CleverFox lacks are imported.
- **More AI apps** (108): auto-research 25 a scan and nine new places apps are found (App Store charts in 20 countries, China's official register of generative AI services, makers' own apps, same developer, Hugging Face Spaces, Homebrew, F-Droid, Wikidata, awesome lists).
- **Regional hosting from product pages** (106): the host watch list names each provider's GPU or AI pricing pages, so clouds and telecoms that hide AI hosting below their home page get listed (Baidu, UCloud, Sakura, NAVER, Zhipu in the first scan); and providers that say in their own words that they rent GPUs are listed with the GPU models "unknown" (107: Huawei Cloud, Singtel, Ooredoo).
- **Other places to download** (105): ModelScope as a full source (downloads on listings, new Chinese models first), a labelled Pirate Face link, and a "From mainland China" fold with ModelScope's China site and hf-mirror.com.
- **Weekly data snapshots** (104): a GitHub release a week with the catalog and imports, for trends later.
- **Advisor, not just a list** (decision 62): "Find what to use" picks with reasons, how to start (commands and app buttons), use it online (providers with prices), compare, guides and a glossary.
- **Answers people ask** (45, 47, 49, 50, 52): good for, runs locally, platforms, hardware estimates, free, pay without a card, independent benchmarks, barriers, uncensored variants.
- **Fit for you** (54, 103): Your computer (system, memory, graphics card and its memory), country and language pickers that sort and highlight what suits you; cards say whether a model runs fast on your graphics card or slower from memory.
- **Trust signals** (60, 64, 66, 67): verified versus not yet verified, a daily re-check of access pages, an App Store check, Google Play payments per country, and a freshness line.
- **Discovery** (55, 65, 68, 70, 71, 75, 83, 121): X 3 times a day (since 121, only to confirm), Hugging Face new releases, llm-releases.com, GitHub new projects and releases, YouTube, Replicate (waiting on its token). With no sign-up: OpenRouter's new models, AI makers' news feeds, Hugging Face Daily Papers, Hacker News launches, Bluesky (makers' and researchers' accounts since 121), App Store searches in 20 countries (a research queue), and Ollama's newest in quick scans.
- **Pipeline safety and health** (86): listings never dropped, bad imported records quarantined, a status page, the X re-check, makers' news on listings, community versions grouped.
- **A sleeker, calmer page** (93): one typeface, fewer emojis, a More menu, one toolbar row, one Today line, no repeated facts, picks as tabs, shadows instead of borders.
- **Denser cards, List view and daily extras** (92): short verdict chips, maker monograms, signals, Cards/List, a folded setup line, Today's pick, newest arrivals, a memory slider (replaced by Your computer, 103), keyboard shortcuts and fox reactions.
- **"Needs you" on the status page** (90): what's waiting on the owner, with what to do. To become an admin-only page with the custom domain.
- **Two panes and a top bar** (89): Find on the left, Browse on the right on wide screens, and a bar to every section.
- **Layout pass** (88): compact picks, clear card actions, sticky bar and sort, presets, Surprise me, the fox's tips.
- **Two titled sections** (87): "Find what to use" and "Browse the catalog".
- **Auto-research of new apps** (85): rules-only facts with quotes from the App Store and the app's own pages, so queued apps become "not yet verified" listings.
- **Three looks** (80–82): Dark, In between (brighter slate, colour-blind-safe colours) and Light, as buttons in the header.
- **What people say and show** (56, 73, 78): the X panel, YouTube videos and reviews, all loaded only when asked.
- **Where it came from** (76): derived models traced to their original through `base_model`.
- **Return visits** (77): setup line, remembered picks, one next step, saved and recently viewed, new for you, similar listings, help for empty results, calendar reminder and a feed per task.
- **Answers at a glance** (79): verdict strip, plain descriptions, one question bar, picks first, folded filters, "Using it in [country]", labelled facts, and country-aware ways to pay.
- **Friendlier, same depth** (113): country bar, "In short" answer, friendly names, jargon tips, calm notes, confidence marks, one main button, jump bar, sources by name, shared facts said once.
- **Admin page** (114): sources and a day-by-day activity timeline, unlisted.
- **A look with character** (72): the Matrix terminal look, readable first, with a light paper look.

## Planned (in TODO)

- **Music and Movies in the picks:** add them to the picks' tasks ("I want to make music / make films") once there are enough listings to pick from, and translate their labels.
- **Public feedback from X as `web_reported` claims:** credible posts about access and payment, shown separately and never overriding official facts. Plus `reported` and `dont_touch` warnings from public scam reports, once thresholds are set.
- **Tone test set:** about 200 hand-labelled posts, to measure the praise and criticism word rules before praise counts in picks.
- **App Store payment methods per country,** read from Apple's own page.
- **More regional coverage:** mobile-money services (Paystack and Flutterwave checkouts), GPU hosts in Nigeria, Kenya, Egypt, Morocco and South Africa, and regional AI makers' YouTube channels.
- **More sources:** Kaggle (free key), more makers' news feeds (DeepSeek, Cohere, xAI, Sarvam, G42, regional labs), and other API providers' public model lists.
- **Work through the research queues** on New this week: popular App Store apps and Hacker News launches.
- **Translations:** review the 6 interface languages with native speakers, then translate the return-visit text, listing details, reasons and filters.
- **Prices:** more amounts from official pages (Gemini, ChatGPT, RunPod, Vast, regional apps), as dated observations.
- **Guides driven by gaps:** new guides where GoatCounter's "no results" events show people looking and finding nothing.
- **Custom domain:** `cleverfox.sala.company` once DNS is set (update `SITE`, `og.jpg` URL, add `CNAME`).

## Open ideas (not decided)

- **Fill the My country column before a country is chosen** (from the 26 Dec suggestions): a greyed preview of ways to pay (🪙 No card · 📱 Mobile money · 🛒 Carrier billing) so the space looks intended.
- **My country as a fourth card in the picks row,** the question area spanning the whole width.
- **My country as a slim strip above the picks** ("🌍 Choose your country · I'm in Kuwait · Somewhere else… · Data budget"), giving the picks the full width.

- **LMArena ranks** beside independent benchmarks, once the leaderboard data's license is confirmed.
- **A headless browser for re-checking** the few JavaScript-only source pages (honest user agent, refusals respected).
- **More reading sources than X:** Reddit (its API terms need permission), forums and app-store reviews. Each needs its permitted use checked.
- **AI for extraction or classification:** none is used now. Only with a labelled test set and a spending cap.
- **An anonymous "Next step" event** to see whether "How to start" helps people, with nothing personal.
- **Per-country guides** ("Pay without a card in Kenya"), now that ways to pay are country-aware. One page per country, not per filter combination.
- **Verdicts in the 6 interface languages,** after the native-speaker review.
- **YouTube thumbnails** in the panel, only if they can load on request like the videos.
- **A general guide to crypto-funded virtual cards:** undecided. It must never become a guide to getting around country restrictions.
- **Price comparisons across equivalent configurations,** never "cheapest" without matching setups (phase 3).
- **Hardware fit for phones** beyond the offline apps list: phone memory and model sizes.

## Considered and turned down

- **Bluesky's Jetstream with a keyword filter** (121): the filter runs on our side, so a day's replay means downloading every post on the network (millions a day). The makers' and researchers' accounts are read through their author feeds instead.
- **Reading WeChat and Weibo for Chinese launches** (121): closed to programs; the labs' Hugging Face, ModelScope and GitHub accounts carry the same launches.
- **Polling X for anything new** (121): the broad searches used most of the credits; X now only confirms launches found elsewhere.

- **Task chips in a single scrolling row, and a strict 3-size type scale** (93): offered in the sleek pass; not chosen this time. (Since 119 the family buttons and Popular row are single sideways rows on phones.)

- **Reports from people through a form** (decisions 39–41, superseded by 42): screenshots and personal details are too risky for a public directory. Public posts are read instead.
- **Push notifications and accounts** (77): they need a server, accounts and a subscription store, which a static directory doesn't have. A calendar reminder and RSS give the same help under the visitor's control.
- **Badges, points and streaks** (77): they reward time spent, not usefulness.
- **Endless scrolling and autoplay** (77): they remove clear stopping points.
- **One page per filter combination:** it bloats the site and search indexes. Detail pages and compact indexes only.
- **A per-listing YouTube search every day** (78): far over the free quota. Rotating 15 listings per scan instead.
- **Pretending to be a normal browser to read blocked sites** (69): refused on principle. Those listings stay unverified.
- **A universal "best model" score:** popularity, benchmarks, availability and fit stay separate, and picks show their reasons.
- **Using the browser's light/dark preference to pick the look** (72): the Matrix look is the brand. Light mode is one tap away.
- **Including Flattery in CleverFox** (38): Flattery is a reference for patterns only, never part of the project.
