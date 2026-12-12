# Releasing

Two packages go to npm from **one** version tag:

| Package | What it is |
| --- | --- |
| `@abap2ui5/linter` | CLI, library and GitHub Action (~750 kB, no dependencies) |
| `@abap2ui5/linter-render` | the UI5 runtime the render gate serves (`@openui5/*` + playwright) |

Everything mechanical lives in `.github/workflows/release.yml`; its header
comment is the reference. This file is the human checklist.

## The point of no return

A published npm version can **never** be replaced or re-used, and unpublishing
is only allowed within 72 hours (and only while nothing depends on it). So the
one irreversible act in this whole process is `npm publish`. Everything before
it is reversible: a branch, a tag, a GitHub release, even a wrong version in
`package.json` can be deleted, moved or corrected.

A mistake is therefore never fatal — it costs a version number. Publish
`0.1.0`, notice something is wrong, fix it, publish `0.1.1`. Nothing installed
breaks, because nobody can have installed the broken one yet.

## One-time setup

1. The npm organisation `abap2ui5` must exist and own the scope
   (npmjs.com → *Add Organization*, free for public packages). Without it every
   publish fails with a 404 on the scope.
2. The **first** publish of each package is manual, from a maintainer's
   machine — npm can only configure trusted publishing for a package that
   already exists:

   ```sh
   npm login
   npm publish -w @abap2ui5/linter-render --access public
   npm publish --access public
   ```

   `--access public` because a scoped package is private by default. No
   `--provenance` here: npm only generates provenance from a supported CI and
   aborts anywhere else.
3. On npmjs.com → each package → *Settings* → *Trusted Publisher*: this
   repository, workflow file `release.yml`, environment `release`. From then on
   the workflow publishes with no token at all.
4. On GitHub → *Settings* → *Environments*: the environment `release`, with a
   deployment rule admitting the tags `v*.*.*` (a pushed tag) and the branch
   `main` (a dispatched release), and required reviewers if a second pair of
   eyes should approve each release. The `publish` job runs in it and is the
   only job that may mint the OIDC token; its approval is asked after every
   gate is green and, on a dispatched release, before the tag exists - a
   release turned down there leaves nothing to delete.

### The rename of the runtime package

Up to 0.7.0 the runtime was published as `@abap2ui5/render-runtime`. The
name suggested the framework's runtime (`@abap2ui5/node-runtime` sits in the
same scope), so from the next release on it is `@abap2ui5/linter-render`. For
npm that is a new package, so it gets the bootstrap above once more, on the
release that introduces it:

1. Bump both versions as in *Every release* and merge. **Before** releasing
   it, publish the new name by hand from that commit:

   ```sh
   npm publish -w @abap2ui5/linter-render --access public
   ```

2. On npmjs.com → `@abap2ui5/linter-render` → *Settings* → *Trusted
   Publisher*: this repository, `release.yml`.
3. Release it (dispatch or tag). The workflow finds `@abap2ui5/linter-render` at that version
   already on the registry, skips it and publishes the linter.
4. Retire the old name - it stays installable, npm only prints the notice:

   ```sh
   npm deprecate @abap2ui5/render-runtime "renamed to @abap2ui5/linter-render - npm i -D @abap2ui5/linter-render"
   ```

Nothing is published under the old name any more. The linter still looks it
up after the new one and keeps it as an optional peer at the range of the
lines it has (`LEGACY` in `scripts/peer-range.mjs`), so a project that
installed it keeps a working render gate across the linter upgrade.

## Which number

The package stays in `0.x` (`docs/agents/release.md`), where npm's caret
treats the MINOR as the breaking digit: `^0.8.3` takes 0.8.9 and never
0.9.0. So the choice is about what a consumer has to do, not about how much
changed:

- **minor** when a consumer has to act before the upgrade is green: a file
  this release writes that an older release misreads (the baseline), a
  config that worked and is refused now, a renamed rule id or export, a
  finding a downstream corpus has to waive or fix, a stale baseline entry it
  has to drop. The CHANGELOG's *Read before upgrading* says which, and its
  first bullet names the number and why.
- **patch** when the lockfile bump is the whole upgrade: fixes, new rules
  that are silent on the downstream corpora, new exports, speed.

0.9.0 was a minor for the reasons the first bullet of its CHANGELOG section
lists.

## Every release

