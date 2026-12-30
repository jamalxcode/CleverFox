# Lessons learned

What building CleverFox taught us, so the same mistakes aren't made twice. Newest themes first within each section. Add a lesson when something surprised us, broke, or took more than one try.

## Data and sources

- **Rewriting an import from today's top lists silently drops yesterday's listings.** 92 vanished in 3 days, including IndicTrans2. Imports now merge with what they had, re-check what fell out, and mark it, never delete it (decision 86).
- **Judge engagement when it has had time to build.** X posts judged a few hours old rarely had 25 likes. A re-check a day later costs a single lookup.

- **A source's published format isn't proof it works.** YouTube's channel RSS feeds answered 404 for 7 of 8 official channels, so uploads are read through the Data API instead (decision 71). Before relying on a feed, check what it returns from the machine that will run it.
- **Check the identity of a new source against everything already listed, hand-entered records included.** A local Replicate test created a second Qwen3.8-27B listing because only imported records were checked, not the seed. Matching now includes seed records (decision 75).
- **Hugging Face mixes 2- and 3-letter language codes and tags hundreds of languages.** Showing raw codes gave a dropdown full of "atj", "av" and Aymara three times. Group codes by their name and drop codes no browser can name (decision 74).
- **Uploader metadata is the best trail to an original, but it's only as good as the uploader.** `base_model` chains reach the original for most derived models. They stop at deleted or private pages, so say so instead of guessing (decision 76).
- **A site's home page may link only to itself.** llm-releases.com's home page gave 0 outside links. The useful links were on its own release pages, so follow those (robots.txt respected, decision 71).
- **Search snippets contradict each other.** Apple's App Store payment methods per country came out different in each summary. Read the official page itself or leave the fact unknown (decision 64).
- **Bulk imports favour the popular.** Gap rules (per language, regional, no-card) are needed to list obscure and regional models at all (decision 43).
- **Free quotas shape the design.** A YouTube search costs 100 of 10,000 daily units, so per-listing searches rotate a few listings per scan (decision 78). X reads are budgeted per day, and visitors never trigger reads (decision 55).

## Pipeline and deploys

- **One bad outside record shouldn't stop everything.** Imported records that fail validation are now quarantined and reported. Only hand-researched records stop the run.
- **Count every source every run.** Without a history, a source that quietly returns nothing looks like a quiet day. The health report compares each count with its recent median.

- **Test a new source where it will really run.** OpenRouter, Hacker News and the App Store were blocked in the building session. The first GitHub run showed they worked, and also that OpenRouter lists "(batch)" variants and its own routers as models, and that API-only records need an access block to pass validation. The validation stopped that run before anything was saved or deployed.
- **A source that fails every request must fail, not report "0 found".** Otherwise an outage replaces good data with an empty list. Each source now throws when all its requests fail, so the last data is kept.

- **GitHub's schedules run late or not at all.** An outside timer (cron-job.org) starts the workflow, with GitHub's schedule only as a backup (decision 65).
- **Re-running only the failed deploy job doesn't help when the build's upload is missing.** The "github-pages" artifact wasn't found once. Re-running the whole run fixed it.
- **Long fetch jobs need hard stops, not hopes.** The page-fetching workflow hit its 50-minute limit twice. Per-page time limits, a stop for starting new pages and a save-and-exit timer made it finish every time (decision 67).
- **Ignore rules can hide hand-kept files.** `.gitignore` silently dropped `corrections.json` and `app-stores.json`. Hand-kept data files are listed as exceptions, and ignored files are checked (decision 63).
- **Keep the last good data.** Every importer keeps the previous file when a source fails or shrinks by more than 20%, and freshness warnings show what didn't refresh. A successful run never implies every source refreshed.
- **A slimmer list file can drop facts the page needs.** The first slim app list lost the access data that badges and picks used. Now apps and hosts keep their whole record, and a test reads slim records back as the browser does (decision 66).
- **New public files must be added to the deploy list.** The workflow publishes only listed files (`you.js` and `feeds/` had to be added), because `data/seed/` holds research notes and must never be published.

## Interface

