import assert from 'node:assert/strict';
import { test } from 'node:test';
import { parseSpec } from '../src/build.js';
import { allocate, calendarCard, headerCard, languageShares, languagesCard, releaseCard, repoCard, statsCard } from '../src/cards.js';
import { dotCols, dotText, fitDots } from '../src/dots.js';
import { compact, esc, textWidth, truncate, wrap } from '../src/svg.js';

test('compact numbers', () => {
  assert.equal(compact(0), '0');
  assert.equal(compact(999), '999');
  assert.equal(compact(1000), '1k');
  assert.equal(compact(1234), '1.2k');
  assert.equal(compact(152000), '152k');
  assert.equal(compact(1520000), '1.5m');
});

test('escape', () => {
  assert.equal(esc(`<a href="x">&'`), '&lt;a href=&quot;x&quot;&gt;&amp;&#39;');
});

test('truncate fits the width and adds an ellipsis', () => {
  const s = truncate('a very long repository description that goes on', 12, 100);
  assert.ok(s.endsWith('…'));
  assert.ok(textWidth(s, 12) <= 100);
  assert.equal(truncate('short', 12, 100), 'short');
});

test('wrap keeps to the line limit', () => {
  const lines = wrap('one two three four five six seven eight nine ten eleven twelve', 12, 80, 2);
  assert.equal(lines.length, 2);
  assert.ok(lines[1].endsWith('…'));
  assert.deepEqual(wrap('', 12, 80, 2), []);
  assert.deepEqual(wrap('fits', 12, 80, 2), ['fits']);
});

test('parseSpec', () => {
  assert.deepEqual(parseSpec('# comment\nrepo octocat/Hello-World\n\nstats octocat as Me\nlanguages octocat'), [
    { type: 'repo', target: 'octocat/Hello-World', name: 'repo-hello-world' },
    { type: 'stats', target: 'octocat', name: 'me' },
    { type: 'languages', target: 'octocat', name: 'languages-octocat' },
  ]);
  assert.throws(() => parseSpec('repo octocat'), /owner\/repo/);
  assert.throws(() => parseSpec('stats octocat/x'), /username/);
  assert.throws(() => parseSpec('nope octocat'), /Unknown card type/);
});

test('languageShares sums across repos', () => {
  const shares = languageShares([
    [{ size: 300, node: { name: 'JS', color: '#f1e05a' } }],
    [{ size: 100, node: { name: 'JS', color: '#f1e05a' } }, { size: 100, node: { name: 'Go', color: '#00add8' } }],
  ]);
  assert.deepEqual(shares.map((s) => [s.name, s.pct]), [['JS', 80], ['Go', 20]]);
  assert.deepEqual(languageShares([]), []);
});

const repo = { name: 'Hello <World>', description: 'A & B', language: { name: 'Go', color: '#00add8' }, stars: 1234, forks: 5, archived: true };
const release = { name: 'app', tag: 'v1.2.3', date: '2026-12-12T09:45:52Z', releases: 3, downloads: 1500, history: [10, 500, 990] };
const stats = { login: 'octocat', name: 'The Octocat', avatar: null, stars: 10, followers: 20, repos: 3, contributions: 400 };
const langs = { subtitle: '@octocat', items: [{ name: 'Go', color: '#00add8', pct: 75 }, { name: 'C', color: null, pct: 25 }] };

for (const theme of ['light', 'dark']) {
  test(`cards render (${theme})`, () => {
    for (const svg of [repoCard(repo, theme), releaseCard(release, theme), statsCard(stats, theme), languagesCard(langs, theme)]) {
      assert.match(svg, /^<svg [^>]*width="424" height="164"/);
      assert.ok(svg.trimEnd().endsWith('</svg>'));
      assert.doesNotMatch(svg, /<World>|A & B/, 'text is escaped');
      assert.doesNotMatch(svg, /undefined|NaN/);
    }
  });
}

test('release card without releases', () => {
  const svg = releaseCard({ name: 'app', tag: null, date: null, releases: 0, downloads: 0, history: [] }, 'light');
  assert.match(svg, /no releases/);
  assert.doesNotMatch(svg, /#ff3b30"\/>(?!.*blink)/, 'no accent bar column without releases');
});

test('dot-matrix font', () => {
  assert.equal(dotCols('1'), 5);
  assert.equal(dotCols('11'), 11);
  assert.equal(dotCols('1.1'), 5 + 1 + 2 + 1 + 5);
  assert.equal(fitDots('short', 100), 'short');
  const cut = fitDots('a very long repository name', 40);
  assert.ok(cut.endsWith('..') && dotCols(cut) <= 40);
  const lit = (dotText('1', 0, 0, 3, { on: '#fff' }).match(/<circle/g) || []).length;
  assert.equal(lit, 10, 'the 1 glyph has 10 dots');
  assert.match(dotText('?', 0, 0, 3, { on: '#fff', off: '#111' }), /<pattern id="p3"/);
  assert.equal(dotText('ü', 0, 0, 3, { on: '#fff' }), dotText('?', 0, 0, 3, { on: '#fff' }), 'unknown chars fall back to ?');
});

test('allocate splits columns by share', () => {
  assert.deepEqual(allocate([{ pct: 50 }, { pct: 30 }, { pct: 20 }], 10), [5, 3, 2]);
  const out = allocate([{ pct: 64.9 }, { pct: 19.7 }, { pct: 9.6 }, { pct: 3.5 }, { pct: 1.8 }, { pct: 0.5 }], 44);
  assert.equal(out.reduce((a, b) => a + b, 0), 44);
});

test('parseSpec reads header text', () => {
  assert.deepEqual(parseSpec('header octocat "Hello, world" as top'), [{ type: 'header', target: 'octocat', name: 'top', text: 'Hello, world' }]);
  assert.deepEqual(parseSpec('calendar octocat'), [{ type: 'calendar', target: 'octocat', name: 'calendar-octocat' }]);
  assert.throws(() => parseSpec('repo a/b "text"'), /only header/);
  assert.throws(() => parseSpec('calendar a/b'), /username/);
});

const days = (n, start) =>
  Array.from({ length: n }, (_, i) => {
    const d = new Date(Date.parse(start) + i * 864e5).toISOString().slice(0, 10);
    return { date: d, contributionCount: i % 5, contributionLevel: ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'][i % 5] };
  });

for (const theme of ['light', 'dark']) {
  test(`wide cards render (${theme})`, () => {
    const all = days(371, '2025-12-07');
    const weeks = Array.from({ length: 53 }, (_, w) => all.slice(w * 7, w * 7 + 7));
    const withText = headerCard({ login: 'octocat', name: 'Octo <cat>', site: 'https://example.com/', text: 'Hi & bye' }, theme);
    const plain = headerCard({ login: 'octocat', name: null, site: null, text: '' }, theme);
    const cal = calendarCard({ total: 1234, weeks }, theme);
    for (const svg of [withText, plain, cal]) {
      assert.match(svg, /^<svg [^>]*width="872"/);
      assert.doesNotMatch(svg, /undefined|NaN|<cat>|Hi & bye/);
    }
    assert.match(withText, /class="tick"/);
    assert.doesNotMatch(plain, /class="tick"/);
    assert.equal((cal.match(/<circle cx="[\d.]+" cy="[\d.]+" r="5.40"/g) || []).length, 371, 'one dot per day');
  });
}