A release is a pull request and a button. Nobody creates or pushes a tag:
the workflow does it, after the gates (`.github/workflows/release.yml`, path
A). This exists because every release before it needed an annotated tag
pushed by hand from a maintainer's machine - cloud agent sessions cannot push
tags at all, and hand-run release scripts failed locally on a lost execute
bit and on zsh's `!` history expansion.

1. **Prepare the release commit on a branch.**

   ```sh
   node scripts/release-prepare.mjs patch      # or: minor, or an explicit 0.14.0
   ```

   It moves both versions (package.json, linter-render/package.json, both
   lockfile entries), regenerates every offline file that carries the version
   (`npm run generate`), moves the body of `## Unreleased` under
   `## X.Y.Z - <today>` with an empty `## Unreleased` above it, and runs
   `scripts/release-check.mjs` - the checks the workflow runs before it
   publishes. It refuses an empty Unreleased block, a version that already
   has a section, and two packages that disagree. No commit, no tag, no
   network. Read the diff: the *Read before upgrading* entries decide patch
   or minor (*Which number*, above). Steps 1c and 1e below are still yours
   when they apply.

2. **Commit `release vX.Y.Z`, open the pull request, merge it.** CI runs on it
   like on any other change.

3. **Dispatch the release from `main`.** *Actions → Publish to npm → Run
   workflow*, branch `main`, tick **publish** - or
   `gh workflow run release.yml --ref main -f publish=true`. The run:

   - refuses a dispatch from any ref but `main`, a tag `vX.Y.Z` that already
     exists, two package versions that differ, a CHANGELOG without a
     `## X.Y.Z` section or with entries left under Unreleased;
   - runs the full suite (render half included), packs both tarballs and
     smoke-tests the linter's as an installed package (job `verify`);
   - waits for the approval of the environment `release`, then creates the
     annotated tag `vX.Y.Z` (`release vX.Y.Z`) on the dispatched commit and
     publishes runtime-then-linter (job `publish`);
   - moves `v0` and writes the GitHub release from the CHANGELOG section
     (job `after-publish`), and dispatches `evals.yml` on the new tag (job
     `evals`) - a tag created with the workflow's token starts no workflow
     by itself, so everything a pushed tag sets off happens in this run.

4. **Confirm** that the tag and the versions arrived:

   ```sh
   git ls-remote --tags origin | grep vX.Y.Z
   npm view @abap2ui5/linter version
   ```

### What the release commit contains, and why

`release-prepare.mjs` does 1, 1b, 1d and 2 of this list; it is kept as the
reference of what each step is for, and as the procedure when the script is
not at hand.

```sh
# 1. Both versions in one bump - the workspace and the root have to agree
npm version patch|minor|major --workspaces --include-workspace-root --no-git-tag-version

# 1b. `npm version` moves versions and NO dependency range, so the optional
#     peer range on @abap2ui5/linter-render has to follow. It is GENERATED:
npm run sync-peer-range
#     which writes ">=<floor> <next breaking runtime line>", e.g.
#       "peerDependencies": { "@abap2ui5/linter-render": ">=0.8.0 <0.9.0" }
#     `npm test` fails while the committed range is not the generated one.
#     That gate exists because this step was missed for three releases running
#     while the range was a hand-extended union (`^0.1.0 || ^0.2.0 || ...`,
#     one clause per minor forever), and an out-of-range OPTIONAL peer is an
#     ERESOLVE error, not a warning: the matching pair was the one npm refused
#     to install.
#
#     Only the LOWER bound is a decision, and it lives in the script as FLOOR.
#     Raising it is an install failure for everyone still on that line, so it
#     is justified only by something the linter genuinely cannot work without -
#     not by the range looking untidy. (A missing `less-openui5` is NOT such a
#     reason: a screenshot then comes back unstyled and the gate does not care.)

# 1c. Moving to a new OpenUI5 release is THREE files, not one: the @openui5
#     pins in linter-render/package.json, data/properties.json
#     (npm run generate-metadata) and data/icons.json
#     (npm run generate-icons, needs network). `npm test` fails while the
#     three disagree - the two data files answer `@since` from the version
#     they were generated at, and the render gate loads whatever the runtime
#     pins, so a half-moved release makes the two gates judge the same
#     control differently.

# 1d. Three generated artefacts carry the version, so they follow the bump:
#     data/abap2ui5lint.schema.json ($id names the tag, never main - an editor
#     must not validate a pinned config against rules main happens to hold),
#     site/index.html (the page follows main while every consumer pins, so
#     it stamps the release it was generated from) and data/compat.json
#     (its `linter` has to match package.json - it is what app-template's
#     pin checks and the VS Code extension read to learn which framework
#     releases this linter line understands).
npm run generate-schema && npm run generate-rules-page && npm run generate-compat
#     `npm test` fails while any of them is stale, so this cannot be forgotten -
#     but running it here keeps the release commit a single coherent diff.
#     generate-compat keeps `framework.mirrored` as committed; it moves only
#     with `-- --local <abap2UI5 checkout>`, after a mirror sync.

# 1e. The eval baselines are re-scored by evals.yml on the tag. A NEW answer
#     set - a model or a tooling setup worth measuring this release - is the
#     manual half (experimental/evals/README.md, "Per release"); commit its
#     answers and its results/<date>-<label>.json before releasing.

# 2. Rename the CHANGELOG.md "Unreleased" heading to the new version. The
#     release run refuses a version that has no section, or one that still
#     has entries under Unreleased, so a forgotten rename costs a red run
#     rather than a release with no notes.
```