- **A payment method isn't global just because it's listed.** ChatGPT's list (Pix · Brazil, UPI · India, Kakao Pay · South Korea) made the page tell someone in Kenya they could pay without a card. Country words in notes now decide where a method counts (decision 79). Read notes as data, not decoration.
- **A component's display rule can beat the `hidden` attribute.** The folded filters showed anyway because `.filters { display: flex }` won. `[hidden] { display: none !important; }` now guarantees it.
- **Never cut text mid-word to make it fit.** The sign-up line was cut at 80 characters ("…Apple; loggin"). Show the full text in a place with room.
- **Equal weight hides the answer.** Nine buttons before the facts, eight badges per card and three repeats of the same hint made correct facts hard to read. Verdicts first, details folded.

- **Old browser settings outlive a redesign.** After the Matrix look shipped, the owner still saw the light design because an old `theme=light` was stored. The new look uses its own key (`look`) and ignores the old one (decision 72).
- **CSS specificity bites in dark mode.** A quiet outline button inherited dark text from a more specific dark-mode rule and failed contrast. The page check caught it before deploy. Make the rule specific enough, and let the automated contrast check run on every change.
- **The page check must see the states people actually see.** A returning visitor's panel isn't on a fresh page, so the check now loads sample saved data and opens the panel.
- **Observers can loop.** A MutationObserver that re-labelled compare buttons triggered itself and froze the page. Change only what differs.
- **One primary action needs enforcing.** Two bright buttons appeared after picks ("Show my picks" and "How to start"). The first now turns quiet once picks are shown (decision 77).

## Working practice

- **A pipe can hide a failed test.** `node test.mjs | tail -1 && git commit` committed after a failing test, because the pipeline's exit status was `tail`'s. GitHub's test step caught it and stopped the deploy. Use `set -o pipefail` (or don't pipe) before chaining on test results.

- **Never get around a site that refuses bots.** A headless fetch that pretended to be Chrome was rightly refused. The fetcher now identifies itself as CleverFox, respects robots.txt, and leaves 401, 403 and 429 responses alone (decision 69).
- **When the session's network blocks a host, use an official mirror of the facts.** replicate.com was unreachable here. Replicate's official JavaScript client on npm documented the API shape, and the first real run is listed in the TODO to check.
- **Reviews must quote the page.** Verification is applied only when every quoted fact is found on the fetched official page. Otherwise the listing stays unverified (decision 67).
- **Reports from people were dropped for public posts** (decision 42, superseding 28 and 39–41). Collecting screenshots and personal details wasn't worth the risk for a public directory.
- **Docs go in the same commit as the change.** BUSINESS-RULES, DECISIONS and CONVERSATIONS stay in step with the code. A later "update the docs" session should find little missing.
- **Keep private details out of outside requests.** The commit email must never appear in anything sent to an outside service. Run edits and commits as separate commands.

## X stopped answering and nothing said why (19 November)
The X step threw on a 401/403 and the run went on with the last saved results, which is right, but it saved nothing about the failure. The status page could only say "not refreshed for 14 h". Now `tools/x.mjs` keeps X's own reason (`last_error`, never the token) and the status page turns it into "Fix X access" with what to do. Lesson: when a source fails but the run carries on, save the reason where the status page can read it.

## New sources need the publisher mapping too (19 November)
Replicate's first run added 139 listings with raw account names ("google", "kwaivgi") and no country, because only Hugging Face accounts went through the publisher mapping. Lesson: every new source that creates listings goes through `applyPublisher`, and quick scans re-apply it to saved listings.

## Generic descriptions hide what's useful (30 November)
Dozens of cards said the same thing ("Turns speech into text", "Translates text", "Chats and writes") because descriptions came from the task alone. The facts that tell them apart were already in the data: languages, the language pair in a translation model's name, download rank within its task, format words in the name (Core ML, GGUF, faster-whisper), the model card's base model, size and independent scores. Lesson: describe a listing by what distinguishes it from its neighbours, and only from stated facts; self-reported scores without a named test set stay out of comparisons.

## Counts and results must share one test (30 November)
The Spotlight search shows a live count on every choice. Writing the count logic separately from the list filter would let them drift, so each choice has one test (`PRED` in `app.js`) used by both. Lesson: when a UI shows "N results" before you act, compute it with the very function that produces the results.

