# Interface rules

How CleverFox's pages look and behave. Follow these when changing `index.html`, `style.css`, `app.js`, `render.js`, `you.js` or any page the build writes. The exact numbers the code applies are in [BUSINESS-RULES.md](BUSINESS-RULES.md) section 11, and the reasons are in [DECISIONS.md](DECISIONS.md). Update this file in the same commit when an interface rule changes.

## 1. Purpose comes first

- **The page answers what people ask** (decision 45): good for, runs locally, free, how to pay, where it works, hardware, how smart, barriers. Answers sit on the card and in the details, each from stated data. Unknowns are gathered into one "❓ Unknown:" line, never guessed.
- **Usefulness over time spent** (decision 77). People come back because something new fits their task, device and country, or to get back to what they found. Never add a feature only to keep people on the page.
- **One page per listing, no page per filter combination.** Listing pages are shareable and previewable, and filters live in the main page.

## 1a. Answers at a glance (decision 79)

- **Every card and listing page leads with the verdict strip:** what it means for *you*, in plain words, with ✓ yes, ✗ no, ! maybe, ? not stated, • information and → a prompt. It covers device fit, your country, free, pay without a card, sign-up and license, and your language. Verdicts only restate stated facts. Each one has words after its icon.
- **Then a plain one-sentence description.** Template descriptions are replaced by what the model does ("Turns speech into text"). The original description is kept under it on listing pages.
- **At most 3 positive badges.** Warnings always show. Raw details (license once, size, platforms in words, downloads) go in one quiet grey line.
- **Facts are labelled rows** (label: value), not emoji sentences. Jargon gets a small "?" link to the glossary.
- **Choices and cards agree (decision 111):** with a country chosen, a Paying choice (Crypto, PayPal…) shows only listings where that way to pay applies for that country, the same test the card's "Pay without a card" line uses.
- **Country-specific facts follow the chosen country.** A payment method noted for other countries is shown as "(not for <country>)" and never counts as a way for you to pay.

## 1a2. Plain answers, same depth (decision 113)

- **Country first:** a bar under the top bar guesses the country (time zone, then language region) and asks before using it; once set: "Answers for <flag> <country> · Change". Never sent anywhere.
- **"In short" first** on every listing: one line that answers can I use it here, is it free, how do I pay without a card.
- **Ways to pay:** the visitor's country's methods first; regional ones folded when no country is chosen; brands, not "Other".
- **Names:** id-like model names read as names, with the source id underneath in small text.
- **Jargon:** licence, tokens, parameters, memory, no card and API link to the glossary with a tip.
- **Notes vs warnings:** routine facts about how a listing was collected are calm grey notes; only a failed check is a warning. Check details sit in "How we checked this".
- **Confidence marks:** ✔ official or independent source on verified listings, ~ collected automatically, ? not stated; a legend above the facts.
- **One main button** per card ("Download", "Use it online" or "How to get it"); everything else in "⋯ Share and more".
- **Listing pages** have a jump bar (Overview, Get it, Where it works & paying, Facts, Sources, Reactions); sources show as names.
- **Said once:** a fact every card in view shares (6+ cards) is stated above the list and dropped from cards.
- **Small choices** (under 5 listings) sit behind "+N more" unless chosen.

## 1b. Two clear sections

- The main page has two section titles: **"🦊 Find what to use"** (the question bar and picks; 1.75rem, 1.4rem on phones) and **"📚 Browse the catalog"** (the directory: search, choices and the list), which since decision 119 is a smaller heading (1.15rem) on one line with the catalog's total, Today's pick, "N new ›" and 🎲 Surprise me. Stacked (under 1,100 px) the second has a divider above it. Both are in the 6 interface languages.

## 1b2. Two panes and the top bar (decision 89)

