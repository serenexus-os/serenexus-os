#!/usr/bin/env node
/**
 * Asserts that every file a package script invokes is tracked by git.
 *
 * Why: "works on my machine, broken on a fresh clone" is a bug class, not a
 * bug. A script added to package.json but never `git add`ed leaves CI green
 * locally and red for everyone else - or worse, green for everyone because the
 * step silently no-ops. We have shipped this three separate times on a sibling
 * project. Thirty lines retires the class.
 */
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

const roots = ['.', ...['packages', 'apps'].flatMap((d) =>
  existsSync(d) ? readdirSync(d).map((n) => join(d, n)) : [])];

const FILE_TOKEN = /(^|[\s'"=])((?:\.\/)?(?:tools|scripts|infra)\/[\w./-]+\.(?:mjs|cjs|js|ts|sql|sh))/g;
const problems = [];

for (const root of roots) {
  const pkgPath = join(root, 'package.json');
  if (!existsSync(pkgPath)) continue;
  const scripts = JSON.parse(readFileSync(pkgPath, 'utf8')).scripts ?? {};
  for (const [name, cmd] of Object.entries(scripts)) {
    for (const m of String(cmd).matchAll(FILE_TOKEN)) {
      const rel = m[2].replace(/^\.\//, '');
      const path = root === '.' ? rel : join(root, rel);
      if (!existsSync(path)) {
        problems.push(`${pkgPath} script "${name}" runs ${path} — file does not exist`);
        continue;
      }
      try {
        execFileSync('git', ['ls-files', '--error-unmatch', path], { stdio: 'ignore' });
      } catch {
        problems.push(`${pkgPath} script "${name}" runs ${path} — NOT TRACKED BY GIT`);
      }
    }
  }
}

if (problems.length) {
  console.error('check:clone failed — these would break on a fresh clone:\n');
  for (const p of problems) console.error('  ' + p);
  process.exit(1);
}
console.log('check:clone ok — every script-referenced file is tracked.');