## The Pages "artifact not found" hiccup came back (30 November)
A deploy failed again with "No artifacts named github-pages were found" right after a successful upload. Re-running the whole run (not the failed job) fixed it, as before (`gh api -X POST repos/jamalxcode/CleverFox/actions/runs/<id>/rerun`).

## A source wired only to decorate misses its best part (12 December)
OpenFace's mirror step was built to attach mirrors to models already listed, so its 279 models CleverFox didn't have were ignored until the owner asked why. Lesson: when a new source arrives, ask both "what does it add to existing listings?" and "what can it add to the catalog?", and wire it into the importer's queue as well.

## Third-party copies can be made safe by checking them against the original (12 December)
Decision 99 kept third-party torrents out for safety and licences. OpenFace publishes each file's SHA-256 and the exact Hugging Face revision, and Hugging Face publishes its own SHA-256 for large files, so a copy can be proved identical to the maker's. Lesson: before turning a source away as untrusted, check whether it can be verified against a trusted original; keep the licence and gating rules regardless.

## Reaching a new site needs the environment's allowlist, not workarounds (12 December)
x.com, X's embed service, news sites and openface.co were all unreachable or blocked from the session. Adding openface.co to the environment's allowed hosts (owner approved) fixed it in seconds. Lesson: for a site the work needs, propose the allowlist change; for X, the API with credit is the reliable route.

## A capped queue with a "try again later" rule can stall (12 December)
OpenFace candidates were capped at the 100 most-seeded. Models the import turned away waited 30 days but stayed in that top 100, so after a day every slot was spent and the ~180 others never got a turn. Lesson: with retry-later rules, filter out the waiting items before taking the next batch, or don't cap the candidate list.

## "Same site" is too loose across kinds of listing (12 December)
Host research skipped SiliconFlow and Baidu AI Cloud because their company domains matched apps already listed (Baidu's ERNIE Bot). A company's cloud and its chat app share a domain but aren't the same listing. Lesson: compare like with like (hosts with hosts by domain), and apps only by exact host name. Also: many Chinese clouds build pages with JavaScript, so plain page reading finds nothing; they need their docs or pricing pages in the watch list instead of the home page.

## Hover call-outs need more than one way to close (12 December)
A call-out for the Models tab stayed on screen after the owner moved on: it closed only when the pointer moved onto something without a call-out, so a quick move, leaving the window or a redraw after a click left it stuck. Now it also closes on leaving its choice, leaving the window, any press, the tab going to the background, and a half-second check that its choice is still there and still pointed at. Lesson: anything that opens on hover needs every exit path, plus a safety net.

## A small helper inside a filter can slow the whole page (12 December)
The page took about 7 s to show cards and seconds per tap. A profile showed 6.5 s in the language test: for each language chip and each of 1,756 models it rebuilt the listing's languages and asked the browser for every language's name. Keeping each listing's languages and each name once made first cards 0.3 s and taps 20–30 ms. Lesson: anything a filter or count calls per listing must be cheap or kept; profile before guessing.

## Read each site's robots.txt before planning a source (13 December)
The owner asked for three sources at once, and robots.txt set a different depth for each: ModelScope invites programs to its public API (a full source); Pirate Face allows its pages but closes the `/api` holding the magnets and checksums (a labelled link, no magnets, no claim of checking); hf-mirror.com forbids everything (linked, never read). Also, a site can answer with an empty page shell when it's limiting: Pirate Face did after 150 quick reads. Lesson: check robots.txt first and fit the source to it; read slowly, and treat an empty page as "busy", not as "nothing there".

## Check that the workflow file still parses before pushing (13 December)
A colon followed by a space inside an unquoted `run:` line ("...not installed: the China register...") made the YAML invalid. GitHub rejected the whole workflow, so two pushes and the 11:41 scan didn't run. Run `python3 -c "import yaml; yaml.safe_load(open('.github/workflows/pages.yml'))"` after editing a workflow.

## A stuck queue can look like a slow one (13 December)
The app queue seemed to hold 195 apps waiting for research. In fact 197 Product Hunt launches had already been tried and failed, all for one reason: the API gives each website as a Product Hunt redirect that its robots.txt closes. Count why items were skipped before raising a rate (decision 108).

## Chinese companies have English names in the App Store (13 December)
Matching China's AI register to App Store apps by company name found nothing: Apple shows "Beijing Knowledge Atlas Technology" where the register says 北京智谱华章科技有限公司. Matching on the exact service name, and refusing apps sold by a person, worked (decision 108).

## Read the skipped page before changing the rules (13 December)
Five providers still skipped after pointing at their product pages. Reading the pages showed five different reasons: no GPU model named, prices on another page, a moved site, and "per MTok" instead of "per million tokens". Each fix was small once the page was read; guessing would have widened the rules for every site (decision 107).

## Big companies hide their AI hosting below the home page (13 December)
Host research read each regional provider's home page and found no GPUs on 13 of them, though most do rent GPUs. A telecom's home page is about phone plans, and its AI cloud sits three clicks down under "business". Point the watch list at the product page itself (`pages`), and check why something was skipped before deciding the rules are wrong (decision 106).

## A new torrent index was mostly an old one
NostrFace looked like a second archive, but 401 of the 406 OpenFace torrents CleverFox had checked were the same info hashes there. Lesson: compare a new source's identifiers with what's already held before building on it; reuse the earlier checks (keyed by info hash and revision) and show the overlap as "also indexed", so the new code does new work only on what's really new (here: datasets and Pirate Face's archives).

