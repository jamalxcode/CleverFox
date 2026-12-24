// Offline tests for the data branch's safety (review issue 1): tools/restore-data.sh stops on anything but a
// missing branch, and tools/save-data.sh never overwrites the branch with imports that look incomplete.
// Uses local git repositories only.
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, existsSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync, execFileSync } from 'node:child_process';

const tools = dirname(fileURLToPath(import.meta.url));
const base = mkdtempSync(join(tmpdir(), 'cf-review-pipeline-'));
const git = (cwd, ...args) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args], { cwd, encoding: 'utf8' });
const run = (script, cwd, env = {}) => spawnSync('bash', [join(tools, script), ...(script === 'save-data.sh' ? ['Test save'] : [])], { cwd, encoding: 'utf8', env: { ...process.env, GITHUB_REPOSITORY: 'x/y', RETRY_SECONDS: '0', ...env } });

const remote = join(base, 'remote.git'); git(base, 'init', '-q', '--bare', remote);
const site = join(base, 'site'); mkdirSync(site); git(site, 'init', '-q');
const env = { DATA_REMOTE: remote, SAVE_DATA_WORK: join(base, 'work') };
const imports = (files) => { rmSync(join(site, 'data'), { recursive: true, force: true }); mkdirSync(join(site, 'data', 'imported'), { recursive: true }); for (const [f, n] of Object.entries(files)) writeFileSync(join(site, 'data', 'imported', f), JSON.stringify('x'.repeat(n))); };
const branchFiles = () => git(remote, 'ls-tree', '-r', '--name-only', 'data', 'imported/').trim().split('\n').map((p) => p.slice(9)).sort();
const head = () => git(remote, 'rev-parse', 'data').trim();

// Restore: no branch yet is fine and starts empty.
imports({});
let r = run('restore-data.sh', site, env);
assert.equal(r.status, 0, r.stdout + r.stderr); assert.match(r.stdout, /No data branch yet/);

// Save: the first save creates the branch.
imports({ 'models.json': 10000, 'providers.json': 5000, 'x.json': 300 });
r = run('save-data.sh', site, env);
assert.equal(r.status, 0, r.stdout + r.stderr); assert.match(r.stdout, /first save/);
assert.deepEqual(branchFiles(), ['models.json', 'providers.json', 'x.json']);
const head1 = head();

// Restore brings them back.
imports({});
r = run('restore-data.sh', site, env);
assert.equal(r.status, 0, r.stdout + r.stderr);
assert.ok(existsSync(join(site, 'data', 'imported', 'models.json')));

// Restore stops when the branch can't be read (an unreachable remote), never "no data branch yet".
imports({});
r = run('restore-data.sh', site, { ...env, DATA_REMOTE: join(base, 'missing.git') });
assert.notEqual(r.status, 0, 'an unreachable remote stops the run'); assert.doesNotMatch(r.stdout, /No data branch yet/);

// Save refuses imports that lack a file on the branch (a failed restore, then one scan).
imports({ 'x.json': 300 });
r = run('save-data.sh', site, env);
assert.notEqual(r.status, 0, 'missing files: not saved'); assert.match(r.stdout, /models\.json is on the data branch but missing here/);
assert.equal(head(), head1, 'branch untouched');

// Save refuses a catalog file under half its size.
imports({ 'models.json': 1000, 'providers.json': 5000, 'x.json': 300 });
r = run('save-data.sh', site, env);
assert.notEqual(r.status, 0); assert.match(r.stdout, /models\.json shrank/);
assert.equal(head(), head1, 'branch untouched');

// Save refuses when it can't read the branch at all.
imports({ 'models.json': 10000, 'providers.json': 5000, 'x.json': 300 });
r = run('save-data.sh', site, { ...env, DATA_REMOTE: join(base, 'missing.git') });
assert.notEqual(r.status, 0); assert.match(r.stdout, /Could not read the data branch/);

// A normal save (files grown, a non-catalog file smaller, a new file) goes through.
imports({ 'models.json': 11000, 'providers.json': 4500, 'x.json': 100, 'recheck.json': 200 });
r = run('save-data.sh', site, env);
assert.equal(r.status, 0, r.stdout + r.stderr);
assert.ok(branchFiles().includes('recheck.json')); assert.notEqual(head(), head1);

// A deliberate clean-up can still save with SAVE_DATA_ALLOW_SHRINK=1.
imports({ 'models.json': 11000, 'providers.json': 4500, 'x.json': 100 });
r = run('save-data.sh', site, { ...env, SAVE_DATA_ALLOW_SHRINK: '1' });
assert.equal(r.status, 0, r.stdout + r.stderr); assert.match(r.stdout, /Saving anyway/);
assert.ok(!branchFiles().includes('recheck.json'));

// The workflow uses both scripts.
const wf = readFileSync(join(tools, '..', '.github', 'workflows', 'pages.yml'), 'utf8');
assert.match(wf, /run: bash tools\/restore-data\.sh/); assert.doesNotMatch(wf, /else echo "No data branch yet\."/);
assert.match(wf, /bash tools\/save-data\.sh/);

rmSync(base, { recursive: true, force: true });
console.log('review-pipeline: all tests passed');
