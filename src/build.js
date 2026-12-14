import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { languageShares, renderers } from './cards.js';
import { client, dataUri } from './github.js';

/**
 * One card per line: `<type> <target> ["text"] [as <name>]`, e.g.
 *   repo octocat/Hello-World
 *   stats octocat as me
 *   header octocat "Building things"
 * Blank lines and lines starting with # are ignored.
 */
export function parseSpec(text) {
  return String(text)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'))
    .map((line) => {
      const m = line.match(/^(\w+)\s+([\w.-]+(?:\/[\w.-]+)?)(?:\s+"([^"]*)")?(?:\s+as\s+([\w.-]+))?$/i);
      if (!m) throw new Error(`Can't read card line: "${line}". Expected "<type> <owner/repo or user> ["text"] [as <name>]".`);
      const type = m[1].toLowerCase();
      if (!renderers[type]) throw new Error(`Unknown card type "${m[1]}". Use one of: ${Object.keys(renderers).join(', ')}.`);
      const target = m[2];
      const needsRepo = type === 'repo' || type === 'release';
      if (needsRepo && !target.includes('/')) throw new Error(`"${line}": ${type} cards take owner/repo.`);
      if (['stats', 'header', 'calendar'].includes(type) && target.includes('/')) throw new Error(`"${line}": ${type} cards take a username.`);
      if (m[3] !== undefined && type !== 'header') throw new Error(`"${line}": only header cards take text.`);
      const slug = target.split('/').pop().toLowerCase();
      const card = { type, target, name: (m[4] || `${type}-${slug}`).toLowerCase() };
      if (m[3] !== undefined) card.text = m[3];
      return card;
    });
}

function releaseData(repo) {
  const releases = repo.releases.nodes.filter((r) => !r.isDraft);
  const latest = releases.find((r) => !r.isPrerelease) || releases[0];
  const perRelease = releases.map((r) => r.releaseAssets.nodes.reduce((n, a) => n + a.downloadCount, 0));
  return {
    name: repo.name,
    tag: latest?.tagName || null,
    date: latest?.publishedAt || null,
    releases: releases.length,
    downloads: perRelease.reduce((a, b) => a + b, 0),
    history: perRelease.slice().reverse(),
  };
}

export async function fetchCardData(gh, { type, target, text }, cache = new Map()) {
  const memo = (key, fn) => {
    if (!cache.has(key)) cache.set(key, fn());
    return cache.get(key);
  };
  if (type === 'repo' || type === 'release' || (type === 'languages' && target.includes('/'))) {
    const [owner, name] = target.split('/');
    const repo = await memo(`repo:${target}`, () => gh.repo(owner, name));
    if (type === 'release') return releaseData(repo);
    if (type === 'languages') return { subtitle: repo.nameWithOwner, items: languageShares([repo.languages.edges]) };
    return {
      name: repo.name,
      description: repo.description,
      language: repo.primaryLanguage,
      stars: repo.stargazerCount,
      forks: repo.forkCount,
      archived: repo.isArchived,
    };
  }
  const user = await memo(`user:${target}`, () => gh.user(target));
  const cal = user.contributionsCollection.contributionCalendar;
  if (type === 'header') {
    return { login: user.login, name: user.name, site: user.websiteUrl, text: text ?? user.bio ?? '' };
  }
  if (type === 'calendar') {
    return { total: cal.totalContributions, weeks: cal.weeks.map((w) => w.contributionDays) };
  }
  if (type === 'languages') {
    return { subtitle: `@${user.login}`, items: languageShares(user.repositories.nodes.map((r) => r.languages.edges)) };
  }
  return {
    login: user.login,
    name: user.name,
    avatar: await memo(`avatar:${target}`, () => dataUri(user.avatarUrl)),
    stars: user.repositories.nodes.reduce((n, r) => n + r.stargazerCount, 0),
    followers: user.followers.totalCount,
    repos: user.repositories.totalCount,
    contributions: user.contributionsCollection.contributionCalendar.totalContributions,
  };
}

/** Render every card in `spec` to `<dir>/<name>.svg` (light) and `<dir>/<name>-dark.svg`. Returns the paths that changed. */
export async function build({ spec, token, dir = 'cards', log = console.log }) {
  const gh = client(token);
  const cards = parseSpec(spec);
  if (!cards.length) throw new Error('No cards to build: the card list is empty.');
  await mkdir(dir, { recursive: true });
  const cache = new Map();
  const changed = [];
  for (const c of cards) {
    const data = await fetchCardData(gh, c, cache);
    for (const theme of ['light', 'dark']) {
      const file = join(dir, `${c.name}${theme === 'dark' ? '-dark' : ''}.svg`);
      const svg = renderers[c.type](data, theme);
      const before = await readFile(file, 'utf8').catch(() => null);
      if (before !== svg) {
        await writeFile(file, svg);
        changed.push(file);
      }
    }
    log(`${c.type} ${c.target} -> ${join(dir, c.name)}.svg`);
  }
  return changed;
}
