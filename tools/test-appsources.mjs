// Offline tests for tools/appsources.mjs and the queue it feeds (decision 108).
import assert from 'node:assert/strict';
import { AI_NAME, AI_DESC, COMPANY, cacAttachments, cacRows, awesomeLinks, sellerMatches, charts, china, homebrew, collect, SOURCES } from './appsources.mjs';
import { queueFrom, research, PH_REDIRECT } from './autoresearch.mjs';

// App names that say AI, in several languages; plain messengers don't.
for (const n of ['ChatGPT', 'Gemini AI Assistant', 'Asistente IA', '豆包 - 字节跳动旗下AI智能助手', 'مساعد الذكاء', 'Copilot']) assert.ok(AI_NAME.test(n), n);
for (const n of ['WhatsApp Messenger', 'Chat for Telegram', 'Maps', 'Paint', 'Google Chat']) assert.ok(!AI_NAME.test(n), n);
assert.ok(AI_DESC.test('Private desktop AI chat application')); assert.ok(!AI_DESC.test('Window manager for macOS'));
assert.ok(COMPANY.test('Beijing Qihoo Technology Co Ltd')); assert.ok(!COMPANY.test('Jakub Drozd')); assert.ok(!COMPANY.test('文吉 李'));

// CAC page: attachment links, newest first.
const page = '<a href="/cms/pub/interact/downloadfile.jsp?filepath=A&amp;fText=x">2024</a><a href="/cms/pub/interact/downloadfile.jsp?filepath=B&amp;fText=y">2026</a>';
assert.deepEqual(cacAttachments(page), ['https://www.cac.gov.cn/cms/pub/interact/downloadfile.jsp?filepath=B&fText=y', 'https://www.cac.gov.cn/cms/pub/interact/downloadfile.jsp?filepath=A&fText=x']);
// CAC tables from pdftotext -tsv: columns from the header, rows anchored on the numbers; a wrapped company name and a
// filing code that spills into the company column are handled; a page footer is ignored.
const w = (page, left, top, text, width = 20) => `5\t${page}\t1\t1\t1\t1\t${left}\t${top}\t${width}\t10\t96\t${text}`;
const tsv = ['level\tpage_num\tpar_num\tblock_num\tline_num\tword_num\tleft\ttop\twidth\theight\tconf\ttext',
  w(1, 46, 90, '序号'), w(1, 82, 90, '属地'), w(1, 138, 90, '模型名称'), w(1, 237, 90, '备案单位'), w(1, 377, 90, '备案号'),
  w(1, 240, 108, '北京百度网讯科技有限'), w(1, 56, 119, '1', 5), w(1, 80, 120, '北京市'), w(1, 150, 120, '文心一言'), w(1, 380, 120, 'Beijing-WenXinYiYan-20230821', 90), w(1, 250, 131, '公司'),
  w(1, 56, 160, '2', 5), w(1, 80, 160, '上海市'), w(1, 150, 160, 'abab'), w(1, 240, 160, 'Shanghai-Abab'), w(1, 260, 160, '上海稀宇科技有限公司', 60),
  w(1, 300, 500, '第1页，共24页'),
].join('\n');
const rows = cacRows(tsv);
assert.deepEqual(rows.map((r) => [r.name, r.company, r.region]), [['文心一言', '北京百度网讯科技有限公司', '北京市'], ['abab', '上海稀宇科技有限公司', '上海市']]);

// Awesome lists: only app and tool sections, never articles, GitHub links or blog posts.
const md = '# Awesome\n## Articles\n- [A story](https://wired.com/story/x) - news\n## Chat apps\n- [Acme Chat](https://acme.ai/) - An AI chat app.\n- [Repo](https://github.com/x/y) - code\n- [Post](https://acme.ai/blog/launch) - launch\n## Models\n- [Big model](https://model.example/) - weights\n';
assert.deepEqual(awesomeLinks(md, 'https://raw.githubusercontent.com/o/r/main/README.md').map((c) => [c.name, c.website, c.source_url]), [['Acme Chat', 'https://acme.ai/', 'https://github.com/o/r/blob/main/README.md']]);

// Makers: the App Store seller must share a meaningful word with the maker.
assert.ok(sellerMatches('Moonshot AI Ltd', 'Moonshot AI')); assert.ok(!sellerMatches('Jakub Drozd', 'Moonshot AI')); assert.ok(sellerMatches('Google LLC', 'Google'));

// Charts: AI apps from the top charts, with where they chart.
{ const feed = { feed: { entry: [{ 'im:name': { label: 'Claude by Anthropic' }, id: { label: 'https://apps.apple.com/sa/app/id1?uo=2', attributes: { 'im:id': '1' } }, 'im:artist': { label: 'Anthropic PBC' } }, { 'im:name': { label: 'Calculator' }, id: { attributes: { 'im:id': '2' } } }] } };
  const c = await charts({ countries: ['SA'], pause: 0, fetchImpl: async () => new Response(JSON.stringify(feed)) });
  assert.equal(c.length, 1); assert.equal(c[0].apple_id, '1'); assert.equal(c[0].from, 'app_store_charts'); assert.equal(c[0].charts.length, 6); }

