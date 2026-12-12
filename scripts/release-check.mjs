#!/usr/bin/env node
/*
 * release-check — may this checkout be published as the version it claims?
 *
 *   node scripts/release-check.mjs                  the checks, for package.json's version
 *   node scripts/release-check.mjs --tag v1.2.3     ... and the tag has to name that version
 *   node scripts/release-check.mjs --warn           report, never fail (the dry run)
 *
 * The release workflow (.github/workflows/release.yml) runs this before
 * anything reaches the registry, on a tag push and on a dispatched release
 * alike, and `release-prepare.mjs` runs it on what it wrote. Each check
 * stands for a release that went out wrong once:
 *
 *   - both package.json files carry ONE version. The runtime is published
 *     from the same commit and named as the linter's peer by a minor range,
 *     so a version that lags publishes a pair that cannot be installed
 *     together.
 *   - the tag names that version. The tag is the claim, package.json is what
 *     gets published, and npm never lets a burned number be reused.
 *   - CHANGELOG.md has a `## <version>` section and nothing under
 *     `## Unreleased`. The section IS the release notes (the workflow quotes
 *     it); 0.6.0 and 0.6.1 were both tagged with their entries still under
 *     Unreleased, and the two versions people installed had no notes. The
 *     heading is matched the way the notes step matches it, so `## 0.2.10`
 *     cannot satisfy a 0.2.1 release.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

/* The changelog as sections: `## ` headings at the start of a line, each with
 * its heading line and its body. Shared with release-prepare.mjs, which moves
 * the Unreleased body under a new heading. */
export function changelogSections(text) {
  const out = [];
  const re = /^## (.*)$/gm;
  let m;
  while ((m = re.exec(text))) out.push({ heading: m[1].trim(), start: m.index, bodyStart: m.index + m[0].length });
  out.forEach((s, i) => { s.end = i + 1 < out.length ? out[i + 1].start : text.length; s.body = text.slice(s.bodyStart, s.end); });
  return out;
}

export const isUnreleased = (heading) => /^unreleased\b/i.test(heading);
export const headsVersion = (heading, version) =>
  new RegExp('^' + version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '( |$)').test(heading);

/* Every problem, as a sentence that says what to do. Empty: publishable. */
export function releaseProblems({ root = ROOT, tag } = {}) {
  const read = (rel) => fs.readFileSync(path.join(root, rel), 'utf8');
  const version = JSON.parse(read('package.json')).version;
  const runtime = JSON.parse(read('linter-render/package.json')).version;
  const problems = [];
  if (runtime !== version) {
    problems.push(`package.json is ${version} but linter-render/package.json is ${runtime} - bump both `
      + '(node scripts/release-prepare.mjs <patch|minor|x.y.z>)');
  }
  if (tag !== undefined && tag !== `v${version}`) {
    problems.push(`tag ${tag} does not match package.json (v${version})`);
  }
  const sections = changelogSections(read('CHANGELOG.md'));
  const unreleased = sections.find((s) => isUnreleased(s.heading));
  const left = unreleased ? unreleased.body.trim() : '';
  if (left) {
    problems.push(`CHANGELOG.md still has entries under ## Unreleased - move them under ## ${version} before releasing `
      + `(node scripts/release-prepare.mjs does it):\n${left.slice(0, 400)}`);
  }
  if (!sections.some((s) => headsVersion(s.heading, version))) {
    problems.push(`CHANGELOG.md has no "## ${version}" section - the version being published needs one`);
  }
  return { version, problems };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const at = args.indexOf('--tag');
  const tag = at >= 0 ? args[at + 1] : undefined;
  if (at >= 0 && !tag) { console.error('--tag needs a value'); process.exit(2); }
  const warn = args.includes('--warn');
  const { version, problems } = releaseProblems({ tag });
  const annotate = process.env.GITHUB_ACTIONS === 'true';
  for (const p of problems) {
    // one annotation per problem, its first line - the rest is on the log
    if (annotate) console.log(`::${warn ? 'warning' : 'error'}::${p.split('\n')[0]}`);
    console.error(`${warn ? 'warning' : 'error'}: ${p}`);
  }
  if (!problems.length) console.log(`release check ok: v${version}, both packages agree, ## ${version} exists, nothing left under Unreleased`);
  else if (warn) console.log(`release check: ${problems.length} problem(s) a release run would refuse - reported only`);
  process.exit(problems.length && !warn ? 1 : 0);
}