## A category word from an app's store text isn't what the app does
The first Music rule used the apps' "music" category, which comes from any mention of music or songs in the App Store description, so Replika and Heyyyy (companion chat apps) and a voice assistant that "plays music" were tagged as music AI. Lesson: for a capability, require the app to say it does the thing (a verb like make, create, compose near the word) or to name it, and look at every match before publishing a new choice.

## A country in a note isn't always the payer's country
Payment notes named countries for many reasons: the billing company ("Singapore entity"), a quoted price ("US$19.99 in the US stores"), a currency ("SEPA … EUR accounts"). Reading every country name as "only for payers there" hid Alibaba's crypto from Kuwait, while the Paying choice, which ignored the country, still showed it, so the page contradicted itself. Lesson: state where a fact applies as data (`countries`, `except_countries`), keep notes as words, and make every place that answers the same question (choices, counts, verdicts, lists) call the same function.

## "Listed" means it reached the published catalog
The new app sources were reported as listed after their research files filled up, but the build quarantined 61 of their records (shared Hugging Face, GitHub and F-Droid domains, App Store apps without a website, the slug "x" for Chinese names). The quarantine worked as designed and said so in the log; nobody read that line. Lesson: after adding a source, count its records in the published catalog (and read the quarantine line), not in the source's own output, before saying it's live.

## A GPU named on a blog page isn't a GPU for rent
MiniMax became a "GPU host" because its blog compared its model, run on other chips, with a rival's model on NVIDIA GB300. Lesson: facts about what a company sells come from its product and pricing pages; stories and benchmark charts name other people's hardware.

## Commit as each part is done, not at the end
The friendlier page (decision 113) and the admin page (decision 114) were finished and checked, then lost: the cloud session moved to a new container before anything was committed, and uncommitted files don't move with it. Both had to be rebuilt. Lesson: in a cloud session, commit and push each finished part (code first, docs after) instead of saving one commit for the end.

## A green run can hide a stuck record
Fourteen apps sat in quarantine for weeks while every run passed: the status page counted them ("14 records left out"), but a steady count looked like noise. Hand corrections couldn't help, because they ran after the check that quarantined them. Lesson: a quarantine count that never changes is a backlog, not a blip; read its reasons, and apply corrections before the checks they are meant to settle.

## "Last checked" must mean "last succeeded"
An outside review (decision 116) found several places where a failed attempt refreshed a date or replaced good data: re-checks dated facts by the latest try, rejected provider feeds got today's date, a 503 dropped a host, a failed restore could let a run overwrite the data branch, and a failed download was cached as an empty list. Keep the last success and the latest attempt as separate fields, and treat every failure as "keep what we had, flag it".