// China: an App Store app counts only when its name is the filed name and a company sells it.
{ const html = '<a href="/cms/pub/interact/downloadfile.jsp?filepath=A&amp;fText=x">x</a>';
  const prev = { files: { 'https://www.cac.gov.cn/cms/pub/interact/downloadfile.jsp?filepath=A&fText=x': { at: '2026-12-01T00:00:00Z', rows: [['智谱清言（ChatGLM）', '北京智谱华章科技有限公司', '北京市'], ['Moonshot', '北京月之暗面科技有限公司', '北京市'], ['日日新', '上海商汤科技开发有限公司', '上海市'], ['AI', 'x', 'y']] } } };
  const store = { '智谱清言': [{ trackId: 7, trackName: '智谱清言 - 一站式解放AI生产力', sellerName: 'Beijing Knowledge Atlas Technology Joint Stock Company Limited', trackViewUrl: 'https://apps.apple.com/cn/app/id7' }], Moonshot: [{ trackId: 8, trackName: 'Moonshot', sellerName: 'Jakub Drozd' }], 日日新: [{ trackId: 9, trackName: '日日新', sellerName: 'Hangzhou Jieqi Health Management Co.,Ltd', description: '戒欺本草-日日新APP是一款专为爱好中医的用户打造的应用' }] };
  const fetchImpl = async (u) => (u.includes('cac.gov.cn/2024') ? new Response(html) : new Response(JSON.stringify({ results: store[new URL(u).searchParams.get('term')] || [] })));
  const r = await china({ prev, fetchImpl, pause: 0, now: new Date('2026-12-13T00:00:00Z') });
  assert.equal(r.candidates.length, 1); assert.equal(r.candidates[0].apple_id, '7'); assert.equal(r.candidates[0].country, 'cn'); assert.equal(r.candidates[0].from, 'cac');
  assert.equal(r.looked_up, 3, 'a generic name ("AI") is not looked up'); }

// Homebrew: casks whose description says AI, with their homepage.
{ const casks = [{ token: 'anythingllm', name: ['AnythingLLM'], desc: 'Private desktop AI chat application', homepage: 'https://anythingllm.com/' }, { token: 'rectangle', name: ['Rectangle'], desc: 'Move and resize windows', homepage: 'https://rectangleapp.com/' }];
  const c = await homebrew({ fetchImpl: async () => new Response(JSON.stringify(casks)) });
  assert.deepEqual(c.map((x) => x.key), ['brew:anythingllm']); }

// A failing source keeps its last candidates; fresh ones aren't re-read.
{ const prev = { sources: { spaces: { checked_at: '2026-12-01T00:00:00Z', count: 1, candidates: [{ key: 'space:a/b' }] }, homebrew: { checked_at: '2026-12-13T00:00:00Z', count: 1, candidates: [{ key: 'brew:x' }] } } };
  const fns = Object.fromEntries(SOURCES.map((s) => [s, async () => { throw new Error(`${s} down`); }]));
  const out = await collect({ prev, now: new Date('2026-12-13T01:00:00Z'), fns, log: () => {} });
  assert.deepEqual(out.sources.spaces.candidates, [{ key: 'space:a/b' }]); assert.equal(out.sources.spaces.error, 'spaces down');
  assert.equal(out.sources.homebrew.error, undefined, 'read an hour ago: not read again'); }

// The queue: sources taken in turn; Product Hunt redirect links left out.
{ const disc = { app_store: { apps: [{ id: 1, name: 'A' }, { id: 2, name: 'B' }] }, product_hunt: { launches: [{ url: 'https://www.producthunt.com/products/x', website: 'https://www.producthunt.com/r/ABC?utm=1' }, { url: 'p2', website: 'https://ok.example/' }] } };
  const q = queueFrom(disc, { sources: { homebrew: { candidates: [{ key: 'brew:h', from: 'homebrew' }] }, spaces: { candidates: [{ key: 'apple:1', from: 'x' }] } } });
  assert.deepEqual(q.map((c) => c.key), ['apple:1', 'ph:p2', 'brew:h', 'apple:2']);
  assert.ok(PH_REDIRECT.test('https://www.producthunt.com/r/ABC')); }

// research: a site without an App Store listing must say AI; the same site from two sources is listed once.
{ const pages = { 'https://notes.example/': 'A notes app for your team.', 'https://chat.example/': 'Chat with our AI assistant. Start for free.' };
  const fetchImpl = async (u) => (u.endsWith('/robots.txt') ? new Response('') : pages[u] ? new Response(pages[u]) : new Response('no', { status: 404 }));
  const queue = [{ key: 'wd:Q1', from: 'wikidata', name: 'Notes', website: 'https://notes.example/' }, { key: 'brew:chat', from: 'homebrew', name: 'Chat', website: 'https://chat.example/' }, { key: 'awesome:chat.example', from: 'awesome_list', name: 'Chat', website: 'https://chat.example/' }];
  const known = () => false; known.site = () => false;
  const out = await research({ queue, known, fetchImpl, now: '2026-12-13T00:00:00Z', log: () => {} });
  assert.equal(out.state.apps['wd:Q1'].skipped, "its pages don't say AI");
  assert.equal(out.records.length, 1); assert.equal(out.records[0].discovered_via.source, 'homebrew');
  assert.equal(out.state.apps['awesome:chat.example'].skipped, 'already researched from another source'); }
// Decision 112: "assistant" alone isn't AI; universities and events aren't makers of AI apps.
{ const m = await import('./appsources.mjs');
  assert.equal(m.AI_NAME_STRICT.test('Drill Press Assistant'), false); assert.equal(m.AI_NAME_STRICT.test('Kimi AI'), true);
  assert.equal(m.NOT_APP.test('NVIDIA AI Summit India'), true); assert.equal(m.ACADEMIC.test('University of Helsinki'), true); }
console.log('App sources tests passed.');
