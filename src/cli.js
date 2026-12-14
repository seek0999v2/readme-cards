#!/usr/bin/env node
// Build cards locally:  GITHUB_TOKEN=... node src/cli.js "repo octocat/Hello-World" "stats octocat" [--out cards]
import { build } from './build.js';

const args = process.argv.slice(2);
const outAt = args.indexOf('--out');
const dir = outAt >= 0 ? args.splice(outAt, 2)[1] : 'cards';

if (!args.length) {
  console.log('Usage: node src/cli.js "<type> <target> [as <name>]" ... [--out <dir>]');
  console.log('Types: repo owner/repo, release owner/repo, stats user, languages user|owner/repo');
  process.exit(1);
}

try {
  const changed = await build({ spec: args.join('\n'), token: process.env.GITHUB_TOKEN || process.env.GH_TOKEN, dir });
  console.log(`${changed.length} file(s) written to ${dir}/`);
} catch (err) {
  console.error(err.message);
  process.exit(1);
}
