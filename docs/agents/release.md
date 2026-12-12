# Release model

How a change reaches each channel. `RELEASING.md` has the procedure; this is the reasoning.

## Release model — merging to main IS a release, except on npm

- **Merging to main is the release for every channel but one.** The rules page,
  the render-gate bundle and the SHA pins downstream all follow main. npm is
  the exception: a published version is immutable and `npm i @abap2ui5/linter`
  has to keep meaning one thing, so it needs a deliberate version tag.
- **npm — `.github/workflows/release.yml`, a dispatch from main or a `v*` tag.**
  The usual procedure is a pull request and a button: `node
  scripts/release-prepare.mjs patch|minor` writes the release commit (both
  versions, the generated files, the Unreleased block under a dated heading),
  it is merged like any change, and the workflow is dispatched on `main` with
  `publish` ticked. After the gates the run creates the annotated tag
  `v<version>` itself, with its own token, and publishes. A pushed `v*.*.*`
  tag runs the same jobs and is still supported.
  - **Why the dispatch exists.** Every release before it needed an annotated
    tag created and pushed by hand from a maintainer's machine: cloud agent
    sessions cannot push tags (their git proxy admits branch pushes only), and
    hand-run release scripts failed locally on a lost execute bit and on zsh's
    `!` history expansion. 0.13.3 sat on main untagged while npm served 0.13.2.
  - **A tag created by `GITHUB_TOKEN` starts no workflow**, so the dispatched
    run cannot create the tag and leave the rest to a tag run. Everything a
    tag push sets off is in the same run (`publish`, `after-publish`: npm,
    `v0`, the GitHub release) or dispatched from it (`evals.yml`, the one
    tag-triggered workflow besides this one; `workflow_dispatch` is an event
    that token may start). `bundle.yml`, `pages.yml` and `release-due.yml`
    follow pushes to main and already ran on the merge.
  - **The gates, both paths** (`scripts/release-check.mjs`, job `verify`): the
    tag and both package.json versions agree (a burned version number cannot
    be reused), the CHANGELOG has the version's section and nothing under
    Unreleased; a dispatch with `publish` is refused from any ref but `main`
    and when the tag exists already (except a re-run of the same run on the
    same commit). Then the full suite including the render half on the exact
    commit, both tarballs packed, and the linter's installed into a scratch
    directory to prove the `files` allowlist did not drop a `lib/` or `data/`
    file. A dispatch without `publish` is that job alone - the dry run.
  - **The permissions.** `verify` installs the lockfile and runs the suite, so
    it gets `contents: read` and no environment. `publish` runs in the
    environment `release` (deployment rule: tags `v*.*.*` and branch `main`;
    the required reviewers are configured there), holds `id-token: write` and,
    for the dispatched tag only, `contents: write` - acceptable there because
    it runs no third-party code: no `npm ci`, no tests, only pinned actions,
    the pinned npm and `npm publish` of the repository's own files, which
    needs no `node_modules`. Its approval comes after a green `verify` and
    before the tag exists, so a release turned down leaves nothing behind.
  - Publishing uses **trusted publishing (OIDC)**, so there is no `NPM_TOKEN`
    to leak or rotate and npm attaches a provenance attestation. Two manual
    steps precede the first automated release, in this order: the npm
    organisation **`abap2ui5` must exist** (the scope is unclaimed — every
    publish 404s until it does), and trusted publishing can only be configured
    on a package that already exists, so the **first publish is manual**
    (`npm publish --access public --provenance`) and the trusted publisher is
    pointed at `release.yml` afterwards.
  - Stay in **`0.x`** while the rule set is still growing: it says out loud
    that a new rule may change a consumer's verdict, which is exactly what
    happens on most merges here.
  - The same tag also serves **the Action in this repo**: a second job
    force-moves the major tag (`v0`, `v1` later) onto the release commit, so
    `uses: abap2UI5/linter@v0` is the documented pin instead of the
    unpinnable `@main`. Only the alias moves — `v0.1.0` stays put for anyone
    who needs a build to stay reproducible. That job (`after-publish`) is
    separate so the publish job's write access stays limited to its own tag.
  - A tagged release is also the **prerequisite for the GitHub Marketplace
    listing** (the Action needs a release to be published from; `action.yml`
    already carries the required `branding`). Marketplace publishing itself
    is a click-through on the release, not a workflow step.
  - `action.yml` is **not** in `files[]`: a composite action runs from the
    checkout (`github.action_path`), never from a consumer's `node_modules`,
    so shipping it on npm only made the tarball describe a channel it cannot
    serve. `scripts/generate-metadata.mjs` stays in `files[]` on purpose —
    see the metadata section above: samples-controls runs it out of
    `node_modules`.

## What 1.0 means — the criteria

`0.x` says "a new rule may change your verdict". 1.0 says the opposite of
nothing: rules are still added in minors after it. What it promises is that a
consumer who does NOT read the changelog keeps a working setup across every
1.x — so the criteria are about the surfaces a consumer writes down, not about
how many rules there are. Each one is either met (and gated) or named with
what is missing:

| Surface | 1.0 promise | State |
| --- | --- | --- |
| Rule ids | never renamed without an alias for the rest of the major | met: `lib/rule-aliases.mjs` (config, directives, baseline keys), gated by `test/review/rule-aliases.mjs` |
| Config keys | an accepted key keeps meaning the same thing; an unknown key stays an error | met: `KNOWN` in `lib/config.mjs` and the schema gate in `npm test` |
| Exit codes | 0 clean / 1 findings / 2 usage or environment | met: `docs/agents/output.md`, tested in `test/sections/cli-output.mjs` |
| `--format json` | fields only added, never removed or retyped | met: the document carries `schemaVersion` (`JSON_SCHEMA_VERSION` in `lib/report.mjs`, 1 since 0.10.0) and `$schema`; `data/report.schema.json` (the `./report-schema` export) is generated by `scripts/generate-report-schema.mjs`, checked against `formatJson( )`'s own output, and the CLI's real reports are validated against it in `test/review/report-schema.mjs` (`docs/agents/output.md`) |
| Baseline keys | a key written by 1.x is read by every later 1.x | met for renames (`migrateKey`); a change of what a key CONTAINS still needs `migrateKey` support written with it, as 0.9.0 did |
| Library exports | the `exports` map and `types.d.ts` only grow | met: the typings gate and the VS Code extension's downstream typecheck |
| Severities | a severity is raised only in a minor with a "Read before upgrading" entry | policy, not gated: `downstream.yml` makes the effect visible on every PR |
| Render runtime | `@abap2ui5/linter-render`'s peer range covers the whole major | met: `npm run sync-peer-range`, gated |

Every surface is met or named as policy. The last open item, the published
schema of the JSON report, shipped after 0.13.3; whether and when 1.0 is
cut stays the maintainer's decision - and nothing on this list should be
loosened to get there faster.
