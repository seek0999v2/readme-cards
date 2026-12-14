// GitHub Action entry point. No dependencies: inputs come from INPUT_* env vars.
import { execFileSync } from 'node:child_process';
import { build } from './build.js';

const input = (name, fallback = '') => (process.env[`INPUT_${name.toUpperCase()}`] ?? fallback).trim() || fallback;
const git = (...args) => execFileSync('git', args, { stdio: 'inherit' });

try {
  const dir = input('path', 'cards');
  const changed = await build({ spec: input('cards'), token: input('token', process.env.GITHUB_TOKEN), dir });

  if (!changed.length) {
    console.log('Cards are up to date.');
  } else if (input('commit', 'true') === 'true') {
    git('config', 'user.name', 'github-actions[bot]');
    git('config', 'user.email', '41898282+github-actions[bot]@users.noreply.github.com');
    git('add', '--', dir);
    git('commit', '-m', input('commit-message', 'Update README cards'));
    git('push');
  } else {
    console.log(`Updated ${changed.length} file(s); commit is off, leaving them in the working tree.`);
  }
} catch (err) {
  console.log(`::error::${err.message}`);
  process.exitCode = 1;
}