- **The top bar is always visible** (sticky) on the main page: brand, Find · Browse · Saved (only when there's something saved) · Search · More ▾ (New this week, Guides, Glossary, Status), then one look button (cycles Dark → In between → Light) and the 🌐 interface language (decision 93). Other pages show the section links in their header.
- **From 1,100 px wide,** "Find what to use" is a left pane that stays in view and scrolls on its own, and "Browse the catalog" is the right pane. Below that the panes stack, Find first.
- **The bar stays short:** one row from 1,180 px, two rows below, links scrolling sideways on phones, at most 89 px on a phone. Jumps to a section land below the bar.

## 1b3. Denser cards, List view and daily extras (decision 92)

- **Cards lead with short verdict chips** (two or three words, same icon and colour roles as the full verdicts). Each chip keeps its full sentence for screen readers (`.vh`) and as a hover title; the full verdict strip is in Details and on listing pages.
- **Each card and row has a maker monogram** (initials in one of 8 colours that pass AA with white text) and **signals**: 🆕 new this week, 🔥 trending, 💬 X posts, ▶️ YouTube videos, ✓ verified. Signals only show what was collected.
- **Cards / List switch:** List is one line per listing; on phones a row wraps to three lines. The choice is remembered. Since decision 120 a List line opens in place into the full card (section 1b5).
- **Setup is one folded line** ("🇰🇼 Kuwait · 32 GB · + language ✎" since decision 122); the pickers open on tap. Returning visitors don't see the intro.
- **Today:** one line under the catalog title: "🦊 Today's pick" (the same all day for a given setup, never random on reload) and "N new this week →" (decision 93).
- **Quick-start presets** are one sideways row with short labels since decision 122 (they wrapped onto new lines from 30 November to decision 122).
- **Call-outs explain choices** (decision 94): they close on leaving the choice or the window, on any press, and when the choice is no longer on the page or pointed at; resting the pointer on a task chip, a tab, a preset or a toolbar button (or tabbing to it) shows a short plain-words explanation after a pause, in one box kept on screen. Screen readers get the same words (`aria-description`). Not on touch screens, where nothing hovers. The words live in `CAP_TIPS` (`render.js`) and `data-tip` attributes.
- **Other places to download (decision 105):** after the torrent blocks: "📦 On ModelScope" (link and `modelscope download` command; "uploaded by …" when it's a copy uploader), "🧲 Also on Pirate Face" (a link only, "a community torrent index, not the maker", "CleverFox hasn't checked this copy itself"), and a "From mainland China" fold (ModelScope's .cn site, hf-mirror.com's command, "not by Hugging Face"), open when the country is China. Unchecked copies never look like checked ones.
- **NostrFace (decision 109):** a NostrFace torrent shown on its own reads "🧲 Community torrent mirror indexed by NostrFace in a signed public record, not by the maker", with the same checks line; where OpenFace has a mirror, one muted line says the same torrent (or another checked copy) is also indexed on NostrFace, linked to its page.
- **Music and Movies (decision 110):** "What do you need?" lists 🎵 Music and 🎞️ Movies after Video, with call-outs; like every choice, a chip shows only when listings have it.
- **Verified community mirrors (decision 100):** after the official torrent block, "🧲 Community torrent mirror kept by OpenFace, not by the maker" with what CleverFox checked, Open magnet link, Copy, size, seeders, licence, date, and a pickle warning when it applies. Never styled or worded as official.
- **Official torrents (decision 99):** a "🧲 Official torrent" block after How to start: Open magnet link, Copy, info hash, source page, date checked, and a line that only makers' own magnets are listed. A 🧲 signal on the card.
- **Spotlight search (decision 98):** chosen choices are pills inside the search box (family colour, ✕, Backspace removes the last); suggestions appear as you type; live counts; several in a family = any of them. Since decision 119 the families are buttons that open popovers (below), not bands.
- **Every task chip shows its count** (what tapping it shows, with community versions grouped); the uncensored chip counts its community versions too, since turning it on unfolds them.
- **One result line** (decision 119, replacing the toolbar row of decision 93): the count, then sort, Cards/List icons, 🔗 Copy link and "?" for shortcuts; Your computer lives in Your setup (decision 103). Cards show at most 3 chips and never repeat a fact (decision 93).
- **Your computer** (decision 103): Your setup asks for system, memory, graphics card and its memory (shown only for NVIDIA or AMD). "Runs on my computer" uses all of it; with nothing set, the band offers "Tell CleverFox your computer →". Fit verdicts name what does the work ("your 8 GB graphics card (fast)", "runs slower from your memory"). No memory slider.
- **Speed:** a choice tap redraws in well under 100 ms; anything worked out per listing (languages, names) is kept, never rebuilt on every redraw.
- **Keyboard:** / search, f All filters, j/k next/previous, o open, s save, r Surprise me, v Cards/List, ? help (a dialog). Ignored while typing in a field or inside an open popover, sheet or menu. In the search box: ↑ ↓ move through suggestions, Enter adds, Escape closes them, Backspace in an empty box removes the last pill. On the type switch: ← → change type, ↓ opens its menu.
- **The fox reacts** to save, Surprise me and empty results (CSS only, off for reduced motion). No sounds, no counters.
- **Empty X or YouTube panels are one line** with their links, never a big empty box.
- **Uncensored / abliterated is a chip** in the Models tab's "What do you need?" row (dashed amber border, with its count), the same setting as the toggle under ⚙️ Filters. With it on, uncensored community versions show instead of staying grouped. Uncensored models never appear in picks, Today's pick or Surprise me.

## 1b4. A compact search area (decision 119)

The same search, choices and counts as decision 98 in about 40% of the height (523 → 216 px at 1,280 px wide; 932 → 275 px on a phone).
- **Order:** heading line → search box → family buttons → Popular → result line → list.
- **Type switch in the search box:** "Models 3,204 ▾" at its start opens a menu (Models, Datasets, Apps, Hosting with counts; `menuitemradio`, ↑ ↓ Home End, Escape). ← → on the switch change type directly, as the tabs did. `#model`, `#app`… links still open a type.
- **The search box gets the full width.** Chosen choices are pills in it; "Clear all" shows from two pills (or a pill and words). Placeholders rotate through worded examples for the tab ("Try: pay with M-Pesa") while the box is empty and not in use, English only.
- **Worded search:** typing words that name choices ("free coding model in arabic", "runs on 16 GB", "pay with mpesa app") offers "✨ Turn into choices" first; Enter turns them into pills and keeps every other word as search text. Never a word dropped that wasn't recognised.
- **Family buttons in one row** ("⚙️ All filters · What it does ▾ · Where it runs ▾ · Cost ▾ · Language ▾ …"), in their family colour, with "(n)" when choices are in use. Only families with something to choose on the tab. The row scrolls sideways when it doesn't fit, with a fade at the edge that has more.
- **Popovers:** a family button opens its choices with live counts under it (`aria-expanded`, `aria-controls`); focus goes into it and back to the button on close; Escape, a press outside or tabbing out closes it; several choices can be picked without it closing. Long families (12+ choices: languages, countries, ways to pay) start with a find box ("Ar" → Arabic). Rare choices and ones with none left sit behind "Show all"; the empty ones are dimmed and disabled.
- **Popular row:** about six common choices across families, one tap each, with counts.
- **All filters:** a side sheet (bottom sheet on phones) with every family, a find box, "Clear all" and "Show N <type>"; a modal dialog (focus kept inside, Escape closes, focus returns).
- **Sticky search:** the search box stays under the top bar while the list scrolls; once the family buttons have scrolled away it shows "Filters (n)", which opens All filters.
- **Your setup is not a filter:** it ranks the list ("Best for you") and explains each card but never hides listings, so it shows as "for 🇰🇼 Kuwait, 16 GB" in the result line (opens Your setup), not as removable pills.
- **🔗 Copy link** copies a link to this search (type, words, choices, sort, view) and says "Link copied".
- **Chips are smaller** (about 13.5 px, counts in the muted colour, AA in all three looks).
- **Phones (≤ 480 px):** family buttons and Popular are one sideways row each (the page never scrolls sideways); popovers become bottom sheets (modal, a tap outside closes).

## 1b5. Compact cards (decision 120)

- **Same facts, less height.** A card is four short parts: a header line, one line of what it does and how capable it is, one short "sets it apart" line, and one chip row. Every fact the card used to show is still on it, in its tooltip (and visually hidden text for screen readers), or in Details.
- **Header line:** a 28 px maker monogram, the name, the maker and flag ("Llama 3.2 ⭐ · Meta Platforms 🇺🇸"), then signals as small icons (🆕 🔥 💬 🧲 ▶️ ✓) each with its meaning as `aria-label` (`role="img"`) and tooltip. The main button ("Download ↗", "Use it online ↗"…) and "Details ▾" sit at the right of this line; the button is outside the summary (no link inside the summary's button), placed over a float that keeps room for it on the first line only; "Details ▾" lets clicks through to the summary. On narrow cards and phones the name wraps under them.
- **Source id only when it says something new:** "llama3.2" is not shown under "Llama 3.2" (case, spaces, dots, dashes, colons and slashes are set aside when comparing); it is in Details as "Name at its source", and on listing pages under the title.
- **What it does · how capable:** "Chats and writes; also uses tools (agents) · ⚡ Light". The long wording ("Light: quick, best for simple tasks", "judged by its size") is the tooltip, visually hidden text, and the full power line in Details.
- **Sets it apart:** short forms written by the build next to the full sentences (`stand_short` beside `stand_out`): "#1 chat download · 128K context", "Quantized", "Built on …". Never cut from the full text. One line with an ellipsis; the full sentences are the tooltip, screen-reader text and in Details. Size-only entries have no short form (the size is on the chip row).
- **Chip row:** up to 3 verdict chips (about 13 px), then warnings and notes, then the quiet facts in muted text at the end ("1B–3B · 90.3M ⬇", languages, versions), each with its full words as tooltip and hidden text. No "very popular:" on the card (it stays in the tooltip). Wordier chips use shorter words or an icon: "! License" (full "Custom license…" in tooltip and for screen readers), "🐍 Python".
- **The fit chip carries the memory bar:** "✓ Fits · 2.5 of 32 GB" with a thin bar along the chip's bottom (colour by fit: ok, tight, too big), under the text so it never clips or lowers contrast. Its state words and colours are the fit verdict's ("Tight fit", "May fit", "Too big"). It stays on the card even when every card shares its verdict, since its numbers are the card's own.
- **Free is said once:** free to download and free online make one "✓ Free" chip ("Free to download, and also free online" in full).
- **Whole card opens Details:** the closed card is all summary, so a click anywhere (except the main button) opens it; the summary stays the keyboard target, with a visible focus ring.
- **Columns follow the space the list has** (a container query on the list): one column under 620 px, two from 620 px (laptops, about 780 px in the two-pane layout at 1,280 px), three from 940 px (the two-pane layout from about 1,500 px, or a wide single pane). Gap 10 px, card padding 11–14 px, line height 1.35. Cards size to their content: no stretched rows, no empty space at the bottom.
- **List view (the one-line view):** name, maker and how capable; fit, free and license chips; size and downloads; signals; ▾. A line opens in place into the card (what it does, sets it apart, warnings, the main button and "Its page") and its Details. There is no separate "Compact" view: List already was one line per listing, so it became the expandable one-line view.
- **The List tip:** people who scroll past about 30 cards see a small tip once ("Lots to scan? List shows one line per listing", Try List, ✕). It never comes back after it is dismissed or List is used. The view is remembered (`cf_layout` in localStorage) whatever link the page opens with; a `#search:` link with a view still sets it.

## 1b6. A compact Find pane (decision 122)

- **The question is one line:** "I want to [make images ▾] on [the web ▾]". Picks update as either choice changes, and each change does what "Show my picks" did (the `#start=` link, the remembered question, the `picks/` count event). Enter on a choice asks again; the "Show my picks" button stays for keyboards and appears over the pin's corner only while focused. A visually hidden `aria-live` line says what was found ("Picks for make images on the web: ChatGPT, Messenger, Canva.").
- **ⓘ by the heading** opens "How picks are ordered" under the question (`aria-expanded`; ✕ or Escape closes it and returns focus).
- **Quick start** is one sideways row of short labels ("📱 Student", "💻 Code on 16 GB", "🌍 Free Arabic", "🎨 Images online"; a globe, never a flag, for a language); the full words are the tooltip and the label.
- **Your setup** is one line, "🇰🇼 Kuwait · 32 GB · + language ✎", cut with an ellipsis if it must be; the whole line opens the editor and its full wording is the tooltip and screen-reader text. Unset parts say "+ your country", "+ your computer", "+ language".
- **Lane tabs** are small; each lane's note ("Not shown if unavailable in your country.") is the tab's ⓘ tooltip and hidden text in its panel.
- **The top pick is a compact card:** monogram, name, maker (shortened), ☆ and "Start →" on one line; one line of what it is (ellipsis; full text as tooltip, read whole by screen readers, and on its page); up to 3 small chips in pick words ("✓ Kuwait", "✓ Free", "✓ No card"), full sentences as tooltip and hidden text.
- **☆ Save is an icon button** (`aria-label` "Save <name>", `aria-pressed`; ★ when saved).
- **Other picks are one-line rows** ("2. Messenger Meta Platforms ✓ Free ✓ No card ›") that open in place into their page link, ☆, Start, description and reasons. The summary holds no link or button. "✓ <your country>" is left out of rows (every pick in the lane works there).
- **One row after the picks:** "Next: How to start with <top pick> →" (cut with an ellipsis, full text as tooltip), ⚖️ with the number of picks, and 🔗 Share these picks; both icon buttons have their words as label and tooltip.
- **The save tip appears once:** only as a short line in Your CleverFox until the first save; no fox box or extra line under the picks.
- **The fox's tips** are one slim line with ✕ ("Dismiss this tip"), one at a time; a dismissed tip never comes back (`cf_tips` in localStorage).
- **Your CleverFox is folded** into one line ("⭐ Your CleverFox · 1 saved · 8 viewed · 19 new ▾"), at the end of the Find box; open or closed is remembered (`cf_you_open`).
- **Inside it, tabs:** 🆕 New · ☆ Saved · 🕘 Recent with counts (`role="tablist"`, arrow keys, Home, End). Tabs with nothing in them are left out (New stays when it's the only one). Entries are one line: the name, then the maker in grey, cut short, with company endings (Inc., Ltd, LLC, GmbH…) left out for display and no maker when it repeats the name. Recent shows 5 and "+N more".
- **One row of tools:** 🔔 Off/Weekly/Monthly ▾ · 📅 (when on) · 📰 RSS · ⬇️ ⬆️ 🗑️, each with its words as `aria-label` and tooltip; then "Kept only in this browser; never sent anywhere." and, with a reminder on, its note.
- **Wide screens (two panes):** the heading and question are pinned at the top of the Find pane while the rest scrolls under them; the pane's `scroll-padding-top` follows the pin's height so focused items never sit under it. Phones keep a normal section.

## 1b7. After the owner's mockup (decision 123)

- **Top bar:** brand, Find AI · Free AI · My country · Browse · Saved (when there's something) · More ▾, then "🇰🇼 Kuwait ▾", "🌐 English ▾" and the look button. The country is changed only here (or with ✎ in My <country>, which focuses the same picker). Phones show the flag and ▾ only; the links scroll sideways inside the bar, never the page.
- **Hero band:** the fox and "AI you can actually use, *wherever you live.*" (second half in the warm accent); smaller for returning visitors; on phones a headline only, hidden for returning visitors.
- **Find area spans the page, Browse below it** (supersedes 1b2's two panes and 1b6's pin). From 1,100 px a 310 px column beside the picks holds My <country> and Your CleverFox; it runs the full height of the Find card behind a thin divider, with no tinted box, its heading level with "Find what to use" and the data budget at the bottom, level with the picks (decision 128).
- **The question is labelled fields:** I want to · On · Language · [Show my picks →]; two by two on phones. Changes update the picks live (1b6).
- **Payment chips:** one selected, in the warm accent with ✓ and `aria-pressed`; "More options" is a link that opens the apps' Cost choices.
- **Picks:** three equal cards in a row from 1,000 px (monogram or app icon, name, maker, ☆, one line of what it is, the checklist, one grey limit line, "How to start →" and "Cost & access"); only the first pick's How to start is filled. Phones: the first as a card, the others as one-line rows (1b6).
- **Checklist marks:** ✓ known yes, ✗ known no, ! partly, ? unknown (muted), each with screen-reader words ("Yes:", "No:", "Not known:").
- **Warm accent** is only for the main choice; green stays for actions and links. Both pass AA in the three looks.
- **Browse:** heading, count, type tabs, Today's pick and 🎲 on one line from 900 px; search full width with "⚙️ All filters" beside it; families, sort and Cards/List on one row. Below 900 px the type switch is inside the search box and the tabs are hidden: never both at once.
- **App icons** are decorative (`alt=""`), fixed 40 × 40, lazy, over the monogram that shows when they fail.

## 1c. Picks, cards and getting around (decision 88)

- **Picks:** lanes are tabs (one at a time, arrow keys between tabs; decision 93): since decision 122 the top pick is a compact card and the rest are one-line rows that open in place (section 1b6). Lanes follow the device; the API lane is "For developers" and comes last.
- **Cards:** one outlined action ("Get it →" and the like) to the listing's "How to start", and "Details ▾" to open the card. An opened card spans every column. Columns and the button row since decision 120: section 1b5.
- **Getting around:** the top bar (decision 89), back to top after 1.5 screens, and a visible sort menu.
- **Fun:** presets, Surprise me, the fox's tips and toasts, the memory bar (inside the fit chip since decision 120) and the save pop. Never points, streaks or anything that rewards time spent.

## 2. One primary action per screen

- **Main page:** the question bar ("I want to … on …"; picks update as it changes, decision 122) is the main action, right under a one-sentence intro. Device, country and AI language are its setup pickers. The interface language is a small 🌐 in the header, kept apart from "AI that speaks". Picks show on every visit without a link. Browsing the tabs is secondary.
- **Filters fold:** the search box, the family buttons and a Popular row are visible; every choice sits one tap away in a family's popover or All filters (decision 119).
- **After picks:** the one main step is "How to start with <top pick> →", which links to `#start` on its page. Compare (⚖️ with its count) and Share (🔗) are icon buttons on the same row, and ☆ Save is an icon button by each pick's name (decision 122).
- **Details and listing pages:** the order is the action row (☆ Save · ⚖️ Compare · 📤 Share ▾ · More ▾), then How to start, then "🌍 Using it in [country]", then the labelled facts, then links and sources. The X and YouTube summaries appear once: in the side panels on listing pages, and in the details on the main page.
- **Listing pages redraw for the visitor** using their stored device, country and language. The "Using it in" box has its own country picker, so nobody is sent back to the main page.
- **Primary styling:** the bright filled button (`.go-btn`) is for the one primary action only. Everything else uses `.share-btn` (outlined) or `.linkish` (text).

## 3. Sensible defaults, little setup

- **Choices are remembered** in the browser: device memory, country, language, look, the last picks question, and the last tab, search and filters.
- **The setup line** shows ✓ for what's set and ○ for what's missing, each with one tap to fix it. The country suggested from the browser's language is offered as one tap and never set by itself.
- **Returning visitors** see their picks again without a tap, refreshed with today's catalog.
- **A link's hash wins over remembered state** (`#start=…`, `#compare=…`, `#app`), so shared links show exactly what was shared.

## 4. Every result leads somewhere, and every stop is clear

- **Empty results:** offer the filter to remove, with how many results it would bring back, other tabs with matches, and "clear all filters". Never just "no results".
- **Empty pick column:** offer the nearest alternative (use it online, my computer, chat).
- **After a listing:** "Similar" (up to 4, with what they share) and "Original" for derived models.
- **No endless scrolling and no autoplay:** "Show more" stays a button, and videos play only when pressed.

## 5. Rewards are useful facts, never games

- **Allowed:** reasons on every pick ("fits 8 GB", "pay without a card", "🗣️ Swahili"), "New for you since <date>", setup progress, and ⭐ highlighting of what suits you.
- **Never:** badges, points, streaks, countdowns, fake scarcity, random rewards, or warnings that progress will be lost.

## 6. Personal data stays with the person

- **Personal things live only in localStorage:** saved listings, recently viewed, visits and reminders, in `cf_you` (`you.js`). Device, country, language and look each have their own key. Nothing personal is sent to analytics or anywhere else.
- **The visitor controls their data:** "Download my data", "load it on another device" and "clear it" are always available in "Your CleverFox" (since decision 122 as ⬇️ ⬆️ 🗑️ buttons with those words as labels and tooltips, under the line "Kept only in this browser; never sent anywhere.").
- **Analytics:** GoatCounter counts page views and a few anonymous events (picks shown, empty searches with the filters used). Never the words typed, and never anything about the person.
- **Third-party content loads only on request:** X posts after "Show the posts", YouTube after "▶ Play here" (youtube-nocookie.com). Thumbnails and widgets don't load by themselves.
- **Reminders are the visitor's own:** a calendar event (.ics) and RSS feeds. CleverFox has no accounts and sends nothing.

## 7. Honest labels

- **Every fact links to its source** behind ⓘ, with the date it was checked.
- **Unchecked apps and hosts** show "⚠️ Not yet verified" as their first badge (auto-researched ones say "collected automatically from official pages"), with a dashed border, and are kept out of picks and guides.
- **Per-fact checks (decision 127):** a price or payment fact confirmed at an official source shows ✔ (its title names how: official pages read, App Store data, Google Play listing, F-Droid, the repository's licence, Hugging Face docs and Space status, with the date and quote) wherever it appears, also on listings that aren't verified. A card of an unverified listing with some facts checked says "✓ free plan checked · rest not yet" (or "some ways to pay") in place of "Collected automatically"; "How we checked this" lists each fact as checked or not yet. Listings verified by rules read "Confirmed automatically from official data (…); not checked by hand".
- **"Is this your app?" (decision 127):** unverified app and host pages end with one quiet line, "Is this your app? Tell us the address of its official pricing page so we can check it.", linking to a pre-filled GitHub issue form that asks only for the address.
- **Removed at its source:** a listing whose source page is gone stays, with "⚠️ Removed at its source" (decision 86).
- **Community versions are grouped:** copies of a listed model by other publishers sit under the original ("+N community versions"). A filter or any search shows them, and each keeps its own page.
- **Estimates say so:** "≈ 4 GB+ recommended (estimate)". Publishers' own benchmark scores say "self-reported".
- **Content found by search** (YouTube reviews, X posts, launches spotted on X) is labeled "not reviewed by CleverFox", and tone sorted by word rules is called "a rough guide".
- **A listing is never named after something it only copies:** derived models show their relation ("fine-tune of …") and their original.

## 8. Look and feel (decision 72)

- **Matrix look by default:** dark terminal colours and neon green accents. Since decision 93, one sans-serif typeface for all reading text (headings, labels, chips, buttons); monospace only for the logo, code commands, keys and maker monograms. No terminal prefixes (`>_`, `//`, `$`), no blinking cursor, no scanlines.
- **Calm surfaces (decision 93):** cards and panels use a soft shadow (`--shadow`) rather than borders; chips are borderless tints by verdict; dashed borders mean "not yet verified" (and mark the uncensored chip). Emojis only where they carry meaning: card signals, Today's pick, flags and listing facts, never in navigation, titles, chips or buttons.
- **Three looks** (decision 80): Dark (Matrix, the default), In between (a brighter slate grey with colour-blind-safe colours: good is sky blue, no is orange, warnings yellow, links lavender and underlined; flat background, no scanlines, faint rain, no glow; decision 82) and Light ("terminal paper"). They're chosen with three buttons in the header (🌙 Dark · 🌗 In between · ☀️ Light; the pressed one is current, icons only on phones) and stored as `look` (`''`, `dim`, `light`). Every page sets it before drawing. The browser's light/dark preference doesn't choose the look.
- **Decoration never costs readability:** the digital rain sits behind the header only, faintly, pauses when the tab is hidden, and is off for reduced motion and in light mode. Scanlines are faint and off in light mode.
- **Colour roles:** green means good (✓ verdicts, positive badges) and the one primary button. Links are cyan, warnings amber, problems pink-red. Headings use the text colour. Badges, verdicts and facts use the body font, and monospace is kept for headings, labels, buttons and commands.
- **Colours are tokens** on `:root` (`--bg`, `--surface`, `--text`, `--muted`, `--accent`, `--accent-text`, `--ok`, `--no`, `--warn`, …), redefined for light mode. Never hard-code a colour in a component.
- **Emoji lead lines and badges** as signposts (🎯 good for, 💻 runs locally, 🆓 free, 💳 pay, 🕊️ no barriers, 🔒 only for real gates). They are never the only carrier of meaning: text always follows.
- **The fox mascot** is the brand. It appears in the header and on empty states.

## 9. Accessibility and phones (checked before every deploy)

- **Contrast:** WCAG AA in all three looks, checked by axe-core in `tools/ui-check.cjs` on 8 pages, including a returning visitor's "Your CleverFox" panel.
- **`[hidden]` always hides** (`display: none !important`), so a component's own display rule can't reveal it.
- **No sideways scrolling at 320 and 375 px** (`tools/ui-check.cjs`; four phone sizes in `tools/phone-check.cjs`). Long names wrap (`overflow-wrap: anywhere`).
- **Phones:** the side panels (X, YouTube) drop below the listing under 900 px. Pick columns stack, and the two panes stack under 1,100 px.
- **Keyboard and screen readers:** tabs use `role="tab"` with arrow keys. Toggle buttons use `aria-pressed` (capabilities, ☆ Save). Live regions announce picks and result counts. Every control has a label or `aria-label`. Touch targets are at least about 28–40 px.
- **Colour blindness:** meaning never rests on colour alone. Every verdict has a symbol (✓ ✗ ! ?) and words, and warnings have ⚠️. In between uses a colour-blind-safe palette (Okabe–Ito: blue, orange, yellow) for anyone who wants extra help (decision 82).
- **Motion:** respect `prefers-reduced-motion` (no rain, no blinking cursor, no card transitions).

## 10. Words

- **Plain language for people anywhere:** short sentences and everyday words. Terms are explained in the glossary ("what's a token?").
- **The interface comes in 6 languages** (`i18n.js`: en, ar, hi, pt, id, sw), as drafted translations to be reviewed by native speakers. New interface text is written in English first and added to `i18n.js` (the return-visit text is still to do; see TODO).
- **Say what something is and what to do:** "Choose your country to see what works there", not "Missing parameter".
- **Numbers are rounded for reading** (23.7M downloads, ~4 GB), with exact values in the sources.

## 11. Performance

- **First load under 200 KB,** excluding the search index. Each tab loads only its own slim list, 50 listings at a time, and details are built when a card opens (`record.json`).
- **No framework, no build step for the page.** Vanilla HTML, CSS and JavaScript modules. `?v=__BUILD__` stays on asset links (CI replaces it).

### The address in the header (decision 125)
Every page header shows cleverfox.sala.company under the CleverFox name; on the main page at 360 px and narrower it replaces the name beside the fox. It must stay readable (no clipping) and cause no sideways scrolling at 320 px.

### The banner (decision 126)
The banner stays at most about 120 px tall on desktop: the fox at 104 px, the headline on one line, the tagline under it, and three quick links on the right from 1,100 px (hidden below). Each quick link opens a real view, never a dead end.