## A label is only as good as the gate in front of it
The second review (decision 117) found "verified" could be granted with no pages and no quotes, and never removed on a downgrade. Labels that carry trust need a gate that checks evidence at the moment they're set, and a path that takes them away.

## Same host is not same site
Auto-research followed "Pricing" links on the same host name, so every GitHub-hosted app read github.com/pricing as its own. On shared hosts, a page belongs to a listing only under its own project path (`siteKey`).

## A Hugging Face organisation isn't a maker
Seeding the maker watch list (decision 121) from the organisations with the most listings brought in uncensoring and role-play re-uploaders (OBLITERATUS, ReadyArt and others are organisations too), and a first live run turned up 151 "launches" in two weeks, many of them experiments. What fixed it: people's accounts left out by Hugging Face's own organisation page, known re-uploaders removed by hand, derived names ("abliterated", "unbound", merges, LoRAs) skipped, and a like bar for everyone but the core makers. The same goes for model names on documentation pages: anchors and file names ("kimi-k3-quickstart", "…-system-card") look like models, so names come from the visible text only, with page words filtered.

## Wider fonts on the deploy machine (24 Dec 2026)
The page check passed here but failed on GitHub's runner: 9 px of sideways scrolling at 320 px, from the one-line pick rows (decision 123). The runner's fonts are slightly wider, and a row whose name keeps a minimum width and whose chips can't shrink pushed its "›" past the edge. Rows of fixed parts need one part that can shrink (and clip); to test, add `letter-spacing: .05em` to everything and look for elements past the edge that no scroller clips.

## The page check failed on the scan, not on the push (24 Dec 2026)
The 10:28 PM Kuwait scan failed its page check (12 px of sideways scrolling at 320 px) although the push before it passed: the scan's newer data made a card's meta row ("61M parameters · 15.6M ⬇ · +3 community versions") longer, and `.cmeta` never wrapped. Because saving the data comes after the page check, the scan's imports were lost too. Fixes: card meta may wrap on phones, and `tools/ui-check.cjs` now names the elements past the edge, since the runner's data and fonts can't be reproduced here. Test with wide letter-spacing (0.14em) across `/`, `#app`, `#host` and `#dataset`.

## The More menu opened far below its button in Safari (25 Dec 2026)
`.more-pop` was `position: fixed` with no top or left (so the scrolling top-bar row couldn't clip it). Browsers then use its "static position", and Safari kept it where the button was before the page scrolled. It also sat under the sticky search row, which shares z-index 30 and comes later in the page. Fixed: the menu is placed under its button by script on open, scroll and resize, and the top bar is z-index 35. A fixed-position popup always needs explicit coordinates.

## The App Store speaks the storefront's language (25 Dec 2026)
Reading in-app purchases from Apple's listing pages first failed for 35 of 80 apps: pages from the China and other storefronts came in Chinese ("信息" for Information), the China storefront has no Seller line at all (it names the developer at the top), and Apple's `formattedPrice` is localized ("免费", not "Free"). Fixed by asking for English (`?l=en-GB`), accepting the developer line, and using the numeric `price` from the lookup instead of the formatted text. Apple also writes "In‑App Purchases" with a non-breaking hyphen (U+2011) under the app's name, so text is normalized before matching.

## Blender from a script (decision 129)
- Joining parts keeps the active object's scale: apply transforms before reading vertex positions, or painted colours land in the wrong places.
- Fur from geometry nodes on a mesh object comes out as plain curves that Cycles doesn't draw; put the node tree on a hair curves object that reads the body with Object Info.
- The "AgX" view turned saturated orange salmon; Filmic kept the fox's colour. Ubuntu's Blender has no denoiser, so renders need more samples.

## Fingerprint the facts, not the wording (decision 131)
- A review stored with a hash of a whole record block goes stale whenever an automatic refresh rewords a quote; 41 verified listings quietly fell back to candidate within a week. Hash only the facts the review confirmed.
- Anything that can fall out of "verified" must also fall back into the review queue, or it stays unreviewed for good.
- A test that compares against "this week" needs dates relative to now.