### By a pushed tag

The way every release was cut before the dispatch existed, and still
supported unchanged - from a machine that can push tags, with the release
commit prepared as above:

```sh
git commit -am "release vX.Y.Z" && git tag -a vX.Y.Z -m "release vX.Y.Z"
git push --follow-tags && git push origin vX.Y.Z
```

The run is the same as a dispatched one, minus creating the tag (and minus
the `evals` job: a pushed tag starts `evals.yml` on its own).

**Push the tag explicitly.** `--follow-tags` pushes *annotated* tags only, and
skips a lightweight one — the kind plain `git tag vX.Y.Z` creates — without
saying anything: the push reports `main -> main`, the release commit sits on
main with no tag behind it, and no release ever runs. `-a` and the second push
each fix that on their own; together they make it impossible to get wrong.

Afterwards, confirm the tag actually arrived:

```sh
git ls-remote --tags origin | grep vX.Y.Z
```

### Both paths

Both paths run the same jobs: the full test suite (including the render half,
so a published version is one that rendered), both tarballs packed, the
linter tarball installed in a clean directory and smoke-tested the way `npx`
would, runtime-then-linter published, then the `v0` tag moved onto the release
so `uses: abap2UI5/linter@v0` resolves, and the GitHub release written with
the matching `CHANGELOG.md` section as its notes.

Useful properties when something goes wrong:

- **Dry run.** *Actions → Publish to npm → Run workflow* with **publish**
  left unticked runs job `verify` alone: every gate and both tarballs, no
  tag, no registry write. What a release would refuse (a version without a
  CHANGELOG section, entries under Unreleased) is reported as a warning.
- **Re-runs are safe.** A version already on the registry is detected and its
  publish step is skipped, so a re-run finishes the rest instead of failing.
  On a dispatched release a re-run of the same run also finds its own tag
  on the same commit and carries on; a NEW dispatch for a version whose tag
  exists is refused.
- **A wrong tag is not a release.** As long as the publish step has not run,
  `git push --delete origin vX.Y.Z` undoes it completely (or delete it on
  the repository's *Tags* page - a session that cannot push tags cannot
  delete them either).
- **A red `after-publish` job does not undo a publish.** It runs after the
  packages are on npm and only maintains the `v0` alias and the GitHub release,
  so the fix is to repair those, not to re-release. By hand, the same call the
  alias step makes:

  ```sh
  gh api -X PATCH repos/abap2UI5/linter/git/refs/tags/v0 \
    -f sha="$(git rev-parse vX.Y.Z)" -F force=true
  ```

  Not `git push -f`: a push that moves a ref across workflow-file changes is
  refused outright, and for the workflow's own token that refusal cannot be
  waived — `workflows` is not a permission `GITHUB_TOKEN` can be granted.

- **The release notes come from `CHANGELOG.md`.** `after-publish` copies the
  section whose heading matches the tag, which is why step 2 renames
  `## Unreleased` to the version. Job `verify` checks that section before
  anything reaches the registry, so a release without the rename fails the
  run and publishes nothing: rename, re-commit, and dispatch again (a pushed
  tag: delete it and cut it again). The warning in `after-publish` stays as a
  backstop for the cases the gate never sees — 0.6.0 and 0.6.1 both shipped through it, which is why the
  gate exists.

  Releases for `v0.1.0`–`v0.2.2` were written by hand on 2026-08-18, because
  this workflow made none before then: `releases/latest` answered 404 and the
  releases page showed only rolling `render-gate-bundle` prereleases.
