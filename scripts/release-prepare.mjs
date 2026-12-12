#!/usr/bin/env node
/*
 * release-prepare — the release commit, written by a script instead of by
 * hand, so preparing a release is an ordinary branch and pull request.
 *
 *   node scripts/release-prepare.mjs patch|minor|<x.y.z> [--date YYYY-MM-DD]
 *
 * It writes exactly what RELEASING.md's steps 1 to 2 ask for and nothing else:
 *
 *   - the version in package.json, linter-render/package.json and both
 *     entries of package-lock.json (what `npm version --workspaces
 *     --include-workspace-root --no-git-tag-version` moves - done here as a
 *     JSON edit, because `npm version` reifies node_modules)
 *   - every offline generated file that carries the version (scripts/generate.mjs:
 *     the peer range, the schema's $id, the rules page, compat.json)
 *   - CHANGELOG.md: the body of `## Unreleased` under a new
 *     `## <version> - <date>` heading, and an empty `## Unreleased` above it
 *
 * and then runs release-check.mjs over the result - the same checks the
 * release workflow runs before it publishes. It creates no commit, no tag and
 * no network request: the tag is made by the release workflow, dispatched
 * from main once this change is merged (RELEASING.md).
 */
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { changelogSections, isUnreleased, headsVersion, releaseProblems } from './release-check.mjs';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.join(HERE, '..');

export function nextVersion(current, level) {
  if (/^\d+\.\d+\.\d+$/.test(level)) return level;
  const [major, minor, patch] = current.split('.').map(Number);
  if (level === 'patch') return `${major}.${minor}.${patch + 1}`;
  if (level === 'minor') return `${major}.${minor + 1}.0`;
  // `major` is left out on purpose: the package stays in 0.x
  // (docs/agents/release.md), and 1.0 is an explicit x.y.z when it is due
  throw new Error(`unknown level "${level}" - patch, minor or an explicit x.y.z`);
}

/* Move the Unreleased body under `## <version> - <date>`. A changelog without
 * an Unreleased section, or with nothing under it, is refused: a release with
 * no notes is the one thing the workflow's gate exists to stop. */
export function moveUnreleased(text, version, date) {
  const sections = changelogSections(text);
  const unreleased = sections.find((s) => isUnreleased(s.heading));
  if (!unreleased) throw new Error('CHANGELOG.md has no "## Unreleased" section to release');
  if (!unreleased.body.trim()) throw new Error('CHANGELOG.md has nothing under "## Unreleased" - nothing to release');
  if (sections.some((s) => headsVersion(s.heading, version))) throw new Error(`CHANGELOG.md already has a "## ${version}" section`);
  return text.slice(0, unreleased.start)
    + `## Unreleased\n\n## ${version} - ${date}\n\n${unreleased.body.trim()}\n\n`
    + text.slice(unreleased.end);
}

/* The three files are written as JSON.stringify( , null, 2) writes them - the
 * form npm keeps them in, and they round-trip byte for byte. */
const json = (value) => `${JSON.stringify(value, null, 2)}\n`;

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const level = args.find((a) => !a.startsWith('--'));
  const at = args.indexOf('--date');
  const date = at >= 0 ? args[at + 1] : new Date().toISOString().slice(0, 10);
  if (!level || !/^\d{4}-\d{2}-\d{2}$/.test(date ?? '')) {
    console.error('usage: node scripts/release-prepare.mjs patch|minor|<x.y.z> [--date YYYY-MM-DD]');
    process.exit(2);
  }
  const file = (rel) => path.join(ROOT, rel);
  const read = (rel) => fs.readFileSync(file(rel), 'utf8');
  const current = JSON.parse(read('package.json')).version;
  const runtime = JSON.parse(read('linter-render/package.json')).version;
  if (runtime !== current) {
    console.error(`package.json is ${current} but linter-render/package.json is ${runtime} - align them first`);
    process.exit(1);
  }
  let version;
  try { version = nextVersion(current, level); } catch (e) { console.error(e.message); process.exit(2); }
  const lock = JSON.parse(read('package-lock.json'));
  if (lock.version !== current || lock.packages['']?.version !== current || lock.packages['linter-render']?.version !== current) {
    console.error(`package-lock.json does not carry ${current} for both packages - run npm install first`);
    process.exit(1);
  }

  // compute every new text before writing any, so a refusal leaves no half-moved tree
  let changelog;
  try { changelog = moveUnreleased(read('CHANGELOG.md'), version, date); } catch (e) { console.error(e.message); process.exit(1); }
  const pkg = JSON.parse(read('package.json'));
  const rt = JSON.parse(read('linter-render/package.json'));
  pkg.version = version;
  rt.version = version;
  lock.version = version;
  lock.packages[''].version = version;
  lock.packages['linter-render'].version = version;
  const writes = {
    'package.json': json(pkg),
    'linter-render/package.json': json(rt),
    'package-lock.json': json(lock),
    'CHANGELOG.md': changelog,
  };
  for (const [rel, text] of Object.entries(writes)) fs.writeFileSync(file(rel), text);
  console.log(`${current} -> ${version}: package.json, linter-render/package.json, package-lock.json, CHANGELOG.md (## ${version} - ${date})`);

  const gen = spawnSync(process.execPath, [path.join(HERE, 'generate.mjs')], { stdio: 'inherit' });
  if (gen.status !== 0) { console.error('npm run generate failed - see above'); process.exit(1); }

  const { problems } = releaseProblems();
  for (const p of problems) console.error(`error: ${p}`);
  if (problems.length) process.exit(1);
  console.log(`ready: review the diff (the "Read before upgrading" bullet decides patch or minor - RELEASING.md), `
    + `commit "release v${version}" on a branch and open a pull request. After the merge: Actions -> Publish to npm -> `
    + 'Run workflow on main with "publish" ticked.');
}
