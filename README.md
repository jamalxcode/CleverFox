# 🦊 CleverFox

![CleverFox mascot: a smiling fox in sunglasses](img/fox.webp)

> **AI you can actually use, wherever you live.**
> **Live:** https://cleverfox.sala.company/

Most AI directories assume you live in San Francisco, own a Visa card and a big graphics card, and speak English. CleverFox doesn't.

Tell the fox what you want to do, what you're using, and where you are. It sniffs through about **5,100 AI models, datasets, apps and hosting providers** (about 3,400 models, 840 datasets, 760 apps and 110 hosts) and tells you what works for *you*:

- 🌍 Is it available in my country?
- 💳 Can I pay without a Visa or Mastercard? (mobile money, UPI, Pix, crypto, app stores, phone bill…)
- 🆓 Is it free, or free enough?
- 💻 Will it run on my laptop or phone, offline?
- 🗣️ Does it speak my language?

No sign-up. No tracking of you. Just answers, each with the source it came from.

---

## 🎯 Three questions, three picks

```
I want to [ chat ▾ ]  On [ the web ▾ ]  Language [ Arabic ▾ ]   ▶ SHOW MY PICKS
Payment:  Free only · Pay without a card · ✓ Any method · More options
```

Pick your country and language once, in the top bar. The fox lays out **three picks side by side**, each with a checklist built only from what the listing states: ✓ Available in Kuwait · ✓ Arabic interface · ✓ Free plan, plus the free plan's limit in one grey line ("? not stated" when a source doesn't say). Each pick has **How to start →** (the exact command for your memory, or the app download buttons) and **Cost & access**. Every pick comes with its reasons ("fits 8 GB", "pay without a card", "🗣️ Swahili", "ECI 151 (Epoch AI)"): there's no secret score, so you can see why.

## 🌍 My country

A panel beside the picks for wherever you are: the ways to pay that work there, grouped (🪙 no card, 🛒 Google Play carrier billing with the operators Google lists, such as Ooredoo, STC and Zain in Kuwait, 📱 mobile money, ₿ crypto, 💳 card), each with a link to the apps that take it. Set **My data budget** and the fox warns before a download bigger than your plan ("use Wi-Fi"), or **Check a download** before you start one.

## 🧲 Download by torrent, safely

