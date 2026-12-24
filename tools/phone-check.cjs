// Phone layout check: no sideways scrolling on real phone sizes (mobile emulation, which is
// stricter than a narrow desktop window: the page must not widen its layout viewport).
// Usage: npm run serve (in another terminal), then: node tools/phone-check.cjs [base-url]
// Needs Playwright with Chromium installed.
const { chromium, devices } = require('playwright');
const BASE = process.argv[2] || 'http://localhost:8000';
(async () => {
  const b = await chromium.launch(); let bad = 0;
  for (const dev of ['iPhone SE', 'iPhone 13', 'Pixel 5', 'Galaxy S8']) {
    const ctx = await b.newContext({ ...devices[dev] }); const m = await ctx.newPage();
    const vw = devices[dev].viewport.width;
    for (const url of ['/']) {
      await m.goto(BASE + url); await m.waitForSelector('.card');
      for (const t of ['model', 'app', 'host']) {
        if (t) { await m.evaluate(() => { const c = document.getElementById('country'); c.value = 'NG'; c.dispatchEvent(new Event('change')); }); /* the picker sits in the folded Your setup */ await m.click('#type-btn'); /* the type switch at the start of the search box (decision 119) */ await m.click('#tab-' + t); const s = await m.$('.card summary'); if (s) await s.click(); }
        const r = await m.evaluate(() => ({ iw: innerWidth, sw: document.documentElement.scrollWidth }));
        const ok = r.iw === vw && r.sw === vw; if (!ok) bad++;
        console.log(`${dev.padEnd(9)} ${(url + (t ? ' ' + t : '')).padEnd(24)} ${ok ? 'ok' : `OVERFLOW: page is ${Math.max(r.iw, r.sw)}px wide on a ${vw}px screen`}`);
      }
    }
    await ctx.close();
  }
  await b.close();
  if (bad) { console.error(`${bad} layout(s) overflow`); process.exit(1); }
  console.log('No sideways scrolling on any phone.');
})();
