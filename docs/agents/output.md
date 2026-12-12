# Output — the report, the summary, and whose conventions it follows

The surface the CLI shares with ui5lint and abaplint on purpose, and what a run prints about itself. Read it before changing a formatter, a flag, the run summary, the progress line or a badge.

## Deliberate kinship with ui5lint and abaplint

The audience is the audience of [UI5/linter](https://github.com/UI5/linter)
and [abaplint](https://github.com/abaplint/abaplint), so the surface is
theirs on purpose and a change that drifts from it needs a reason:

| Ours | Modelled on |
| --- | --- |
| `path` heading, `line:col severity message rule-id`, `N problems (…)`, `Success! No findings detected.` — plus the rule's card URL after the id on every line, and `url` on every finding object: the one thing a log reader wants that ui5lint's format has no column for | ui5lint's stylish formatter |
| `--format stylish\|json\|markdown`, `--quiet`, `--version` | ui5lint |
| `--fix` plus a `*_FIX_DRY_RUN` env escape | ui5lint's `--fix` / `UI5LINT_FIX_DRY_RUN` |
| `abap2ui5lint-disable-next-line`/`-disable-line`/`-disable`/`-enable`, reason after `--` | ui5lint directives |
| `abap2ui5lint.jsonc`, `rules: { id: false \| severity \| { severity, exclude } }`, JSON schema for editor completion | abaplint's config and `BasicRuleConfig` |
| `site/index.html` — one searchable page, one anchor per rule id, and on every card whose reported snippet the linter reproduces inside a class, a link that opens that class in the playground (the playground's share-link format, written at generation time and verified: `playgroundLinks( )` in `scripts/generate-rules-page.mjs`). The frame hands the snippet the handle of a Page inside a View; `npm test` asks EVERY card both questions — the wrapped example fires the card's rule, the wrapped remedy does not — and names the six cards the frame cannot carry (the byte-level hygiene rules, the 256-column line, a setter bound only on a control newer than the default floor) with their reason in `UNWRAPPABLE` | rules.abaplint.org, the abaplint playground |
| bin alias `abap2ui5lint`, exit codes 0/1/2 | both |
| workflow-command annotations on the PR diff | abaplint's `actions-abaplint` |

Known deliberate divergences: severities are `error/warning/hint` (not
abaplint's `Error/Warning/Info` — `hint` is already load-bearing across
consumers), rule ids are kebab-case like ui5lint's rather than abaplint's
snake_case, and a corpus run adds the run summary below — neither reference
linter has one, because neither is usually pointed at a few hundred files
whose findings are all baselined. `--watch` is a third: neither reference
linter has one, because both live next to an editor that lints as you type.
This one's audience includes the Eclipse ADT developer who syncs through
abapGit and has no editor linter at all, so the CLI carries the loop itself —
the run again on every change to a checked file, the config or the baseline,
the config re-read each time, one warm browser across the runs when the
render gate is on, never a non-zero exit while watching (`watchLoop` in
`cli.mjs`; `test/review/watch.mjs` spawns a real one). It is refused with the
single-run modes and outputs (`--stdin`, `--screenshot`, `--fix`,
`--update-baseline`, the badge, SARIF and JSON files, any `--format` but
stylish), because each of those is a record of ONE run. `--explain` is a
fourth, for the same reader: both reference linters have a rules website and
an editor that shows the paragraph on hover, and this one's reader has a
terminal. `abap2ui5lint --explain <id>…` prints what `RULE_DOCS` holds for
each id (summary, detail, fix note, the before/after pair, the card's URL —
`formatExplain( )` in `lib/report.mjs`), with no id every rule id and summary
in the page's order (`formatRuleIndex( )`, over `ruleIndex( )`: the registry
plus `render-error`, category by category, alphabetical within one — the
order `generate-rules-page.mjs` writes), and an unknown id is exit 2 with the
one did-you-mean `lib/suggest.mjs` makes. It is a documentation command, not
a run: decided on the raw argument list before the option loop, so `--init`
cannot answer first, and refused with exit 2 together with a path or any
other option. And after a stylish report with findings, ONE line on stderr
names the command for the first three ids reported (`explainFooter( )`) —
only where stderr is a terminal, the way the progress line decides, never in
`--quiet` and never beside a machine format. `test/review/explain.mjs`
spawns the CLI for all of it.

`--print-view` and `--rule <id>` answer "what did the linter see?" (abap2UI5's
backlog, `linter-cli-print-view-and-rule-filter`). `--print-view` is a mode
like `--screenshot`: it prints the reconstructed documents
(`lib/cli/print-view.mjs`, a dropped attribute as a comment before its
element, from the node's `unresolvedValues`) and ends with exit 0 - no gate,
no file, so it is refused with every mode or output that writes one. `--rule`
narrows the REPORT, not the gates: the run computes what it always computes
(the cache stores and replays the full verdict, its key does not move), and
the findings of other rules, their baseline entries and the render errors
unless `render-error` is named are dropped before the baseline, the summary
and the exit code. So an unused directive or a stale entry of a rule that did
not run is never said, and a named opt-in rule is switched on by an entry of
its own (`resolveRun`). It is refused with `--update-baseline`, which would
drop the entries of every other rule. `test/review/cli-print-view-and-rule.mjs`.

The former test-coverage debt (`invalid-aggregation-child`,
`sapui5-only-control`, `open-levels`) is worked off — every rule now has an
assertion, and every rule id is gated against `RULE_DOCS` and the page
generated from it.

## What a run says about itself — summary, progress, badges

A finding list is a report on what is WRONG, and a corpus with a baseline is
by construction a corpus with no findings: `samples` prints three lines for
148 classes, and those same three lines are what a run prints when the
reconstruction produces nothing at all. The gate cannot be trusted from its
own silence, so three things describe the run instead of its findings:

| | Where | Default |
| --- | --- | --- |
| **run summary** — sources, documents, controls/bindings/icons judged, the control histogram, the abap2UI5 release the sources need, gates, baseline shape, phase times | under the count line (`stylish`), `### Run summary` (`markdown`), `stats` (`json`) | on above one file; `--stats` / `--no-stats` |
| **progress** — one rewriting line per gate, or one log line per file inside a collapsed `::group::` in Actions | **stderr**, so stdout stays pipeable | on a TTY and in Actions; `--progress` / `--no-progress` |
| **badges** — two shields.io endpoint JSONs: the corpus (`abap2UI5` grey \| `148 apps · 172 views · 2,176 controls` blue) and the verdict (`check-abap2UI5` grey \| `N rules passed` green, N being the registry minus what the repo switched off) | the files `--badge-corpus` / `--badge`, or config `badge` (a list, one entry per kind) | off |

Rules that hold for all three:

- **The numbers come from the walk the gate already did** (`profileTree` in
  properties.mjs, aggregated per result into `result.stats`). Nothing is
  re-parsed for the summary and nothing in it can fail a run.
- **`not judged` is the same point, one level down.** A binding path into a
  type the class does not declare (a DDIC structure, a type of another class)
  is not judged - "unknown" is not "missing" - and a corpus whose tables are
  all typed that way is clean because nothing was looked at. `checkNodes( )`
  counts the paths it asks about and the ones it could not answer (`tally`:
  `stats.paths`, `stats.pathsOpaque`), and the summary prints the line only
  where something was left unjudged.
- **`read in part` is the same caveat for the view itself.** A value or a
  call the reconstructor could not read (its `unresolved …` / `unparsed …`
  notes) is not in the document, so no property rule saw it.
  `runStats( )` counts the sources that carry such a note and the notes
  (`stats.readInPart`, `stats.unread`); the line is printed only where there
  is one, and `--verbose` lists them. Each note has a place: `prepareAbap( )`
  and the check result carry `unread: [{ line, column, text }]` beside the unchanged `notes`
  strings (1-based, `text` the note; a contract with the VS Code extension,
  `UnreadNote` in types.d.ts). The offset is the builder call's, like a
  finding's; a reader that has none (a one-statement helper inlined as
  text) places it at the statement of the class the replay is in, and a
  helper of another class replayed here at the call. Where they surface:
  `--verbose` prints `file:line:col  note  <text>` on stdout with the rest
  of the stylish report (the other notes keep `note: file: <text>`);
  `--format json` has `unread` per result; SARIF has each as a
  `toolExecutionNotification` (level `note`, with a physical location) in
  `runs[0].invocations[0]`, so it reaches code scanning without being an
  alert. markdown keeps the summary's count, and checkstyle and junit carry
  problems only - a note is no problem, and a CI test tab would count it as
  a failed test.
- **`--fail-on-unresolved` (`failOnUnresolved`) makes both caveats a gate.**
  Opt-in, because every corpus has some. It fails the run when a source was
  read in part or an APP class opened a builder and produced no view
  (`result.emptyView`, `stats.emptyApps` - a subset of `emptyViews`: a helper
  class that builds into a handle it returns or is given hands over no
  document by design, and an app whose view comes from another class has no
  builder call at all, `appWithoutView`). The verdict is ONE line on stderr
  naming the sources, the values and the classes, like `--max-warnings`'s,
  and like it the flag does not fail under `--advisory` / `--fail-on never`
  (said, exit 0). The json document carries `unresolved: { readInPart,
  unread, emptyViews, fails }` under the flag, so `failing: 0` beside exit 1
  has its reason. Without the flag the `read in part` line, the `views`
  line's empty classes (where one is an app class) and the one-file run's
  line name the flag.
- **`abap2UI5` is the release the sources need at least**, said without a
  configured release: `1.151.0 or later - component_path( ) and 2 more`.
  A consumer app called `z2ui5_cl_ui5_view_builder=>component_path( )`
  (1.151.0) and did not activate on an older installation, while
  `abap2ui5-api-too-new` - the rule that knows - only speaks when `abap2ui5`
  is configured, which almost nobody does. Every ABAP result carries the
  dated names it uses (`abap2ui5Uses`, `lib/abap2ui5-usage.mjs`: client
  constants and methods, a parameter a client method gained, the builder's
  statics, a parameter a builder method gained - all from
  `data/abap2ui5-since.json`); `runStats( )` takes the newest
  (`stats.abap2ui5 = { minimum, uses }`, `null` without one) and
  `abap2ui5Row( )` prints it, the names that need exactly that release
  first. A name on abap2UI5's main or DEV reads `abap2UI5's main - in no
  release yet`. With a release configured the row says whether it is
  enough; when it is older the rule has reported each name, so the row is
  the only thing added - no second finding. The rule reads the same list,
  so the two cannot disagree. `test/review/abap2ui5-minimum-release.mjs`.
- **`--timing` accounts, it does not benchmark.** It adds a `slowest` line
  (and `stats.timings` to the JSON document): every rule under `rule:<id>`
  (a few the property walk runs untimed stay inside `properties`), and what
  `checkAbapRules( )` does around its rules - reading the class, its wires,
  its chains - as ONE entry, `pass:abap-rules (other)` - so the parts add up
  to the whole and a rule that has no entry of its own is visibly inside one,
  not free. The model of the
  class (`abap-model`) is built under its own entry, or the first rule to
  touch it would pay for it. A timed run skips the cache (a replayed verdict
  took no time). `lib/timing.mjs`; a new pass is one `timed( )` around its
  call.
- **`emptyViews` is the point, not a detail.** "7 classes produced none" is
  the only thing in a green report that can say the gate is not seeing the
  corpus. Never drop it to shorten the block.
- **The progress log carries no finding counts.** At that moment neither the
  baseline nor the `rules` block has spoken, so a fully baselined corpus
  would log hundreds of findings and then report none. The report is the
  record; the log is only where the run currently is.
- **Two badges, because they are two statements.** The corpus badge is a
  fact that moves when somebody adds an app; the verdict badge is a judgement
  that moves on every run. They were one badge once, and the sentence it
  produced ("abap2UI5-linter 148 apps · 172 views · 2,176 controls | clean")
  made the reach something to read on the way to the colour. Each badge now
  keeps the shape a README reader knows: a grey name, one thing to read.
- **The verdict counts the rules that RAN** — the registry minus what the
  repo's `rules` block switched off, the way a test badge counts tests. What
  a baseline swallowed is the run summary's business: those findings exist.
- **A badge writes only keys the shields endpoint schema defines** — an
  extra key makes shields render "invalid" in the README of everyone who
  sees it — and both are written before the exit code is decided, because the
  failing run is the one whose badge matters.
- **stdout stays the report.** Progress goes to stderr, and the summary joins
  the machine formats as data (`stats`), never as prose — the same rule the
  annotations and the baseline note follow.

## The JSON document and its schema

`--format json` (and `--json-out`) is the surface a tool parses, so its shape
is published: `data/report.schema.json`, draft-07 like the config schema,
served as the `./report-schema` subpath and named by every document in
`$schema` (`reportSchemaUrl( )` in `lib/report.mjs`: the raw GitHub URL of
the release tag, versioned like the config schema's `$id`, so it never moves
under a reader - a build from main between releases names the last release's
schema). The 1.0 promise is "fields only added, never removed or retyped"
within one `schemaVersion` (`docs/agents/release.md`), and the schema is how
a consumer holds the linter to it.

- **Generated, from one hand-written module.** `scripts/generate-report-schema.mjs`
  reads what the code decides (`JSON_SCHEMA_VERSION`, `SEVERITIES`, the URL,
  the form of a rule id checked against the registry) and takes the rest -
  the fields, their meaning, the option an optional one appears under - from
  `scripts/report-schema.source.mjs`. It is in `npm run generate` and its
  `--check`.
- **Checked against `formatJson( )` itself.** The source module carries
  `SAMPLE`, one run's input with every conditional field switched on. Before
  writing (and under `--check`) the generator validates `formatJson( )`'s
  document for it with every object CLOSED, and requires every described
  field to occur in it. A field added to `formatJson( )` is therefore
  described, and added to `SAMPLE` if it is conditional, in the same change;
  a field it stops writing cannot stay described.
- **Open when published, closed when tested.** The published objects carry no
  `additionalProperties: false`: a reader validating a newer document against
  an older release's schema keeps accepting it, which is what "only added"
  means. A finding is open by design either way - the listed fields (`type`,
  `severity`, `message`, `url`, the position, the baseline-key fields
  `control`/`member`/`value`, `fixes`) are common to every rule, the rest is
  the rule's own. `type` is a kebab-case pattern, not an enum: rules are added
  in minors.
- **The real output is validated.** `scripts/validate-report.mjs` is a
  validator for exactly the keywords the schema uses (the package has no
  dependency and takes none for this; a keyword outside its list is an error,
  and `npm test` asks the schema for one). `test/review/report-schema.mjs`
  validates the CLI's report over the fixtures, with a baseline and
  `--fail-on-unresolved`, for an empty run, and over a samples-controls
  checkout beside this one (`ABAP2UI5LINT_SAMPLES_CONTROLS` names another);
  `downstream.yml`'s app-corpora job validates each corpus's report.
- **`$schema` is the one key outside the data.** It was added as an additive
  field: the VS Code extension reads the document by field name (its render
  gate takes the first `{` of stdout as the start), mcp-server and
  samples-controls use the library, and the Action's step reads counts by
  name. It is absent when the package version cannot be read.