Some makers publish their own magnet links (xAI's Grok-1 is one): CleverFox shows them as **official torrents**, straight from the maker's page. It also lists **community mirrors** from [OpenFace](https://openface.co/)'s open-model archive and [NostrFace](https://nostrface.co/)'s signed index of model and dataset torrents, but only after checking every file against the maker's original on Hugging Face, and only for openly licensed, ungated models. A mirror that doesn't match exactly simply isn't shown. Old PyTorch `.bin` files, which can run code when loaded, get a warning. Torrents from strangers never appear. Both sources are re-read three times a day, and new open models and datasets they archive are added to CleverFox as they arrive.

**Run it in LM Studio.** Models in [LM Studio](https://lmstudio.ai/models)'s catalog show "Open in LM Studio" and the `lms get` command, with the memory LM Studio says they need; CleverFox reads that catalog every scan for new models too.

**Other places to download.** Many models are also on [ModelScope](https://www.modelscope.ai/), Alibaba's model hub, where Chinese makers like Qwen, DeepSeek and GLM often publish first: CleverFox reads it three times a day, adds the new models, and shows a ModelScope download on listings. For mainland China, where Hugging Face is blocked, each listing also gives ModelScope's China site and the hf-mirror.com community mirror. [Pirate Face](https://pirateface.co/), another torrent index, appears as a clearly labelled link where it has an openly licensed model; CleverFox can't check its copies, so it never shows them as checked.

## 🔎 Search like Spotlight

One search box does it all. Type words, or tap choices underneath: what it does, where it runs, cost, language, maker country and more, each with a live count. Every choice you make becomes a coloured pill in the box: ✕ to drop it, Backspace to drop the last, Clear to start over. Start typing "swa" and the fox suggests Swahili. Rest the pointer on any choice and it explains itself ("Speech: AI that hears and speaks").

## 🃏 Cards that say what makes each one special

No more forty cards that all read "Turns speech into text". Each card says what it does in its own words ("Turns Japanese speech into text", "Translates English into Russian", "Reads text from pictures and documents (OCR)"), what sets it apart ("Most downloaded speech-to-text model here · Core ML version, for iPhone, iPad and Mac"), and how capable it is: "🧠 Smarter than 52% of the scored models you can run yourself" from Epoch AI's independent score, or, without one, "⚡ Mid-size: good for everyday tasks (by size)", honestly labelled as a rough guide.

## 🧭 Every listing answers what people actually ask

| | |
|---|---|
| 🎯 **Good for** | chat, writing, coding, reasoning, images, speech, video, translation, search… |
| 💻 **Runs locally?** | formats, runtimes, and 🪟 Windows · 🍎 macOS · 🐧 Linux · 📱 phone · ☁️ cloud |
| 🖥️ **Hardware** | memory needed and recommended, and whether it fits *your* computer: fast on your graphics card, or slower from memory |
| 🆓 **Free?** | free, free tier, trial or paid, with the limits |
| 💳 **How to pay** | every official way to pay, including Google Play's methods in your country |
| 🧠 **How smart** | independent benchmarks (Epoch AI), never mixed up with makers' own claims |
| 🕊️ **Barriers** | sign-in gates, license limits, country blocks, ✂️ uncensored variants flagged |
| 🌱 **Where it came from** | fine-tunes and copies traced back up the family tree to the original model |
| 👀 **What people say** | the most-liked posts on X, sorted into positive, critical and general |
| ▶️ **What people show** | YouTube reviews and walkthroughs, which play only when you press play |
| ☁️ **Use it online** | API providers that run it for you, with prices per million tokens |

Unknown means unknown. If no source says it, CleverFox doesn't make it up.

## 🔁 It gets more useful the more you come back

- **Picks remembered.** Come back, and your picks are already there, refreshed with today's catalog.
- **🆕 New for you since your last visit.** New listings matching your task, your device and your country. Not everything new, just what's new *for you*.
- **☆ Save** anything to find it again, and pick up where you left off.
- **🔁 Community versions** (fine-tunes and copies by other people) tuck under their original, so the list shows the real thing first. Want the uncensored / abliterated ones? There's a chip for that.
- **🔎 Similar** listings on every page, and a helping hand when a search finds nothing ("remove *Free* → 34 results").
- **🔔 Optional reminders** in *your own* calendar, plus an RSS feed for each task. Delete the event and it's gone. CleverFox never sends you anything.

All of this lives in your browser. Download it, move it to another device, or wipe it whenever you like. There are no streaks, no badges and no endless scrolling, because the goal is to help you, not to keep you here.

## 📡 The fox never sleeps (well, three times a day)

A scheduled pipeline wakes up 3 times a day and goes hunting:

```
  🤗 Hugging Face new releases, ~280 makers  ─┐
  📋 API model pages · 📝 changelogs         ─┤
  🦋 Bluesky · 📰 Techmeme · 🧪 labs' GitHub ─┤
  📰 llm-releases.com                        ─┤
  🐙 GitHub new projects and releases        ─┼─▶ check ─▶ catalog ─▶ 🦊 site
  ▶️ YouTube makers' channels and reviews    ─┤
  🔁 Replicate new models                   ─┤
  🖱️ LM Studio · 📦 ModelScope · 🦙 Ollama    ─┤
  ☁️ OpenRouter · 📰 makers' news · 📄 papers ─┤
  🟧 Hacker News · 🐱 Product Hunt · 📱 App Store ─┤
  𝕏  one look-up per launch, new listings' reactions ─┘
```

X is used only to **confirm**: the free sources find a launch on the maker's own pages, and X is asked once for the maker's own post and its reactions. When X's credits run out, the fox says so on the status page and keeps finding launches anyway.

New apps found in the App Store and on Product Hunt get **auto-researched**: the fox reads their App Store listing and their own website, and lists them with every fact quoted from the official page (ways to pay, plans and prices, languages). They're marked "not yet verified" until a quote-checked review.

Once a day it also refreshes the big imports (Hugging Face, Ollama), API providers and prices, benchmarks, the App Store check, and a re-check of every access fact's source page.

The fox never quietly drops anything:
- **Listings are kept.** Ones that fall out of the top lists stay, and get re-checked. If their page is gone at the source, they're marked "removed at its source".
- **A bad record can't stop the site.** One odd record from an outside source is set aside (quarantined) instead of blocking the update.
- **Every source is watched.** The 🩺 status page (unlisted, owner only) shows what each source brought, when it last answered, flags any that drop or stop, and lists anything that needs a human ("Needs you": a missing key, X's spend cap, listings to re-check).

## 🔍 Trust, but verify

- **573 of 853 apps and hosts are verified at their official sources:** by comparing their facts with quotes from their official pages, and (since decision 127) automatically from official data: App Store listings, open-source licences on code repositories and Hugging Face's own docs for free ZeroGPU Spaces. Facts checked automatically say so; each confirmed fact shows ✓ with its source even when the rest of a listing isn't checked yet. The rest wear a ⚠️ "not yet verified" badge and stay out of picks and guides.
- **Checked fact by fact:** every price or payment fact confirmed at an official source shows ✔ with where and when, even on listings that aren't fully verified yet ("✓ free plan checked · rest not yet").
- **Makers can help:** "Is this your app?" asks only for the address of the official pricing page, and only addresses on the app's own site are read.
- **Every fact has a source** behind ⓘ, with the date it was checked.
- **Sites that block bots stay blocked.** The fox doesn't sneak in. Those listings simply stay unverified.
- **The App Store check** finds the official app and flags look-alikes.

## 😎 The look

Calm and app-store clean: a 3D fox mascot with real fur and sunglasses (rendered in Blender), a slim banner ("AI you can actually use, **wherever you live.**") with three quick links (🆓 Free to start · 🪙 Pay without a card · 💻 Runs on your computer), a Find card with My country beside the picks, both columns level top and bottom, one easy-to-read typeface, soft cards with the real app icon from the App Store (or a coloured badge for the maker), and emojis only where they mean something (🆕 new, 🔥 trending, 💬 talked about on X, ▶️ on YouTube). Every card shows its answers as short chips ("✓ Fits 8 GB", "✓ No card needed"); switch to **List** to scan a dozen at a glance. The fox picks one thing a day for you (🦊 Today's pick), hops when you save something, and has keyboard shortcuts for the impatient (`?`). Underneath it's still the **Matrix** look, neon green with faint digital rain and a warm orange accent, and every colour passes WCAG AA. Prefer daylight? One tap cycles 🌗 **In between** (softer slate, colour-blind-friendly) and ☀️ **Light**. The interface also comes in English, العربية, हिन्दी, Português, Bahasa Indonesia and Kiswahili.

## 🧰 Under the hood

- **Plain HTML, CSS and JavaScript.** No framework, no build step for the page, no backend. Hosted on GitHub Pages at [cleverfox.sala.company](https://cleverfox.sala.company/).
- **Node 22 pipeline** in GitHub Actions, started by cron-job.org, with no npm dependencies.
- **Every deploy is gated** by offline tests and a page check: no sideways scrolling on phones (down to 320 px), and colour contrast in all three looks.
- **Light on data:** each tab loads a slim list, and full details load only when you open a card. First load is about 165 KB.
- **Easy to find:** every listing has its own page with structured data (from stated facts only), canonical links, link previews and a dated sitemap.

### Run it yourself

```sh
npm run import                 # models and datasets from Hugging Face and Ollama (behind a proxy: NODE_USE_ENV_PROXY=1)
node tools/benchmarks.mjs      # independent benchmarks (Epoch AI; Artificial Analysis with AA_API_KEY)
npm run build                  # validate and write the data files, listing pages, feeds and sitemap
npm test                       # offline tests and validation
npm run serve                  # then open http://localhost:8000
```

## 📚 The fox's notebook

| Doc | What's inside |
|---|---|
| [Specification](docs/SPECIFICATION.md) | what CleverFox is, who it's for, user journeys and competitors |
| [Business rules](docs/BUSINESS-RULES.md) | every rule and number the code applies |
| [Interface rules](docs/INTERFACE-RULES.md) | how the pages look and behave |
| [Workflow](docs/WORKFLOW.md) | the daily pipeline and how changes are made |
| [Decisions](docs/DECISIONS.md) | 130 numbered decisions, each with the why |
| [Design ideas](docs/DESIGN-IDEAS.md) | built, planned, still open, and turned down (with reasons) |
| [Lessons learned](docs/LESSONS.md) | what broke or surprised us, so it doesn't happen twice |
| [Conversation log](docs/CONVERSATIONS.md) | notes from every design session |
| [TODO](docs/TODO.md) | what's next |
| [Snapshots](data/snapshots/) | dated copies of the data collected |

## 🧡 What CleverFox is *not*

It's a directory. It links to official sources and **never** hosts model files, runs AI, rents servers or takes payments. It lists only official ways to pay: no resellers, no gray-market top-ups, no tricks for getting around country restrictions.

## 📜 License

Code: [MIT](LICENSE). Catalog data: [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). Benchmark data from [Epoch AI](https://epoch.ai/benchmarks) (CC BY 4.0).

*Made by a curious fox for people everywhere.* 🦊
