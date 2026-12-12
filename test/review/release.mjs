/*
 * The release without a hand-pushed tag (2026-12). Every release up to 0.13.3
 * needed an annotated tag created and pushed from a maintainer's machine;
 * cloud sessions cannot push tags, and 0.13.3 sat on main untagged. Now
 * scripts/release-prepare.mjs writes the release commit, a pull request
 * merges it, and release.yml - dispatched on main with `publish` - creates the
 * tag itself after the gates (RELEASING.md, docs/agents/release.md).
 *
 *   1. release-prepare.mjs: the next version, the Unreleased block under a
 *      dated heading, and the refusals (nothing to release, a section that
 *      exists already)
 *   2. release-check.mjs: the checks the workflow runs before it publishes
 *   3. release.yml keeps the properties nobody can test without a release:
 *      the dispatch input, the main-only refusal, the publish job in the
 *      environment `release`, write access only where a tag or the alias is
 *      written, the tag-push trigger
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { nextVersion, moveUnreleased } from '../../scripts/release-prepare.mjs';
import { releaseProblems } from '../../scripts/release-check.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

export default function ({ section, assert, tempDir }) {
  section('release-prepare: next version and the moved Unreleased block', () => {
    assert(nextVersion('0.13.3', 'patch') === '0.13.4', 'release-prepare: patch 0.13.3 -> 0.13.4');
    assert(nextVersion('0.13.3', 'minor') === '0.14.0', 'release-prepare: minor 0.13.3 -> 0.14.0');
    assert(nextVersion('0.13.3', '1.0.0') === '1.0.0', 'release-prepare: an explicit x.y.z is taken as it is');
    let refused = false;
    try { nextVersion('0.13.3', 'major'); } catch { refused = true; }
    assert(refused, 'release-prepare: `major` is refused - the package stays in 0.x, 1.0 is an explicit version');

    const log = '# Changelog\n\n## Unreleased\n\n### Added\n\n- one\n\n## 0.13.3 - 2026-12-08\n\n- old\n';
    const moved = moveUnreleased(log, '0.13.4', '2026-12-12');
    assert(moved === '# Changelog\n\n## Unreleased\n\n## 0.13.4 - 2026-12-12\n\n### Added\n\n- one\n\n## 0.13.3 - 2026-12-08\n\n- old\n',
      `release-prepare: the Unreleased body moves under the dated heading, an empty Unreleased stays above (${JSON.stringify(moved.slice(0, 90))})`);
    const refuses = (text, version) => { try { moveUnreleased(text, version, '2026-12-12'); return false; } catch { return true; } };
    assert(refuses(moved, '0.13.5'), 'release-prepare: an empty Unreleased block is refused - a release with no notes');
    assert(refuses(log, '0.13.3'), 'release-prepare: a version that already has a section is refused');
    assert(refuses('# Changelog\n\n## 0.13.3\n\n- old\n', '0.13.4'), 'release-prepare: a changelog without Unreleased is refused');
  });

  section('release-check: the gates before a publish', () => {
    const dir = tempDir('release-check');
    const write = (version, runtime, log) => {
      fs.mkdirSync(path.join(dir, 'linter-render'), { recursive: true });
      fs.writeFileSync(path.join(dir, 'package.json'), JSON.stringify({ version }));
      fs.writeFileSync(path.join(dir, 'linter-render', 'package.json'), JSON.stringify({ version: runtime }));
      fs.writeFileSync(path.join(dir, 'CHANGELOG.md'), log);
    };
    const ready = '# Changelog\n\n## Unreleased\n\n## 0.2.1 - 2026-12-12\n\n- one\n';
    write('0.2.1', '0.2.1', ready);
    assert(!releaseProblems({ root: dir, tag: 'v0.2.1' }).problems.length, 'release-check: a prepared release passes');
    assert(releaseProblems({ root: dir, tag: 'v0.2.2' }).problems.some((p) => /does not match/.test(p)),
      'release-check: a tag that names another version is refused');
    write('0.2.1', '0.2.0', ready);
    assert(releaseProblems({ root: dir }).problems.some((p) => /linter-render/.test(p)),
      'release-check: two package versions that differ are refused');
    write('0.2.1', '0.2.1', '# Changelog\n\n## Unreleased\n\n- left\n\n## 0.2.1\n\n- one\n');
    assert(releaseProblems({ root: dir }).problems.some((p) => /under ## Unreleased/.test(p)),
      'release-check: entries left under Unreleased are refused');
    write('0.2.1', '0.2.1', '# Changelog\n\n## Unreleased\n\n## 0.2.10\n\n- one\n');
    assert(releaseProblems({ root: dir }).problems.some((p) => /no "## 0\.2\.1" section/.test(p)),
      'release-check: `## 0.2.10` does not count as the section of 0.2.1');
  });

  section('release.yml: the dispatched release keeps its guards', () => {
    const wf = fs.readFileSync(path.join(ROOT, '.github', 'workflows', 'release.yml'), 'utf8');
    // the jobs, cut at their two-space headers - enough to ask each one what it holds
    const jobs = Object.fromEntries(wf.slice(wf.indexOf('\njobs:\n')).split(/\n(?=  [a-z-]+:\n)/).slice(1)
      .map((block) => [block.match(/^ {2}([a-z-]+):/)[1], block]));
    assert(/^ {2}push:\n {4}tags:\n(?: {6}#.*\n)* {6}- 'v\*\.\*\.\*'$/m.test(wf), 'release.yml: a pushed version tag still starts a release');
    assert(/workflow_dispatch:\n {4}inputs:\n {6}publish:\n[\s\S]*?type: boolean\n {8}default: false/.test(wf),
      'release.yml: the dispatch has a boolean `publish` input, off by default (off = dry run)');
    assert(/GITHUB_REF" != refs\/heads\/main/.test(jobs.verify ?? ''), 'release.yml: a dispatched release is refused from any ref but main');
    assert(/node scripts\/release-check\.mjs --tag "\$TAG"\n/.test(jobs.verify ?? ''), 'release.yml: verify runs release-check.mjs, fatal in a release');
    assert(/already exists/.test(jobs.verify ?? '') && /getRef/.test(jobs.verify ?? ''), 'release.yml: verify refuses a tag that exists already');
    assert(/^ {4}environment: release$/m.test(jobs.publish ?? '') && /id-token: write/.test(jobs.publish ?? ''),
      'release.yml: the publish job runs in the environment `release` and is the one that mints the OIDC token');
    const writers = Object.entries(jobs).filter(([, b]) => /^ {6}contents: write$/m.test(b)).map(([n]) => n).sort();
    assert(writers.join() === 'after-publish,publish', `release.yml: write access only where the tag or the alias is written (${writers.join(', ')})`);
    assert(!/^ {6}id-token: write$/m.test(Object.entries(jobs).filter(([n]) => n !== 'publish').map(([, b]) => b).join('')),
      'release.yml: no job but publish holds id-token: write');
    assert(!/^\s+(?:- )?run: (?:npm ci|npm test)/m.test(jobs.publish ?? ''), 'release.yml: the job with the publishing identity runs no npm ci and no suite');
    assert(/createTag\([\s\S]*createRef/.test(jobs.publish ?? '') && /needs\.verify\.outputs\.tag/.test(jobs['after-publish'] ?? ''),
      'release.yml: the dispatched run creates its own tag, and after-publish reads the tag from verify, not from the ref');
    assert(/workflow_id: 'evals\.yml'/.test(jobs.evals ?? ''), 'release.yml: the dispatched release starts evals.yml, which its own tag cannot');
  });
}
