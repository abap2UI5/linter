# Changelog

## Unreleased

### Changed

- **`npm run generate` runs every offline generator; `npm run check` no
  longer depends on `experimental/`.** One command after a rule change
  (schema, rule page, rule map, sets, compat, peer range; `-- --check`
  writes nothing). `npm run check` is `npm test` plus that check; the
  github-app dry run stays in CI as a non-blocking job, because
  `experimental/` is not supported.

- **Messages have a budget.** A finding's message says what is wrong, why in
  a clause and what to do; the reasoning is the card's. Twelve messages had
  grown past that (the longest at 464 characters) and are shortened, with
  nothing lost that the card does not already say. `npm test` now fails on
  any message over 400 characters it produces.

- **An `'app'` rule is found in the registry, not wired by hand.**
  `checkAbapRules( )` named 75 rules one by one, each with a context of its
  own; it now runs every `scope: 'app'` rule over one set of lazily computed
  facts (`appFacts( )`), and the `'document'` rules are dispatched the same
  way. The rules a walker calls at a place of its own have scopes that say
  so: `'wire'`, `'icon'`, `'file'`, beside `'node'`, `'tree'` and
  `'directive'`. A new rule `collapse: false` replaces the layout rules'
  private report. `WALK_ONLY_RULES` is read off the registry. No finding
  changes: the fixtures, with every opt-in rule on, report the same 458
  findings and fixes before and after.

- **`z2ui5_cl_ui5_headless` is released API.** abap2UI5 added it to `src/02`
  (abap2UI5/abap2UI5#3101): one POST roundtrip without HTTP, the class the
  test harness inherits and abap2UI5/headless-frontend runs on.
  `non-released-api` no longer reports a class that names it. Added to
  `RELEASED_OBJECTS` and the rule's card; `data/abap2ui5-manifest.json` is
  synced.

- **The language model seam is no longer released API - `removed-api`
  names it.** abap2UI5 removed `z2ui5_if_ui5_llm`, `z2ui5_cl_ui5_llm` and
  `z2ui5_cx_ui5_llm` (abap2UI5/abap2UI5#3099, 1.152.0 in the deprecations the
  documentation publishes); an app that calls a model uses the agent add-on's
  `z2ui5_cl_agent_llm`. Dropped from `RELEASED_OBJECTS` and the
  `non-released-api` card; `data/deprecations.json` and
  `data/abap2ui5-manifest.json` are synced.

- **`non-released-api` knows the vendored ajson and S-RTTI under their new
  names.** abap2UI5 vendors both from abap-util's mirrors now and renames them
  to the `ui5` segment: `z2ui5_cl_ui5_ajs` (and `z2ui5_if_ui5_ajs*`,
  `z2ui5_cx_ui5_ajs_error`), `z2ui5_cl_ui5_srt_type` (and the other
  `z2ui5_cl_ui5_srt_*`). Both are reported as the vendored copies they are,
  placed in `src/00/01` and `src/00/02` - not as the core engine, which the
  `ui5` segment would otherwise suggest. The old names stay recognized.
  `data/abap2ui5-manifest.json` is synced.

### Changed

- **`_bind( custom_mapper = … )` / `_bind( custom_filter = … )` are
  `removed-api` errors now, no longer `obsolete-bind-argument` warnings.**
  abap2UI5 removed both parameters after 1.151.0 (1.152.0 in the deprecations
  the documentation publishes, synced into `data/deprecations.json`), so a
  call that passes one no longer compiles. `obsolete-bind-argument` keeps
  `_bind( view = … )` alone; the pair is `removed-api`'s, with the release
  and `omit_initial` / `omit_initial_paths` / `json` as what to write.

### Added

- **`event-read-by-struct` (hint, fixable).** `client->get( )-event` where
  `client->get_event( )` is the idiom - the same read, documented in
  `z2ui5_if_client` as its shortcut. Not a defect, so a hint; the fix replaces
  the read and keeps the handle in front of it. Only `-event`:
  `get( )-t_event_arg` is the whole argument list and `get_event_arg( )` one
  position, so that read is left alone. It also runs on a class on the frozen
  builder (`FROZEN_APP_RULE`), which is where the struct read is written: an
  assistant without any setup, asked for a todo app, wrote it beside
  `z2ui5_cl_xml_view`, `_bind_edit` and `view_model_update`, and every other
  name of that code already had a rule.

## 0.13.1 - 2026-11-27

### Changed

- **`message-before-navigation` fixes: `keep_messages` came with abap2UI5
  1.151.0.** The rule said the parameter was on abap2UI5's DEV branch and in
  no release, offered no fix and told users to wait; 1.151.0 (2026-11-26)
  ships `keep_messages = abap_true` on `nav_app_leave( )` and
  `nav_app_call( )`. Without a configured release (abap2UI5's main) or with
  one at or above 1.151.0, `--fix` appends `keep_messages = abap_true` to the
  navigation's argument list, naming a single positional argument `app = `
  first; with an older release (`abap2ui5`, `--abap2ui5`) the finding stays
  without a fix and says the parameter came with 1.151.0 and is not in the
  configured release. A comment inside the parentheses keeps the finding
  without a fix too. Findings are unchanged; their message and the fix are
  new.
- **`namespaced-row-binding` fixes the run-time shape: `component_path( )`
  came with abap2UI5 1.151.0.** The card called
  `z2ui5_cl_ui5_view_builder=>component_path( )` a DEV method and the rule
  offered no fix for `|\{{ comp-name }\}|`; without a configured release or
  with one at or above 1.151.0, `--fix` now wraps the embedded name
  (`|\{{ z2ui5_cl_ui5_view_builder=>component_path( comp-name ) }\}|`), which
  returns every name without a namespace unchanged. An older configured
  release keeps the hint without a fix and says the method came with 1.151.0
  and is not in that release. Findings are unchanged.
- **`data/abap2ui5-since.json` reads release 1.151.0 and the parameters a
  method gained.** `STOP_TIMER`, `check_nav_pending( )`,
  `check_on_nav_back( )`, `get_nav_tag( )`, `get_start_param( )`,
  `timer_set( )` and `timer_stop( )` were dated `main`; they came with
  1.151.0, so `abap2ui5-api-too-new` names that release and no longer
  reports them against an installation of 1.151.0. The new
  `clientParameters` dates each IMPORTING parameter added to a client method
  after the method itself (`nav_app_leave-keep_messages`: 1.151.0) - where
  `message-before-navigation` reads when `keep_messages` came - and the
  new `builderStatics` dates the public statics of
  `z2ui5_cl_ui5_view_builder` from 1.143.0, the release that brought it
  (`component_path`: 1.151.0), for `namespaced-row-binding`.
  `scripts/generate-abap2ui5-since.mjs` lists the release tags when it builds
  the data file rather than at import, so the suite that imports it and
  `--module` need no network.

### Fixed

- **A call of the class's own builder helper is replayed in every spelling.**
  `me->add_form( content ).`, `zcl_me=>add_static( content ).` (the class's
  own name), `CALL METHOD add_form EXPORTING io_parent = content.` (also with
  `RECEIVING` for a helper that returns the handle) and a helper whose handle
  is `CHANGING`, or that has `EXPORTING` parameters beside it, were no helper
  calls: the view came out with an empty `<content/>`, nothing counted as
  unplaced, and a typo inside the helper passed. And any statement that hands
  a held handle to a call the replay does not enter (another object's method,
  a `NEW`, a dynamic `CALL METHOD`) now counts as a builder call the replay
  cannot place - the render is skipped and the whole-view rules stand down,
  as for another class's static method before. Reconstruction change:
  checked against the consumers. `test/review/helper-call-shapes.mjs`,
  `test/fixtures/helpercalls.clas.abap`.
- **A literal a later write replaced is no longer the value.** The value
  resolver took the last literal written into a name and ignored every other
  write: `DATA(lv_type) = \`Acc\`. lv_type &&= \`ept\`.` reconstructed
  `type="Acc"` and `invalid-property-value` reported it. A write that is not a
  literal after the chosen one - `&&=`, `x = x && …`, a call, a `COND`, a
  template, `CONCATENATE … INTO`, `TRANSLATE`, `CONDENSE`, `SHIFT`,
  `REPLACE … IN`, `CLEAR` - leaves the name unresolved: before the use for a
  method's variable, anywhere after the literal for an attribute.
  `test/review/overwritten-literals.mjs`.
- **`missing-view-display-on-navigated` and the other dispatch rules read
  `CALL METHOD`.** `CALL METHOD view_display.` and `CALL METHOD
  client->view_display EXPORTING val = …` in a `check_on_navigated( )`
  branch were not read as a re-display (both readers wanted a paren after the
  name), and the branch was reported as one that shows the called app's view.
  `test/review/navigated-rules.mjs`.
- **`unescaped-text-in-attribute` stands down on numbers, dates and
  constants.** A name declared with a type that holds no brace (`i`, `int8`,
  `p`, `f`, `decfloat16`/`34`, `d`, `t`, `n`, …; a local, a parameter or an
  attribute) and a template that interpolates only constants
  (`|a{ cl_abap_char_utilities=>newline }b|`, the class's own
  `zcl_me=>c_label`) were reported as data written through `v`. A name
  declared inline names no type and is judged as before. A value cut at 40
  characters now ends in `…` in the message; the finding's `value` (part of
  the baseline key) is unchanged. `test/review/unescaped-text-defects.mjs`.
- **An event read into a structure is handled.** `DATA(ls_get) =
  client->get( ). IF ls_get-event = \`GO\`.` - and `IF lv_event = …` after
  `DATA(lv_event) = client->get( )-event.` or `= client->get_event( ).` - was
  no handler, and `event-without-handler` reported GO. A `CASE ls_get-event.`
  is the event CASE `handler-without-event` judges, too.
  `test/review/event-holders.mjs`.
- **Linear in the number of helpers.** A class of 2,000 row helpers took 8 s:
  `unescaped-text-in-attribute` scanned every statement per helper and
  parameter, the reconstructor searched the whole class for each helper's
  body and each helper's call sites, and the model's `methodAt( )` and
  `signature( )` walked every method per question. The call sites are
  indexed in one pass, the bodies read once and the lookups binary-searched
  or mapped; the same class takes about 1 s. `test/review/helper-call-shapes.mjs`.
- **The compiled-theme cache is used only when it is the user's own.** Its
  name in the shared tmpdir carries the uid and it is made `0700`, but the
  name can be taken first: another account creating
  `abap2ui5-theme-css-<uid>` (or a symlink of that name) had every preview
  read its CSS, because `mkdirSync` accepts what is already there. The
  directory is now checked after it is made - a directory itself, owned by
  the running uid, closed to group and others - and otherwise skipped for the
  run (themes compile anew, which costs speed only), said once on stderr.
  `test/review/theme-cache.mjs`.

### Security

- **The workflows that hold a write token keep it out of what they run.**
  `release.yml` minted the npm publishing identity workflow-wide
  (`id-token: write`), so `after-publish` (`contents: write`) could mint one
  too; it is now granted to the `publish` job alone, which runs in the
  GitHub environment `release`. `bundle.yml` and `dependabot-openui5.yml`
  checked out with the token persisted in `.git/config` while `npm ci`, the
  generators and the test suite ran; both now check out with
  `persist-credentials: false`, the Dependabot commit is pushed with the
  token named for that one push, and both installs run `--ignore-scripts`
  (no package in the lockfile has an install script - the bundle was built
  and run through the render gate that way). `bundle.yml` is split the
  way the downstream bump workflows are: `npm ci` and the tarball run in a
  `bundle` job with `contents: read`, and the bundle travels as an artifact
  to a `release` job - the only one with `contents: write` - which checks
  nothing out, runs no npm and only makes the two releases.

## 0.13.0 - 2026-11-27

### Read before upgrading

- **A minor, not a patch: a new error rule, and more findings on a class
  that uses the old view builder.** Measured on 2026-11-27 against the
  repositories of the ecosystem: `removed-api` 3 in abap2UI5-addons/rap-ext
  (fixed there in abap2UI5-addons/rap-ext#40), 0 everywhere else.
  `removed-api` is an error wherever a name abap2UI5 removed is still
  written; a class on `z2ui5_cl_xml_view` is now judged by the rules
  that need no view, where it got one finding before. Both are true
  positives on code that no longer compiles or carries an obsolete call, and
  both fail a run that passed. An installation that stays on a release older
  than the one a finding names says so once: `"rules": { "removed-api":
  "warning" }`.

### Added

- **`removed-api`: a removed or moved name, with the release and what to
  write instead.** abaplint says `Method "set_nav_back" not found`; this
  says it was removed from abap2UI5 in 1.143.0 and that `follow_up_action( )`
  took its place. The facts are not the linter's: abap2UI5/docs generates its
  deprecations page into `api/deprecations.json`, and the linter carries a
  copy (`data/deprecations.json`, `npm run sync-deprecations`, hash and shape
  held by `npm test`). Judged: a removed object (`z2ui5_cl_pop_js_loader`,
  `z2ui5_cl_pop_bal`, `z2ui5_cl_util_api*`), a removed `client->` method
  (`set_nav_back`, `set_nav_routing`, `set_push_state`,
  `set_app_state_active`, `window_get_row`), a removed `cs_event-…` constant,
  `z2ui5_if_app~check_initialized` / `~check_sticky`, a removed parameter
  (`window_bind_tab( t_sort = … )`) and `s_ctrl-check_allow_multi_req`. A
  removed name is an error, a moved one a warning. It reports nothing another
  rule already reports for the same token (`non-released-api`,
  `obsolete-binder`, `obsolete-model-update`, `obsolete-bind-argument`,
  `get-viewname-removed`).

### Fixed

- **A class on the frozen builder was told about its builder and nothing
  else.** `checkAbapSource( )` returned after `frozen-view-builder`, so no
  source-side rule and no `obsolete-*` or lifecycle rule ran on a class
  written from old examples - `_bind_edit( )`, a hand-rolled init flag and
  `z2ui5_cl_pop_to_confirm` went unreported in exactly the class that has
  them. It is judged by the source-side rules now, and an app class by the
  rules that read a `client->` call, the attributes or `main( )`
  (`FROZEN_APP_RULE`, exported from `./check`). Still no view rule: `page( )`
  and `button( )` are an API the reconstructor does not model.
- **`frozen-view-builder` said the builder was "planned to move into a
  separate addon".** It moved: since abap2UI5 1.151.0 `z2ui5_cl_xml_view` and
  `z2ui5_cl_xml_view_cc` ship from abap2UI5/abap2UI5-ext and compile only
  where that repository is installed. The message and the card say so, with
  the release and the repository read from the vendored deprecations instead
  of typed in.

### Changed

- **`non-released-api` names the release.** A moved object reads "no longer
  shipped with abap2UI5 since 1.151.0" (1.149.0 for the utility classes), a
  deleted one "deleted upstream in 1.151.0"; a built-in popup points at
  `z2ui5_cl_popup_*` in the popups addon. Type, severity, `value` and
  `member` are unchanged, so a baseline entry still matches.

## 0.12.1 - 2026-11-27

### Fixed

- **The builder class is no builder helper.** 0.12.0 indexes every class
  under `paths`, so in abap2UI5 - whose `src/02` holds
  `z2ui5_cl_ui5_view_builder` - the builder's own static `factory( )` was
  read as a helper and replayed into every class that calls it: 0 of 28 views
  were reconstructed ("24 classes produced none") and the run stayed green.
  `builderHelpersOf( )` now returns nothing for the builder class itself.
  abap2UI5's workaround (the builder in `ignore` of `abap2ui5lint.jsonc`) can
  go once this is released.

### Changed

- **The portable profile follows abap2UI5/protocol 3** (protocol 789bbd2,
  revisions 0.7-0.9). `data/portable-v1.json` is re-vendored; the profile's
  wire section is now `views` / `navOptions` / `foldedIntoNav` / `actions`
  instead of `system` / `routerOptions` / `foldedIntoRouter` / `custom`.
  `portable-app` reads the raw-view `.eF( )` names from `actions.wire.actions`
  (the old key is still read for older profiles) - without that it fell back
  to the wider client-API list and passed folded navigation names such as
  `SET_NAV_ROUTING` in a raw view's `.eF( )`. Controls, members, bindings and
  expressions are unchanged; only description texts differ there (#209).

## 0.12.0 - 2026-11-26

### Read before upgrading

- **A minor, not a patch: new warnings that fail a consumer's run** (every
  consumer fails on warning). Measured on 2026-11-26 against the repositories
  of the ecosystem: `nonserializable-attribute` (abap2UI5's test-server apps 3,
  abap2UI5/samples 4), `message-before-navigation` (samples-stack 1),
  `nonpublic-data-reference` (abap-cloud-gui 2). Fix them, or waive them in
  the baseline (`--update-baseline`) with a reason, before moving the pin.
- **Baselines go stale.** Entries for findings a rule no longer reports
  (several `obsolete-*` entries after abap2UI5 1.151.0 removed the APIs they
  were about) are reported as stale - run `--update-baseline` once.
- **abap2UI5 1.151.0 is mirrored.** The former `src/99` objects are reported
  as moved to abap2UI5-ext, `STOP_TIMER` and `component_path( )` are known,
  `ROUTER` and `VIEW_SLOTS` display/updateModel are gone. A consumer still on
  abap2UI5 1.150.0 may see findings for names 1.150.0 still has.
- **0.11.4 was never published.** Its changes are part of this release and
  listed below under "From 0.11.4".

### Added

- **Ten rules from abap2UI5's backlog (the 2026-11 reviews).** Each with
  its card and regression sections; measured on abap2UI5's own apps (28
  files): 4 findings by default, all real - see the counts per rule.
  - **`framework-table-access`** (warning): Open SQL (`SELECT`, `INSERT`,
    `UPDATE`, `MODIFY`, `DELETE`, `OPEN CURSOR`, `WITH`, subqueries
    included) on a table the framework or an addon keeps its own state in -
    `z2ui5_t_01` (drafts), `z2ui5_t_11` (layout-management's layouts) -
    bypasses the owner and authority checks and the replaceable draft store,
    and breaks when the internal table changes. The list is data in the rule,
    each table with the API to use instead; code of the owning package (by
    class prefix), a repository that defines the table, a `TYPE` reference
    and other `z2ui5_t_*` tables are not reported. 0 findings.
  - **`start-param-by-hand`** (hint): a read of `client->get( )-t_comp_params`
    or a `url_param_get( )` / `url_param_get_tab( )` on
    `client->get( )-s_config-search` (directly or through one assignment) in
    an app covers one or two of the three ways an app is started;
    `client->get_start_param( )` (abap2UI5 4eed97a1) reads the URL, the tile
    and the intent. Other reads of `s_config` are not reported. 1 finding
    (an e2e fixture).
  - **`namespaced-row-binding`** (warning, fixable): in a row template, a
    binding `{/SEG/NAME}` whose first segment is no attribute of the class
    reads a namespaced column (`/CWM/XCWMAT`, written as a level of its row
    since abap2UI5 40e8a073) from the model root - an empty cell and a lost
    edit; the fix drops the slash. Also the run-time shape
    `|\{{ comp-name }\}|` around a variable or component: wrap the name in
    `z2ui5_cl_ui5_view_builder=>component_path( )` (no fix). Root bindings,
    resolvable names, an embedded call, a variable filled from `_bind*( )` or
    `component_path( )`, an OData default model and raw XML views are not
    reported. 0 findings.
  - **`enum-binding-no-fallback`** (warning): an enum-typed property (`type`,
    `state`, `valueColor` …) bound straight to a row field (`{TYPE}`,
    `{ path: 'TYPE' }`, `|\{{ path }/TYPE\}|`) gets `""` from an initial
    cell, which no enum of the snapshot accepts, and UI5 takes the whole view
    down; bind with a fallback (`{= ${TYPE} || 'Default' }`) or a formatter.
    Expression bindings, binding infos with a formatter or type, root paths
    (`enum-bound-to-initial-field`'s), literals and paths the row does not
    have are not reported. 0 findings (6 on the linter's own fixtures).
  - **`message-before-navigation`** (warning): a `message_toast_display( )`,
    `message_box_display( )` or CONTROL_GLOBAL `MESSAGE_TOAST`/`MESSAGE_BOX`
    followed in the same statement sequence by `nav_app_leave( )` /
    `nav_app_call( )` is dropped with the leaving app's screen. abap2UI5
    cefce923 adds `keep_messages = abap_true` - on its DEV branch only, so the
    rule offers no fix until main has the parameter. Different branches, a
    RETURN in between, a navigation that names `keep_messages`, a message
    after the navigation and a `nav_app_call( )` to a popup app are not
    reported. 0 findings.
  - **`stateful-without-release`** (warning): an app that turns
    `set_session_stateful( )` on and navigates with `nav_app_leave( )` /
    `nav_app_call( )` without `set_session_stateful( abap_false )` before it
    (written out, or in a method of the class it calls) - the lock and the
    work process stay until the session times out; also an `ENQUEUE_*` call
    with no `DEQUEUE_*` named in the class. A `nav_app_call( )` to a popup or
    one whose result the class takes back is not reported. 0 findings.
  - **`draft-id-as-link`** (warning): `client->get( )-s_draft-id` (or
    `-s_draft-id_prev`) that reaches, in the same method and through at most
    one variable, a URL-shaped string, a `follow_up_action( )` that opens or
    copies a link, an `href`/`src` attribute or a database write. Since
    abap2UI5 04ead8ec a chain keeps two drafts and since cdd2fb25 an
    unchanged tick writes none: the link points at nothing two roundtrips
    later; `client->app_state_get_href( )` keeps its draft. Logging, a
    comparison and a pass to the framework are not reported. 0 findings.
  - **`nonserializable-attribute`** (warning): an instance attribute of an
    app typed `REF TO` a class known not to implement
    `if_serializable_object` - a class of the checked paths whose whole chain
    lacks the marker, or `z2ui5_cl_ui5_view_builder` - is left out of the
    draft without a word and initial on the next roundtrip. Unknown classes,
    interfaces, `REF TO data`/`object`, `z2ui5_if_client` and `CLASS-DATA`
    are not reported. The class index records the interfaces of every class
    and indexes every interface; `--cache` keys an app on the verdict for
    each class it references. 3 findings (abap2UI5's test-server apps).
  - **`style-block-per-view`** (hint): a `<style>` block of 2048 bytes or
    more of literal CSS in a view the class displays from an event branch
    travels with every such `view_display( )`; the exit's `styles_css` writes
    it into the page once. A display only on init or navigation and a block
    built from data are not reported; the threshold is fixed (a rule takes no
    options). 0 findings.
  - **`timer-tick-changes-state`** (hint, opt-in): in the handler of a
    `START_TIMER` (or `timer_set( )`) event, an assignment to an instance
    attribute from a value that differs on every call (`sy-uzeit`,
    `utclong_current( )`, `GET TIME STAMP`, a counter) - since abap2UI5
    cdd2fb25 an unchanged tick writes no draft, such a handler makes every
    tick write one. Guarded assignments and non-literal timer events are not
    reported. 3 findings when switched on (e2e fixtures that count ticks).
- **Package size quoted as ~750 kB** (README, RELEASING, release.yml): the
  tarball is 760 kB with these rules.

- **Builder helpers of another class with a body are replayed, one level
  deep.** Beyond the literal factory and the stringify helper (0.11.4), a
  static helper of another class of the run whose body builds - into a
  handle it is given (`build_table( i_xml = page )`), or into one it opens
  and returns (`build_page( client i_title )`) - is replayed in the calling
  class with that class's own helpers and resolver: its names never
  resolve against the caller's attributes, a parameter other than a handle
  stays unresolved, and a body reaching a further helper through `class=>`
  is not entered. Regression sections in
  `test/review/builder-helpers-across-classes.mjs`; the limits in
  `docs/agents/scope.md`.

### Changed

- **`enum-binding-no-fallback` is a hint, and leaves seeded rows to
  `enum-field-unset-on-insert`.** On samples-controls it reported 170
  bindings in 86 classes, nearly all over demo tables the class builds row
  by row from literals - where `enum-field-unset-on-insert` already judges an
  omitted field, as an error. Such tables are not judged here any more; what
  is left (rows from a SELECT, a dynamic table, a field filled after the
  constructor) cannot be decided from the source, so the finding is a hint:
  21 on samples-controls, 0 failing ports.
- **`namespaced-row-binding`: the run-time shape (`|\{{ comp-name }\}|`) is
  a hint**, the literal `{/CWM/XCWMAT}` stays a warning: whether a run-time
  column name ever carries a namespace is the data's (2 on samples-controls,
  over literal column lists).

### Fixed

- **`check-upstream` verifies the layout that is, not `src/99`.** Instead of
  matching a frozen list against `src/99` it now fails when any moved or
  removed object - or a `src/99` package - is back in abap2UI5, and the
  frozen builder's helpers (`frozenBuilderHelpers`, `null` in the manifest
  since the class left) are reported as kept, not as drift: the eight helper
  names `obsolete-custom-control` matches are the ones abap2UI5-ext's
  unchanged `z2ui5_cl_xml_view_cc` still declares.

### Fixed

- **Four regular expressions of #204 without polynomial backtracking**
  (CodeQL reported three as high): `stateful-without-release` (the
  `set_session_stateful( )` argument and the `INTERFACES … z2ui5_if_app`
  test), `draft-id-as-link` (the log/trace call names) and the class index's
  `INTERFACES` reader now take the clause whole and judge it in code.
  Behaviour unchanged.

- **`missing-view-display-on-navigated`: no re-display after a popup.** A
  navigated branch that returns from a popups-addon class (`IS [NOT]
  INSTANCE OF z2ui5_cl_popup_…`, `CAST z2ui5_if_popup_result`) - or from a
  class of the run that may display a popup itself or through a superclass
  (`popup` in the class index, `mayShowPopup( )`) - is not judged: the
  caller's view never left the main slot, or whether it did is decided at
  runtime. On the EWM app suite: the last two errors of the rule. Regression
  section in `test/review/inherited-apps.mjs`.

### Fixed

- **`unescaped-brace-in-style`: a template expression and `a( t = )` carry
  no CSS brace.** `t = |<style type="text/css">{ lv_css }</style>|` was
  reported as two unescaped braces: the braces of a `|…|` template are its
  embedded expression, and the builder escapes every brace of a value
  passed with `t =` itself (an EWM app suite's views class). Template
  braces are no longer counted, and a stylesheet in a `t =` argument is
  not judged. A sheet that mixes backtick CSS with a template expression
  now gets its fix for the backtick braces instead of none. Regression
  sections in `test/review/abap-side-rules.mjs` and `test/sections/fix.mjs`.

### Fixed

- **`unconditional-popup-display`: a guard or a WHEN arm in a helper is a
  branch too.** The rule followed main( ) into the methods it calls and
  counted a `popup_display( )` anywhere in their bodies as "at the top
  level of main( )" - also one in a WHEN arm of `on_event( )`, or behind an
  `IF client->check_on_navigated( ) = abap_false. RETURN. ENDIF.` guard of
  `on_after_layout( )` (an EWM app suite, two warnings on correct code).
  A display counts now only where it is unconditional at every level of
  the path (`unconditionalCallIn( )` in `lib/lifecycle-rules.mjs`); a helper
  that always displays the popup is still reported at main( )'s call.
  Regression section in `test/review/unescaped-text-defects.mjs`.

### From 0.11.4 (never published, released with 0.12.0)

#### Added

- **`nonpublic-data-reference`: a `TYPE REF TO data` instance attribute of
  an app class outside the PUBLIC SECTION.** abap2UI5 writes the generic data
  references of PUBLIC attributes itself (S-RTTI); a PROTECTED or PRIVATE one
  goes to `CALL TRANSFORMATION`, which refuses a target typed at run time -
  `APP_SERIALIZATION_ERROR` / `CX_REFERENCE_NOT_SERIALIZABLE` on the first
  roundtrip, on a system only (abap2UI5-addons/table-maintenance 9c8f911,
  fixed in ca6da36). A warning, an error when the class fills the reference
  with `CREATE DATA … TYPE HANDLE` or `LIKE`; the fix moves the declaration
  to the PUBLIC SECTION. Regression sections in
  `test/review/data-references.mjs`.

- **Builder helpers of another class are followed, one level deep.** An
  app suite that builds every screen through a views class -
  `DATA(page) = zcl_views=>factory_view( )`, `page->ele( … )`,
  `client->view_display( zcl_views=>stringify( page ) )` - reconstructed no
  view at all. A static factory helper whose body is
  `result = <builder>=>factory( )->…` with a literal-only chain, and a static
  stringify helper taking one handle, are read into the class index
  (`builderHelpersOf( )`, `builderHelpers`) and replayed in every class
  that calls them. What such a class hands to a helper the replay does not
  enter counts as unplaced (no render), and a stringify helper that edits
  the string after stringify( ) skips the render and stands
  `undeclared-namespace` / `unused-namespace-declaration` down for that
  document. On the EWM app suite: 0 -> 13 documents, 363 controls, 151
  bindings. Regression sections in
  `test/review/builder-helpers-across-classes.mjs`; the limits in
  `docs/agents/scope.md`.

- **abap2UI5 DEV additions are accepted before main has them.**
  `z2ui5_cl_ui5_view_builder=>component_path( )` (abap2UI5 40e8a073) was an
  `unknown-builder-method` and a wired `STOP_TIMER` (4a418249) an
  `unknown-frontend-action` in every 0.11.x, although DEV documents both
  (abap2UI5/table-maintenance 880fc2d suppressed the first, the protocol
  conformance app met the second). `lib/abap2ui5-preview.mjs` lists DEV's
  additions by hand, each with its commit; `abap2ui5-api-too-new` reports
  them as in no release yet for a configured release, and
  `test/review/dev-preview.mjs` fails once main's manifest carries one, so
  the list empties itself. Syncing against DEV instead would have taken its
  removals along (`ROUTER`, `VIEW_SLOTS` `display` / `updateModel`) and
  reported them for every app on the released main.

#### Changed

- **`FRONTEND_EVENTS` comes out of the manifest.** It was the last hand
  copy among the dispatch-table mirrors, and the one that missed
  `STOP_TIMER`; `frontendEvents` is a generated set of
  `lib/abap2ui5-sets.mjs` now, plus the DEV additions.
- **The view builder's static methods are held to abap2UI5's manifest.**
  abap2UI5 publishes them as `builderStatics` (8b10409 on DEV);
  `check-upstream` compares `VIEW_BUILDER.statics` with it when the manifest
  carries the key, so the next static is drift in this repository rather
  than an error in a consumer's CI.
- **Synced with abap2UI5 main's manifest.** `OFFLINE_QUEUE` is gone from
  the dispatch table and from `cs_event` upstream and is reported now;
  `z2ui5_cl_http_handler` and `z2ui5_if_exit` were deleted from `src/99` -
  `non-released-api` keeps reporting them, under the area `removed` (was
  `src/99`; a baseline entry for either has to be re-recorded) with their
  successors `z2ui5_cl_ui5_http_handler` / `z2ui5_if_ui5_exit`.
- **`private-app-attribute` no longer sends a `TYPE REF TO data` to
  PROTECTED.** Its remedy said "PROTECTED for a helper", and its fix renamed
  `PRIVATE SECTION` to `PROTECTED SECTION` - for a data reference exactly the
  change that fails on the system. Such an attribute is now moved to PUBLIC,
  the rename is not offered while the section holds one, and the message and
  card say so.

#### Fixed

- **`relative-binding-without-context`: no verdict below a control the
  snapshot does not know.** Such a control's children used to be judged as
  having no context at all - also a `table:Column` whose `table:` prefix the
  view leaves to a helper to declare (a views class completing the xmlns
  after stringify( )): every relative cell of its template was an error.
  Below an unknown control the context is unknown too (`opaque` on the
  walk's owner); a relative path outside one is judged as before.
  Regression section in `test/review/unknown-not-missing.mjs`.
- **Apps by inheritance are collected and judged as apps.** A class whose
  superclass chain, read over the classes of the linted paths, reaches one
  that declares `INTERFACES z2ui5_if_app` is an app class: the base-app
  design (one class implements `main( )`, the concrete apps inherit and
  redefine its hooks) used to leave every concrete app uncollected - on an
  EWM app suite 41 of 57 app classes, "no checkable app classes" for most of
  the repository. `collectFiles( )` decides it after the walk, so the
  superclass may sit anywhere under the paths; `checkAbapSource( )` reads it
  from the class index (`isAppClass( )`, exported from `./check`; the index
  entry carries `app`). A chain that leaves the paths is unknown, not "no
  app": such a class stays uncollected. Regression sections in
  `test/review/inherited-apps.mjs`.
- **`event-without-handler` and `handler-without-event` read the class's
  family.** With a class index (every CLI run), an event raised in a base
  class and handled in a subclass's redefined `on_event( )`, or the other way
  round, is no finding any more; neither is an app's handler for an event a
  view helper of the run (a class that is no app) raises, nor a helper's
  event that an app of the run handles. A dynamic handler anywhere in the
  family (`WHEN OTHERS`, `check_on_event( lv_x )`) stands the rules down, as
  it does in the class itself (`relatedEvents( )` in `lib/guide-rules.mjs`;
  the index entry carries `events`, and `--cache` keys on them). On the EWM
  app suite the two rules went from 32 hints to 7.
- **A dynamic call makes "never re-displays" undecidable.** A class that
  calls a method by a runtime name - `CALL METHOD obj->(name)`, `CALL
  METHOD (name)`, `obj->(name)( )`, `CREATE OBJECT … TYPE (name)` - itself
  or through a superclass of the run may hand its view back through that
  call: `missing-view-display-on-navigated` stands down there instead of
  raising an error, and `nav-target-never-displays` treats such a target as
  unknown (`DYNAMIC_CALL` in `lib/lifecycle-rules.mjs`, `dynamicCall` in the
  class index, `inheritsDynamicCall( )`). A dynamic attribute access
  (`r->('X') = 1`) is no call.
- **A namespaced type is a type.** `lgnum TYPE /scwm/lgnum` in a structure
  dropped the component from the row, and `DATA ms_val TYPE /kro/s_value` or
  `TYPE STANDARD TABLE OF /kro/s_value` left the attribute undeclared - every
  binding below them was `unknown-binding-path` ("no such field" / "no such
  path") on a field declared two lines above. The type readers of the
  reconstructor take a `/ns/` prefix now; such a DDIC type stays unknown
  (not judged), as any DDIC type does. Regression section in
  `test/review/unknown-not-missing.mjs`.
- **`unbound-public-attribute` in a namespaced class.** `CLASS /kro/cl_x
  IMPLEMENTATION` was not found, the bindings were read from nothing, and
  every PUBLIC attribute of the class was reported as unbound.
- **`unbound-public-attribute`: an attribute whose reference the class
  hands out is not judged.** `REF #( mt_data )` / `GET REFERENCE OF
  mt_data` given to another object (layout-management's table builder, a
  views class binding `i_data->*`) may well be bound there; "no binding
  reaches it" was a guess.
- **`binding-to-local`: `_bind( val = mt_data->* )` binds no local.** A
  dereference is refused as a root, and the scan then backed off the
  optional `val =` and took the parameter name `val` itself - a "local"
  wherever the method declares a `<val>` field symbol or a `val` variable.
  A name followed by `=` is a parameter name now, never the bound one
  (`test/review/abap-side-rules.mjs`).

## 0.11.3 - 2026-11-19

### Fixed

- **`collection-bound-to-property`: an attribute whose type the linter
  cannot see is not judged.** `DATA mv_cols TYPE int4`, a data element, a DDIC
  structure or a type of a class that is not among the sources was modelled
  as an object of unknown shape - so that a path below it is accepted - and
  the rule took that object for a structure: a finding on every property it
  was bound to. abap2UI5-addons/layout-management baselined eight of them
  (ComboBox `selectedKey`s on `int4` attributes); they are stale now and its
  baseline drops them. The reconstructor marks such a value as of unknown
  TYPE (`__unknownType`, beside `__unknownShape`) and the rule passes it by;
  a table or structure the sources declare is reported as before, a
  structure with an include the sources do not resolve included. Regression
  sections in `test/review/unknown-not-missing.mjs`.
- **The predefined DDIC types that are a built-in underneath are scalars.**
  `int4`, `dats`, `tims`, `datum`, `uzeit`, `sydatum`, `syuzeit`, `sstring`,
  `rawstring`, `flag`, `xfeld`, `boole_d`, `xsdboolean`, `text<n>`, the
  timestamps (`timestamp`, `timestampl`, `tzntstmps`, `tzntstmpl`), the
  `sysuuid_*` GUIDs, `spras` and `sylangu` are read like the ABAP built-ins
  (`DDIC_SCALAR` in `lib/reconstruct.mjs`): `int4` and the timestamps are
  numbers in the model, and `abap_boolean`, `xsdboolean`, `flag` and `xfeld`
  booleans - the types `z2ui5_cl_ajson` writes as booleans. Every other DDIC
  name stays unknown.
- Measured against 0.11.2 on samples-controls (`view-gates --strict`), docs
  (`check:examples`), popups, layout-management, se16n, sql-console, rap-ext,
  abap-cloud-gui and abap2UI5: no finding and no render result changes but
  layout-management's eight stale baseline entries.

## 0.11.2 - 2026-11-18

### Changed

- **The repositories renamed on 2026-11-17 are named by their new names.**
  `non-released-api` reports the retired utility classes (`z2ui5_cl_util*`,
  `z2ui5_cx_util_error`, `z2ui5_t_91`) as moved to `abap2UI5-obsolet`
  (formerly abap2UI5/abap2UI5-ext); a baseline entry written under the old
  name is read as the new one (`migrateKey( )` in `lib/baseline.mjs`), so
  nothing resurfaces. The rules page links the playground at its new
  address, https://abap2ui5.github.io/browser-playground/ (a project
  site moves with its repository's name) and takes its icon and card image
  from there; the `portable-app` card, the README and the comments name
  abap2UI5-addons/embed-webcomponent, abap2UI5-addons/embed-mobile and
  abap2UI5-addons/embed-excel.

### Fixed

Three false positives abap2UI5-addons/abap-cloud-gui wrote around when it
moved to 0.11.0 (its #70), and the open end 0.11.1 named; regression
sections in `test/review/unknown-builder-method.mjs`,
`test/review/branch-arms.mjs`, `test/review/component-views.mjs` and
`test/review/borrowed-types.mjs`.

- **`unknown-builder-method`: a string template whose embedded expression
  runs over a line break ends where it ends.** `blankLiterals( )` blanked the
  whole template, its line break included, so in the blanked source the
  template's TEXT crossed the line - which a template's text cannot - and
  `splitStatements( )` ended it at that line end, took the closing `|` on
  the next line for an opening one and ran the statement on into the next.
  `->a( n = \`content\` t = |<div>{ cls=>m( a = 1` NEWLINE `b = 2 ) }</div>| ).`
  made the `client->popup_display( )` and every static call behind it calls
  of the builder chain. A template whose expression spans lines now keeps
  the braces of its top-level expressions in the blanked source (`| {`
  NEWLINE `} |`), so every reader of it agrees on where it ends.
- **`duplicate-property`: a property set in exclusive arms of one IF /
  ELSEIF / ELSE or CASE is set once.** The replay runs every arm, so `IF
  number. node->a( n = \`type\` v = \`Number\` ). ELSEIF secret. node->a( n =
  \`type\` v = \`Password\` ). ENDIF.` was a second write the builder would
  assert on. The reconstructor now hands the rule the IF / CASE arms each
  write sits in, through helpers it replays; two writes that can both run -
  one before or after the branch, two in one arm, an arm and an IF nested in
  it - are reported as before. The reconstructed view keeps the first arm's
  value.
- **`render-error`: a component that returns its view as a string is
  reconstructed, and one the replay cannot place is not judged.** `result =
  view->stringify( )` - the selection screen's `stringify( )`, which builds a
  page and fills it with `render( page )` - was read as a handle capture, so
  no document came out and the render gate reported "no view reconstructed
  from builder calls" (since 0.10.0, when the helpers it calls started to be
  replayed instead of counted as calls outside any chain). It hands the
  document over now, like `client->view_display( view->stringify( ) )`. And
  a handle that two arms of a branch leave at different places of the tree
  (`IF help. lo_input = lo_box->ele( \`Input\` ). ELSE. lo_input =
  node->tag( \`Input\` ). ENDIF.` - the new Input in one arm, its container
  in the other) is dropped after the branch: it was the last arm's, and what
  was built on it later landed where only the other arm puts it (a
  `layoutData` in the SimpleForm, an `unknown-aggregation` and a render
  error on a correct class). What is built on such a handle counts as a
  builder call the replay cannot place, so the render is skipped with the
  usual note and the property gate judges what is placed. Two arms that
  leave the handle at the same place (`lo = page->ele( \`VBox\` )` / `lo =
  page->ele( \`HBox\` )`) keep the last one, as before. A render error in
  a component that renders whole is still reported.
- **An attribute typed by another class's scalar type is a scalar**
  (0.11.1's open end). `DATA mv_title TYPE zcl_x=>ty_title`, `ty_title TYPE
  string` in zcl_x, was an object of unknown shape and a
  `collection-bound-to-property` on the text it was bound to. The class index
  holds each class's scalar TYPES now (`scalars` on `declaredTypesOf( )`, a
  `TYPES … TYPE <built-in> [LENGTH n]` and aliases of one), the attribute is
  the built-in it names, and `--cache` re-judges a class when such a type
  changes. A component of a borrowed structure typed by one is a known
  scalar too. A type whose owner is not among the sources is unchanged.
- Downstream: on abap-cloud-gui with the three workarounds of its #70
  reverted (the templates computed before the chain, the COND for `type`,
  `z2ui5_cl_cgui_selscreen` in the `render-error` exclude) the 33
  `unknown-builder-method`, the 2 `duplicate-property` and the `render-error`
  are gone. Its selection screen is judged by the property gate for the
  first time (0.9 skipped it, 0.10 and 0.11.0 reported no view), and that
  finds `sap.m.Select required` (`@since 1.74`, the repository's floor is
  1.71) - a `member-too-new` warning, on main too - plus 8 hints. No other
  finding changes on samples-controls, popups, layout-management, se16n,
  sql-console, rap-ext, abap2UI5 and abap2UI5/docs' examples.

## 0.11.1 - 2026-11-17

### Fixed

Two false positives of `unknown-binding-path`, found in the downstream
repositories on 0.11.0; regression sections in
`test/review/borrowed-types.mjs` and `test/review/window-state.mjs`.

- **A type borrowed from another class or interface of the run is
  resolved** (abap2UI5-addons/sql-console). A component typed
  `s_db TYPE z2ui5_cl_sql_history_api=>ty_s_entry` was given the `''` of a
  scalar, so `{S_DB/TABNAME}`, `{S_DB/SQL_COMMAND}` and `{S_DB/COUNTER}` were
  "the rows have no such field" on components the other class declares;
  the same structure written inline in the class passed. The class index
  (`classIndexOf( )`) now holds the `TYPES` each class declares in its
  definition (`declaredTypesOf( )` on `./reconstruct`), indexes an
  interface for its types, and `prepareAbap( source, { classIndex } )`
  copies every `owner=>type` the class writes in from there - the owner's
  own type names qualified with the owner, so a borrowed `ty_s_meta` is
  never the class's own of the same name. The CLI reads the interfaces under
  the configured `paths` for it too, with or without `--all-classes`, and
  `--cache` re-judges a class when a type it borrows changes. A type whose
  owner is NOT among the sources is not guessed at: the field stays in the
  row, no path below it is judged, and it is counted under `not judged` -
  also for a component typed by a DDIC type, which was reported the same
  way.
- **`/__WINDOW/<table>/TOTAL`, `COUNT` and `SIZE` are paths of the model**
  (abap2UI5/docs, `cookbook/model/windowed_tables.md`). abap2UI5 1.149.0
  keeps the state of a table bound with `client->window_bind_tab( )` beside
  its rows, and a view binds it - `{/__WINDOW/MT_ROWS/TOTAL} rows`; the
  derived model had the rows only. The last segment is judged against the
  three names (a misspelt case gets the did-you-mean fix), the table against
  the tables the class hands to `window_bind_tab( )` anywhere - the view or
  an event handler that sets a new order (`windowed` on `prepareAbap( )`,
  handed to `checkNodes( )`). A table bound with plain `_bind( )` has no
  window state and is reported, with a message that says so; a call that
  hands over a data-reference expression (`REF #( mt_rows )`) leaves the
  table unjudged. `window_bind_tab( )` itself - the released name of
  `_bind_tab( )` - is read as a binding now, so the table keeps its `items`
  in the reconstructed view and its row template is judged.
- Downstream: abap2UI5's `node/srv/zcl_tst_window.clas.abap` waives the
  `/__WINDOW` path with an `abap2ui5lint-disable-next-line
  unknown-binding-path`, which is an `unused-directive` hint from this
  release on (the line can go). Nothing else changes on the downstream
  corpora (samples-controls, sql-console, popups, layout-management,
  table-maintenance, se16n, rfc-connector, app-template).

## 0.11.0 - 2026-11-17

### Read before upgrading

- **This release is 0.11.0, not 0.10.1.** The `./rule` export changed
  shape: `defineRule( )` refuses the card fields (`summary`, `detail`,
  `example`, `remedy`, `fixNote`) it took in 0.10.0 and takes `fixable:
  true` instead, and the card is a separate `defineCard( )` paired by
  `docOf( rule, card )`. A rule written against 0.10.0's `./rule` throws
  here, and in `0.x` that is a minor (RELEASING.md, "Which number"). No
  downstream repository calls `defineRule( )`, no rule id, finding, config
  key or other import path changed, and the `--json` document is as it
  was. `@abap2ui5/linter-render` moves to 0.11.0 with it (one tag, both
  packages, OpenUI5 still 1.154.0) and its peer range is
  `>=0.8.0 <0.12.0`; FLOOR stays 0.8.0.

### Changed

- **`./check` no longer bundles the rule cards** (#188). Since 0.10.0 every
  rule module carried its card - summary, detail, example, remedy, fix note -
  so a browser bundle that only judges views carried the prose of all 180
  rules. The card is now a file of its own beside each rule,
  `lib/rules/<id>.card.mjs` (`defineCard( )` in `./rule`), listed in
  `lib/rules/cards.mjs`, which only `./rule-docs` imports. The playground's
  linter bundle (`./check` + `./fix` + `./properties`, its own esbuild
  build) goes from **269,243 to 192,270 bytes gzipped** (1,115,117 to
  884,184 raw). No finding changes - rule id, severity, message and fix are
  what they were - and `RULE_DOCS`, `--explain`, the rules page, SARIF rule
  descriptions and the schema still carry every card. **No consumer import
  path changes**: `./check` is still the entry for judging, `./rule-docs`
  still the one for the text. `test/review/check-entry-point.mjs` fails
  when a judging entry reaches a card again, statically or at runtime, or
  when a module of `./check` holds a card's text.
- **`./rule`: a rule definition no longer takes its card.** `defineRule( )`
  refuses `summary`, `detail`, `example`, `remedy` and `fixNote`, naming the
  card file they belong in, and takes `fixable: true` where the fix note
  used to imply it; `defineCard( )` validates a card, and `docOf( rule,
  card )` pairs the two (it throws on a missing card, another rule's card,
  or a fix note that disagrees with `fixable`). `RULES_PAGE`, `ruleUrl( )`
  and `ruleExampleUrl( )` are also exported from `./rule` now (still from
  `./rule-docs`), so `./findings` links a rule without loading the cards.
  No downstream repository calls `defineRule( )`.
- **`./config` no longer reaches the report module, nor the cards with it.**
  It imported `BADGE_KINDS` from `lib/report.mjs` (which renders `--explain`
  and SARIF and so reads every card); `BADGE_KINDS` is defined in `./config`
  now and re-exported from `./report` unchanged. A bundle of the subpaths
  the VS Code extension imports (`./check`, `./findings`, `./abap-rules`,
  `./fix`, `./properties`, `./reconstruct`, `./config`, `./baseline`,
  `./chain-write`, `./icons`, `./portable`) goes from 279,381 to 202,305
  bytes gzipped.

## 0.10.0 - 2026-11-16

### Read before upgrading

- **This release is 0.10.0, not 0.9.1.** Since 0.9.0 the mirrors of
  abap2UI5 moved several times (new `cs_event` constants, `HTMLFrame`, the
  LLM objects released, the utility classes moved to abap2UI5-ext), and
  consumers on `^0.9.0` - abap2UI5 itself among them - judge the
  framework's new names as unknown until they take a release that carries
  them. Nothing removed or renamed a rule id, a config key or an export; the
  `--json` document only grew (`schemaVersion`). `@abap2ui5/linter-render`
  moves to 0.10.0 with it, and its peer range is `>=0.8.0 <0.11.0`.
- **abap2UI5's start app: drop two directives at the bump.** The
  reconstructor now follows `create_layout_form( )`, so the two
  `abap2ui5lint-disable-next-line unused-namespace-declaration` directives in
  `src/01/04/z2ui5_cl_ui5_app_start.clas.abap` whose comment says it does
  not are reported as `unused-directive` (hints - abap2UI5 fails on warning,
  so its gate stays green; remove them anyway).
- **New rules, all silent on every measured corpus**: the warnings
  `enum-bound-to-conditional-field`, `enum-cond-without-else`,
  `escape-handler-as-string` and `nav-target-never-displays`, the errors
  `unknown-builder-method` and `abap2ui5-api-too-new` (the latter only with
  `abap2ui5` configured) and the opt-in hint `xml-indentation`.

### Added

- **`@abap2ui5/linter/chain-write` — the view as the builder chain that builds
  it.** `writeChain( tree, options )` writes a view tree (the node shape
  `parseXml( )` and the reconstructor produce, or one whose attributes carry
  ABAP) as a `z2ui5_cl_ui5_view_builder` chain in the layout
  `chain-house-layout` checks: one call per line, four spaces a level, the
  `v =` column aligned across a control's block, the `view-chain-layout`
  skill's blank lines, a literal over 255 characters cut into `&&` pieces. The
  `factory` option picks the attached shape, the detached one (`factory( ).`
  as its own statement) or a block for the inside of an existing chain;
  `owners` says which node each line belongs to. With it `attributeLines( )`
  (one control's block, untouched values verbatim), `literalPieces( )`,
  `abapLiteral( )`, `unwritable( )`, `STEP` and `MAX_LINE`. It is the one
  writer for the three the playground, the layout editor and the VS Code
  extension each carried; where they disagreed - the blank lines, the alignment, where a
  wrapped literal hangs - the skill decided (`docs/agents/consumers.md`, "The
  chain writer"). `test/review/chain-write.mjs` holds every chain it writes
  to the three layout rules and to reconstructing to the view it was written
  from, over what each tool's own writer wrote (`test/fixtures/chain-write/`).
  No rule and no finding changes.

### Changes

Found by an org-wide bug hunt (2026-11-12); regression sections in
`test/review/binding-value-readers.mjs`, `cli-written-files.mjs`,
`escape-sequence-fix.mjs` and `raw-views.mjs`.

- **`unknown-binding-path` reads every absolute path of a value**: the
  `{/X}` embedded in a composite (`Hello {/NOPE}!`, `{/A} {/B}`), the string
  entries of `parts: ['/A', '/B']` and a double-quoted `path: "/X"` were not
  judged. An event value is read as before. A path below a field bound
  with `json = abap_true` is no longer judged at all (an object on the
  client whose shape the class does not declare) - samples app 509 waives
  one such finding and now gets an `unused-directive` hint for it.
- **`unknown-model` reads `path: 'm>…'` and the `parts` entries** - only
  `{m>…}` was seen, so a foreign model written as a binding info passed.
- **`malformed-xml` reports a bare `&`, an entity XML does not declare
  (`&nbsp;`), an unquoted attribute value and a raw `<` in an attribute
  value** - each refused by the browser's parser, each passed `--no-render`.
- **`invalid-expression-binding` skips string literals**: `{= ${/a} + ' :-)' }`
  was reported as unbalanced.
- **`escape-sequence-in-backtick` withholds its fix on a literal that reads
  as a Windows path** (`C:\temp\new file`, or one with a backslash that
  escapes nothing); the finding stays.
- **A config that `extends` a base in another directory and names its own
  `baseline`** wrote it no more: the base's root was kept beside the child's
  path, and every write was refused as "outside".
- **`--update-baseline` creates the directory `--baseline` names** instead of
  failing with ENOENT.
- **`--screenshot view.PNG`** is one picture called `view.PNG`, not
  `view.PNG.png`.
- **`--format checkstyle` / `junit` name the file relative to the working
  directory**, as every other format does - an absolute argument was written
  absolute.
- **`--init` writes a file ending in one newline**, without trailing blanks.
- `@abap2ui5/linter-render`'s `homepage` points at the render gate's section
  of the documentation; `#render-gate` was no anchor of the README.

- **New rule `unknown-builder-method`** (error): a method the view builder
  does not have - `z2ui5_cl_ui5_view_builder=>page( )`, `view->input( )`,
  the frozen builder's per-control API written on the current class. Such a
  class does not activate and used to pass as "no view built". Found by the
  eval pack: one model wrote exactly that in all twelve answers.
- **The evals run per release.** `experimental/evals/baselines/` holds two
  committed answer sets (2026-11-12: one model 12/12 on the frozen builder,
  one 12/12 on an invented builder API), `results/` their scores,
  `score.mjs --compare` what moved, and `.github/workflows/evals.yml`
  re-scores the baselines on every tag.
- **The GitHub App spike is decided**: not built out, kept only for its dry
  run of the in-memory entry points (`docs/agents/experimental.md`).
- **New rule `escape-handler-as-string`** (warning): `escapeHandler=".onEscape"`
  on a `sap.m.Dialog` in a raw view or fragment below UI5 1.120 - the
  property is typed `any` there, the string is kept, and Escape closes the
  dialog through its plain branch. The `ui5-check` skill entry that was
  marked ready to move.
- **New rule `nav-target-never-displays`** (warning), the first that reads
  another class of the run: `nav_app_call( )` to an app of the project that
  neither displays anything nor hands control on. The class index carries a
  `shows` fact per class, and `--cache` keys a caller on its targets'.
- **New opt-in rule `xml-indentation`** (hint): a raw view's indentation
  judged against its tree, the way `chain-indentation` judges a chain.
- **`controllerName` on an `mvc:View` root is no unknown-property**, nor
  are the resource-bundle settings XMLView reads off its root (found on
  abap2UI5's own `App.view.xml`).
- **Presets**: `"extends": "abap2ui5:recommended" | "abap2ui5:strict" |
  "abap2ui5:adopt"` (`lib/presets.mjs`) - the base of a config like a file.
- **`npm run fix-coverage -- <path>`**: findings per rule over a corpus and
  how many carry a fix.
- **`abap2ui5` in the config (`--abap2ui5`): the release the app runs on.**
  New rule `abap2ui5-api-too-new` (error) reports a `cs_event` constant or a
  client method that release does not have yet - the class does not
  activate there. The dates are `data/abap2ui5-since.json`, read out of
  `z2ui5_if_client` at every abap2UI5 release tag from 1.120.0 (names only
  on main are "main"), mirrored for a browser bundle into
  `lib/abap2ui5-since.mjs`, refreshed by `node
  scripts/generate-abap2ui5-since.mjs` and compared weekly by
  `upstream-sync.yml`. Measured on samples-controls: 0 findings against
  1.148.0, 1,633 against 1.140.0 (17 names).
- **Renamed rules keep their old id** (`lib/rule-aliases.mjs`): in the
  config's `rules` block, in a directive and in a baseline key, for one
  minor line. The map is empty - no rule has been renamed - and the
  mechanism is tested with an entry it adds for the run.
- **`--format json` carries `schemaVersion`** (`JSON_SCHEMA_VERSION`, 1):
  raised only when a field is removed or retyped. `docs/agents/release.md`
  states what 1.0 promises and which of it is met.
- **A release is due when the abap2UI5 mirrors move**:
  `.github/workflows/release-due.yml` opens one issue naming what changed
  since the last tag.
- **The downstream job runs over every consumer that declares the linter**:
  samples-stack, abap2UI5's own apps and seven abap2UI5-addons joined
  samples and app-template in the `app-corpora` matrix.
- **The repository is cut by topic.** `test/run.mjs` is the harness and
  twelve modules under `test/sections/`; the 23 date-named files under
  `test/review/` are named by topic. `cli.mjs` keeps the run, and the option
  loop, `--watch` and the helpers moved to `lib/cli/`.
  `docs/agents/roadmap.md` is the short list of open candidates, and the
  history of every round is `docs/agents/rule-history.md`. No behaviour
  changed: the same 512 sections pass.

- **The reconstructor reaches views it used to give up on.** A RETURNING
  helper whose body is more than `result = io_x->chain` is replayed like a
  void one, and a call that captures its result (`DATA(form) =
  create_layout_form( page )`) builds on the handle the body hands back.
  A handle a factory method leaves in an attribute is replayed in the method
  that builds on and stringifies it, unless that method hands it to code the
  source does not show (then the render is skipped, as before). A call on a
  receiver that is no builder (`t->end( )` on a transaction) no longer
  counts as a builder call and no longer skips the render. Measured:
  abap2UI5's start app now reconstructs and renders whole (182 -> 245
  controls over abap2UI5's own apps), abap2UI5-addons/layout-management's
  popups 108 -> 188 controls, sql-console renders; no new finding on
  samples-controls, samples, samples-stack, app-template, popups, se16n,
  selection-screen, table-maintenance. Rollout note: abap2UI5's start app
  carries two `abap2ui5lint-disable-next-line unused-namespace-declaration`
  directives whose comment says "the linter does not follow
  create_layout_form( )" - it does now, and they are reported as
  `unused-directive` hints; remove them at the pin bump.
- **A structure that INCLUDEs a type the class does not declare is an open
  shape** (rule 5): its listed fields are still read, but no path into it is
  reported missing. Found on layout-management, where `INCLUDE TYPE
  z2ui5_t_11` plus two fields read as a row of exactly those two.
- **New rule `enum-bound-to-conditional-field`** (warning): an enum-typed
  property bound to an attribute the start path seeds only in some arms of a
  branch (an IF without ELSE, a CASE without WHEN OTHERS, a LOOP/DO). The
  branch half of `enum-bound-to-initial-field`; 0 findings on the corpora.
- **New rule `enum-cond-without-else`** (warning): a `COND #( )` /
  `SWITCH #( )` with literal branches and no ELSE on an enum-typed property
  yields "" when no WHEN matches, and the view is not created (confirmed by
  the render gate). Its literal branches are now judged too, where such a
  conditional used to be an `unresolved-attribute-value` hint; 0 findings on
  the corpora.

- **Twelve more rules are one file each.** `abap-date-formatter-mismatch`,
  `bind-path-as-value`, `bind-path-flag`, `close-only-roundtrip`,
  `escape-sequence-in-backtick`, `event-arg-js-callback`,
  `lifecycle-is-initial`, `manual-init-flag`, `non-released-api`,
  `unconverted-abap-boolean`, `unescaped-text-in-attribute`,
  `view-never-displayed` - and the five of the abapGit round-trip family,
  split out of the one function they shared (`source-line-too-long`,
  `trailing-whitespace`, `byte-order-mark`, `crlf-line-ending`,
  `missing-final-newline`), and the five guide rules out of the one
  function they shared (`frontend-action-as-backend-event`,
  `popup-display-xml`, `queue-last-without-no-busy`,
  `nest-view-without-destroy`, `omit-initial-drops-false`), and three of
  the lifecycle dispatch rules (`duplicate-for-iterator`,
  `separate-lifecycle-ifs`, `redundant-init-display`) - what they share with
  the rest of the dispatch pass is read once per source by
  `dispatchFacts( )`. And sixteen rules of the property walk, as rules of
  the new scope `'node'`: the walk stays ONE walk and runs each at its
  place, once per view node, with what it knows there (`control-too-new`,
  `control-deprecated`, `invalid-aggregation-child`, `toolbar-control-in-bar`,
  `duplicate-id`, `event-on-disabled-control`, `unknown-source-property`,
  `missing-required-aggregation`, `editable-control-without-binding`,
  `column-cell-count-mismatch`, `rows-hidden-by-visible`,
  `bound-aggregation-over-size-limit`, `duplicate-aggregation`,
  `missing-accessibility`, `picker-value-without-format`,
  `too-many-children`). The metadata readers they share with the walk moved
  to `lib/ui5-meta.mjs`, an internal module. And the four rules that read
  the whole view document, as rules of the new scope `'document'`, run once
  per document after the walk (`second-root`, `unused-namespace-declaration`,
  `undefined-css-class`, `external-link-without-target`); what the tree
  declares, uses and links is read once per root by `documentFacts( )` in
  the internal `lib/view-document.mjs`. And the three rules of the
  aggregation tag (`aggregation-in-aggregation`, `aggregation-too-new`,
  `unknown-aggregation`); `snapshotHint( )`, the second reading of "no such
  member" several messages share, moved to `lib/ui5-meta.mjs` with them.
  And the five rules of a control tag's namespace and library
  (`native-html-in-view`, `undeclared-namespace` - one rule for the control
  and the aggregation tag -, `deprecated-library`, `sapui5-only-control`,
  `unknown-control`), each with the table only it reads. And thirteen rules
  of the attribute loop (`uncurated-formatter`, `invalid-expression-binding`,
  `binding-on-association`, `bound-aggregation-without-template`,
  `association-unknown-id`, `unknown-model`, `json-literal-in-attribute`,
  `date-type-without-source`, `member-deprecated`,
  `validating-setter-out-of-range`, `enum-bound-to-initial-field`,
  `json-bind-on-scalar-property`, `html-content-not-markup`), run once per
  attribute with the attribute, its value and its member; the pure readers
  of a binding value they share with the walk moved out of `checkNodes( )`
  to the internal `lib/binding-paths.mjs`. And the twelve whose places in
  the loop were tied together: `member-too-new` (one rule for a written and
  a dropped attribute; it returns whether it reported, which the walk's
  too-new set reads), `unknown-property`, `binding-for-event`,
  `event-for-property`, `collection-bound-to-property`,
  `binding-type-mismatch`, `unknown-binding-path`,
  `relative-aggregation-without-context`,
  `relative-binding-without-context`, `unresolved-attribute-value`,
  `event-parameter-too-new` and `unknown-event-parameter` (judged only when
  the parameter is not too new, as before). And the seven rules of a
  property's value and a binding's model type (`invalid-property-value`,
  `enum-value-too-new`, `invalid-css-value`, `relative-asset-url`,
  `insecure-asset-url`, `unknown-binding-type`, `binding-type-too-new`):
  `checkValue( )` and `judgeModelType( )` stay in the walk as dispatchers
  and run them in their old precedence. And `malformed-xml` (scope
  `'document'`, run before the walk) and `deprecated-after-target`, which
  the rule that found a deprecation runs through the walk's
  `reportAfterTarget( )` and is timed with. 98 of 173 now; `--timing`
  names each of them. A rule of the new scope `'app'`
  runs at its own place in `checkAbapRules( )` (`runRule( )`, the `./rule`
  export) with the context that place has; the readers they share moved to
  `lib/abap-helpers.mjs`. No finding, message or fix changed - measured on
  the fixtures and on samples-controls, samples-stack, samples and abap2UI5.
- **`--timing` says where a run spends its time.** A `slowest` line in the
  run summary and `stats.timings` in the JSON document: each rule written as
  one unit on its own (`rule:<id>`), the rules that still share a function by
  the pass they run in (`pass:<name>`), the reconstruction, the property gate,
  and the rest of the ABAP rules as one entry so the parts add up. On
  samples-controls: `pass:abap-rules (other)` 36 %, `reconstruct` 31 %,
  `properties` 12 % - the inline ABAP rules are where moving rules into units
  will also make the cost visible. Library: the `timing` option and
  `result.timings`. A timed run skips the cache.
- **`check-upstream` parses abap2UI5 no more - it reads the manifest
  abap2UI5 writes.** With abap2UI5/abap2UI5#3001 merged, abap2UI5 publishes
  `.github/shared/linter-manifest.json` from its own sources and gates it. The
  script reads that file: on `main` by default, in a checkout with
  `--local <dir>` (what abap2UI5's `check:mirrors` runs), or a named one with
  `--manifest`. The regular-expression parsers it carried per set - about
  three hundred lines that knew abap2UI5's layout from the outside and went
  blind when it moved - are removed, together with `--emit-manifest`; they
  live in abap2UI5's generator now. A checkout from before #3001 has no
  manifest and is exit 2 ("could not read"), which abap2UI5's gate reports
  as skipped, not failed.
- **The run summary says what it could not judge.** A binding path into a
  type the class does not declare - a DDIC structure, a type of another
  class - is not judged, and a run over classes that bind nothing else
  reported no finding in the same words as a run in which every path was
  right. The summary gets a `not judged` line ("3 of 41 binding paths, each
  into a type the class does not declare"), printed only where there is
  something to say; the counts are `paths` and `pathsOpaque` in each
  result's `stats` and in the JSON document's.
- **The mirrors of abap2UI5's closed sets are checked against a manifest
  abap2UI5 writes, on every test run.** `scripts/check-upstream.mjs` gains
  the seam between finding the sets and comparing them (`deriveUpstream( )`,
  `readManifest( )`, `MANIFEST_SCHEMA`): `--manifest <file>` compares the
  mirrors with a finished manifest, `--emit-manifest` prints what the
  parsers find, and the default mode reads abap2UI5's own
  `.github/shared/linter-manifest.json` once its `main` publishes one. The
  copy the mirrors are in step with ships as `data/abap2ui5-manifest.json`
  (`npm run sync-manifest`), and `npm test` holds them to it offline - the
  comparison used to exist only weekly, over the network.
  Thirteen of the mirrors are nothing but their list (the curated
  formatters, the CSS properties, the denied control methods, the filter
  operators, the control-method argument kinds, …) and are no longer typed
  in: `lib/abap2ui5-sets.mjs` is generated from the manifest and the exports
  take their values from it, unchanged in content and order.
- **A rule can be written as one file, against one shared reading of the
  class.** `lib/rule.mjs` (`defineRule( )`, the `./rule` export) takes a
  rule's registry entry, card, sentence and check as one object; severities,
  `RULE_DOCS`, the fixable and opt-in lists and the rule page read it from
  there. Its check gets `lib/abap-model.mjs` (`abapModel( )`, the
  `./abap-model` export): tokens with their source offsets, statements,
  class parts and visibility sections, methods, attributes and locals, read
  once per source for every rule that asks - so the case of a keyword, a
  keyword inside a literal, a chained declaration and the end of a statement
  are decided in one place. The model also recovers where the old statement
  splitter cannot: a chain with unbalanced parentheses costs its own
  statement, not the rest of the class. The hygiene family is moved over,
  eleven rules: five read the model (`boolc-instead-of-xsdbool`,
  `class-constructor-visibility`, `empty-catch-block`,
  `into-corresponding-inline-decl`, `redundant-conv-i`), six were lifted
  into a file of their own with their scan as it was; the other families
  follow one at a time. No finding changes, with three
  corrections that come from reading structure instead of text:
  `class_constructor` in the PUBLIC SECTION of a second (local) class is no
  longer reported, a component named `boolc` (`ls_flags-boolc`) is not a call
  of the built-in, and `redundant-conv-i` resolves its target where the
  assignment stands - a local `TYPE string` that shares its name with an
  integer attribute is no longer reported, and a `CONV i( )` into a
  parameter or a multi-line assignment is. Its finding now points at the
  assignment rather than at column 1 of its line.
- **`ABAP2UI5LINT_NO_BROWSER=1` refuses Chromium.** With it set the render
  gate behaves as on a machine without a browser, also where one is
  installed: a default-on gate steps aside with its notice, an asked-for one
  is the usual tool error. For this repository's own suite (`npm run
  test:static` - every section that needs no browser, after a bare `npm
  ci`), and for anyone who has to prove a run starts none.
- **A baseline entry can say it is a false positive, and the linter writes
  the issue for it.** A baseline holds debt and misfires side by side, and a
  misfire frozen in a consumer's baseline never reached this repository: its
  issue list was empty while baselines in the addons carried false positives
  as "workarounds". `abap2ui5lint-baseline.json` takes an optional block
  beside `findings` - `"falsePositives": { "<finding-key>": "<why the code
  is correct>" }` - validated like the rest of the file (a mark on a key
  that is no entry is refused) and kept by `--update-baseline` for as long
  as its entry lives. A run names the marked findings apart in its baseline
  line (and as `baseline.falsePositives` in the JSON document), and
  **`--report-false-positives`** prints one issue per marked key: the
  sections of the false-positive template filled in - rule, the finding as
  printed, the source around it, the reason, the versions - plus a link that
  opens GitHub's form with them. Nothing is sent; the code leaves the
  machine when a person opens the link. Library: `loadFalsePositives( )` in
  `./baseline`, `falsePositiveIssue( )` in the new `./false-positive` export.
- **`unknown-binding-path` keeps a row component whose type it cannot
  resolve.** `gname TYPE seqg3-gname` - a component typed by the component
  of a structure the class does not declare, the usual way to type a row
  after a DDIC structure - matched no field at all, so the component was
  dropped from the row and every binding to it was reported as "the rows
  have no such field" (lock-manager: nine warnings on `{GNAME}` …
  `{GCLIENT}`). The component is declared by name; only its type is unknown.
  It stays in the row now, and a name the row really does not declare is
  still reported.
- **`non-released-api` asks whose an object is before it reads the name.**
  A `z2ui5_t_<n>` was the framework's table because of its name, also in the
  repository that ships `z2ui5_t_<n>.tabl.xml` itself (the addons number
  their tables in that family; admin-cockpit: 23 warnings on its own nine
  tables). The objects under the linted paths are read off their abapGit
  file names (`lib/project-index.mjs`, the `./project-index` export and the
  `ownObjects` option) and are never reported; a framework object the
  repository merely references still is.
- **`unknown-binding-path` judges four more places a row template binds.**
  A path on a member newer than the floor (`member-too-new` used to end the
  attribute there, so `initials` on an `AvatarGroupItem` was never checked);
  an attribute that names an aggregation (`tooltip="{NAME}"`, and the path of
  a nested `items="{T_ITEMS}"` against the row it sits in); the template of a
  table declared inside its structure (`t_item TYPE STANDARD TABLE OF …` as
  a field, which had no row type); and the template under
  `client->_bind_tab( )`, which reads like `_bind( )` now instead of as an
  unresolved expression. A member that is too new has its values judged
  like any other from here on; `enum-value-too-new` is not said a second
  time on it. Measured as before: 2,305 of 2,604 renamed paths caught (89 %),
  2,444 now (94 %); no new finding on the unchanged corpora. What is left is
  mostly SAPUI5-only libraries the snapshot has no metadata for.
- **`check-upstream` reads the message box types from the class that holds
  them now.** abap2UI5/abap2UI5#2988 moved `box_resolve` and its
  `ct_box_type` list from `z2ui5_cl_ui5_frontend` to
  `z2ui5_cl_ui5_srv_message`. The script kept reading the old class, found no
  list and reported all seven `MESSAGE_BOX_TYPES` as gone upstream - which
  turned abap2UI5's `check_gates` red on every pull request and on `main`.
  The mirror itself was right and is unchanged.
- **`unknown-binding-path` follows two more row contexts.** The column
  templates of a `sap.ui.table` table (`Column.template`,
  `rowActionTemplate`, `rowSettingsTemplate`) are judged against the rows of
  the table's `rows` binding, and the fields under an element binding on a
  row of a declared table (`binding="{/T_ROWS/3}"`) against that row type.
  Both were opaque before, so a misspelled field there was never reported. A
  TreeTable bound to a structure stays unjudged: its rows are the nodes.
  Measured by renaming every relative template path in the three sample
  corpora: 2,036 of 2,604 caught before (78 %), 2,305 now (89 %); no new
  finding on the unchanged corpora.
- **`binding-to-reference` reports object references only.**
  abap2UI5/abap2UI5#2986 lets `_bind( )`, `_bind_path( )` and `_bind_tab( )`
  take a data reference and bind what it points to, so `_bind( mr_rows )`
  with `mr_rows TYPE REF TO data` is correct now - samples app 061 binds a
  table typed at runtime that way and was reported as an error. The rule
  keeps the shape that is still wrong, a reference to a class or an
  interface, and no longer offers the `->*` fix.
- **`unknown-binding-path` keeps checking a table that is cleared with
  `VALUE #( )`.** A class that empties its bound table and refills it (a
  search: `mt_rows = VALUE #( ).` and a loop) had that empty constructor read
  as the table's seed, so the table had no row shape and no relative field of
  its template was checked. An empty constructor seeds nothing now. Measured
  by renaming every relative template path in the three sample corpora:
  1,842 of 2,604 were caught before (71%), 2,036 now (78%); no new finding
  on the unchanged corpora.
- **New rule `close-only-roundtrip`** (warning, fixable): an event whose
  branch in main( ) does nothing but `popup_destroy( )` or
  `popover_destroy( )` is a whole roundtrip to close a slot the frontend
  closes by itself. `--fix` rewrites every plain `_event( … )` that raises it
  to `follow_up_action( val = client->cs_event-popup_close )` (or
  `popover_close`) and deletes the branch. A branch with any other statement,
  a raise with arguments and an event raised from the frontend are left
  alone. 23 branches in the three sample corpora.
- **`ui5-internal-access` reads the private fields a client expression
  walks.** An event argument or frontend-action argument such as
  `$event.oSource.sId`, `$event.mParameters` or `….oParent` reads UI5 state
  that is no API, and a release that renames the field breaks the wire with
  nothing raised. Inside a literal that is a client expression (it names
  `$event`, `$source`, `$parameters`, `$controller` or opens `${`), a property
  read of a Hungarian-named field is reported; `--fix` writes the public
  getter for the four the corpora use (`getSource()`, `getId()`,
  `getParameters()`, `getParent()`). Measured on the corpora: 567 sites in
  samples-controls, 22 in samples, every one fixed by the getter.
- **New rule `bind-path-flag`** (warning, fixable): `_bind( val = x path =
  abap_true )` with no third argument is `_bind_path( x )` spelled through a
  flag, byte for byte the same call. `--fix` rewrites it, also inside a
  string-template embed. A call that is the whole `v =` value stays with
  `bind-path-as-value`. 42 sites in samples, 10 in samples-controls.
- **`handler-without-event` knows the answer event of
  `cross_app_nav_get_links`.** Its third t_arg names the backend event raised
  once the launchpad's getLinks has answered; the WHEN for it was reported as
  a handler nothing raises (samples-stack app 026).
- **`FileUploader` mirrors `maximumFileSize` and `fileSizeExceed`.**
  abap2UI5/abap2UI5#2985 adds a size limit to `z2ui5.cc.FileUploader` (in
  megabytes, 0 = no limit) and the event a file over it fires, with
  `fileName` and `fileSize`. Until they are in `CC_CONTROLS`, a view that
  sets the property or wires the event is reported as `unknown-property`
  although the framework has both.
- **The retired utility classes are reported as moved to abap2UI5-ext.**
  abap2UI5/abap2UI5#2978 removes `src/99/01` (`z2ui5_cl_util*`,
  `z2ui5_cx_util_error`, `z2ui5_t_91`) from the core into
  abap2UI5/abap2UI5-ext. They leave `FROZEN_OBJECTS` (which mirrors `src/99`
  exactly) for a new `MOVED_OBJECTS`: `non-released-api` still reports an app
  naming one, now as "no longer shipped with abap2UI5" with abap2UI5-ext as
  the place it lives, and `z2ui5_t_91` is no longer taken for a framework
  table.
- **`HTMLFrame` is a mirrored companion control.** abap2UI5/abap2UI5#2955
  adds `z2ui5.cc.HTMLFrame` (an app's own HTML document in an iframe, its
  `sapevent:` links and forms fired as `sapevent` with `action`, `getdata`
  and `postdata` - the stand-in for `cl_gui_html_viewer`). Until it is in
  `CC_CONTROLS`, a view naming `<z2ui5:HTMLFrame>` fails creation in the
  render gate with a module 404 and the property walk looks away from it;
  with it, the walk judges its `content`, `width`, `height`, `title` and
  the event like any other control's.
- **The snapshot is OpenUI5 1.154.0** (from 1.153.0): `data/properties.json`,
  `data/icons.json` and the `@openui5/*` pins of `@abap2ui5/linter-render`
  moved together (RELEASING.md step 1c), with `data/compat.json`'s
  `ui5.snapshot` and the rules page stamp following. 17 controls are new
  (`sap.m.NumericInputBase`, `sap.m.PopoverResize`,
  `sap.ui.core.html.HTMLElement`, `sap.ui.core.html.TextContent`,
  `sap.ui.table.plugins.ClientHierarchy` and twelve `sap.f` web-component
  wrappers: `ListItemCustom`, `ListItemGroupBase` and ten `UserSettings*`)
  and three enums (`sap.m.ObjectNumberDisplayMode`,
  `sap.m.NumericInputStepModeType`, `sap.m.NumericInputValidationMode`);
  the icon font is unchanged (707 names).
- **`z2ui5.cc.HTMLFrame` is a mirrored companion control.**
  abap2UI5/abap2UI5#2955 adds HTMLFrame (an app's own HTML document in an
  iframe, its sapevent: links and forms handed back as the event
  `sapevent`), and the weekly drift gate and abap2UI5's `check_gates` went
  red on it. Until it is in `lib/cc-controls.mjs`, a view naming
  `<z2ui5:HTMLFrame>` fails creation in the render gate with a module 404
  and the property walk looks away from it; now `content`, `width`,
  `height`, `title` and `sapevent` are known and a misspelt attribute is
  `unknown-property`.
- **`cs_event-set_app_full_width` is a known frontend action.**
  abap2UI5/abap2UI5#2953 adds `SET_APP_FULL_WIDTH` (AppConfiguration
  setApplicationFullWidth, so an app in the launchpad can use the whole
  screen), handled in `core/actions/Launchpad.js` next to
  `SET_TITLE_LAUNCHPAD`. Until it is in the dispatch mirror, a correct
  `follow_up_action( val = client->cs_event-set_app_full_width ... )` would be
  reported as `unknown-frontend-action`.
- **`cs_event-cross_app_nav_get_links` is a known frontend action.**
  abap2UI5/abap2UI5#2948 adds `CROSS_APP_NAV_GET_LINKS` (the intents the
  launchpad offers for a semantic object, CrossApplicationNavigation
  getLinks, handed back to a backend event as JSON), handled in
  `core/actions/Launchpad.js` next to its `CROSS_APP_NAV_TO_*` siblings.
  Until it is in the dispatch mirror, a correct
  `follow_up_action( val = client->cs_event-cross_app_nav_get_links ... )`
  would be reported as `unknown-frontend-action`.
- **`cs_event-offline_queue` is a known frontend action.** abap2UI5 adds
  `OFFLINE_QUEUE` (experimental: the events an app names wait in the
  browser while the backend cannot be reached), handled in
  `core/actions/Browser.js`. Until it is in the dispatch mirror, a correct
  `follow_up_action( val = client->cs_event-offline_queue ... )` would be
  reported as `unknown-frontend-action`.
- **`obsolete-custom-control` knows the eight controls are gone after
  abap2UI5 1.148.0.** abap2UI5/abap2UI5#2935 removed Timer, Focus,
  Scrolling, Title, LPTitle, Favicon, Info and History, and the weekly
  drift gate (and abap2UI5's `check_gates`) went red on eight mirrors with
  no source. Each entry records `removedAfter: "1.148.0"`; the finding says
  a later release fails to load the view, and `check-upstream` now expects
  a removed control's source to be gone - one that comes back is the drift.
  They stay mirrored, so the render gate still creates a view for an
  installation that has them and the rule stays the one finding.
- **`unescaped-text-in-attribute` judges a template by what it
  interpolates, not by its shape.** `|{ gc_label }: 5|` with a `CONSTANTS`
  holding `{/NAME}` was reported as carrying data - the reconstruction
  renders that attribute as a binding - and `--fix` moved it to `t`, after
  which `escape_literal( )` turned the binding into text. A template is
  now read piece by piece like a `&&` chain: a literal, a constant or a
  literal-only parameter is text that needs no escaping, a constant whose
  value holds a brace makes the template a binding (no finding, no fix), a
  name is judged by its writes, and a call or an expression is data as
  before. A constant holding plain text (`VALUE \`Total\``) was reported
  too; it no longer is.
- **`chain-indentation` and `chain-element-per-line` no longer read a
  builder verb inside a literal as a chain token.** `v = |{ 'a' } )->ele( |`
  (or a help text quoting the builder) opened a phantom element, and every
  attribute of the next control was reported against the wrong column. The
  tokens are now taken through the same literal mask `chain-house-layout`
  reads the chain with.

- **`z2ui5_if_ui5_llm`, `z2ui5_cx_ui5_llm` and `z2ui5_cl_ui5_llm` are
  released API.** abap2UI5 adds a language model seam to its released
  package `src/02`: one `chat( )` for apps and addons, its exception, and a
  factory for the Claude, OpenAI-compatible and local providers. Unlisted,
  `non-released-api` would have reported every app that calls it, since
  the names fall under the internal `z2ui5_*_ui5_*` prefixes. The provider
  classes in `src/01/05` stay internal and are still reported.
- **Twenty-nine inline rules of `checkAbapRules( )` are one file each**, of
  scope `'app'`, run at the place their block stood (the obsolete-API
  family, the binding-target rules, the message-box, style-brace, public-
  attribute and popover rules, `ui5-internal-access` with both of its
  halves, among others); the top-level readers they share moved to
  `lib/abap-helpers.mjs`. 127 of 173 rules are units now.
- **The event and row-literal rules of `abap-rules.mjs` are one file each.**
  `event-without-handler` (both of its call sites), `event-name-case-
  mismatch`, `event-arg-unresolved`, `event-arg-single-row-table`,
  `trailing-empty-event-arg`, `event-arg-out-of-range`, `enum-field-unset-
  on-insert` and `absent-boolean-overrides-default`. The facts two or more
  of them share are read once per source by `backendEventCalls( )` and
  `rowLiteralFacts( )` in `lib/abap-helpers.mjs`. 135 of 173 rules are units
  now.
- **The sixteen frontend-wire rules are one file each** (`unknown-frontend-
  action`, `unknown-view-slot`, `literal-view-slot`, `frontend-action-
  unknown-id`, `invalid-action-payload`, `filter-groups-not-arrays`,
  `invalid-frontend-action`, `invalid-keyboard-shortcut`, `settable-
  property-via-action`, `denied-control-method`, `invalid-aggregation-item`,
  `frontend-action-too-new`, `control-call-arg-count`, `control-call-arg-
  kind`, `control-state-lost-on-rebuild`, `navigation-lost-on-rebuild`).
  `checkFrontendWires( )` reads the wires and runs them in the order their
  verdicts depend on; the readers they share are in `lib/wire-readers.mjs`.
  `--timing` names them one by one instead of `pass:frontend-wires`.
  `memberSection`, `propertyDecl` and `withinUi5Floor` live in
  `lib/ui5-meta.mjs` now and are re-exported from `lib/properties.mjs` as
  before. 151 of 173 rules are units now.
- **The three icon rules are one file each** (`unknown-icon`, `icon-removed`,
  `icon-too-new`). `checkIcons( )` keeps its signature (an optional
  `timings` joins it) and runs them in the order a name is judged, for ABAP
  sources and view XML alike; `--timing` names them instead of `pass:icons`.
  154 of 173 rules are units now.
- **The last five lifecycle rules are one file each** (`unconditional-popup-
  display`, `display-after-nav-app-call`, `double-display-in-branch`,
  `missing-view-display-on-navigated`, `missing-on-navigated-branch`);
  `checkLifecycleDispatch( )` is gone, the display flow the first three
  share is read once per source by `displayFlow( )` in `lib/lifecycle-
  rules.mjs`, and `--timing` names them instead of `pass:lifecycle`. 159 of
  173 rules are units now.
- **The three chain-layout rules are one file each** (`chain-element-per-
  line`, `chain-indentation`, `chain-house-layout`, still opt-in). The
  multi-line chains the first two judge are read once per source by
  `multiLineChains( )` in `lib/chain-layout.mjs`, and both run per chain in
  the old order; layout findings still bypass the collapse of repeats. 162
  of 173 rules are units now.
- **The five rules the reconstructor finds while it builds the view tree are
  one file each**, of the new scope `'tree'` (`duplicate-property`, `excess-
  shut`, `attribute-without-element`, `display-root-mismatch`, `chain-
  unbalanced-parens`): `lib/reconstruct.mjs` runs each at the call that
  shows the defect, and a rule that decides (a repeated attribute, a close
  past the root) returns its verdict to the builder. 167 of 173 rules are
  units now.
- **`obsolete-custom-control` and `frozen-view-builder` are one file each.**
  The first is one rule for both places it was said - the frozen builder's
  helper calls (scope `'class'`, so `SOURCE_RULES` derives it like every
  class rule) and the tag the property walk meets;
  `obsoleteCcHelperFindings( )` runs it as before. 169 of 173 rules are
  units now.
- **`raw-javascript-to-frontend` is one file**, one rule for its five shapes
  (a follow_up_action custom_js, a <script> or inline handler in markup, a
  literal on an event, a javascript: URL), run by the wire dispatcher and
  the property walk. 170 of 173 rules are units now.
- **`portable-app` is one file**: the rule the linter runs (opt-in) over
  `checkPortable( )`, which stays public API of its own. 171 of 173 rules
  are units now.
- **`unknown-directive-rule` and `unused-directive` are one file each**, of
  the new scope `'directive'` (run once per directive by `applyDirectives(
  )`, which hands them the known ids and the unused ones). **With them every
  rule is a unit**: `RULES`, the severities, `describe( )`, `RULE_DOCS`,
  `FIXABLE`, `OPT_IN` and `SOURCE_RULES` are read off `lib/rules/` alone,
  the literal tables they used to be are gone, and AGENTS.md,
  `docs/agents/rule-modules.md` and the module headers describe the one
  shape. `RENDER_RULE` is defined in `lib/rule.mjs` and re-exported from
  `./findings` as before. 173 of 173 rules are units now.

## 0.9.0 - 2026-10-14

### Read before upgrading

- **This release is 0.9.0, not 0.8.6.** In `0.x` the minor is the number
  that says "a consumer has to act" (`npm version minor`, RELEASING.md), and
  several things below need action rather than a lockfile bump: the
  baseline key format (a baseline written here is misread by 0.8.5 and
  older), the refused numeric `ui5`, the baselines a downstream repo has to
  refresh, the baseline judged on an empty walk and read from its default
  file, and the refused flag pairs.
  Nothing removed or renamed an export or a rule id - a renamed id is the
  one change that would have been a breaking change on its own - and the
  `--json` shape only grew. `@abap2ui5/linter-render` moves to 0.9.0 with
  it (one tag, both packages) and `npm run sync-peer-range` writes the peer
  range; its FLOOR stays 0.8.0, since nothing here needs a newer runtime.

- **Refresh every downstream baseline with this release - and move every
  tool that reads it at the same time.** Fixed false positives leave their
  baseline entries behind, and a stale entry fails a run (exit 1) just as a
  new finding does. abap2UI5-addons/popups carries one now:
  `src/99/z2ui5_cl_pop_search_help.clas.abap|missing-view-display-on-navigated`,
  the negated guard `IF client->check_on_navigated( ) = abap_false. RETURN.`
  that 9c630cc (#134) stopped misreading - measured, popups' configured run
  exits 1 on that entry alone. `abap2ui5lint --update-baseline` drops it.
  The rewritten file uses this release's keys (the baseline-key bullet
  below), which
  0.8.5 and older do not read: bump the Action pin, any `npx` pin and the
  VS Code extension's linter pin in the same change.

- **abap2UI5/samples needs one waiver.** A void helper's parameter now
  resolves from the call being replayed (Reconstruction), so app 507's
  three `render_list( … items = client->_bind( … ) )` calls reconstruct
  their `items` bindings - and `omit-initial-drops-false` sees the
  `omit_initial = abap_true` list whose `enabled` column the sample drops on
  purpose ("Archived is enabled now, its abap_false was initial too"). A true
  positive on a sample that demonstrates the defect: waive it there
  (`" abap2ui5lint-disable-next-line omit-initial-drops-false -- the sample
  shows exactly this`). Nothing else changes on the seven corpora.

- **Baseline keys carry no source position any more - and an older linter
  cannot read the new ones.** Ten rules kept two occurrences in one class
  apart by writing a position into a key field: the source offset into
  `value` (`default-key-table`, `abapdoc-html-tag`,
  `event-arg-default-index`, `display-after-nav-app-call`,
  `double-display-in-branch`, `empty-catch-block`,
  `boolc-instead-of-xsdbool`, `delete-index-in-loop`) or the line number
  into `member` (`source-line-too-long`, `trailing-whitespace`). Both fields
  are part of the baseline key, so a line inserted above a baselined finding
  made it a stale entry AND a new finding. The position now travels as
  `dedupe`, which only the per-class collapse reads and which is dropped
  before a finding leaves the rules (the `line` says where it is). A
  baseline written before keeps working: `loadBaseline( )`,
  `applyBaseline( )` and `updateBaseline( )` read an old key of one of the
  ten with a number in that field as today's key (`migrateKey( )` on
  `./baseline`), so it matches wherever the code moved, and the next
  `--update-baseline` writes the new form. The other direction does not
  hold: 0.8.5 and older compute the old key for those ten rules, so a
  baseline rewritten by this release waives nothing of theirs - the findings
  come back and every such entry is reported stale (measured: a baseline
  written by `--update-baseline` here fails a 0.8.5 run with exit 1). That
  reaches whatever judges the same baseline with an older linter - an Action
  or `npx` pinned to an earlier release, and the VS Code extension until its
  pin moves, whose *Add to Baseline* then writes an old key beside the new
  one, which this release reads as one key counted twice and reports stale.
  Move every tool that reads one baseline to this release together.

- **A numeric `ui5` / `minUi5` in the config is refused** (exit 2) with a
  message that says why: JSON reads `1.120` as the number 1.12, so the floor
  moved eight minors down without a word. Write it quoted, `"1.120"`. A
  config that wrote `"ui5": 1.71` unquoted worked before and has to be
  quoted now; the schema always said string.

- **A run whose walk collects nothing now has its baseline judged.** The
  "no checkable app classes" return ran BEFORE the baseline block, so the one
  run in which every entry is stale by construction - the classes were
  deleted, or moved under `ignore` - was green: no stale entry was reported
  (exit 0 instead of 1), `--update-baseline` kept the entries instead of
  pruning them, and a `--baseline` file that did not exist was no error. The
  empty run applies the baseline (stale entries print under the sentence in
  the stylish report, ride in the `json` document's `baseline` block and
  decide the exit code in every format; `--advisory` still exits 0),
  `--update-baseline` prunes the entries of the files that are gone, and a
  named baseline that is missing is exit 2. A consumer whose corpus was
  emptied and whose baseline still has entries sees exit 1 where it saw 0 -
  `abap2ui5lint --update-baseline` settles it.

- **`abap2ui5lint-baseline.json` is read where `--update-baseline` wrote
  it.** Without `--baseline` and without `"baseline"` in the config the
  update wrote that file and no later run looked for it, so every run kept
  reporting the debt it had just frozen. A run that names no baseline reads
  `abap2ui5lint-baseline.json` next to the config (or, without one, in the
  current directory) when it exists, `--update-baseline` writes the default
  to the same place (next to the config, where it used to be the cwd), and
  the update prints a second line saying so and how to pin it (`--baseline
  <file>` or `"baseline"` in `abap2ui5lint.jsonc`). A repository that happens
  to carry a file of that name next to its config, from an earlier update it
  never wired up, is baselined from now on - the run summary's `baselined`
  row and the stale-entry rule say so.

- **Contradictory or ineffective flag pairs are refused (exit 2) instead of
  silently doing something else.** A value flag no longer takes the next
  option as its value: `--allow --no-render` allowed a control called
  `--no-render` and ran the render gate the user had just switched off,
  `--sarif-out --json` wrote a file literally named `--json`. Also refused:
  `--update-baseline` beside `--json-out`, `--sarif-out`, `--badge` or
  `--badge-corpus` (the sidecars were never written, and the Action's
  outputs stayed empty); `--stdin --update-baseline` without
  `--stdin-filename` (`<stdin>|...` entries no run could match);
  `--deprecated-at` equal to `--ui5` (an empty horizon that reported
  nothing); `--no-config` beside `--config`; `--badge` twice;
  `--cache-location` without `--cache`; `--stdin-filename` without `--stdin`.
  A workflow carrying one of these in `flags` goes red with the message
  where it was silently green. The machine `--format`s beside
  `--update-baseline` keep their contract (the "baseline: wrote" line
  on stderr, stdout empty), now spelled out in `--help`.

### Rules

- **New opt-in rule `bound-aggregation-over-size-limit`** (warning, off
  until a `rules` entry asks for it). A list bound to a table the class
  seeds past the JSONModel's 100 entries - the `items` of a non-growing
  `sap.m.ListBase`, a `Select` or a `ComboBoxBase`, bound without a
  `length`, in a class that raises no size limit - stops at 100 without a
  word. The count is read where the source decides it, as a lower bound:
  the table's one literal `VALUE #( ( … ) ( … ) )` seed, or the APPENDs
  directly inside literal `DO n TIMES` loops (on the start path's
  `check_on_init( )` / `check_on_navigated( )` branch too). A table the
  class may also shorten or replace - DELETE, CLEAR, a second seed, a
  SELECT into it, a method it is handed to - is not judged, nor an APPEND
  under any other condition. The general rule was built and dropped in 0.3
  for noise on the samples-controls ports, whose originals cap at 100 too;
  opt-in, it is offered to app authors, for whom 123 rows showing 100 is the
  defect.

- **A deprecation horizon: `deprecatedAt` / `--deprecated-at`, and the
  rule `deprecated-after-target` (hint).** `ui5` answered two questions with
  one number - what exists on the target, and what counts as deprecated -
  so an app held to 1.71 heard nothing about the 60 controls and 58
  members UI5 deprecated between 1.72 and 1.136, the legacy-free baseline
  SAP measures best-practice code against (abap2UI5/linter#148). With
  `"deprecatedAt": "1.136"` beside `"ui5": "1.71"`, what took effect after
  the target and up to the horizon is reported, naming the replacement the
  deprecation links and whether the target already has it
  (`sap.m.MessagePage` → `IllustratedMessage`, @since 1.98: keep it until
  the target moves). Every other rule still judges against `ui5`; a horizon
  below the target is refused. Unset, nothing changes - no consumer sees a
  new finding until it asks for the horizon.

- **`native-html-in-view` (hint): native XHTML/SVG in a view.** UI5 1.120
  deprecated markup in the XHTML and SVG namespaces inside an XML view; the
  XMLView logs a `[FUTURE FATAL]` for it and the next major release refuses
  the view. Reported once per island, on its outermost element, and only
  on a target of 1.120 or later - below that it is a
  `deprecated-after-target` under a horizon and silent without one. A hint
  for its first release: abap2UI5 views have long carried `<html:style>`
  blocks, and a corpus on a 1.120+ target should see its count before the
  rule can fail a build.

- **`chain-unbalanced-parens` ends an unclosed call at its statement's
  period.** Its scan read an unclosed `(` as open to the end of the file:
  every statement behind it ran into one, so a SECOND broken chain was
  never reported, and a stray `)` further down was counted off against the
  open one and vanished. A `.` before a blank ends the statement at any
  depth now - `parenRegion( )`'s rule, since no ABAP call reaches past one -
  so each broken chain is reported on its own statement. No corpus carries
  one.

- **`unbound-public-attribute` and `unused-public-attribute` see a reader in
  the same run.** A popup hands its result back through a PUBLIC attribute
  its caller reads (`CAST zcl_pop( client->get_app( … ) )->ms_result`), and
  a caller sets a value on the app it calls the same way - unbound by
  construction, and both rules said no single source can see that caller.
  The class index (`classIndexOf( )`) now records per class `outsideReads`:
  the names another class of the run reaches as `ref->name` through a
  reference it types as this class (`TYPE REF TO`, an inline declaration
  from `CAST`/`NEW`/a static factory, or that expression itself before the
  arrow); a reference whose class is not written down is nobody's. Both
  rules stand down for those names. Because that stand-down depends on what
  the RUN holds, a waiver of either rule in such a class is unjudged rather
  than `unused-directive` (`publicReadFromOutside( )` on `./abap-rules`,
  fed to the directives as `stoodDown`): the same class linted alone - an
  editor, a pre-commit hook - still needs it, and the unused-directive fix
  would have deleted it. `classIndexDeps( )` carries the set, so `--cache`
  re-judges the popup when a caller starts or stops reading it, and `--fix`
  re-checks it between passes. `ClassIndex` in `types.d.ts` gains the
  optional field. Corpora: nothing is reported differently -
  abap2UI5/samples app 024's and abap2UI5's `node/srv/zcl_tst_stack_a`
  waivers for the attribute their callers set stay (unjudged in a corpus
  run, used when the class is linted alone); the other outside readers in
  the corpora are ABAP Unit test classes, which no run collects, or call the
  popup's `result( )` method.

- **A `COND #( )` or `SWITCH #( )` of literals is judged branch by branch.**
  `COND #( WHEN n = 1 THEN \`Emphasized\` ELSE \`Default\` )` on a Button
  `type` has a closed set of values, and it was reported as
  `unresolved-attribute-value` while a wrong value in a branch went
  unjudged. The reconstructor records the values of a conditional with an
  `ELSE` whose every result resolves (a literal, a `&&` chain, a nested
  conditional of the same shape; a `THROW` branch yields none) as the node's
  `branchValues`, and the property gate judges each like a literal:
  `invalid-property-value` (with its case-only `--fix` landing on the
  branch) and the other value rules, silent when all of them pass. No
  `ELSE`, a `LET`, or a result that does not resolve keeps the hint.
  abap-cloud-gui: its two `unresolved-attribute-value` hints are gone.

- **`uncurated-formatter` reads more of the formatters a view names.** A
  CONTROLLER formatter in a class (`formatter: '.weightState'`, the demo
  kit's own form) names a function on the view's controller, which in
  abap2UI5 is the framework's and defines none: the view fails to load with
  *formatter function .weightState not found*, and only the render gate said
  so. A raw view is left alone (it may be a freestyle app's, with a
  controller of its own). And every alias a `core:require` points at
  `z2ui5/model/formatter` is read (`{ Fmt: 'z2ui5/model/formatter' }` with
  `formatter: 'Fmt.round2DP'`), the did-you-mean keeping the written alias;
  the expression form no longer matches a name that merely ends in
  `Formatter` (`myFormatter.round2DP(`).

- **`int`, `float` and `boolean` values are judged the way DataType parses
  them.** The numeric check was `^[+-]?\d+(\.\d+)?$`: `.5`, `5.` and `1e3` -
  numbers to DataType's `Number( )` - were reported as invalid, while `10.5`
  on an `int` property (which `Number.isInteger` refuses) passed. An empty
  value is valid for all three (`NaN` for a number, `false` for a boolean),
  and a value the reconstruction guessed from a LOOP variable is not judged
  as if the author had written it.

- **An `xmlns` on an inner element is scoped to it.** Every declaration of
  a document went into one map, the last one winning, so `<VBox
  xmlns="sap.ui.layout.form">` inside a sap.m Page turned the Page above it
  into an `unknown-control`, and a prefix declared in one subtree passed as
  declared in another, which the browser's parser refuses. The property
  gate, the control-id map, the enum-bound-field reader and the run
  summary's profile resolve each element against the declarations in scope
  at it (`namespaceScopes( )` in `lib/properties.mjs`), and
  `undeclared-namespace` reports a prefix used outside the element that
  declares it. The top level stays one scope (a second root is judged with
  what the first declares).

- `popup-display-xml`, `popover-display-val` and
  `popover-anchor-unknown-id` read the CLIENT's `popup_display( )` /
  `popover_display( )` call and find the argument among the named ones
  wherever it stands: an app's own `my_popup_display( xml = … )` was
  reported and "fixed" into a parameter the method does not have, and
  `popover_display( by_id = … val = … )` went unseen.

- `view-never-displayed` no longer reports a helper class that hands its
  stringified view to the caller - `result = view->stringify( )` where
  `result` is a RETURNING, EXPORTING or CHANGING parameter of the method
  (abap-cloud-gui's `z2ui5_cl_cgui_list` and `z2ui5_cl_cgui_selscreen`,
  which its config excluded by name).

- `unescaped-text-in-attribute` leaves `id` and `class` alone: the
  XMLTemplateProcessor takes both verbatim and never parses a brace in them
  as a binding, and the fix, `t =`, wrote a backslash into the id or the
  class token.

- `undefined-css-class` leaves a `class` value the reconstruction guessed:
  `|state-{ ls-row-state }|` in a LOOP came out as `state-`, the literal
  part of a class completed at runtime.

- `unknown-icon` reads `` `sap-icon://status-` && lv_code `` as the prefix
  it is - the backtick spelling of `|sap-icon://status-{ lv_code }|`, which
  was already not judged.

- `editable-control-without-binding` says the control "takes user input"
  rather than that it "lets the user type": 152 of samples-controls's 343
  findings are on controls nobody types into (RadioButton, CheckBox, Switch,
  Slider, Select, …).

- `"rules": { "<id>": true }` switches an opt-in rule (`chain-house-layout`,
  `portable-app`) on. It passed the config check and ran nothing; `true` now
  means "on, as it is".

- `unused-directive` leaves a waiver alone where the rule it names never
  ran: in an app class whose view another class builds, a helper class under
  `--all-classes` and a class on the frozen builder, only some rules judge
  the class (`SOURCE_RULES`, new on `./abap-rules`, plus the class-reading
  rules for an app class), so a waiver of `unbound-public-attribute` or a
  property-walk rule there had nothing it could suppress - and its fix
  deleted the waiver the class needs the day its view moves back in. It is
  unjudged now, as under `--no-properties`. No corpus carries one.

- **`unescaped-brace-in-style` and `collapsed-brace-in-style` read a `<style>`
  tag with attributes, in any case.** Both rules bounded a stylesheet with the
  literal `<style>` … `</style>`, so a sheet opened as `<style type="text/css">`
  - the form a `core:HTML` content copied from an HTML page carries - was
  never judged, and its unescaped braces reached the XMLView parser as a
  binding. The opening tag is read as `lib/css-classes.mjs` reads it
  (`<style\b[^>]*>`, case-insensitive), the closing tag the same way.

- **`hardcoded-binding-path` stands down inside a `<style>` value again.** The
  exemption the rule documents - `{/` between `<style>` and `</style>` is an
  escaped CSS brace meeting a CSS comment, not a path - had gone out of
  `judge( )` when the rule was narrowed to attribute values, and
  `v = `+'`<style>.a \{/* brand */ color: red; \}</style>`'+r` was reported. A
  literal that opens a `<style` tag is not judged, and a `{/` written behind a
  backslash is never a path, in any literal. The test that asserted the
  exemption did so on a `DATA(css) = …` assignment the rule no longer judges at
  all, which is why it kept passing; it asks on a `content` value now.

- **`binding-to-local` judges the ROOT of the bound name.** The scan required
  the name to end at a blank or `)`, so `client->_bind( ls_local-field )` -
  a component of a method-local structure, lost with it after the roundtrip -
  was never seen while `_bind( lv_plain )` beside it was. The root decides, as
  it does for `binding-to-static` and `binding-to-nonpublic`. Two shapes the
  old scan did not judge stay unjudged: a `->` dereference (a reference into
  data that lives elsewhere) and a call carrying `tab =`, the framework's
  cell binding whose path is derived from the table.

- **`duplicate-for-iterator` folds case.** `FOR i` and `FOR I` in one method
  are one variable to the 7.02 downport that materializes them as
  `DATA i TYPE i`, and were two names to the rule. The member is reported as
  written.

- **One list of boolean types.** `abap-rules.mjs` declared its own
  (`abap_bool|abap_boolean|boolean|xfeld|flag`) and `guide-rules.mjs` another
  with `xsdboolean` and `boole_d` on top, so a `DATA mv_flag TYPE boole_d`
  written through `v =` was not an `unconverted-abap-boolean`, not a
  `manual-init-flag`, not a `lifecycle-is-initial` candidate - while
  `omit-initial-drops-false` saw it. `BOOLEAN_TYPES` is exported from
  `guide-rules.mjs` and read by `checkAbapBooleans( )`, whose `boolVars` the
  two lifecycle rules and the text rule's `isBool` share.

- Measured on abap2UI5 `src` + `node/srv` (103 findings in 39 files) and this
  repo's fixtures with `--all-classes` (327 in 80): no change per type.

### Reconstruction

- **A void helper's parameter is the value its call passes.** A helper the
  replay enters (`add_row( page = page text = \`Save\` )`) that writes its
  parameter where the view needs a value (`a( n = \`text\` v = text )`)
  left that value unresolved - a parameter is the caller's - so the
  attribute was dropped with every rule that would judge it. During the
  replay of one call the caller is known: the parameter is the value THAT
  call passes, resolved where the call stands (a parameter handed on to a
  second helper through the first one's call). Only when every call of the
  helper in the class passes a value that resolves, and the helper never
  writes the parameter itself: a `me->` call or a `CALL METHOD` (which the
  replay does not enter) or one argument computed at runtime keeps it a
  variable for every call. Eleven documents on the seven corpora gain their
  attributes this way (samples-controls 585, demo_001 and app 000;
  abap2UI5/samples 000, 502, 507 and 512; samples-stack 000; abap2UI5's
  `z2ui5_cl_ui5_app_start` and its downport; abap-cloud-gui's range
  popup) - no new render error, and one new finding (samples 507, see Read
  before upgrading).

- **A quote in a comment no longer silences the class.** The comment and
  literal readers (`scrub( )`, `blankLiterals( )`, `splitStatements( )`)
  lost their place in three shapes - a string template whose embedded
  expression runs over two lines, a `|` in a literal inside an embedded
  expression (`` sep = `|` ``), and a UTF-8 BOM in front of a `*` comment
  line. The comment behind it was then kept as code, a `'` in its text
  (`" don't care`) opened a literal that ran to the end of the file, and
  most ABAP-side rules reported nothing for the rest of the class. `scrub( )`
  now carries an open embedded expression over the line break and reads a
  `"` inside one as a comment, a BOM is blanked, and every reader ends a
  quote or backtick literal - and a template's text - at its line, as ABAP
  does, so a reader that is ever wrong again is wrong for one line. The one
  `literalEnd( )` is shared by `parenRegion`, `topSplit`, `namedArgMarks`,
  the reconstructor's paren scan and `chain-house-layout`, whose own scanner
  closed a template at the first `|` and so lost the `)` of a crammed chain
  call behind `|{ concat_lines_of( table = mt sep = `|` ) }|`.

- **A `CONSTANTS` value resolves.** `CONSTANTS c_base_url TYPE string VALUE
  \`https://…\`` and `t = c_base_url && \`sample1.jpg\``, the chained
  `CONSTANTS:` form and one level of `BEGIN OF cs … END OF cs` read as
  `cs-name` were dropped as values the gate cannot follow, so a URL, a
  colour or an enum value kept in a constant was judged by nothing and
  rendered as absent.

- **A name written once with a string template resolves to it.**
  `DATA(expr) = |\{= ${ client->_bind( flag ) } ? 'A' : 'B' \}|.` and then
  `v = expr` on five controls - how a port hands one expression binding
  around - was dropped (samples-controls apps 445 and 452 carried fifteen
  `unresolved-attribute-value` hints for it). So was a name written once with
  `cl_abap_char_utilities=>newline`. A second write of the name in its scope
  keeps it a variable, unresolved as before, and so does a template with a
  piece the scan cannot compute: `|{ tenths DIV 10 }.{ tenths MOD 10 }em|`
  would stand as the guess `.em`, which the render gate refuses as a
  CSSSize.

- **A name is read in its scope.** A literal or a template the class gives
  a name was read class-wide - the last literal assignment anywhere - so a
  helper's `v = type` came out as main's `DATA(type) = \`Bogus\``, reported
  as `invalid-property-value` and rendered with a value nobody passed, and
  two methods' locals of one name both read the later one. A name that is a
  variable of the method it is used in - an inline or a `DATA`/`STATICS`/
  `CONSTANTS` declaration there, or one of its parameters - now reads that
  method's own writes, the last one before the use; any other name is the
  class's attribute and reads the class's writes to it, as before. A
  parameter's value is the caller's, so a helper's `v = type` is
  unresolved rather than borrowed. On the seven corpora no document and no
  finding changes from the scopes; abap-cloud-gui's `z2ui5_cl_cgui_range`
  no longer carries the guess `value="{}"` for `|\{{ part }\}|`.

- A pragma behind an argument value (`` v = `Bogus` ##NO_TEXT ``) is no part
  of it: the attribute was dropped as unresolved, and every check of its
  value with it.

- **A builder handle kept in an attribute and stringified in another method
  is skipped, not failed.** abap2UI5's `node/srv/zcl_tst_host` builds its
  page in one method, keeps the handle in `mo_main_page`, lets a sub-app
  created by name build into it and stringifies it in another; the replay
  enters only the methods that open a factory, so the render gate failed the
  class with `no view reconstructed from builder calls`. When the replay
  yields no document, the builder calls in the methods it never entered are
  counted as `helperTokens`, so the class is skipped with the usual "built in
  helper methods" note (abap2UI5's `render-error` waiver for it now waives
  nothing; sapgui's `zcl_sapgui_frame` and `zcl_sapgui_se91` are the same
  shape). A class whose replay yields a document is unchanged.

- **`me->` is read as the attribute it names, everywhere the reconstructor
  reads a target or a handle.** `me->mv_type = `+'`Error`'+r` seeded nothing: the
  bound enum was modelled as `""`, and the render gate reported a false
  `render-error` on a correct class. `me->mo_view = …factory( )`,
  `me->mo_page = me->mo_view->ele( … )` and `me->mo_page->tag( … )` were no
  handle, so a view held in attributes produced no document at all. One
  fragment (`OWN` in `lib/reconstruct.mjs`) now stands in front of every
  such name - the literal and template writes of the resolver, the scalar
  and table seeds, the derived seeds, the factory, capture and handle chains,
  and the capture scan that chooses the handle-aware reconstruction - and the
  bare name is the key. A write spelled `me->x` is the ATTRIBUTE's write even
  where the method declares a local `x`. `FINAL(view) = …` is an inline
  declaration like `DATA(view) = …` in the same places (`INLINE`).

- **The client under another name binds.** `bindingOf( )` knew
  `client->_bind( )` alone; `mo_client->_bind_edit( mv_name )` and
  `me->client->_bind( mv_name )` were "unresolved value expression dropped",
  the attribute gone from every gate's view of the class. It reads any word
  ending in `client`, with or without `me->` - the reading the event rules
  already had (`clientArrows` in `lib/abap.mjs`).

- **Helper declarations are read per METHODS element.** Three things hid a
  helper: the keyword was required in front of EVERY name, so a
  colon-chained `METHODS: render_toolbar …, add_button … RETURNING …` declared
  no helper; the lazy `IMPORTING[\s\S]*?RETURNING` ran from a void method's
  declaration across its period into the next one, so a void method declared
  ahead of a RETURNING helper swallowed it; and the returning parameter had
  to be called `result`. `parseHelpers( )` reads each METHODS statement
  through `splitStatements` + `topSplit(',')` (as `paramsOf` does), judges
  every element on its own, and takes the returning parameter's name from
  the signature (`ro_view = io_view->tag( … )` is the chain).

- **A RETURNING helper's parameter is substituted in code only.** The
  inlined body had its parameter names replaced textually, literals
  included: a parameter named `text` turned `n = `+'`text`'+r` into
  `n = `+'``Save``'+r`, which parsed as no attribute at all (the Button lost
  its text, and every rule that judges it with it). `codeOnly( )` masks the
  literals - the embedded expressions of a `|…{ text }…|` template stay code
  and are still substituted - and an argument NAME in front of `=` is never
  the parameter.

- **An element or attribute named by a constant resolves.** `ele( n = c_page )`
  and `a( n = c_attr v = … )` were "unparsed": the element was dropped, its
  children reparented into the element above (a false `unknown-property` on
  their attributes) and its `end( )` closed that one instead (a false
  `excess-shut`). `n =` is read through the resolver now (`nameOf( )`),
  which knew the constant all along. A name that does not resolve - a
  parameter, a computed string - still OPENS an element: a nameless
  placeholder node (`unresolvedName`) keeps the tree's shape and the `end( )`
  count right; `toXml( )` and the walk look through it as they do through the
  document wrapper, and its attributes stay off the element above.

- **A pragma after `VALUE` no longer hides the declaration.** `DATA mv_state
  TYPE string VALUE 'Success' ##NO_TEXT.` read as no declaration ("bound
  variable has no DATA declaration - mocked as string", value lost), and
  `CONSTANTS c_title … VALUE 'My Title' ##NO_TEXT.` as no constant. Pragmas
  are blanked (`blankPragmas`) before `DATA_DECL`, `LIKE_DECL`, the
  constants reader, the literal writes and the scalar seeds.

- **A conditional inside a `VALUE #( )` row leaks nothing.** The row reader
  took a seed pair by pair, so `state = COND #( WHEN mv_ok = abap_true THEN
  … )` made `MV_OK` a FIELD of the row and seeded `STATE` as `""` - a false
  render error on the enum (`"" is not a ValueState`). A parenthesised value
  (`COND #( )`, `SWITCH #( )`, `CONV string( )`, a method call, a bare
  `( … )`) is skipped as one region (`SEED_CALL`); a conditional whose every
  branch is a literal seeds its ELSE value (`literalBranches` with a
  literal-only resolver), and anything else leaves the field out of the
  render model - the control keeps its default, as for an unseeded scalar -
  while the shape keeps the declared default so the path is still judged.
  The leak hid a true `unknown-binding-path` on `{MV_OK}`, which the probe
  class now reports.

- **An `IMPORTING … DEFAULT` is the value a call that omits the parameter
  passes**, so `add_button( io_page = page )` resolves `text` to the
  declared `+'`Save`'+r` in the replay (`defaultsOf` beside `paramsOf`). And a
  numeric literal (`v = 20`) is its digits, not a name to look up: it used to
  be dropped as unresolvable.

- Measured (abap2UI5 `src` + `node/srv`, 39 files, and the 100 fixtures with
  `--all-classes`): finding counts per type, per-file stats and reconstructor
  notes identical before and after; the render gate's errors identical. The
  probe classes that reproduce each item are in
  `test/review/round-2026-10-12-reconstruct.mjs`.

### `--fix`

- **`--fix` runs to a fixed point.** One pass applies every fix whose span
  overlaps none applied before it, and a fix can leave a shape another rule
  fixes (a deleted trailing `t_arg` row leaves the one-row table
  `event-arg-single-row-table` rewrites; `chain-house-layout` re-lays a
  chain another fix sat in) - so a run ended with "N deferred to the next
  run" and the reader ran `--fix` two or three times. The CLI now repeats
  the pass in memory, re-checking the files the previous pass changed (and
  any whose class-index facts - superclass chain, outside reads - moved),
  and writes each file once: the text the old `--fix` reached when it was
  run until it changed nothing. Bounded at `MAX_FIX_PASSES` (10, ESLint's
  bound, exported on `./fix`); a run that stops there says so. The summary
  names the passes (`fixed 6 problem(s) in 1 file(s) in 2 passes`), and
  `--fix-dry-run` lists a later pass's fixes with `(pass N)`.

- **`--fix` keeps a CRLF file CRLF.** The fixes that insert or re-lay lines
  (`chain-house-layout`, `missing-on-navigated-branch`, the inserted
  `class_constructor`, …) wrote LF, so with `crlf-line-ending` switched off a
  fixed file came back with mixed line endings. Every fix now writes the
  source's line ending (`matchLineEndings( )` on `./fix`, applied by the
  entry points to what survives the rules and directives) - LF while
  `crlf-line-ending` is fixing the file to LF in the same pass. And
  `chain-house-layout` compared a CRLF line break as if it were wrong, so it
  reported (and rewrote) every multi-line chain of a CRLF class whatever its
  layout.

- **`chain-house-layout --fix` indented a `*` comment inside the chain -
  and a `*` is a comment in column 1 only.** The fix moved every
  continuation line of a re-laid segment by the segment's delta, a comment
  line among them, so the rewritten class did not activate. A continuation
  line whose first non-blank character is a comment keeps its column now - a
  `"` comment too, whose indent is the author's and not the chain's
  (`lib/chain-layout.mjs`).

- **`redundant-serializable` no longer deletes a comment with the line.** The
  fix was anchored on the scrubbed copy, where a trailing comment is blanked
  to spaces that the pattern's `[ \t]*` before the line break swallowed, so
  `INTERFACES if_serializable_object. " keep: the draft needs it` went
  whole. A line the original spells differently from the scrubbed match is
  reported without a fix - the `same( )` rule `lifecycle-rules.mjs` applies
  to its own deletions - and the bare line keeps it.

- **A moved declaration lands directly under its new section's last line.**
  `moveDeclarationFix( )` (`binding-to-nonpublic`, `private-app-attribute`)
  inserted at the line start of the NEXT section header, below the blank line
  that closes the target section, so the moved `DATA` stood alone under the
  gap, detached from its siblings. The blank lines are walked back over and
  the declaration is appended under the section's last declaration (under
  its header when the section is empty); the gap keeps closing the section.

- **Four rules that rewrote under `--fix` are listed as fixable and say what
  the fix does.** `unknown-view-slot` (`main` → `MAIN`),
  `invalid-frontend-action` (a filter-row operator up to letter case,
  `contains` → `Contains`), `association-unknown-id` and
  `unknown-source-property` (the id or `$source>` segment up to letter case
  and separators) carried fixes without being in `FIXABLE`, so the rules page
  showed no `--fix` badge and no `fixNote`, and `--fix` rewrote what the page
  said it would not touch. The filter-operator fix rides on the finding now
  (as `unknown-view-slot`'s does) instead of only on the pipeline's
  `attachSuggestionFixes( )`, so a caller of `checkAbapRules( )` alone sees
  it too. And the missing direction is gated:
  `test/review/round-2026-10-12-rules.mjs` observes every finding type
  produced with a fix over the cards and the four shapes, and fails on one
  that `FIXABLE` does not list.

### CLI, output and config

- **The class index covers every class under the configured `paths`.** A
  class's verdict reads two facts out of OTHER classes: a `cs_event` it
  inherits, and a public attribute another class reads back
  (`outsideReads`). The index was built over the files the run checked, so
  it changed with what the run was handed: without `--all-classes` the
  superclass or caller that builds no view was never in it, and a one-file
  run (a pre-commit hook) saw no other class at all - both reported what the
  full run, and the editor, which indexes its whole workspace, silence. The
  CLI now indexes every ABAP class under the config's `paths` (the run's own
  paths without a config), minus `ignore`, whatever it checks - `--stdin`
  included, with the piped source in place of the file it names - and
  `--watch` re-runs when one of them is saved. Cost, measured on
  samples-controls (642 classes, 12 MB): a one-file run 0.25 s -> 0.58 s
  (the walk 40 ms, the reads 25 ms, `classIndexOf( )` 275 ms); a full run
  unchanged within noise, since its own files are most of the index.
  Nothing changes on the seven corpora.

- **`--stdin` refuses a path beside it** (exit 2). The path was neither read
  nor linted, and the run reported on the piped source as if the file had
  been checked: `cat a.clas.abap | abap2ui5lint --stdin b.view.xml` was
  green whatever `b.view.xml` held. The message names `--stdin-filename`
  and `--config`.

- **The stylish report no longer prints control characters out of the
  source.** A message quotes the checked file, and an ESC in a literal
  reached the reviewer's terminal raw - an escape sequence that clears,
  retitles or recolours it, or hides the line it sits on. The stylish
  report, the annotations, the `--verbose` notes, the stale-baseline lines
  and the `--fix` listing print every C0/C1 control, DEL and the bidi
  override/isolate characters as a visible `\xNN` / `\uNNNN` (a tab or line
  break as a blank); `terminalSafe( )` on `./report`. JSON and SARIF carry
  the text as written.

- `--format checkstyle` and `--format junit` stay well-formed whatever a
  message quotes: a control character becomes U+FFFD, and a line break or
  tab is written as a character reference, which an attribute keeps. Both,
  and the GitHub annotations, write `/`-separated paths on Windows too, as
  SARIF always did - an annotation with a `\` path never reached its line.

- A run with nothing to check prints the EMPTY document of a machine format
  (`checkstyle`, `junit`, `sarif`, as `json` already did) with the sentence
  on stderr, and still writes `--sarif-out` and `--json-out`: a workflow's
  upload-sarif step behind the Action's `sarif` input failed on a file that
  was never written.

- `--update-baseline` beside a machine format writes its "baseline: wrote"
  line to stderr; stdout is the document a caller parses.

- `--advisory` / `--fail-on never` exit 0 under `--max-warnings` (or a
  config `maxWarnings`) too, as they do for stale baseline entries; the
  excess is still said on stderr.

- `--max-warnings`, `--jobs` and `--render-pages` take digits only. `''`
  and `' '` were read as 0 and `0x2` as 2, so `--max-warnings "$MAX"` with
  the variable unset failed the build on the first warning.

- A baseline file that is valid JSON but no object (`null`, a number, an
  array, a string) is refused with the file's name and the shape it should
  have, instead of `Cannot read properties of null`.

- The config's `ignore` count ("N files ignored by config") is taken in the
  same directory walk; the CLI walked the tree a second time and read every
  class twice. `collectFiles( )` takes an `onIgnored` callback for it.

- **A config writes only inside its own directory.** The `badge` files (on
  every run) and the `baseline` (`--update-baseline`) a config names are
  repository content, and a cloned repository's `"badge": {"file":
  "../../.bashrc", "label": "..."}` had a plain `npx @abap2ui5/linter` in it
  overwrite that file with JSON whose label the config chose. A path that is
  absolute or leaves the config's directory is now refused when the config
  is loaded (exit 2, the message names the key), and one that leaves it
  through a symbolic link the repository ships is refused when it would be
  written. `--badge`, `--badge-corpus` and `--baseline` on the command line
  still write wherever they point. Every downstream config names files
  under its own directory and is unaffected.

- A UTF-8 BOM no longer shifts the columns of line 1 by one.

- `isXmlSource( )` on the main export: whether `checkFiles( )` reads a
  source as a raw view or as a class - the one predicate the library, the
  `--fix` passes and the cache's class index share.

- **`--update-baseline` does not write the default baseline through a
  symbolic link out of its directory.** Without `--baseline` the file now
  lands next to a discovered config, in the repository rather than the
  cwd, so a cloned repository that shipped `abap2ui5lint-baseline.json` as
  a dangling link (nothing to parse first) had the update write the
  baseline JSON - whose keys carry the repository's own file names - to
  wherever the link pointed, a shell start-up file included. That is
  refused now (exit 2), as for a config-named baseline (below); a file
  named with `--baseline` is still the user's and is written where it
  points.

- `cli.mjs` housekeeping, no behaviour: one `ownPackage( )`/`ownVersion( )`
  reads package.json (it was parsed three times: the schema URL, `--version`,
  the cache key), one `shownPath( )` prints a path relative to the cwd where
  that is shorter (`configShown` in the report and `nice` in the watch loop
  were the same function), and the baseline block is one `baselineStep( )`
  shared by the normal run and the empty walk.

- `lib/config.mjs`'s key list documents `baseline`, which the loader has
  accepted since 0.8.x.

- **`@abap2ui5/linter/schema` is typed.** The exports map has served
  `data/abap2ui5lint.schema.json` as `./schema` and `types.d.ts` declared
  every subpath but that one, so a TypeScript consumer importing it got an
  implicit `any` under `--strict`. `declare module "@abap2ui5/linter/schema"`
  exports it as `Record<string, unknown>`, and the typings gate in `npm test`
  now requires a `declare module` block for EVERY key of the exports map -
  the JSON ones too, which the previous filter (`typeof v === 'object'`)
  never asked about.

### `--cache`

- **The cache file is never written through a symbolic link.** It sits in
  the working directory - the repository - so a repository that shipped
  `.abap2ui5lintcache` as a link to a file of the user's, beside
  `"cache": true`, had every run overwrite that file. A link there is now
  refused with one line on stderr (the run itself is unaffected, as for any
  cache that cannot be written).

- **`--cache` follows the class index and the linter's own code.** A class
  is judged against what its superclass declares (`cs_event`) and what the
  other classes read of it (`outsideReads`), and a cached run built that
  index out of the cache MISSES only: a subclass re-checked without its
  cached superclass read the inherited constant as unknown, and an edited
  superclass left its subclasses' stale entries in place. The index is built
  over every file of the run, and each entry is also keyed on the index
  facts its check read (`deps`, `classIndexDeps( )`). The context hash takes
  a fingerprint of `cli.mjs`, `lib/*.mjs` and `data/*.json` beside the
  version, so a checkout between releases or a regenerated snapshot does not
  replay the verdicts of the code before it. A run over part of a tree keeps
  the entries of every other file (and drops those whose file is gone), and
  the per-document models (`docModels`) are no longer stored. The cache file
  format moves to version 2; an old file is simply a cold cache.
  The index the `deps` are read from is the wider one of the CLI entry
  above, so editing a class the run only indexes - a helper that stops
  reading a popup's result - re-judges the popup too.

### Render gate

- **An answer that arrives after a document's render window is charged to
  that document.** A control that sends a request (a Card fetching its
  manifest) reports what comes back whenever it comes back, and the page
  meanwhile rendered the next document, whose window collected the error -
  samples-controls apps 118 and 168 failed app 180, 183, 184 or 185
  depending on the run. The harness counts the fetch/XHR requests a page has
  in flight and lets them settle into the window of the document that sent
  them; a page still waiting after `settleTimeout` (`openRenderer( )`,
  default `RENDER_SETTLE_TIMEOUT_MS`, 2 s) is reloaded before the next
  document, so a late answer can be lost but never misfiled. Not covered: an
  error a control raises from a bare timer long after its view is gone.

- **The browser's own network error is waived.** A Card whose manifest lives
  on sdk.openui5.org fetches it when it renders; where that host does not
  answer (a sandbox, an offline runner) `TypeError: Failed to fetch` is
  environment noise like the other waived messages - whether a remote URL
  answers is not a property of the view. What the control says about the
  missing resource is still reported.

- **A raw `.fragment.xml` renders as a fragment.** The gate decided view or
  fragment by `^<core:FragmentDefinition` on the text, so a fragment file
  that opened with an XML declaration or a comment, wrote
  `FragmentDefinition` in the default namespace, or had a bare control as
  its root failed with "XMLView's root node must be 'View'". The file name
  decides now (`.fragment.xml` / `.view.xml`, on the result's `docKinds` and
  for `--screenshot`), and the renderer's own fallback reads past a BOM, the
  XML declaration, comments and a doctype and accepts any prefix. A leading
  BOM is dropped before the page parses the document, as the decoder drops
  it when the runtime loads the file: Chrome 153 (Playwright's chromium
  1243) refuses U+FEFF ahead of `<?xml`, and UI5 reported the parser's
  error document as "Using native HTML content in XMLViews is deprecated".

### Performance

- **Linear on long input.** Measured quadratic and now linear:
  `default-key-table` (a class of 10,000 `TYPE TABLE OF` lines took a
  minute, also without a terminator behind the declarations), the PUBLIC
  attribute reader and `unbound-public-attribute` (three regex scans of the
  class per attribute), `client-handle-capture` (a scan per captured
  handle), `commercial-ui5-host` (a regex tried after every `-` of one long
  hyphenated token) and ten regexes anchored on `^\s*` under the multiline
  flag (the model's literal seeds and table seeds, the section DATA blocks,
  the event dispatch, `declaresApp( )`, …), which let every blank line -
  and every blanked comment line - start a scan over all the ones behind
  it. That last one is what the VS Code extension met: `prepareAbap( )` runs
  on every edit, and 2,000 commented-out lines took a second in 0.8.5, 8,000
  sixteen. The findings are unchanged on the corpora; `test/timing.mjs`
  judges each case by n against 4n, so a loaded runner cannot fail it.

- The class index (`outsideReads`) finds typed references by their `TYPE
  REF TO` keyword instead of trying a name at every word of every class.

- **Every rule is swept for growth.** `test/review/timing-sweep.mjs` takes
  each rule's card - the example the rules page wraps into a class and
  verifies - and grows it around the reported line in nine shapes (a long
  run of blanks, a long literal, a long comment; a block of comment lines,
  of declarations, the statement repeated, the method copied; nested IFs and
  a nested view), every case judged n against 4n (`screenedLinearly( )` in
  `test/timing.mjs`: one run each, the best of three only where that does
  not pass), plus four raw-view shapes. What it and the shapes behind it
  found, all three linear now: a class of many views with unused namespace
  declarations counted each prefix over the whole source once per finding
  (200 views, 5.7 s); an unclosed call handed the rule reading it the rest of
  the file as its argument list, so 2,000 of them took 11 s (`parenRegion( )`
  ends such a list at the statement's period now, and reads a `"` or `*`
  comment as a comment); and `unescaped-text-in-attribute`'s write reader
  split a long blank run after a statement's first word every possible way
  (`CLASS-METHODS` and 32,000 blanks, a second). No finding changes on the
  seven corpora.

- **Three per-item RegExp rescans read once.** `navigation-lost-on-rebuild`
  rebuilt two patterns and rescanned the class for every bound field of
  every navigation wire (`literalsOf( )`, memoized per field);
  `omit-initial-drops-false` built one per boolean column per `omit_initial`
  bind (the declared boolean names are read once per class);
  `manual-init-flag` built the `= abap_true` pattern per `IF` (cached per
  flag). Same verdicts, measured on both corpora.

### Action

- **`render: False` means false.** GitHub compares strings in an `if:`
  case-insensitively and the shell does not, so `render: False` skipped the
  runtime install and then ran the gate anyway, and `annotations: False`
  annotated. Both inputs are lower-cased in the shell, in the lint and the
  screenshot step.

- **The Chromium cache works on Windows and macOS runners.** The cache step
  saved `~/.cache/ms-playwright`, Playwright's browser directory on Linux
  only, so elsewhere every job downloaded Chromium again. The install, lint
  and screenshot steps set `PLAYWRIGHT_BROWSERS_PATH` to one directory under
  `runner.temp`, and that is what is cached (a Linux runner misses the cache
  once).

- The Action's `exit-code` output describes exit 2 too: the run did not
  happen (bad usage, a bad config, a missing render runtime), and the count
  outputs are empty then.

### Metadata

- **The snapshot is OpenUI5 1.153.0** (from 1.152.0): `data/properties.json`,
  `data/icons.json` and the `@openui5/*` pins of `@abap2ui5/linter-render`
  moved together (RELEASING.md step 1c). One control is new
  (`sap.ui.core.tooltip.TooltipFocusGuard`) and three enums
  (`sap.m.InputDescriptionAlign`, `sap.ui.core.popover.PopoverPlacement`,
  `sap.ui.table.ShowScrollHandle`); the icon font is unchanged (707 names).
  A member new in 1.153 was an `unknown-*` "typo?" finding and a render
  failure; it is now `*-too-new` against a lower `minUi5`, which a consumer
  can accept. A `@abap2ui5/linter-render` of 0.8.x serves 1.152 and is named
  on stderr as a version gap (`runtimeSnapshotMismatch`): install the 0.9.0
  runtime with this release.

- **The generator gives a class the methods it owns wherever the file
  writes them.** sap/ui/unified/ColorPicker.js defines the private
  `_ColorPickerBox` between the picker's extend call and the picker's own
  methods, and a file was read "from one extend call to the next": the
  picker's `fireChange({ …, colorString })` was harvested for the box, so
  `$parameters>/colorString` on a ColorPicker - what the demo kit sample
  reads - was an `unknown-event-parameter`. `data/properties.json` now
  carries `colorString` and `formatHSL` on the picker's `change` and
  `liveChange`; no other class moved.

- **`data/compat.json` says the mirrors are synced against abap2UI5 1.147.0**
  (`framework.mirrored`, was 1.146.0 - the mirrors had been synced, the record
  had not; `npm run generate-compat -- --local <abap2UI5 checkout>` is the
  step that was skipped). app-template's `check-pin` and the VS Code extension
  read this field, so a 1.147.0 app stops reading as "newer than the linter
  knows". The weekly `upstream-sync` workflow now compares the field against
  upstream's `package.json` version and prints a warning line on lag - a
  warning, not a failure or an issue: a version bump upstream that touches
  none of the four mirrored files is not drift, and that workflow files issues
  for drift only.

### Also in this release

- **`./check`: the entry point without the renderer.** `checkAbapSource( )`
  and `checkXmlSource( )` move to `lib/check.mjs`, exported as
  `@abap2ui5/linter/check` together with what they decide with -
  `declaresApp`, `VIEWLESS_APP_RULE`, `sizeLimitRaised`,
  `standDownUnusedNamespaces` (the `unused-namespace-declaration` stand-down,
  a function now instead of a block inside `checkAbapSource( )`),
  `frozenBuilderOf`/`FROZEN_BUILDERS`, `isXmlSource`, `isAbapGitXml`,
  `xmlFileKind`. The main entry re-exports all of it unchanged; what it adds
  is `checkFiles( )` with the worker pool and the renderer (`http`, `os`,
  `module`), which a browser bundle cannot resolve - so the VS Code
  extension's web build re-implemented each of those decisions and pinned
  every copy to this source with a test of its own. Both entry points take
  `data` (the snapshot itself, for a host without a path - from the new
  `snapshotFromJson( )` on `./properties`, which reads data/properties.json's
  text or object the way `loadSnapshot( )` reads the file) and `prep` (a
  `prepareAbap( )` of the same source the caller already holds;
  `checkFiles( )` ignores it). `npm test` imports `./check` in a fresh process
  with a resolve hook and fails on the renderer, the entry point, a
  `worker_threads`/`http`/`os`/`module` import or anything of the render
  runtime. The pool's threads load `./check` too, not the renderer.

- **A view nested 5,000 levels deep is judged.** Every walk over a tree
  recursed once per level, and the property walk ran out of stack at about
  a thousand: `RangeError: Maximum call stack size exceeded` out of the
  middle of a run - from the namespace scopes, the main walk, `toXml( )`,
  the portable walk and the namespace stand-down in turn. They go through
  `lib/tree.mjs` now (`walkTree( )`, `nodesOf( )`), which keeps the
  recursion's order without the recursion, so every finding comes out where
  it did. What the browser makes of such a document is the render gate's to
  report, as a render error: UI5 itself runs out of stack between 400 and
  1,000 levels, and the browser's XML parser refuses 5,000.

- **The first display is modelled.** The model a view is judged and rendered
  against took its scalar seeds from the whole class, so a value only an
  event handler assigns was rendered as if it were there from the start.
  samples-stack app 013 bound a MessageStrip `type` to an attribute seeded
  `Error` in a `CATCH` block: both gates rendered `Error`, every real start
  shipped `""` and terminated the app. A document built on the start path -
  `main( )` ahead of its dispatch, the `check_on_init( )` arm (or the
  `check_on_navigated( )` arm of a chain without one), the constructor and
  what they call - is now judged and rendered against a model seeded from
  that path only (`initModel`, `initialFields`, `docOnInit` on
  `prepareAbap( )`, `docModels` on the result). A popup built in a handler,
  and every class with no such dispatch, keeps the class-wide model.
  Measured on six corpora (samples-controls, samples-stack, abap2UI5, popups,
  sapgui, abap-cloud-gui): no new finding, no new render error.

- **New rule `enum-bound-to-initial-field`** (error), the root-field twin of
  `enum-field-unset-on-insert`: an enum-typed property bound to an attribute
  the start path gives no value - no literal seed, no declared `VALUE`, no
  other write. The first display ships `""`, `validateProperty` throws and the
  app terminates, hidden control or not. A field the start path writes
  non-literally, one bound under `omit_initial`, and a document the first
  display does not show are not judged.

- **New rule `rows-hidden-by-visible`** (warning). The `items` of a
  non-growing list (`sap.m.ListBase`: List, Table, GridList, Tree) bound
  without a `length` and with a binding-valued `visible` on the row template,
  in a class that raises no size limit: a JSONModel hands such a binding at
  most 100 entries and the hidden rows are among them, so the list stops
  short of its data without a word. samples-controls' overview app listed a
  few dozen of its 622 ports that way. The narrow successor of the
  `bound-aggregation-over-size-limit` rule dropped in 0.3. Where the limit
  does not apply it is silent: a growing list pages with lengths of its own,
  a binding info's `length` is passed through, and a raw view has no class
  to ask. Neither is a MultiInput's `tokens` or a layout container's
  repeated `items` judged - a value set or a repeater, not rows of data; the
  first version reported the hidden tokens of abap2UI5/samples app 078, of
  popups' `z2ui5_cl_popup_get_range_m` and sample 19 and of abap2UI5's
  frozen copy, its only hits on seven corpora.

- **New rule `invalid-css-value`** (error, fixable). A size, colour or
  percentage literal its UI5 type refuses - `width="100"`, `100 px`,
  `calc(100%-2rem)`, `fit-content`, a capitalised colour name. UI5 checks
  `sap.ui.core.CSSSize`, `AbsoluteCSSSize`, `CSSSizeShortHand`, `CSSColor`
  and `Percentage` with one regex each; the XML parser only logs a refused
  value, then the control's setter throws and the whole view fails to load.
  The regexes are harvested into the snapshot (`typePatterns`, every
  string-based DataType whose `isValid( )` is one regex test) and are the
  same from 1.71 to the pinned release. `--fix` repairs only the mechanical
  cases: surrounding blanks, a blank between number and unit, a colour name's
  case. A bare number keeps the finding without a suggestion.

- **New rule `unknown-binding-type`** (error, fixable). A binding info's
  `type:` (by global name) or a core:require module path in
  `sap.ui.model.type` / `sap.ui.model.odata.type` that names no model type.
  By global name the binding runs without its type (the raw value is shown,
  input is never parsed back); through core:require the module 404s and the
  view is never created. `sap.ui.model.type.Decimal` and `.Number` are the
  plausible names that do not exist. The snapshot lists both namespaces
  (`modelTypes`); a type of the app's own, a relative `.MyType` and an alias
  are not judged (the alias at its core:require). A name that matches a type
  up to letter case is rewritten by `--fix`.

- **New rule `binding-type-too-new`** (warning), the version half of the
  same check: a model type newer than the floor
  (`sap.ui.model.odata.type.DateTimeWithTimezone`, @since 1.99), read from the
  class's own JSDoc into `modelTypes`.

- **The metadata snapshot gains two sections**, both additive:
  `typePatterns` and `modelTypes` (`loadSnapshot( )` attaches them as
  `__typePatterns` / `__modelTypes`). A snapshot without them - one a
  consumer generated with an older generator - leaves the three rules above
  silent. A consumer that builds the snapshot object itself rather than
  through `loadSnapshot( )` (the VS Code extension's web host) has to attach
  the two the same way to get them.

- `portable-app`: the vendored profile follows protocol revision 0.3
  (604d267) - the client-API names are read from `actions.api`, the names a
  raw view's `.eF( )` may use from `actions.wire.custom`.
- **New opt-in rule `portable-app`** (warning once asked for). Reports
  everything in an app outside the abap2UI5 protocol's portable profile v1
  (abap2UI5/protocol `profiles/portable.md`) - what keeps the app from
  running unchanged on a non-UI5 frontend such as the UI5 Web Components
  frontend: controls and members the profile does not list, `z2ui5.cc`
  custom controls, named models and other binding forms, expression
  constructs outside its grammar, event wires and arguments (`$event`,
  `prevent_default_expr`), frontend actions (`CONTROL_BY_ID`, …), the nested
  view slots (decision Q1) and `view_display( switch_default_model_path )`.
  One id, a `reason` per finding. Off until `"rules": { "portable-app":
  "error" }`. The profile is vendored verbatim as `data/portable-v1.json`
  (source commit in `data/portable-v1.source.json`, refreshed with
  `npm run sync-portable-profile`, drift reported by upstream-sync), and
  the rule reads both the current and the Q10 shape of its frontend actions.
  New export `./portable` (`checkPortable`), new option `portableProfile`.

- **`z2ui5_if_ui5_monitor` is released API.** abap2UI5 adds a roundtrip
  monitor seam to its released package `src/02` (an addon such as
  abap2UI5-addons/admin-cockpit implements it to log usage, timing and
  errors). Unlisted, `non-released-api` would have reported every
  implementing class, since the name falls under the internal
  `z2ui5_if_ui5_*` prefix. Merge together with the abap2UI5 change, or
  `check-upstream` reports the extra name as drift until it lands.

- **`ExcelBridge` is mirrored.** abap2UI5 ships a new companion control,
  `z2ui5.cc.ExcelBridge` (the workbook bridge of an Excel add-in,
  abap2UI5/office-addin). Unmirrored, a view naming it would fail view
  CREATION in the render gate with a module 404 and the property walk would
  look away from it; `check-upstream` reports the drift until both land.

- **`NativeBridgeScan` is mirrored.** abap2UI5 ships a new companion
  control, `z2ui5.cc.NativeBridgeScan` (the scan button of the native mobile
  shell, abap2UI5/mobile-shell). Unmirrored, a view naming it failed view
  CREATION in the render gate with a module 404 and the property walk looked
  away from it; `check-upstream` reported the drift.

- **The property gate is more than twice as fast on a corpus.** The
  samples-controls corpus (642 classes, `--no-render`) took 15.2 s and takes
  6.6 s, with byte-identical results on it, on abap2UI5/samples and on
  abap2UI5. The source readers no longer rebuild strings one character at a
  time, a call's argument list is parsed once instead of a dozen times, two
  whole-class scans per attribute or per match are gone, and
  `checkFiles( { jobs } )` spreads the files over worker threads (one per 64
  files) and returns the results in file order. The CLI's new `--jobs <n>`
  defaults to the machine's cores, at most 4; `--jobs 1` keeps one thread.
  The library default is 1.

- **New rule `unknown-message-box-type`** (warning, fixable).
  `message_box_display( type = … )` takes the sap.m.MessageBox display
  methods - `information`, `warning`, `error`, `success`, `confirm`, `alert`,
  `show` - and the server silently falls back to a plain `show( )` box for
  anything else: an error written `type = \`E\`` opens with no icon and no
  title. The four message-type letters with a box of their own (E, W, S, I)
  are rewritten by `--fix`. The list is mirrored from `ct_box_type` and
  gated by `check-upstream`.

- **New rule `bind-path-as-value`** (error, fixable). `_bind_path( x )` and
  `_bind( val = x path = abap_true )` return the bare path for a binding the
  app assembles itself; as the whole `v =` of an attribute they make the
  attribute the TEXT `/X`. `--fix` turns the call into `_bind( x )`.

- **New rule `html-content-not-markup`** (error, fixable). A
  `sap.ui.core.HTML` `content` that does not open with a tag is read by
  jQuery as a selector: nothing renders, or rendering throws. `--fix` wraps
  plain text in a `<span>`.

- **New rule `navigation-lost-on-rebuild`** (hint), the navigation twin of
  `control-state-lost-on-rebuild`: a NavContainer, SplitApp or
  FlexibleColumnLayout moved with `to`/`backToPage`/`toDetail`/`toMaster`
  only from a handler, while a bound field keeps the page - after the next
  `view_display( )` the container is back on its initial page and the field
  names another. Silent when a display-path method navigates the same
  container (abap2UI5 backlog item `navcontainer-position-not-reissued`).

- **`raw-javascript-to-frontend` sees two more shapes**: an inline `on…=`
  handler in markup (`core:HTML` content) and a `javascript:` URL in a
  URI-typed property. The default CSP refuses both, so neither ever ran.

- **Three rules gained a `--fix`.** `abapdoc-html-tag` escapes the tag's
  brackets as `&lt;`/`&gt;`; `control-call-arg-kind` rewrites a `bool`
  argument spelled `abap_true`, `x`, `TRUE`, `abap_false` or `FALSE` to the
  spelling the frontend reads; `duplicate-property` deletes a second
  attribute write that repeats the first word for word (two different values
  keep the finding).

- **`frontend-action-as-backend-event` reads an inherited `cs_event` as the
  class's own.** A class declaring its backend events as `CONSTANTS: BEGIN
  OF cs_event` was already exempt, but a SUBCLASS reaching the same
  constant was not: abap2UI5-addons/rap-ext's worklist, `INHERITING FROM
  z2ui5_cl_rap_list_report`, was warned on `client->_event( cs_event-back )`
  and even on `client->_event( z2ui5_cl_rap_list_report=>cs_event-back )`,
  failed the gate, and had to copy the constants into a local variable. A
  class-qualified `<class>=>cs_event-…` is now that class's constant, the
  client's only for `z2ui5_if_client`; and the superclass chain is resolved
  through the other files of the run (`checkFiles` builds the index,
  `classIndexOf( )` from `./abap-rules` for a caller judging one source at a
  time, passed as `classIndex`). A superclass the run does not have might
  declare one, so the bare spelling in such a class is not reported; a
  chain known to the end, or `INHERITING FROM object`, is judged as before.

- **A binding assembled in place is no longer "fixed" into text.**
  `unescaped-text-in-attribute` read a name's origin from its `=`
  assignments only, so a binding info built with
  ``CONCATENATE `{path:'` lv_path `'}` INTO lv_bind`` (around a
  `client->_bind( … path = … )` result) looked like a name nothing writes -
  data by definition - and `--fix` moved `a( v = lv_bind )` onto `t`, whose
  `escape_literal( )` turned the Tree's `items` binding into text: a silent
  runtime break made by the fixer (oblomov-dev/cloudy-sapgui). The rule now
  also reads `CONCATENATE … INTO x`, `x &&= …`, `REPLACE … IN x WITH …` and
  `me->x = …` / `ls_row-f = …` as writes; in a statement that assembles a
  string (those, or an operand of `&&`) a literal holding a brace counts as
  binding vocabulary, and a name the write reads carries its own writes'
  vocabulary along (`lv_bind = lv_path && …`). A brace literal assigned
  whole (``label = `{/X}` ``) is still data.

- **`missing-on-navigated-branch --fix` no longer swallows a popup's
  result.** A called app that leaves with an event (`nav_app_leave( event =
  … )`, how the confirm and select popups hand back their answer) raises
  `check_on_navigated( )` AND that event on the same roundtrip. The fix wrote
  its `ELSEIF client->check_on_navigated( ).` right behind the init branch,
  ahead of the event arms, so the fixed class took the navigated arm and
  never saw `POPUP_TRUE` (found migrating abap2UI5-addons/popups onto 0.8.5).
  In a class that calls other apps the arm is now written LAST in the chain,
  where it only catches roundtrips the chain ignored before; a chain ending
  in `ELSE` there is reported without a fix. A class that calls no app keeps
  the arm right behind init, as before.
- **Neither navigated fix copies a display of a branch-local variable.**
  `client->view_display( view->stringify( ) )` next to `DATA(view) = …` in the
  init branch was copied into the new arm, where it compiles (an inline
  declaration is method-wide) and dereferences an initial reference on the
  first hop back. Such a statement is now reported without a fix, in
  `missing-on-navigated-branch` and `missing-view-display-on-navigated` alike.
- **`missing-view-display-on-navigated` reads a negated guard as a guard.**
  `IF client->check_on_navigated( ) = abap_false. RETURN. ENDIF.` was judged
  as a navigated branch that never re-displays - its branch is the roundtrip
  that did NOT navigate, and the re-display stood right below it. A negated
  condition whose branch leaves the method is now judged on the rest of the
  method (reported without a fix when nothing there displays); one that does
  not leave is not a navigated branch.

- **`@abap2ui5/linter-render` asks for `playwright ^1.64.0`.** The workspace
  manifest still said `^1.61.1` while `@abap2ui5/mcp-server`, samples-controls
  and the playground had moved on, so a project installing the render
  runtime next to one of them resolved TWO Playwright versions - two
  packages in the tree and two Chromium downloads for one browser. The range
  now follows the sibling repositories (`^1.64.0`, as `@abap2ui5/mcp-server`
  asks), and one install shares the one Playwright. The `@openui5` pins moved
  with the metadata snapshot (see Metadata), not as a dependency.

- **The package size the docs quote is measured, not remembered.** README,
  AGENTS.md, RELEASING.md and release.yml said ~340 kB (release.yml ~240 kB);
  `npm pack --dry-run` produces a ~600 kB tarball (44 files, 2.2 MB unpacked -
  `data/properties.json` grew with every snapshot and nothing counted). All
  four say ~600 kB, and a new gate (`test/review/round-2026-10-12-hygiene.mjs`)
  reads the README figure, requires the other three to agree with it, and
  fails when it is more than 25% off the tarball `npm pack` produces.

- **Workflows: `downstream.yml` no longer cancels an in-progress run on
  main** - the same `cancel-in-progress: ${{ github.ref != 'refs/heads/main' }}`
  as `ci.yml`, so main's runs stay the record of what landed while a
  superseded branch push still frees its runner. The `package` job's
  `npm audit --omit=dev` comment now says what it audits: the production set
  of BOTH published packages (the linter has none; the linter-render
  workspace's @openui5, playwright and less-openui5 are in the root lockfile),
  not "the linter minus an optional peer" - `--workspaces=false` was measured
  and does not narrow `npm audit`, so the flag was not added.

- **Docs: the README's "Working on this repository" block no longer runs
  `node cli.mjs src`** (a directory this checkout does not have - it answered
  `no such file or directory`); it lints `test/fixtures --no-render` and shows
  the sibling-app form. CONTRIBUTING.md names `npm run check` as what a pull
  request must pass (`npm test` plus the github-app dry run) and lists
  `generate-compat` with the other gated generators; `test/review/README.md`
  describes what the directory holds today (review rounds, audits, corpus
  sweeps, topic files) instead of "the 2026-09 review round".

## 0.8.5 - 2026-09-30

- **A view that uses the framework's clipboard module renders.** abap2UI5
  ships a second curated module, `z2ui5/model/clipboard`, whose
  `extractData` is the mandatory callback of `sap.m.plugins.CopyProvider`
  (`core:require="{Clipboard: 'z2ui5/model/clipboard'}"`,
  `extractData="Clipboard.extractData"`). The render harness only knew
  `z2ui5/model/formatter`, so the core:require 404ed and the whole view
  failed to create. The harness now registers a mirror of the module, and
  `CLIPBOARD_MODULE` / `CLIPBOARD_CALLBACKS` join the formatter contract in
  `@abap2ui5/linter/formatters`; `check-upstream` compares them against
  `app/webapp/model/clipboard.js` (an upstream without the file reads as an
  empty export set, i.e. as drift).

## 0.8.4 - 2026-09-30

- **A failing report piped into another program arrives whole.** The CLI
  ended a run with `process.exit( )`, and a write to a pipe is asynchronous
  on POSIX: whatever the pipe had not taken yet was dropped with the
  process. `abap2ui5lint src --json | jq` on a failing corpus handed jq
  exactly 65,536 bytes of a 175 KB document, and in a workflow the GitHub
  annotations, printed last, were the first thing lost - on exactly the runs
  whose report matters. A run now sets `process.exitCode` and ends when its
  output is out; the early exits (`--explain`, `--help`, `--version`,
  `--init`) wait for stdout and stderr to drain first. Exit codes unchanged.

- **abapGit's metadata XML is no longer read as a view.** A file named on
  the command line is collected when it starts with `<`, and every bulk way
  of naming files names abapGit's sidecars too - `abap2ui5lint src/*`, a
  pre-commit hook handing over `git diff --cached --name-only`. Each
  `zcl_app.clas.xml` / `package.devc.xml` was judged as a view whose root
  control is `abapGit`: an `aggregation-in-aggregation` error and exit 1 for
  every class a commit touched. A document whose root element is `abapGit`
  is not collected now, and `checkXmlSource( )` (and so `--stdin`) returns
  it with nothing to check; `isAbapGitXml( )` is exported from `.`.

- **`a( v = … n = … )` reconstructs like `a( n = … v = … )`.** ABAP passes
  named parameters in any order, but the reconstructor read the value of
  `v`, `b` and `t` as everything after its `=` up to the closing paren - so
  with the name written second the value came out as
  `client->_bind_edit( mv_text ) n = \`value\``, was dropped as unresolvable
  with a note, and the attribute (a binding, here) was missing from every
  gate's view of the class. The arguments of an attribute call are read by
  name now, with the paren- and literal-aware splitter the rules use. The
  reconstructed documents of samples-controls, abap2UI5 and the fixtures (856
  classes) are unchanged - none of them writes the other order.

- **`--fix` no longer promises the next run work it will not find.** An
  edit inside text another fix of the same pass deleted was counted as
  "deferred to the next run (overlapping)": a CRLF class with five dead
  `view_model_update( )` lines reported 5 deferred - the `\r` of each
  deleted line - and the next `--fix` had nothing to do. Such an edit is moot
  and no longer counted; one overlapping REPLACED text still is.
- **The `--fix` summary counts problems, not edits.** "fixed N problem(s)"
  added up fix SPANS, and one `crlf-line-ending` finding carries a span per
  line: a CRLF class with nine fixable findings said "would fix 45
  problem(s)" under a dry-run list of nine. Both counts are findings now;
  `applyFixes( )` returns the deferred ones as `deferredFindings`
  (additive).

- **`--watch` no longer loses a save made during its first run.** The
  watchers were set up after the first run, which with the render gate is
  seconds of browser launch and UI5 boot: a file saved in that window, after
  the run had collected its files, was never seen, and the loop kept
  reporting the old state until the next save. The watchers now exist
  before the first run, and a change during it is one more run after it.
  The watch/render test in `test/review/watch.mjs` raced the same window
  and failed on a loaded machine.

- **An output file that cannot be written is exit 2, and the report still
  arrives whole.** `--sarif-out` / `--json-out` into a path that cannot be
  created threw out of the run - a stack trace and exit 1, the findings
  code, on a clean run - and so did `--update-baseline`; a badge that could
  not be written exited through `process.exit(2)` after the report had been
  printed, which cut a piped report off at the pipe buffer again. Each is
  one line on stderr and exit 2 now, and the files written beside the report
  set the exit code instead of exiting.

- **The render gate works under pnpm, and no longer hangs when it cannot.**
  The resource server served "the folder `@openui5/sap.ui.core` is in", which
  in a flat npm tree holds every library and under pnpm holds sap.ui.core
  alone - so the bootstrap waited for `sap.m` forever and the run never
  ended. Every `@openui5` package of the runtime is now resolved on its own,
  and both waits are bounded (`openRenderer({ bootTimeout, renderTimeout })`,
  90 s and 60 s): a UI5 that does not boot is `ERR_RENDER_RUNTIME_BROKEN`
  naming what the page logged, a document that does not finish rendering is
  its own render error and its page is reloaded.
- **The render runtime is also found in the project the run starts in.**
  `npx --yes @abap2ui5/linter src` in a repository with
  `@abap2ui5/linter-render` as a devDependency said "12 of 12 packages
  missing", and a global linter with a local runtime exited 2 under
  `--render`: the runtime was looked for next to the linter only. It is now
  looked for there first and in `process.cwd( )` second.
- **A Chromium that will not start is a missing runtime, not a crash.** With
  `@abap2ui5/linter-render` installed and `npx playwright install chromium`
  skipped, the run ended in Playwright's `browserType.launch: Executable
  doesn't exist` banner, a stack trace and exit 1 - the code for findings.
  Now it is one sentence (`ERR_RENDER_BROWSER_MISSING`, the fix named) and
  exit 2 where the gate was asked for (`--render`, `"render": true`), and the
  property gate alone with a notice where the gate was only left on - what a
  missing runtime package already got. `openRenderer` also closes the HTTP
  server it had started when the launch fails; it used to keep the process
  alive.
- **A render runtime of another UI5 release than the snapshot is named.**
  The property gate judges against the snapshot (1.152), the render gate
  against the runtime; `@abap2ui5/render-runtime` 0.1-0.6 serve 1.151, and a
  1.152 member then failed view creation as "unknown setting" - a render
  error that read like a broken view. The CLI now says so on stderr before
  the run (`runtimeSnapshotMismatch( )` in `./render`).

- **A baseline only speaks for the files a run linted.** Every entry no
  finding matched was STALE, whether or not its file was part of the run:
  after `--update-baseline` over `src` (57 entries), linting one file with
  `--baseline` reported "56 STALE entries" and exited 1 - also under
  `--advisory`, whose help promises exit 0, and under `--stdin`. Now only an
  entry of a file the run looked at can be stale - one it linted, or one
  under a path it walked that it no longer collects (a class that stopped
  building a view cannot have a finding, so its entries are stale like a
  deleted file's) - or of a file that is gone from disk (nothing will ever
  match it again). `--update-baseline` on one file replaced the whole
  baseline with that file's entries; it now replaces the entries of the
  files the run looked at and keeps the others, dropping those of deleted
  files. `--advisory` / `--fail-on never` report stale entries and exit 0.
  `--json` carries an additive `baseline` block (`file`, `suppressed`,
  `byRule`, `stale: [{ key, count }]`), so a document saying `failing: 0`
  next to exit 1 names the reason. `updateBaseline( )` and `keyFile( )` are
  new in `./baseline`; `applyBaseline( )` and `updateBaseline( )` take
  `{ scope }`, the paths the run walked.

- **`--fix` no longer deletes a namespace a helper still uses.**
  `unused-namespace-declaration` judged the reconstructed view as if it were
  the whole view. abap2UI5's own `z2ui5_cl_ui5_app_start` declares
  `xmlns:form` for the SimpleForm its `create_layout_form( )` helper adds - a
  RETURNING helper whose result is assigned, which the reconstructor does not
  follow - and without its waiver comments the finding came with a deleting
  fix that broke the view. The rule now stands down for a class whose
  reconstruction is known incomplete (a builder call it could not place,
  `unplacedTokens` on `prepareAbap( )` - `helperTokens` without a mere second
  `stringify( )` of a finished view), and for a prefix the class writes in
  more builder literals (`ns = \`form\``, `\`form:X\``, `n = \`core:require\``)
  than its documents carry. A prefix written nowhere is still reported. A
  waiver of the rule where it stood down is unjudged, not `unused-directive`
  (`applyDirectives( … { stoodDown })`): the rule did not judge that class,
  and app_start's own waiver would otherwise have been reported as "remove
  the directive" on every run over abap2UI5.

- **New rule `malformed-xml` (error).** A raw `*.view.xml` /
  `*.fragment.xml` with a duplicate attribute, a `</contnt>` for `<content>`
  and no closing root tag passed `--no-render` with "Success!" and exit 0:
  the XML reader behind the property gate is lenient on purpose, and nothing
  asked whether the document was well-formed - which the browser's parser
  decides before UI5 sees a control, refusing the whole view. `parseXml( )`
  now records mismatched, unclosed and stray closing tags and duplicate
  attributes as `root.malformed` (tags inside CDATA and comments are text),
  and `checkNodes( )` reports each once, so the VS Code extension's and
  mcp-server's self-assembled pipelines get it too. The tree the other rules
  judge is built exactly as before.
- **A CDATA section in a raw view is character data, to its `]]>`.** The XML
  reader skipped comments but read a CDATA section as markup: a `<Txt>` in
  one became an element (and an `unknown-control`), and a `<!--` in one -
  script text testing for `"<!--"` - opened a comment that swallowed the
  real tags behind the section up to the next `-->`, so a view xmllint
  accepts was three `malformed-xml` errors and the elements after the
  section were never judged. Unchanged on the 1,390 `*.view.xml` /
  `*.fragment.xml` files of the OpenUI5 samples and the corpora.

- **`unused-directive` no longer names a waiver for a rule that did not
  run.** Under `--no-properties`, or with the rule switched off or excluded
  in the `rules` block, a directive for it suppressed nothing because nothing
  was judged - and the hint told the author to delete the waiver the full
  run needs. Such an id is now unjudged rather than unused. `applyDirectives(
  … { ran })` takes the caller's answer (the entry points pass "not a
  property-walk rule" when the property gate is off - `WALK_ONLY_RULES` in
  `./properties`, gated against the emit sites), and `ruleRuns( )` in
  `./findings` is the `rules` block's.
- **A bare directive is not called unused by a run without the property
  gate either.** Under `--no-properties` a directive with no id (so: every
  rule) over a line whose only finding is a property-walk one still read
  "suppressed nothing … remove the directive". It is unjudged whenever the
  run left a gate out (`parseDirectives( … { gatesRan })`); a rule the
  `rules` block switched off does not make it so, since the config speaks
  for every run of the repository.
- **`ignore` and the render gate's `exclude` mean the same thing however
  the run is started.** abap2UI5/linter#35 made a `rules[id].exclude` pattern
  match every spelling of a path - the absolute one a config's `paths`
  produce and the relative one `abap2ui5lint src` does. `ignore` and
  `rules['render-error'].exclude` kept testing the path only as it was
  reached, so abap2UI5's own `"ignore": ["/src/99/"]` dropped the frozen
  package from `abap2ui5lint` and not from `abap2ui5lint src`, where its 17
  classes came back with 86 findings and exit 1, and a render-error waiver
  written the same way waived nothing. All three go through one matcher now
  (`pathMatches( )` in `./findings`).
- **`--cache` no longer replays a render verdict of another runtime.** The
  cache key held the linter version, the snapshot and the settings, but not
  the UI5 release `@abap2ui5/linter-render` serves - which moves on its own,
  and is exactly what the runtime-mismatch notice above tells a reader to
  upgrade. The run after `npm i -D @abap2ui5/linter-render@latest` replayed
  the old runtime's render errors. A rendering run's cache is now keyed by
  that release too; a property-only run's is not, and survives the upgrade.
- **`--format markdown` keeps the tags its messages quote.** A table cell
  passed a message through as raw HTML, and GitHub's sanitizer drops an
  element it does not know: in a PR comment or a job summary
  `<Page> carries the attribute title twice` read " carries the attribute
  title twice", `close <content> with </content>` read "close  with ", and
  `<mvc:View>` became a link to `mvc:View`. `&`, `<` and `>` are escaped as
  entities now.
- **`--format sarif` writes each location as a URI.** abapGit names a
  namespaced object's file with `#` for its namespace slashes
  (`#abc#cl_app.clas.abap`), and SARIF's `artifactLocation.uri` is a URI
  reference, where `#` starts the fragment: the location named `src/`, and
  code scanning had no file to put the alert on. A blank in a path was no
  URI character either. Every segment is percent-encoded now.
- **A `--no-render` run over a corpus is about a quarter faster.** Every
  reader of DATA/TYPES/CONSTANTS declarations split the whole class into
  statements again - three `parseData( )` and four `staticAttributes( )`
  splits per class, over the same scrubbed source - which was 121 MB of
  splitting for the 12 MB of samples-controls' 642 classes and a quarter of
  the run. `splitStatements( )` is memoized like `scrub( )` (its shared
  result frozen), and the run went from ~13 s to ~10 s with byte-identical
  findings over samples-controls and abap2UI5.
- **A byte-order mark no longer breaks the config or the baseline.** A file
  saved by Notepad or PowerShell's `Out-File` started with U+FEFF and failed
  as "Unexpected token"; it is stripped before parsing - also from the
  preview data `--screenshot-model` names and from the `<class>.mock.json`
  the screenshot reads by convention.
- **`--init` writes a `$schema` the new file can reach.** It was always
  `./node_modules/@abap2ui5/linter/…`, wrong in a monorepo package and
  pointing at nothing under `npx` or a global install. It is now the relative
  path to the nearest `node_modules/@abap2ui5/linter` that is the running
  linter, and otherwise the published schema of exactly this version
  (`https://unpkg.com/@abap2ui5/linter@<version>/…`) - also where npx's own
  copy sits below the new file (`--init` in the home directory, or with
  npm's cache inside the project): a path into a cache is none to commit.
- **`--init` no longer shadows an `abap2ui5lint.json`.** Discovery reads
  `abap2ui5lint.jsonc` before `abap2ui5lint.json`, and `--init` only checked
  for the first: beside an existing `.json` it wrote a fresh `.jsonc`, which
  from then on silently won (a repository with `"failOn": "never"` went from
  exit 0 to exit 1). It refuses beside either spelling now.
- **A missing `extends` target says so.** It was reported as "no such file -
  check the --config path", also when no `--config` was given; the message
  now names the `extends` value and where it was looked for, and a directory
  is named as one.
- **`scripts/generate-metadata.mjs` finds the sources where they are
  installed.** The shipped generator looked in
  `<linter>/node_modules/@openui5` only, which a consumer's tree never has (npm
  hoists above it, pnpm keeps them beside `@abap2ui5/linter-render`). It now
  also resolves each package through `@abap2ui5/linter-render`, through its
  own package and through the current directory.

- **The `@abap2ui5/linter-render` peer range starts at its first
  published line.** `>=0.7.0 <0.9.0` named a 0.7.0 the registry never had -
  the name starts at 0.8.0; 0.7.0 is the last `@abap2ui5/render-runtime`.
  `FLOOR` in `scripts/peer-range.mjs` is 0.8.0 and the range
  `>=0.8.0 <0.9.0`. The legacy `@abap2ui5/render-runtime` range stays
  `>=0.1.0 <0.8.0` on purpose: its 0.1-0.6 lines serve UI5 1.151 against the
  1.152 snapshot, but narrowing an optional peer is an ERESOLVE for every
  project still on them, so the version gap is named on stderr instead (see
  above).

- **The docs no longer send `npx` to an unregistered name.** The issue
  templates asked for `npx abap2ui5lint --version`; `abap2ui5lint` is the
  command the package installs, not a package on npm, so outside a project
  that installed it npx would download whatever someone publishes under that
  name. Where an install is implied (the README's "stay green" block, the
  release smoke test, the rules page, the templates) it is now
  `npx --no-install abap2ui5lint`, and where none is, the scoped
  `npx @abap2ui5/linter`. AGENTS.md now records samples-controls' npm
  dependency as it is (`^0.8.3`, no longer a `^0.5.1` git dependency).

## 0.8.3 - 2026-09-28

- **A variable of a type the class does not declare no longer renders as
  `''`.** A bound variable typed by a DDIC type or by a type another class
  owns (`zcl_x=>ty_t_token`) was mocked as the empty string of a string in
  the render model, whatever it really is - and strict validation rejects
  `''` on every property that is not a string. abap2UI5-addons/popups
  `z2ui5_cl_popup_sample_19` binds `MultiInputExt` `addedTokens` to a
  `z2ui5_cl_popup_context=>ty_t_token` table and failed view creation with
  `"" is of type string, expected object`, excused by file in its
  `render-error` exclude. Without a seed such a variable is now left out of
  the render model and the control keeps its default, the rule unseeded
  fields already follow. A seed still reaches it, built-in and local types
  keep their initial value, and the shape the property gate asks about is
  unchanged: the variable stays marked unknown, so no path below it is
  judged.

  Rollout: measured with this checkout substituted into every consumer
  (render gate on where the consumer has it): no finding and no verdict
  changes on samples, samples-stack, samples-controls (622 ports), popups,
  se16n, layout-management, lock-manager, selection-screen, sql-console,
  table-content-loader, table-maintenance, custom-controls, rap-ext,
  app-template, abap2UI5 and playground. popups sample_19 renders clean, so
  its exclude can go with the next bump.

## 0.8.2 - 2026-09-27

- **New rule `obsolete-custom-control` (error).** abap2UI5 marks eight of
  its companion controls `// OBSOLETE: replaced by …` in
  `app/webapp/cc/*.js`, and they must never be used: `Timer`
  (`client->follow_up_action( val = client->cs_event-start_timer … )`),
  `Focus` (`cs_event-set_focus`), `Scrolling` (`cs_event-scroll_to` /
  `cs_event-scroll_into_view`), `Title` (`cs_event-set_title`), `LPTitle`
  (`cs_event-set_title_launchpad`), `Favicon` (`cs_event-set_favicon`),
  `Info` (`client->get( )-s_device` / `-s_ui5`) and `History`
  (`client->hash_set( )` / `client->app_state_set_active( )`). The finding
  names the replacement. Three spellings are read: the builder tag
  (``tag( n = `Timer` ns = `z2ui5` )``), an XML view or fragment
  (`<z2ui5:Timer/>`) - both judged by the namespace the prefix is bound to,
  so any prefix bound to `z2ui5.cc` is reported and `sap.m.Title` or
  `core:Title` never is - and the frozen builder's helpers
  (`_z2ui5( )->timer( )`, `->focus( )`, `->scrolling( )`, `->title( )`,
  `->lp_title( )`, `->favicon( )`, `->info_frontend( )`, `->history( )`,
  also through a handle assigned from `_z2ui5( )`), which a class on
  `z2ui5_cl_xml_view` now gets beside `frozen-view-builder`. The live
  companion controls (`Storage`, `MessageManager`, `MultiInputExt`, `Dirty`,
  `Geolocation`, `CameraPicture`, …) are not reported. No `--fix`: the
  replacement moves the job from the view into the class. An error by
  project decision - the view still renders. A consumer that assembles the
  frozen-builder branch itself (the VS Code extension's gate) reaches the
  helper half as `obsoleteCcHelperFindings( )` from `./abap-rules`.

  Rollout: measured on origin/main, 0 findings on samples, samples-stack,
  popups, sql-console, table-maintenance, config-management and app-template;
  1 on samples-controls (`src/04/z2ui5_cl_smpc_demo_004`, the carousel Timer
  its open branch replaces with `cs_event-start_timer` - its
  `abap2ui5lint-apps.jsonc` gate turns red on a bump that lands before that
  branch; the view-gates corpus job does not judge `src/04` and stays green);
  on abap2UI5, 1 in `src/99/02/z2ui5_cl_pop_file_dl` without its config and
  0 with it, since its `abap2ui5lint.jsonc` does not collect the frozen
  `src/99` at all.
- **The render gate mirrors the eight obsolete companion controls.** A view
  naming `<z2ui5:Timer>` failed view CREATION with a module 404 - a
  `render-error` that read like a broken view (samples-controls' demo_004
  had it excused by file) for a control every installation still ships.
  The harness boots a mirror of each now, so the rule above is the one
  message. `lib/cc-controls.mjs` carries the list as an `obsolete` block per
  entry, and `scripts/check-upstream.mjs` gates it three ways: the marked set
  against the `// OBSOLETE:` headers of every `app/webapp/cc/*.js`, each
  header's API names against the replacement the finding writes, and each
  helper name against `src/99/z2ui5_cl_xml_view_cc`.
- `data/compat.json`: `framework.mirrored` is 1.145.0, the release every
  mirror was checked against in this change (`check-upstream --local`, all in
  sync).
- **No polynomial backtracking left in the ABAP scanners.** The 27 regexes
  CodeQL still flagged (js/polynomial-redos) - the structure, field,
  METHODS-signature and DATA-block reads and the `client->` and own-method
  call scans among them - are linear scans now; the findings over the
  abap2UI5 corpora are unchanged byte for byte.
- **No polynomial backtracking left outside them either.** The last 11
  js/polynomial-redos alerts on main are linear scans too: the raw XML view
  parser (`parseXml`'s tag and attribute reads - a tag that never closes was
  searched to the end of the view again from every `<` inside it), the
  property walk's binding reads (a simple `{/X}` path, the `path: '/X'` and
  `${/X}` paths of a binding info or an expression, an aggregation binding's
  path, the `core:require` aliases, the run summary's binding count), the
  ABAP Doc tag scan behind `abapdoc-html-tag`, the version parse of the
  property gate and the icon rules, and where a directive's comment ends.
  The output is unchanged byte for byte over the abap2UI5 corpora and over
  1,490 raw XML views, and CodeQL 2.27.1 run locally reports no
  js/polynomial-redos and nothing new.
- **The render gate mirrors InputExt, UploadSetExt and SmartMultiInputExt,
  and the property walk judges every mirrored companion control.** They were
  the three live companion controls with no mirror, so a view naming one
  failed view CREATION with a module 404 (abap2UI5/samples apps 516, 517 and
  530 and samples-stack app 319 excused it by file). InputExt is mirrored as
  what upstream makes it - a `sap.m.Input` with an `inputMode` property,
  rendered by `InputRenderer` - and the other two as the invisible Controls
  they are, which find their UploadSet / SmartMultiInput by id. The property
  walk used to look away from every `z2ui5.cc` tag; a companion control the
  linter mirrors is now judged like any control, its mirror layered over its
  real base class: `<z2ui5:InputExt inputmode="none">` is an
  `unknown-property` with the `inputMode` did-you-mean and fix, and an Input
  member newer than the floor on it is `member-too-new`, as on a
  `sap.m.Input`. A `z2ui5.cc` control nobody mirrors (a customer's own) is
  still not judged. `scripts/check-upstream.mjs` now also compares each
  mirror's events and base class with `app/webapp/cc/*.js`, and fails on a
  control upstream ships that is not mirrored at all - the one drift it could
  not see, and the reason these three stayed out. Measured: the
  property-gate output over eleven corpora is unchanged byte for byte;
  samples 516, 517 and 530 render clean, so their `render-error` exclusion
  now draws the stale-waiver note; samples-stack 319 still fails, now on the
  SAPUI5-only `sap.ui.comp` SmartMultiInput it pairs its companion with,
  which the OpenUI5 harness cannot serve, so its `/src/02/` exclusion stays.

## 0.8.1 - 2026-09-27

- **No polynomial backtracking in the ABAP scanners.** The event-CASE
  header, the METHODS/IMPORTING read, the call scan and the inline-structure
  collapse were regexes that rescan from every keyword or word on input
  without a closing period or match (CodeQL js/polynomial-redos). They are
  linear scans now; the findings over the abap2UI5 corpora are unchanged
  byte for byte.

- **`ignore` works on Windows.** A config's `ignore` patterns were matched
  against the walked path with the platform's separator, so `/generated/` -
  the spelling the README gives - dropped nothing on Windows and the ignored
  tree was checked after all. The path is now tried with forward slashes as
  well, the way a rule's `exclude` already was.

- **`unbound-public-attribute` lands on its declaration after a `TYPES`
  structure.** The PUBLIC SECTION was measured on a copy in which every
  `BEGIN OF … END OF` block had been collapsed to its name, so each
  attribute after such a block was reported a few lines early - in the
  comment above it, where a next-line directive suppresses nothing - and the
  rule's own "`TYPE REF TO` is out of scope" test read the wrong
  declaration: `DATA mo_x TYPE REF TO zcl_y` and `DATA mt_x TYPE REF TO data`
  after the block were reported. The collapse now blanks the block instead
  of cutting it, so the text keeps its offsets. `unused-public-attribute`
  reads the same walk and is corrected with it. abap2UI5's node/srv test
  apps and rap-ext carried the false findings (rap-ext: six of its seven
  baseline entries are `TYPE REF TO data` and are now stale).
- **A literal `b = abap_false` reconstructs as `"false"`.** Every
  `a( n = … b = … )` was rebuilt as `"true"`, so `enabled="false"` and
  `editable="false"` were invisible to the rules and a disabled Input fed by
  a literal was an `editable-control-without-binding` (samples-stack app
  484). The builder writes `false` for anything that is not `abap_true`, so
  `abap_false`, `space` and a blank literal now reconstruct as `"false"`;
  `abap_true` and every expression or variable stay `"true"` as before.
- **`handler-without-event` reads only the WHENs of a CASE over the event.**
  Every `WHEN \`X\`` counted as a handler - an operator switch
  (`CASE to_upper( s-operation ). WHEN \`EQ\`.`), a CASE over escape
  characters, a status switch nested in a handler, a `SWITCH #( … WHEN
  \`Phone\` THEN … )` arm (samples-stack apps 319 and 489, samples 004,
  025, 488 and 504, all 116 hits on samples-controls). A WHEN is a handler
  now only at the own level of a CASE whose subject is the event: the read
  itself, a variable assigned from it
  (`DATA(lv_event) = client->get( )-event.`), or a parameter of a method the
  class hands it to (`on_event_box( event )`).
  The CASE/ENDCASE scan behind it no longer counts the word CASE inside a
  literal, which ran the event CASE on into the next method. And three more
  raises are known: the `onclose` of `message_box_display( )` /
  `message_toast_display( )`, `"onClose":"X"` in their CONTROL_GLOBAL option
  object, and the event of a `cs_event-hash_attach_changed` listener (the
  last one like a timer's: unhandled, it is an `event-without-handler`).
- **`smart-variant-without-init` accepts `filter_bar_variant_init`.** The
  classic FilterBar's action registers the bar with the
  SmartVariantManagement and then calls its `initialise( )`, the same
  handshake - a class wiring it was reported for a handshake it makes
  (samples-stack app 493).
- **`frontend-action-as-backend-event` leaves a class's own `cs_event`
  alone.** An app declaring `CONSTANTS: BEGIN OF cs_event` for its backend
  event names had every `_event( cs_event-search )` reported as the client's
  frontend action, and `--fix` rewrote the wires to `follow_up_action( )`,
  which broke them (samples apps 000 and 496, 29 warnings on rap-ext). With
  an own declaration only a spelling through a client reference
  (`client->cs_event-…`, `z2ui5_if_client=>cs_event-…`) is judged; the bare,
  `me->` and own-class spellings are the app's constant.
- **The `unused-namespace-declaration` fix also removes the last
  declaration of a chain.** `)->a( n = \`xmlns:form\` v = \`…\` ).` carried
  no fix, because deleting its line took the statement's end with it - 54 of
  127 such findings in abap2UI5/samples. It is now cut out from the end of
  the line before, which then closes the chain (`… v = \`sap.ui.core.mvc\`
  ).`); two stale ones in a row at the end take a second `--fix` pass.
- **`missing-on-navigated-branch` no longer fires on a sub-app.** A method
  of the class NAMED `view_display( )` counted as the client's display call,
  so a sub-app that only builds into its parent's view (samples apps 105 and
  112 under 104) was told to add a navigated branch, and the fix added a
  redundant one. Only a display called ON an object (`client->…`,
  `mo_client->…`) counts now; an own method is followed into its body as
  before.

## 0.8.0 - 2026-09-27

- **The render runtime is `@abap2ui5/linter-render` now.** It was published
  as `@abap2ui5/render-runtime` up to 0.7.0, a name that read like the
  framework's runtime - `@abap2ui5/node-runtime`, abap2UI5 transpiled for
  Node, sits in the same scope. Same content, same pins, one tag with the
  linter as before: `npm i -D @abap2ui5/linter-render`. An existing install
  under the old name keeps working - the linter looks it up after the new
  one, and keeps it as an optional peer at the range of the lines it has
  (`>=0.1.0 <0.8.0`), so upgrading the linter is no ERESOLVE. Nothing is
  published under the old name any more.
- **`abap2ui5-lint` is the CLI's second name.** Every other command in the
  ecosystem is hyphenated (`abap2ui5-mcp`, `abap2ui5-unit`); `abap2ui5lint`
  stays, so no script or workflow has to change.

- **`unescaped-text-in-attribute` no longer reports a constant, a
  literal-fed helper parameter, or a property that cannot show text.**
  abap2UI5's own start app carried ten warnings under the rule, nine of them
  false: `a( n = \`size\` v = c_icon_size_header )` where the name is a
  `CONSTANTS … VALUE \`1.125rem\``, and `v = label` in a row helper every
  call of which passes a literal. A `CONSTANTS` (single, chained, or a
  component of a structured one) is a literal with a name, never data. An
  `IMPORTING` parameter of the class's own method is a literal when every
  call site in the class passes it a literal, a constant, an uninterpolated
  template or another such parameter (`render_samples( name = \`x\` )`
  handing `name` on as `text = name`) — judged per method AND parameter,
  because `text` is a parameter of more than one helper and only the method
  the `v = text` sits in says which. And where the snapshot is there, the
  rule stands down on a property no text can be shown in — `int`, `float`,
  `boolean`, `sap.ui.core.CSSSize`/`CSSColor`/`ID`/`URI`, an enum — resolved
  through the element literal nearest before the `a( )` call and the class's
  `xmlns` declarations; a wrong guess there can only make it stand down.
  The tenth warning was real and stays: `render_text( )`'s `v = text` is fed
  an interpolated template and a method result, and it had been hidden
  behind the first `text: text` finding, which the collector collapses
  repeats of.

- **`_bind_path( )` and `_event_nav_app_leave( )`** (abap2UI5's
  `z2ui5_if_client`, 2026-09-13) are known to the reconstructor and the
  rules. `_bind_path( x )` is `_bind( val = x path = abap_true )` and nothing
  else, so it reconstructs as the same bare path and every rule that reads
  a bound name (`binding-to-local`, `-nonpublic`, `-static`, `-reference`,
  `-expression`, `loop-work-area-bound`, `client-handle-capture`) reads it
  too; before, the attribute written from it was dropped from the
  reconstructed view with no finding. `_event_nav_app_leave( )` is a handler
  expression like `_event( )`: it reconstructs as one, closes a Dialog for
  `popup-without-close-wire`, is a handle for `client-handle-capture`, and
  raises no event a `WHEN` has to handle. The remedies of
  `hardcoded-binding-path` and `relative-aggregation-without-context` name
  `_bind_path( )` as the readable spelling of the bare path.

- **An app class whose view is built elsewhere is collected and judged.**
  A class with `INTERFACES z2ui5_if_app` and no factory call — the app whose
  view comes from a views class or a generator — was dropped by
  `collectFiles`, so `node cli.mjs zcl_app.clas.abap` answered `no checkable
  app classes` with exit 0 to a file it was handed by name. It is kept now,
  on a walk and when named, and judged by what needs no view: the
  source-side rules, and the ABAP-side rules that read the class itself —
  the `binding-to-*`, `obsolete-*` and `event-*` families,
  `private-app-attribute`, the lifecycle and flow rules
  (`VIEWLESS_APP_RULE` in `lib/index.mjs`). Nothing about the view it does
  not have is judged. The result carries `appWithoutView`, the run summary
  counts such classes apart (`appsWithoutView` in `stats`, "building none
  here" on the sources row), and a one-file report says so under the
  verdict, so a clean run on one is not read as an approved view.

- **The `separate-lifecycle-ifs` fix no longer folds "seed on init, display
  on navigated".** `IF check_on_init( ). mt_tab = … ENDIF. IF
  check_on_navigated( ). view_display( ). ENDIF.` became `IF … ELSEIF …`,
  after which the first roundtrip — init is true, and init implies
  navigated — displayed nothing. Where the init block displays nothing and
  the navigated block does, the finding stays and carries no fix; the
  guide's shape repeats the display in the init arm, which is a decision.
  The other pairs fold as before.

- **New rule `binding-to-static`** (error): a `_bind( )` / `_bind_path( )` on
  a `CONSTANTS` or a `CLASS-DATA`, in any section, a local `CONSTANTS`
  included. The model carries INSTANCE attributes only — the framework's
  `attri_search` filters on `is_class = abap_false AND is_constant =
  abap_false` — so the bind finds nothing and raises `BINDING_ERROR` on the
  first roundtrip, while the class compiles and the view reconstructs fine.
  `binding-to-nonpublic` stands down for a static root, because moving a
  constant to `PUBLIC` changes nothing.

- **`unconditional-popup-display` and `display-after-nav-app-call` follow
  helper methods.** Both matched only the written-out `client->popup_display(
  )` / `client->view_display( )`, and the corpus idiom is a method of the
  class that builds the view and hands it over. A call to a method of the
  class now counts as the display that method (or one it calls, a few levels
  deep) issues: a `popup_display( )` helper at the top level of `main( )`, and
  a `view_display( )` helper behind `nav_app_call( )` inside a handler, are
  reported at the call. Severities unchanged.

- **New rule `chain-unbalanced-parens`** (warning): a builder chain with one
  `)` too many (`… ) ) ).`) or one `(` never closed. A syntax error the class
  does not activate with — and the one defect that took this gate down
  without a word: the statement reader counts parentheses, a stray `)` left
  it at minus one, the chain's own `.` stopped being a statement end, and
  the class reconstructed no view and reported nothing. The scan behind the
  rule recovers at the stray paren and names its line. With it, a one-file
  run prints "N classes opened a builder and produced no view" whenever the
  count is non-zero — until now that line lived only in the run summary,
  which a single file does not print.
- **Five rules read out of the app guide and `z2ui5_if_client`'s ABAP Doc**
  (`lib/guide-rules.mjs`, a module of its own called from
  `checkAbapRules( )`; every one probed silent on 0.7.0, and every one
  measured at 0 findings on abap2UI5's own app classes before shipping).
  `frontend-action-as-backend-event` (warning, fixable): a `cs_event-`
  constant handed to `client->_event( )` in any spelling — a backend event
  named `POPUP_CLOSE` that reaches `main( )` and closes nothing, and the one
  dead wire `event-without-handler` cannot judge because the name is not a
  literal; `--fix` renames the call to `follow_up_action( val = … )`.
  `popup-display-xml` (error, fixable): the mirror of `popover-display-val`
  — the popup takes `val`, and `xml =` does not compile; `--fix` renames the
  parameter. `queue-last-without-no-busy` (hint, fixable): a `live*` wire
  whose `s_ctrl` sets `check_queue_last` without `check_no_busy`, so every
  keystroke landing on a roundtrip in flight raises the busy overlay over
  the very field being typed into; `--fix` writes the flag into the existing
  `VALUE #( )`. The per-keystroke test is `isLiveEvent( )` in
  `lib/abap-source.mjs` now, the same prefix `live-event-roundtrip` applies.
  `nest-view-without-destroy` (warning): a `nest_view_display( )` /
  `nest2_view_display( )` with no `method_destroy`, where every call adds
  one more fragment; fixable only for the three inserts the ABAP Doc names
  (`addContent`/`addItem`/`addPage` → `removeAllContent`/`removeAllItems`/
  `removeAllPages`), any other insert keeps the finding without a fix.
  `omit-initial-drops-false` (warning, no fix): `_bind( val = t
  omit_initial = abap_true )` on a table whose row declares an `abap_bool`
  that the template binds to a property defaulting to `true` — `abap_false`
  is itself initial, so the blanket flag drops exactly the value that had to
  arrive and the control shows its default; read off the same
  `boolFields` map `absent-boolean-overrides-default` uses (which stands down
  under `omit_initial`, so this is the rule that speaks there).
- **A directive is judged too.** `" abap2ui5lint-disable-next-line
  binding-to-locl` used to waive nothing and say nothing, so the finding it
  was written for stayed reported one line down and read as the linter
  ignoring the comment. Two rules now, both emitted from `applyDirectives`
  in `lib/findings.mjs`: `unknown-directive-rule` (warning) for an id no
  rule has, with the one did-you-mean `lib/suggest.mjs` makes and a `--fix`
  that rewrites the id (`render-error` gets its own sentence - a render
  failure has no source line, waive it per file with `rules['render-error']`),
  and `unused-directive` (hint) for a directive that suppressed nothing -
  ESLint's `--report-unused-disable-directives`, per id for a list, as a
  whole for a bare one, with a `--fix` that deletes a dead `-next-line` /
  `-line` directive (the line when the comment has it to itself, else the
  comment). Both answer to the `rules` block and to a directive like any
  other id; a bare directive cannot excuse its own finding, one that names
  `unused-directive` may. Two fixtures had carried a dead directive for a
  year (`non-released-api` never fired on them) - the new hint found both.
- **`missing-on-navigated-branch` sends the reader to a rename, not to a
  second branch.** "add `ELSEIF client->check_on_navigated( ). view_display( ).`"
  under an init branch that only displays produced the fork
  `redundant-init-display` then reports. The message and the card say what
  the app guide says: dispatch the display on `check_on_navigated( )`
  (`check_on_init( )` implies it, so the first start is covered), keep an
  init branch only for one-time seeding. `unknown-control`'s card shows a
  case typo (`Objectstatus` → `ObjectStatus`) instead of `Buton` → `Button`,
  which the linter never suggests (no edit distance), so the `--fix` badge
  on the card is honest. `excess-shut` says `end( )`, the verb the developer
  wrote, instead of the reconstructor's role name `shut( )`.
- **CLI.** `--fix-dry-run` lists what it would fix, one `path:line:col
  rule-id` per line, before the count (it used to print the count and then
  the findings that REMAIN). A stylish run prints `config: <path>` and, when
  the config's `ignore` dropped checkable files, `N files ignored by config`
  under the count line (never inside `--format json`/`markdown`, quiet
  under `--quiet`). The config error for an unknown rule id points at
  `abap2ui5lint --explain` and the rules page instead of a README table
  that no longer exists, and carries the did-you-mean. `--explain
  unknown-control <path>` says that `--explain` takes rule ids only
  (exit 2) instead of `no rule '<path>'`. The `--all-classes` summary reads
  `106 classes (2 app classes building a view, 104 helpers)` instead of
  calling the helpers app classes. `--help` says that `ignore` and the
  per-rule switches are config-only (`abap2ui5lint.jsonc`, `--init`).
- **Two one-line rule fixes.** `event-arg-single-row-table` cuts a long
  value between tokens with an ellipsis, never inside a backtick literal
  (it used to `slice(0, 40)` mid-literal). `lifecycle-is-initial` reads
  `IF client->check_on_event( \`GO\` ) IS NOT INITIAL.` too - the regex
  required empty parentheses.

## 0.7.0 - 2026-09-24

- **The linter judges against OpenUI5 1.152.0.** The render runtime's
  `@openui5/*` pins, `data/properties.json` and `data/icons.json` move
  together from 1.151.0 (RELEASING.md step 1c). A member released in 1.152 -
  `sap.ui.unified.DateTypeRange.ariaHasPopup`, `sap.f.HeroBanner` - exists
  now, where it was an `unknown-property` / `unknown-control` plus a failed
  render; a consumer that pins its runtime to the linter's metadata version
  (samples-controls' check-pins policy 5) can move to 1.152 with this
  release.

- **Two more false positives the samples-controls corpus turned up.**
  `association-unknown-id` no longer reports an id of the form
  `<known id>-<suffix>`: a control renders its internal parts under its own
  id plus a suffix, and port 565 labels its Popover by `master-title`, the
  title of `sap.m.Page` `master`, exactly as the demo kit original does.
  `column-cell-count-mismatch` no longer counts a row template whose cells
  are filled in exclusive `IF` / `CASE` branches: the reconstructor replays
  every branch, so port 570's edit and display templates (four cells each)
  came out as one template with eight. The replay now marks a held
  container filled inside a branch (`branched`), and the rule stands down on
  it. The other findings on that corpus were real and are fixed in the
  ports (samples-controls: wrong `labelFor` targets copied from the
  originals, template text through `v` instead of `t`), and the Downstream
  job now runs samples-controls' view gates with `VIEW_GATES_LINTER=next`, so
  that repository judges this unreleased linter against a budget recorded for
  it rather than against the one its pinned release keeps.

- **`bound-aggregation-without-template` no longer reports
  `sap.ui.table.Table`'s `rows`.** That aggregation is bound without a
  template by design: the table builds its rows from each column's
  `template`, and UI5 sets `_doesNotRequireFactory` on it so
  `bindAggregation` skips the "Missing template or factory function" check.
  The rule did not know the flag, and reported four samples-controls ports
  (115, 137, 164, 174) that load and render fine — which is what kept the
  Downstream `samples-controls corpus` job red on main. The same exemption
  covers every aggregation UI5 marks that way (`sap.ui.core.util.Export.rows`,
  `sap.gantt.GanttChartBase.rows`/`relationships`,
  `sap.suite.ui.microchart.LineMicroChartLine.points`,
  `sap.viz.ui5.data.FlattenedDataset.data`), and through inheritance
  `TreeTable` and `AnalyticalTable`. The flag is set in code after the class
  is defined, so the metadata snapshot does not carry it; the list sits next
  to the rule in `lib/properties.mjs`.

- **The mirrors follow abap2UI5's 2026-09-22 removals
  (abap2UI5/abap2UI5#2776, #2777).** `check-upstream` was red against
  abap2UI5 main, and with it abap2UI5's own `check_gates`. Every entry here
  was a name that no longer exists upstream, which is the worse direction of
  drift: the linter passed a wire or a call that now does nothing, or does
  not compile.
  - The dispatch table loses `KEYBOARD_SET_MODE` (the `inputmode` action,
    replaced by `z2ui5.cc.InputExt`'s bound property, so `INPUT_MODES` and
    its `invalid-action-payload` / `ACTION_ID_SLOTS` entries go with it),
    `IMAGE_EDITOR_POPUP_CLOSE` and `Z2UI5` (removed with the `z2ui5` global).
    A literal naming one is an `unknown-frontend-action` now.
  - `FRONTEND_EVENT_ALIASES` loses the five `*_NAV_CONTAINER_TO` names: the
    constants are gone from `cs_event`, and so is the server remap into a
    `CONTROL_BY_ID` `to` wire. `POPUP_CLOSE` / `POPOVER_CLOSE` stay.
  - `lib/released-api.mjs` loses the released structure `z2ui5_t_02`
    (nothing in the ecosystem named it; it falls into the `z2ui5_t_` table
    family now) and the frozen `z2ui5_cl_pop_js_loader`.
  - **`obsolete-event-constant` is withdrawn before it was ever released.**
    It judged the run under the `"obsolete` label of `cs_event`, and
    abap2UI5 removed every constant of that run, and the label, three days
    after the rule landed. A class naming one no longer compiles, which
    abaplint reports, and a rule that cannot fire is one this suite rejects
    (every rule has to fire somewhere, every example has to fire its rule).
    No released version carried it, so no configuration can name it.
  - `test/fixtures/cs_event.intf.abap` is re-synced with the interface.

- **The windows-latest leg of CI is green again.** Both `--watch` sections
  failed there from the day the flag landed, on their last assertion each:
  *"Ctrl+C ends the watch with exit 0 (got SIGINT)"*. Not a defect in the loop
  - every other assertion in those sections passes on Windows, so the first
  run, the re-run on a new file, the re-read config, the survived broken
  config and the reused browser are all covered there. It is that a PARENT
  PROCESS cannot ask for a Ctrl+C on Windows: `subprocess.kill()` ends the
  target with TerminateProcess whatever signal name it is given, so the
  child never reaches its handler and the exit event carries
  `{ code: null, signal: 'SIGINT' }`. (A real Ctrl+C in a console does reach
  a Node process there - the runtime synthesizes SIGINT from the console
  control handler - which no test can generate from outside.) The exit code
  is asserted where it can be asked for, and the half that holds everywhere -
  the loop ENDS rather than hanging on the watcher handles it keeps open - on
  every platform. Nothing about the product changed.

- **`redundant-serializable`** (a hint, fixable): a class that declares
  `INTERFACES if_serializable_object.` beside `INTERFACES z2ui5_if_app.`.
  `z2ui5_if_app` includes it - the framework persists the app instance with
  `CALL TRANSFORMATION id` between roundtrips, so an app that cannot be
  serialized is not an app - and the second declaration compiles and changes
  nothing. What it costs is the reading: an app class is the most copied piece
  of ABAP in this ecosystem, and the extra line says that serialization is
  something an app has to ask for, so the next class carries it too. The names
  are read out of the INTERFACES STATEMENTS rather than with the usual
  `INTERFACES z2ui5_if_app` guard, which does not see the chained
  `INTERFACES: if_serializable_object, z2ui5_if_app.` - the shape that carries
  the redundancy most often. `--fix` deletes the line where it is a statement
  of its own; the chained form is reported without one, since deleting a name
  out of it would leave a dangling comma.

- **Three more rules, and `live-event-roundtrip` learns the framework's own
  remedy.** `second-root` (an error: a second element at the document's top
  level — the split chain after a standalone `factory( ).`, whose variable
  holds the root so the next statement adds a sibling of the `mvc:View`;
  the render gate rejected the document as native HTML, the property gate
  never said why), `message-box-removed-parameter` (an error: the pure UI5
  options abap2UI5#2748 took off `message_box_display( )` and
  `message_toast_display( )` — a call naming one does not compile on a
  current pin; no fix, the value moves into the CONTROL_GLOBAL option
  object), `smart-variant-without-init` (a warning: a SmartVariantManagement
  in the view and no `cs_event-smart_variant_init` wire in the class —
  saving a variant fails inside sap.ui.fl with nothing red). And
  `live-event-roundtrip` judges every `live*` event now, is silent for a
  wire carrying `s_ctrl-check_queue_last`, and carries a `--fix` that
  writes that flag with `check_no_busy` (a positional event name becomes
  `val = …` to make room).

- **Four more abap2UI5-specific rules.** `loop-work-area-bound` (a
  `_bind( )` on the work area of a `LOOP AT` — an attribute work area binds
  ONE path for every row, a local or a field symbol a path the model never
  carries; a warning, with a `--fix` for the ASSIGNING shape into the
  framework's own cell binding `tab = … tab_index = sy-tabix`, and only
  while nothing between the loop header and the call has moved `sy-tabix`),
  `bound-aggregation-without-template` (an error: `bindAggregation` throws
  "Missing template or factory function" and the whole view fails to load),
  `unknown-source-property` (the `$source>/name` twin of
  `unknown-event-parameter` — the reconstructor now records `sourceParams`
  beside `eventParams`; a hint with a did-you-mean), and
  `editable-control-without-binding` (an Input, CheckBox, Switch, Select …
  whose value property is neither bound nor read back by an event — a hint,
  judged per family through `INPUT_FAMILIES` in `properties.mjs`; a control
  disabled or read-only by a literal stays out). Measured on abap2UI5's own
  app classes and on app-template: 0 findings for all four.

- **Six more fixes.** `client-handle-capture` inlines the call where the
  captured name is read exactly once as an attribute value, and deletes the
  capturing statement; `missing-view-display-on-navigated` copies the init
  branch's single display statement into the navigated branch (the same
  scanner `missing-on-navigated-branch` uses, shared now as
  `singleDisplayStatement( )`); `unknown-binding-path` carries a did-you-mean
  and a fix where the missing segment is a field of that level up to letter
  case (`pathProblem( )` names the segment and the keys it was judged
  against; `pathFinding( )` turns that into the pair, and the finding itself
  carries no key list); `excess-shut` deletes the `->end( )` it sits on;
  `insecure-asset-url` rewrites a LOADED uri to `https://` (the `href` hint
  keeps its finding); and `loop-work-area-bound` as above.

- **Four abap2UI5-specific rules, and the split that produced them.** The
  linter keeps the checks about an abap2UI5 app and its view; rules about
  ABAP as a language go to abaplint (abap2UI5's `backlog/ABAPLINT.md` carries
  the stock — nine items filed there in the same round, each measured on
  abaplint 2.120.52 first). What was left for here:
  `handler-without-event` (the inverse of `event-without-handler`: a `WHEN`
  nothing raises — a hint, judged only when every raise and every handler is
  a literal, the class raises at least one event itself and never hands its
  client to another object), `binding-to-expression` (a `_bind( )` on a
  literal, a method call or a constructor expression — the framework derives
  the path from the ATTRIBUTE it is handed, and a temporary is found nowhere;
  an error), `association-unknown-id` (the other half of
  `binding-on-association`: a `labelFor` / `initialFocus` / `ariaLabelledBy`
  naming an id no control of the document declares, judged only when every
  id in it is a literal), `column-cell-count-mismatch` (a `ColumnListItem`
  with a different number of cells than its `sap.m.Table` has columns —
  mapped by index, rendered shifted, nothing logged). Measured on abap2UI5's
  own classes and on app-template before shipping: 0 findings for all four.
  A fifth, `obsolete-event-constant`, was withdrawn before release — see the
  entry on the 2026-09-22 removals above.

- **Six fixes on rules that had none, each mechanical or absent.**
  `missing-on-navigated-branch` writes the `ELSEIF client->check_on_navigated( ).`
  branch with a copy of the init branch's own display statement — only when
  that branch has exactly one statement at its level that displays;
  `separate-lifecycle-ifs` folds ADJACENT blocks into one `ELSEIF` chain (a
  block with an `ELSE`, or statements between two blocks, keeps the finding);
  `binding-to-nonpublic` and `private-app-attribute` MOVE the single-line
  declaration into the section the remedy names (`private-app-attribute`
  renames `PRIVATE SECTION.` outright where the class has no PROTECTED one),
  a chained `DATA:` element keeping the finding; `hardcoded-binding-path`
  rewrites a value that IS the literal `{/NAME}` of a public attribute to
  `client->_bind( name )`; `external-link-without-target` writes the
  `target` call behind the href's own, on a line of its own in the house
  layout. Moving a declaration is the first fix made of two spans (a delete
  and an insert) — `fix.mjs` applies them like any other non-overlapping
  pair.

- **Did-you-mean on the five closed sets that had none.** `unknown-model`
  (`Device>` for `device>`), `uncurated-formatter`, `unknown-view-slot`
  (`main` for `MAIN`), `unknown-frontend-action` (`set_title` for
  `SET_TITLE`) and the filter-row operator of `invalid-frontend-action`
  (`contains` for `Contains` — the set is case-sensitive upstream, and the
  miss leaves the binding unfiltered) now carry `written`/`suggestion` where
  the written name is a member of the set up to letter case, and
  `attachSuggestionFixes` turns that into the fix. No edit distance, as
  before: a case miss is not a guess. `unknown-view-slot` and
  `invalid-frontend-action` carry the fix without joining `FIXABLE`: their
  card examples (`NESTED`, a wrong global target) are the lesson and are not
  case misses, and a card must not promise a fix its own example declines.

- **New rule `event-arg-single-row-table`** — a `client->_event( )` whose
  `t_arg` is a `VALUE #( ( x ) )` with ONE row, where `arg = x` says the same
  thing. The client folds `arg` into the same `string_table`, so the wire and
  the handler's `get_event_arg( )` are byte for byte unchanged; the single
  argument is what most wires carry (a row key, a `${$source>/…}`, one event
  parameter) and there the table constructor is longer than the value inside
  it. A hint with a `--fix`: the `t_arg = VALUE #( ( x ) )` span becomes
  `arg = x` in place, so a two-line call collapses onto its first line and the
  continuation keeps its column. From two rows on `t_arg` is the right
  parameter and the rule is silent, as it is when both spellings are passed
  (the documented composition appends `arg` behind the rows, so the call sends
  one more argument, not the same one) and on a row containing a `#`: `arg` is
  generic (`TYPE clike`), so a `CONV #( )` or nested `VALUE #( )` has no type
  to derive `#` from and the remedy would not compile. Only
  `client->_event( )` is judged — `_event_client( )` and `follow_up_action( )`
  are frontend actions and have no `arg` parameter at all. Measured on the
  corpora: 17 findings in abap2UI5/samples, 9 in samples-stack, 1 in
  samples-controls, all of them hints, so no gate changes colour.

- **`CLIPBOARD_APP_STATE` and `WIZARD_SET_NEXT_STEP` are gone from the
  dispatch table, because they are gone from abap2UI5.** Both constants and
  both frontend handlers were removed upstream
  (abap2UI5/abap2UI5#2752), so a wire naming either reaches
  `handlers[args[0]]`, finds nothing and does nothing — not even a console
  line, which is what makes an unknown action the quietest miss there is. The
  mirror kept accepting them, so the linter was telling app authors that a
  dead wire was fine. `WIZARD_SET_NEXT_STEP`'s three `ACTION_ID_SLOTS` entries
  go with it; the multi-slot path they covered is asserted through
  `SMART_VARIANT_INIT` now, and a literal `WIZARD_SET_NEXT_STEP` is an
  `unknown-frontend-action` like any other retired name. Migration, which the
  framework's own deprecations page carries: the wizard pair is two
  `CONTROL_BY_ID` calls (`discardProgress` then `setNextStep`, and `goToStep`
  is reachable that way too, which the bundled event could not express), and
  the share link is `app_state_get_href( )` + `CLIPBOARD_COPY`, which hands
  the string to ABAP instead of only to the clipboard.
  `test/fixtures/cs_event.intf.abap` is re-synced with the interface, which
  also drops the three obsolete URL-API alias constants; `SERVER_EVENTS` is
  unchanged, since `SET_NAV_ROUTING` / `SET_PUSH_STATE` /
  `SET_APP_STATE_ACTIVE` are still live wire values — the `hash_*` /
  `app_state_*` constants that replaced those names kept them.

- **An XML view writes the enum KEY, and `invalid-property-value` judged the
  VALUE — which is the spelling that breaks.** A UI5 enum is a
  `{ Key: "Value" }` map, and for 227 of the snapshot's 235 the two are the
  same string, which is why this stood for a year. For the eight where they
  differ the spellings are not interchangeable, and which one is right depends
  on how the value reaches the control: `XMLTemplateProcessor` puts an
  attribute through `parseValue( )` (key → value) *before* `isValid( )`, while
  a setter or a binding goes to `validateProperty` and `isValid( )` alone —
  and `isValid( )` is keyed by VALUE (`DataType.createEnumType`:
  `mValues[sValue] = sName`). So the gate had it exactly backwards: it rejected
  `intervalType="OneMonth"`, which the demo kit has shipped for years, and
  accepted `"One Month"`, which parses to `undefined`, logs an error and leaves
  the property at its default. The property gate judges views, so it judges
  keys now; the two ABAP-side checks that read the enum table (an
  `INVISIBLE_MESSAGE.announce` mode, a `setSticky` payload) judge arguments
  that reach a *setter* and stay on the values. Writing the value form is
  reported with its own message — the reason, not just "not a valid value",
  because the API reference is where its author read that string — and with a
  `--fix` that rewrites it into the key. The snapshot gained an additive
  `enumKeys` section for it (`{ "<value>": "<key>" }`, only where they differ);
  a snapshot without it judges every enum as before. The eight:
  `CalendarIntervalType` and `PlanningCalendarBuiltInView` (`OneMonth` =
  "One Month"), `sap.m`/`sap.tnt` `IllustratedMessageType` (`NoData` =
  "sapIllus-NoData"), `FileUploaderHttpRequestMethod` (`Post` = "POST"),
  `LightBoxLoadingStates`, `SharedDomRef`, `BackgroundHelper`. Measured: 0
  findings across the samples-controls (642 files) and samples (159) corpora,
  before and after — this direction only removes false positives, and neither
  corpus writes a value form. Found downstream rebuilding the Team Calendar
  demo app (abap2UI5/samples-controls `z2ui5_cl_smpc_demo_003`), where the
  correct spelling had to be waived with a disable comment.

- **The companion-control mirror carries all eleven controls a view can name,
  not two.** The render harness boots metadata mirrors of abap2UI5's bundled
  `cc/*.js` controls, and it held `MultiInputExt` and `MessageManager` — so a
  view naming any of the other nine failed view CREATION on a control that
  exists in every real installation. Found downstream, on the shape it is
  easiest to find it: abap2UI5/samples-controls' Shopping Cart demo app keeps
  its cart in browser storage the way abap2UI5/samples app 327 documents, with
  `<z2ui5:Storage>` reading the key back, and the render gate answered
  `failed to load 'z2ui5/cc/Storage.js'`. Added: `CameraPicture`,
  `CameraSelector`, `Dirty`, `FileUploader`, `Geolocation`, `Storage`, `Tree`,
  `UITableExt`, `Websocket`. An entry may now carry `base` — the module the
  mirror extends, default `sap/ui/core/Control` — because `CameraSelector`
  extends `sap.m.ComboBox` and the aggregation rules judge it by that type.
  `check-upstream` compares the properties of the names it finds in the file,
  so a control that was never mirrored is the one drift it cannot see; the
  file says so now, next to the list.

- **`a( t = … )` is read, and a value carrying data on `v =` is a finding.**
  abap2UI5's view builder takes text through a third parameter now: `t` applies
  `escape_literal( )` to the whole value, so a brace or backslash in it is
  shown instead of parsed as a binding. The reconstructor read `t` as an
  "unparsed attribute call" and dropped the attribute with nothing but a note;
  it resolves like `v` now and is escaped the way the class escapes it
  (`escapeLiteral( )` from `./reconstruct`), and an id written through `t`
  counts as the class's id for the wire rules. The new rule
  `unescaped-text-in-attribute` (warning, fixable) reports a `v =` whose
  ORIGIN is data — a `|…|` template that interpolates, a name whose
  assignments in the class show no binding vocabulary, `CONV string( )`, a
  `name && \`literal\`` chain — and leaves a literal, a method call, a
  `COND`/`SWITCH`, an ABAP boolean and anything that shows a bind, an event,
  a wire, an escaped brace or an `escape_literal( )` alone: assembling a
  binding in a variable and passing it through `v` is what `v` is for. The
  fix renames the parameter. This is the ui5-check entry that stood "blocked
  on origin"; the origin is read out of the class.

- **ABAP is case-insensitive, and now the linter is too.** Outside its
  literals and comments ABAP does not care about case, and a pretty printer set
  to "uppercase" or "lowercase" produces exactly the source the linter used to
  misread: an all-uppercase class was never collected at all (no checkable app
  classes, exit 0), and a lowercase-keyword corpus lost 166 of its 173 views
  in the reconstructor. Every keyword and identifier regex carries the `i`
  flag now, identifiers are folded where they are compared, and `npm test`
  recases every fixture to upper and to lower case and demands the same
  findings on the same lines and columns and the same reconstructed documents.
  `usesBuilderFactory( )` from `./builders` is the one place that decides
  whether a class calls the builder; it is spelling- and space-tolerant.

- **Chained declarations are read in full.** `TYPES:` and `DATA:` chains,
  `TABLE OF` without a category, `SORTED`/`HASHED` tables, `READ-ONLY`,
  `CLASS-DATA`, `LIKE` and type aliases all reach the model now. A table
  declared in a chain used to become a scalar, which silenced every row rule
  for it; a `|…|` template inside a `VALUE #( )` row used to end the row at
  its brace. `declarationElements( )` from `./reconstruct` is the shared
  reader.

- **`parseNamedArgs( )` no longer reads the `=` of `=>` as an argument
  boundary**, so a static access inside a value (`v = zcl_x=>c_flag`) keeps
  its value. `namedArgMarks( )` exposes the same read with positions, for a
  rule that has to rewrite one argument wherever it stands.

- **Smaller corrections in the same round.** The verdict badge no longer
  counts an opt-in rule nobody switched on. The `--cache` entry stores what a
  replay reads and leaves the documents and the model out (a third of the
  cache on the samples corpus). `abap2ui5lint-disable` counts only in a
  comment, never inside a string literal. The literal map reads assignments
  (`x = \`open\`.`), no longer comparisons (`IF x = \`open\`.`), so a template
  no longer inherits a compared value as its static text. `client->cs_view-…`
  written as `z2ui5_if_client=>cs_view-…` or `me->client->cs_view-…` is the
  same slot. The GitHub-app spike reads `minUi5` the way `parseConfig( )`
  returns it.

- **`--all-classes` judges the classes that build no view.** The hygiene rules
  — the 256-column line abapGit cannot import, the round-trip family, the
  activation rules, the released-API check — ran only over a class that calls
  the view builder; every other `.clas.abap` in the tree was dropped at
  collection, and the AGENTS.md sentence that justified `source-line-too-long`
  ("a class that cannot be imported is the most severe thing this tool can
  find") held for app classes only. With `--all-classes` (config `allClasses`)
  every class is collected, and one that builds no view is judged by the
  source-side rules alone — no view, wire or lifecycle rule runs over it, and
  an app class gets the verdict it always got. Off by default: a repository
  scan must not start judging includes and generated classes unasked.

- **Findings stand where the code is.** `event-arg-unresolved` and
  `trailing-empty-event-arg` reported an offset from two coordinate systems
  and landed up to sixteen columns early — on the previous line where the row
  was indented less than that, which is where a `disable-next-line` directive
  then hit nothing. Both sit on the argument they name now. The
  `obsolete-model-update` fix cut from `client->` and left `li_` or `me->` on
  a torn line for every handle not spelled exactly `client`; it removes the
  whole statement. The `trailing-empty-event-arg` fix keeps the row's
  indentation.

- **Fewer false errors on correct code.** A `WHEN \`A\`` opens the handler
  scope of event A only inside the CASE over the event, and only at that
  CASE's own level — a status switch nested in B's handler is a status
  switch, not A's handler; the same depth-aware read finds a `WHEN OTHERS`
  behind a nested CASE. An id written `n = 'id'` is an id the wire rules
  know: the ids come from the reconstructed tree, the text scan is the
  fallback. A class name in a `'…'` literal is text, like one in backticks.
  `delete-index-in-loop` keeps reporting an ended inner `LOOP` and a `DO`
  between the loop header and the DELETE, and its card now says why: the ABAP
  kernel restores the cursor there, the transpiler runtime the same source
  runs on does not, and both incidents were measured on the latter.

- **Rules read every legal spelling.** `unconverted-abap-boolean` reads the
  arguments by name, so `a( v = mv_flag n = \`visible\` )` and `v =
  me->mv_flag` are the flags they are (one of three was reported before), and
  its fix renames the parameter wherever it stands. `binding-to-reference`
  and `binding-to-local` read chained `DATA:` declarations, where only the
  first name used to be known. `live-event-roundtrip` sees
  `me->client->_event( )` and either argument order. A wire whose action name
  is not the first argument, and a `t_arg = VALUE string_table( )` (or any
  typed table) are read like the `#` form — `frontend-action-unknown-id` and
  its relatives never ran on them.

- **`hardcoded-binding-path` judges values, not prose.** All 18 corpus
  findings were sentences in a documentation class explaining a two-way
  binding, and that corpus had switched the rule off. Only a literal that IS
  a value counts now — the `v = …` of an attribute call, `&&` chains
  included, and the rows of a `t_arg = VALUE …( )` event argument — and the
  finding names the attribute it stands in, so two attributes with the same
  path are two findings (their baseline keys change accordingly).

- **The lifecycle heuristics follow the class's own methods.**
  `redundant-init-display` recognises two identical helper arms
  (`view_display( )` twice, the usual corpus spelling), not only two identical
  `client->…display( )` calls. `missing-on-navigated-branch` follows a
  `main( )` that only delegates into the method it delegates to.
  `missing-view-display-on-navigated` stays silent where the branch hands
  `client` to another object — that object may display, and the linter does
  not see it.

- **`too-many-children` read an absent `multiple` as 0..1; UI5 reads it as 0..n.**
  `ManagedObjectMetadata` defaults `multiple` to `true` when the declaration
  does not say, and the UI5 sources leave it out on 0..n aggregations often
  enough — `sap.m.table.columnmenu.Menu.items` and `.quickActions`, their two
  containers — that a column menu with two actions was an error, and one
  samples-controls port was rebuilt around the false finding. Only an explicit
  `multiple: false` is 0..1 now, for the explicit aggregation tag and for the
  children written straight under a control: `<table:Column><Label/><Text/>`
  fills the 0..1 default aggregation `label` twice, UI5 logs "multiple
  aggregates defined for aggregation label with cardinality 0..1" and keeps
  the last one, and the gate said nothing. Both halves need the snapshot to
  write the flag explicitly, which the regenerated `data/properties.json` does.

- **`invalid-aggregation-child` now honours the harvested `widensAggregation`.**
  The generator has recorded for a while which classes override
  `addAggregation( )`, and nothing read it. `sap.uxap.ObjectPageSubSection`
  declares `blocks` as `sap.ui.core.Control` and then stashes or unwraps an
  `ObjectPageLazyLoader` — an Element — in exactly that method, so the sample
  that is ABOUT lazy loading was invalid by the declaration and fine in the
  browser (samples-controls app 592 carried a `property_gate.skip` for it).
  A flagged owner, or one whose ancestor is flagged, is no longer judged by
  its declared child types. The flag on `sap.ui.base.ManagedObject` itself,
  where the method is defined rather than overridden, is ignored.

- **A dotted namespace prefix is a prefix.** `nsMapOf` had learned that
  `xmlns:viz.data` is a declaration; the XML tag parser had not, so
  `<viz.data:FlattenedDataset>` parsed as an aggregation tag NAMED `viz.data`
  with the real name swallowed into the attribute text, and every VizFrame
  view reported an `aggregation-in-aggregation` at its root.

- **`undeclared-namespace` sees the prefix inside the name.** The builder can
  write `tag( \`core:Icon\` )` instead of `ns = \`core\``, and `resolve( )`
  reads both — the undeclared check read only `ns`, so the name form resolved
  to nothing and the node was silently unjudged while the same view written
  with `ns` was reported (the corpus writes the name form a dozen times in one
  class). Both spellings are reported now, both carry the fix, and an
  aggregation tag with an undeclared prefix is reported as well.

- **`unknown-binding-path`: a field read straight off a table.** The path walk
  stepped into row 0 of every array it met, so `{/T/FIELD}` passed whenever the
  row had the field. The JSONModel reads `/T/FIELD` as the property `FIELD` of
  the array, which is undefined, and the control renders blank. A table segment
  now has to be followed by a row index (`/T/0/FIELD`), or the path has to end
  at the table (`{/T}` is what an aggregation binds; `length` is the one
  property an array has); the message says a row index is missing rather than
  calling the field a typo.

- **Two controls with the same wrong value are two findings.** The dedupe key
  was `type|control|member|value`, so a second `<Button type="Wrong"/>` was
  folded into the first: the count understated and `--fix` corrected one
  Button per pass. The node's offset is part of the key now. What the dedupe
  exists for still holds — a helper method replayed at several call sites
  builds its nodes at the helper body's offsets and its one defect stays one
  finding, corrected everywhere by one fix. On a corpus that repeats a
  post-floor member across many controls, `member-too-new` and its siblings
  are counted per occurrence from now on, so a baseline's counts move;
  `--update-baseline` settles them.

- **`member-too-new` no longer dates a member by a base class younger than the
  control.** UI5 extracts base classes out of existing controls —
  `sap.m.ListItemActionBase` (@1.137) out of the @1.52 `FeedListItemAction`,
  `sap.f.cards.BaseHeader` (@1.86) out of the @1.64 `Header`,
  `sap.tnt.NavigationListItemBase` (@1.121) out of `NavigationListItem` — and
  the members that move up arrive untagged, so the scan dated
  `FeedListItemAction.text` at 1.137 and `Header.press` at 1.86 although both
  shipped with their control (checked in the tagged 1.64.0 source). A member
  that shipped with a base class younger than the control is now dated at the
  control's own release; a member the base class gained after its own release
  keeps its date, because it is new for the subclass too. Sixteen findings on
  the samples-controls corpus go with it, all of them documented in sidecars
  as a blind spot no gate could see.

- **An aggregation tag has to be in its parent tag's namespace.**
  `XMLTemplateProcessor` recognizes an aggregation only where
  `childNode.namespaceURI === ns`, the namespace of the control tag it sits in;
  `<f:content>` under a `sap.m.Page` is loaded as the control `sap.f.content`
  and the 404 takes the view down. Reported as `unknown-aggregation`, with a
  message that names the rule and what UI5 makes of the tag. The comparison
  is against the parent TAG's library, not the declaring class: `items` on an
  `f:GridList` is inherited from `sap.m.ListBase` and is still `<f:items>`.

- **An association written as a child tag is reported.**
  `<Button><ariaLabelledBy>lbl</ariaLabelledBy></Button>` was accepted because
  the tag check looked associations up alongside aggregations. UI5 knows only
  aggregations there and resolves the tag as a control. Reported as
  `unknown-aggregation` with the attribute form spelled out, deliberately
  without a did-you-mean or a fix; a tag that is an association up to letter
  case is no longer offered the association's spelling either.

- **48 controls were roots that inherit nothing.** The generator read a
  module's parent by pairing the `sap.ui.define` dependency list with the
  first `function (` of the FILE, split on commas. Every `sap.m.p13n` module
  and integration's `Paginator` are written with an arrow factory, four
  calendar controls carry a comment inside the parameter list, `DragDropBase`
  comments two dependencies out, `MockServer` writes `sap.ui` and `.define(`
  on two lines — and all of them came out with `parent: null`, which the
  property gate reads as "a root class": every inherited property an
  `unknown-property`, and `sap.m.p13n.SelectionPanel is not allowed in
  sap.m.Page content`. The header is read with its comments stripped, the
  factory is matched right after the dependency array in every shape
  (`function`, `(…) =>`, a bare arrow parameter), and a class extending a
  class of the same file (`CustomLocaleData`) finds it. No class in the
  snapshot is parentless now; the one real root, `sap.ui.base.Object`, has no
  entry and the gate knows it by name.

  Two more things the same walk got wrong, and both papered over the first.
  `sap.ui.integration` ships a minified thirdparty bundle carrying copies of a
  dozen core classes (`Locale`, `CustomData`, the calendars) with no header to
  read a parent from, and because the walk is last-writer-wins those copies
  REPLACED the real entries. And the JSDoc of `Control`, `Element`,
  `UIComponent` and friends carries `@example` code — `sap.mylib.MyControl`,
  `my.Component`, `myapp.views.MainView`, thirteen names in all — which the
  snapshot listed as controls, next to a `...` that an error message in
  `mvc/Controller.js` quotes. Thirdparty trees are skipped, example code is
  not a class, and the two enums only the bundle had contributed
  (`sap.ui.core.CalendarType`, `sap.ui.core.date.CalendarWeekNumbering`) are
  read from where the core really registers them: an alias for an object a
  `sap/base` module exports. 973 controls become 959, all of them real.

- **An aggregation that says nothing is 0..n, not 0..1.** The snapshot wrote
  `multiple` only when a declaration said `multiple: true`, and the reader
  took its absence as "single" — the opposite of UI5's default. Eight
  aggregations omit the flag, `sap.m.table.columnmenu.Menu.items` and
  `quickActions` among them, so a menu with two items was `too-many-children`.
  Every aggregation and association now carries `multiple` as
  `ManagedObjectMetadata` resolves it (`false` written out where it used to be
  implied), and `Page.subHeader` with two bars is still one too many.

- **84 deprecations lost their release.** The sources spell it `As of version
  1.20`, `as of 1.20`, `Since version 1.20`, `since 1.115` and `Since 1.130`;
  the reader knew the first three, and the gate treats a deprecation without a
  version as older than every floor. `sap.ui.core.mvc.JSView` (`Since 1.90`)
  and `sap.ui.integration.ActionDefinition.buttonType` (`Since 1.130`) were
  reported to a 1.71 app. Every spelling is read now (`sap.m.TablePersoController`
  and `sap.ui.core.search.SearchProvider` included), and a version that ended
  a sentence no longer keeps the full stop — 45 entries read `1.88.`.

- **An event parameter is not the aggregation of the same name.** The flat
  `members` map topped itself up from every `@since` block in a class, so
  `SinglePlanningCalendar.appointments` — an aggregation with no version —
  carried `1.67.0` from the `appointments` PARAMETER of `appointmentSelect`,
  and 75 further entries named no member of their class at all. The map
  covers declared members only; a parameter's version lives under its event.

- **What a control fires counts as declared.** `sap.m.table.columnmenu.QuickSort`
  declares `key` and `sortOrder` on `change` and fires `{ item }`, so an app
  reading `$parameters>/item` — the only thing the event carries — was an
  `unknown-event-parameter`. The generator reads the object literal of every
  `fire<Event>({ … })` call and adds its keys to the declared parameters,
  flagged `fired: true` so a reader can tell the two apart; 48 parameters
  across 29 events, and two of the three findings the rule produced on the
  samples-controls corpus are gone (the third, `ColorPickerPopover change
  colorString`, forwards another control's parameters as a variable, which no
  literal reader can see).

- **An XML comment is not a view, and `sap-icon://status-{ code }` is not a
  name.** The icon scan read raw view XML through, so
  `<!-- <Button icon="sap-icon://old-typo"/> -->` was an `unknown-icon`, and an
  interpolated template reported its prefix (`status-`) as a glyph. Comments
  are blanked before the scan (character for character, so every offset still
  points where it did), and a name that ends at `{` is what the reconstructor
  already calls it: composed at runtime, not judged.

- **`npm run generate-icons` runs again.** It read the `@openui5` pin from the
  root manifest's `optionalDependencies`, where the pins had not been since the
  render-runtime split, and threw before touching the network — the
  dependabot-openui5 workflow, whose one job is to run it, could not go green
  on any bump. It reads the workspace manifest now (the root stays as the
  fallback for an older layout), and a full scan reproduces the committed
  `data/icons.json` byte for byte.

- **`HASH_REPLACE` and `HASH_ATTACH_CHANGED` are released constants.** Both
  are in `z2ui5_if_client=>cs_event` and consumed by
  `follow_up_action( )` like the three server events already listed, but the
  linter's mirror did not have them, so the wire the documentation shows was an
  `unknown-frontend-action`. They are listed, and the gap that let them arrive
  unnoticed is closed: `check-upstream` reads the `cs_event` block of the
  released interface and demands that every value in it is accepted by
  `FRONTEND_EVENTS`, `FRONTEND_EVENT_ALIASES` or `SERVER_EVENTS` — the two
  server-side lists used to be the one part of the mirror nothing gated, on
  the grounds that they "live in the server". The server publishes them.

- **One rule card taught a chain this project rejects.** The layout rules are
  the house style every sample corpus is held to, and the half of a card
  labelled "the same code, fixed" is the last place a reader should meet a
  chain that fails them. `popup-without-close-wire`'s remedy squeezed a
  `Dialog`, a `Text` and a `buttons` aggregation onto two lines, and
  `chain-element-per-line` said so. It is one call per line now, and `npm test`
  asks all 125 cards — both halves — whether any of them still shows a chain
  the layout rules reject. It was the only one.

- **`|\n|` is a newline, and the view now says so.** The template resolver
  dropped the backslash and kept the letter, so `|\n|` became `n` and `|\t|`
  became `t` in every value it resolved. The transpiler settles what they
  actually mean: `@abaplint/transpiler`'s `StringTemplateTranspiler` emits the
  template body VERBATIM into a JavaScript backtick literal (it escapes only
  the backtick), so the browser reads the escape with JavaScript's rules — and
  the corpus writes `… && |\n| && …` between the lines of a message box for
  exactly that reason.

  What it cost: the two-line UI5 type binding that
  `cookbook/model/expression_binding.md` teaches reconstructed as
  `{ type : "sap.ui.model.type.Integer",n path:"/INPUT32" }`, and UI5 answers
  *SyntaxError: Expected ':' instead of 'p'* — a render error against an
  example that runs correctly in a playground. Found by running the render gate
  over the documentation's own 69 examples, which its CI cannot do.

  Everything outside `\n`, `\r` and `\t` keeps the old behaviour, which is
  also JavaScript's: `\|`, `\{`, `\}` and `\\` are the character itself.

  Over the three sample corpora (819 results) no finding moves. Three
  reconstructions gain the line breaks and tabs the running app has — a
  `core:HTML` stylesheet, a `CodeEditor` showing JSON and one more — and each
  drops one from its `bindings` count, because a `{ … }` that a newline
  interrupts is not one binding, which is what UI5 sees too.

- **ABAP has three literal forms and the readers knew two.** `'…'` — the text
  field literal, the oldest form and the one most ABAP outside this project's
  house style is written in — was not tracked as a literal at all, so a
  structural character inside one read as the real thing. A `(` in a title made
  the view unreconstructible (`no view reconstructed from builder calls`, an
  ERROR) on ABAP a system compiles without a murmur; a `.` ended the statement
  early, a `"` started a comment that ran to the end of the line, a `)` closed
  the call it sat in and an `=` opened an argument. Every shared scanner now
  tracks it beside `` ` `` and `|`: `scrub( )`, `parenRegion( )`, `topSplit( )`,
  `splitStatements( )` and `parseNamedArgs( )` in `lib/abap.mjs`, `classify( )`
  in the chain-layout reader and the row scanner in `reconstruct.mjs`.

  The quieter half is the value resolver, which knew a backtick literal and a
  template: an attribute written `v = 'Hello'` resolved to nothing and was
  DROPPED from the reconstructed view, so the property rules and the render
  gate judged a view the app does not build. It resolves now, as ABAP does —
  `''` inside is one quote, and the trailing blanks of a type-C literal go.

  The same blindness ran through the readers. `n = `Page`` and `n = 'Page'`
  name the same control, but the chain reader matched only backticks for
  `n`/`ns`, so an element call written the second way came back "unparsed
  element call" and nothing was reconstructed from it; and the seed readers
  behind `VALUE #( )`, the `DATA … VALUE` default and a scalar assignment
  matched only backticks too, so a table seeded the way most ABAP is written
  derived an EMPTY model. `npm test` now asks it of the whole fixture set at
  once: every fixture rewritten from one literal form into the other has to
  reconstruct to the same view and derive the same model. 45 of the 49
  differed; none do now.

  No finding moves on the three sample corpora (831 classes; they are backtick
  throughout) or on the documentation's 44 runnable app classes, which is what
  makes this a gap rather than a regression: it was only ever wrong on code
  nobody here writes.

- **A third off a full run.** `topRows( )` - the reader behind
  `value-header-default-reassigned` and the enum/boolean row rules - found the
  character before a candidate `(` by copying the whole prefix and running
  `/\s+$/` over it, once per paren. Quadratic in the constructor body, and
  pathological on a literal-blanked source, which is mostly runs of spaces:
  41% of a 637-class run was that one regex. Walking back to the last
  non-space character instead takes the same run from 10.4s to 6.9s, measured
  over abap2UI5/samples-controls with the property gate off. Nothing about
  what it decides changes; a fixture dry run reports the same 187 findings in
  52 files.

- **A half-written class is reported, not thrown at.** `npm test` now runs
  every reader in the tool over ~450 deliberately broken sources - each
  fixture truncated at twelve points, with characters deleted, doubled, and
  unbalanced `(`/`)`/`` ` ``/`|`/`'`/`.` spliced in - and fails if any of them
  raises instead of reporting. Nothing did, which is the point: the VS Code
  extension checks on every keystroke pause, so a class mid-edit is the
  normal input, and a throw there takes the findings for every other file in
  the run with it. The fix path is included, under the strict-span mode the
  suite already runs with.

- **The Autofix badge now means the fix works on the card's own example.**
  `class-constructor-visibility` advertised a fix over an example the fix
  declines: the correction moves the declaration into the `PUBLIC SECTION`,
  and the example had none to move it into, so a reader pressing Autofix on
  exactly what the page showed them got nothing. The pair is the real one
  now - the example is a class shell with both sections, the remedy is what
  `--fix` writes - and `npm test` runs every fixable rule's example to a
  fixpoint and fails if the rule survives.

- **A `client->` call written inside a string is prose, not a call.** Every
  scan that locates a call read the source with its literals intact, so a
  class that DOCUMENTS the API it uses — a MessageStrip reading "the view is
  handed to `client->view_display( )`", which is how the sample corpora
  teach — was judged on its own sentence. It reported `obsolete-binder`,
  `obsolete-model-update`, `obsolete-frontend-event`, `obsolete-bind-argument`
  and `binding-to-local` (four of them warnings, so CI went red), raised
  phantom events for `event-without-handler` to call dead, and counted a
  quoted display as the first of two for `double-display-in-branch` — that
  last one on the framework's own Hello World sample. Worse, three of those
  rules carry a fix: `--fix` silently rewrote the sentence inside the string.
  Fifteen more rules had the same defect and were found the way the first
  eight should have been - by asking all 124 at once. `RULE_DOCS[id].example`
  is, by the rules page's own gate, the shortest source that makes that rule
  fire; quoted inside a literal in an otherwise clean class, none of them may
  fire, and `npm test` now asserts exactly that. It caught the whole
  lifecycle module (`missing-on-navigated-branch`, `separate-lifecycle-ifs`,
  `lifecycle-is-initial`, `redundant-init-display`, `duplicate-for-iterator`),
  four more hygiene and client-API scans (`value-header-default-reassigned`,
  `get-viewname-removed`, `popover-display-val`, the DECLARATION half of
  `abap-date-formatter-mismatch`) and the frontend-wire locator behind
  `unknown-view-slot` and `raw-javascript-to-frontend`. Seven rules read a
  literal ON PURPOSE - an icon name, a `t_arg` string, a URL, a brace, a
  path - and are listed with their reason; the test also fails if one of
  those stops needing the exception.

  The same held for the statement-shaped rules: a sentence naming
  `CLASS-METHODS class_constructor` or `INTO CORRESPONDING FIELDS OF TABLE
  @DATA(…)` was reported as an ERROR, and the first of those carries a fix
  too. Every scan that asks where a call or a statement IS now reads the
  literal-blanked copy and reads the arguments out of the source, which is
  offset-for-offset the same text; the rules that read a literal deliberately
  (an event name, a bound path) are unchanged.

- **Every finding links its rule.** `annotate( )` sets `url` on every finding
  — the rule's card on the rules page — so it is in `--format json` and on
  every object a consumer gets; the stylish line carries it after the rule
  id (`line:col severity message rule-id url`), because the reference block
  at the end of the run is too far from the line in a log of any length.
  Markdown, SARIF, checkstyle and JUnit already linked it and are unchanged.

- **The rules page opens the reported code in the playground.** Every card
  whose reported snippet the linter reproduces inside a class carries a link
  that opens that class at abap2ui5.github.io/playground — the snippet in a
  frame (`playgroundSource( )` in `scripts/generate-rules-page.mjs`: a chain
  fragment under a namespaced View root in a displayed `main( )`, a method
  in a class, a section in a class), in the playground's share-link format,
  written at generation time so the page stays self-contained. The frame is
  guessed, so every link is verified before it is written: the wrapped
  source goes through the linter and only a card whose own rule fires on it
  gets the link — 103 of 124 today; the rest are data-shaped or file-level
  (a BOM, CRLF, a 255-character line) that no class frame can carry. `npm
  test` decodes every fragment and holds the count above 100.

- **Five new rules, from the flow of a method and from the one comparison
  `get_event( )` makes.** Three read the statement sequence a call sits in
  (`branchTail( )` in `abap-source.mjs` — what runs whenever the call runs,
  nested blocks blanked): `unconditional-popup-display` (a `popup_display( )`
  at the top level of `main( )`, behind no guard — the frontend loads and
  opens the fragment anew on every call, so every roundtrip rebuilds the
  dialog; a **warning**), `display-after-nav-app-call` (a display behind the
  hand-over, usually a missing RETURN; a hint) and `double-display-in-branch`
  (the same slot twice in one sequence, the first dead; a hint).
  `popup-without-close-wire` reports a `Dialog` built in a method that wires
  no event at all (a hint, per method). `event-name-case-mismatch` is the rule
  `event-without-handler` was deliberately blind to: a raise spelled `save`
  against a handler reading `SAVE` — the runtime compares letter for letter,
  so the handler never runs; a **warning**, with a `--fix` that writes the
  handler's spelling into the raise.

- **Did you mean.** Eight closed-set rules name the one candidate a written
  name can only have meant — the same name up to letter case and `-`/`_` —
  and carry a `--fix` that writes it: `unknown-control`, `unknown-property`,
  `unknown-aggregation`, `invalid-property-value`, `unknown-event-parameter`,
  `unknown-icon`, `frontend-action-unknown-id`, `popover-anchor-unknown-id`.
  The control/aggregation pair suggests across the line UI5 XML draws with
  the first letter (`Content` → `content`, `page` → `Page`). No edit distance,
  on purpose: `Buttom` gets no suggestion, because `Button` would be a guess
  and `Test` for `Text` a wrong one. `lib/suggest.mjs` holds the one
  function; `attachSuggestionFixes( )` in `findings.mjs` finds the span for
  the view-side five (ABAP and raw XML alike), the others compute it where
  they report. 34 rules carry a fix now.

- **`class-constructor-visibility` reads the chained form.** `CLASS-METHODS:
  other, class_constructor.` declares it just the same and was never
  reported; it is now, at the name, without a fix (the line is shared).

- **Seven more rules carry a `--fix`** — 25 of the rule set now do, up from 18.
  Each one is a correction with nothing to decide: `redundant-init-display`
  drops the `check_on_init( )` call from the OR, or the whole init arm of the
  fork; `binding-to-reference` inserts the `->*` (for `TYPE REF TO data` only,
  because `->*` on an object reference does not compile); `unescaped-brace-in-style`
  escapes every brace of the stylesheet where all of them sit in backtick
  literals; `collapsed-brace-in-style` doubles the backslash inside the
  template, across every segment of the sheet in one pass; `class-constructor-visibility`
  moves the declaration line under `PUBLIC SECTION.` of the same class;
  `escape-sequence-in-backtick` splits the literal into the `\`left\` && |\\n| &&
  \`right\`` chain its own message recommends; `json-bind-on-scalar-property`
  deletes the `json = abap_true` argument. Every one declines the shape where
  a fix would be a guess — a comment inside the span, a chained `CLASS-METHODS:`,
  a brace inside a template — and says so on the rules page (`fixNote`).
  Findings and severities are unchanged; `--fix` simply settles more of them.
  Considered and left without one: `boolc-instead-of-xsdbool` (the two are not
  aliases — a blank false against an initial one), `separate-lifecycle-ifs`
  (`IF init … ENDIF. IF navigated …` may rely on BOTH running on the first
  start, so an ELSEIF would blank the app), `empty-catch-block` (the pragma
  asserts an intent the linter cannot know) and `commercial-ui5-host` (a
  `/resources/` path may not exist on the open host).

- **`frozen-view-builder` says it in a friendlier, shorter way.** The message
  led with `DEPRECATED` and `NOTHING about the view was checked`, and read like
  a class on `z2ui5_cl_xml_view` was a defect on the way to breaking. It is
  not: that builder keeps working, and the plan is for it to move into a
  separate addon rather than to disappear, so staying on it is a legitimate
  choice. What the finding is actually about is what such a class does not get
  — no control, property, binding or render check can read the old API — so
  the text now names that, names the one thing to switch to, and recommends it
  instead of demanding it. Roughly a third shorter. Severity is unchanged
  (**warning**), and so is everything else about the rule: same id, same
  position on the factory call, same `"rules": { "frozen-view-builder":
  "hint" }` (or `false`) for a repo that stays on the old builder on purpose.
  `RULE_DOCS` and the rules page carry the same rewrite.

- **Every rule documents a before/after pair, and every report links at it.**
  `RULE_DOCS` gains `remedy` — the same source as `example`, fixed — for all
  120 rules, gated like `example` is (missing one fails `npm test`, and so
  does one identical to its example). It is a split as much as an addition:
  around a third of the examples used to carry the fix as a trailing line of
  their own snippet, so `example` was not "the source that triggers it" and a
  reader could not tell which of the two lines was the reported one. The rules
  page renders the pair as two labelled blocks under its own `#<rule>-example`
  anchor, and each card now says which module in `lib/` decides the finding,
  linked at the line (scanned at generation time, so the existing staleness
  gate keeps it honest). Reports carry the addresses instead of only the id:
  the stylish output ends in a reference block listing each rule it reported,
  the markdown job summary links the rule cell and adds a **Rules reported**
  table with a link to the card and one to the pair, and a GitHub annotation
  ends in the rule id and its deep link — the annotation renders no rule id of
  its own, so a reader had the message and no way on from it. New exports:
  `ruleUrl( )`, `ruleExampleUrl( )`, `RULES_PAGE` (`./rule-docs`) and
  `rulesReported( )` (`./report`); the SARIF `helpUri` now comes from the same
  helper it used to restate.

- **Three structural rules from abap-check: `empty-catch-block`,
  `boolc-instead-of-xsdbool`, `delete-index-in-loop`.** An empty CATCH wants
  `##NO_HANDLER` (a **hint**, like `redundant-conv-i` - the code is correct,
  the extended check on a real system is what speaks; a comment does not fill
  the block). `boolc( )` where the ecosystem's downport writes `xsdbool( )`
  for you (a **warning** - and no fix, because boolc's FALSE is a blank while
  xsdbool's is initial, which is behaviour, not spelling). And `DELETE itab
  INDEX sy-tabix` inside a `LOOP AT` over the same table (an **error**),
  reported only where sy-tabix is provably not the loop's own cursor any
  more: a READ TABLE, a completed inner LOOP or a DO between the loop header
  and the DELETE (the TABLE_INVALID_INDEX shape a live app 500ed with), or a
  DELETE naming an ENCLOSING loop's table while an inner one is open (the
  index is then another table's row number). The plain current-row delete is
  legal ABAP - the kernel adjusts the loop cursor for a delete on the loop
  table, and so does @abaplint/runtime (`deleteIndex` decrements every
  registered loop controller) - and the rule's first cut reporting it named a
  reviewed, working samples-controls port (558), which is the corpus doctrine
  firing: measured over the 637-file samples-controls corpus the narrowed
  rule reports 0, while every incident shape from abap-check §5 (app 352's
  DO, filter_itab's inner loop, the clobbering READ TABLE) stays covered by
  fixtures.

- **Four abapGit round-trip rules: `byte-order-mark`, `crlf-line-ending`,
  `trailing-whitespace`, `missing-final-newline`.** The `source-line-too-long`
  precedent again - a consumer whose only gate is `npx abap2ui5lint` must see
  the round-trip family too. abapGit writes every file one specific way (LF
  only, no BOM on `.abap`, no trailing blanks, exactly one terminating
  newline); a file written otherwise comes back DIFFERENT from what the system
  serializes, on every pull, for everyone. All four are **warnings** - per
  abap-check §1 only the 255-character line actually kills the import, the
  rest never stop diffing - and all four carry a mechanical `--fix` (delete
  the BOM, delete every CR, strip the blanks, append the newline). CRLF is
  one finding per file with a fix span per CR; trailing whitespace is one per
  line, like its `source-line-too-long` neighbour. Measured over abap2UI5's
  own `src` (200 .abap files, which gate these themselves): 0 findings.

- **`stats.ruleHits`: per-rule fired counts, before suppression.** The `--json`
  stats gain a `ruleHits` map (rule id -> findings the gate produced), counted
  BEFORE the `rules` block, source directives and any baseline had their say -
  so a fully baselined corpus still shows which rules fired on it, instead of
  that number being an anecdote. Additive key; every count comes from the walk
  the gate already did.

- **Config `extends` and `maxWarnings` (+ `--max-warnings`).** A config can
  name another abap2ui5lint.jsonc/.json as its base: the extending file wins
  per key, the two `rules` blocks merge per rule id, relative paths resolve
  against the file that wrote them, chains follow and a cycle is refused
  loudly. `maxWarnings` (ui5lint's flag as a config key, plus `--max-warnings`)
  fails the run when the warning count exceeds it, whatever `failOn` says -
  the way to fail on errors only while still capping the warning debt.

- **`--format checkstyle` and `--format junit`.** The two XML shapes most CI
  systems ingest natively (Jenkins, GitLab, Azure DevOps test tabs) - thin
  renderers over the same problem walk every other formatter reads, properly
  XML-escaped. checkstyle maps our `hint` to its `info`; junit renders a
  clean file as one passing testcase, so a test tab shows the file was seen.

- **`--stdin`: lint piped source.** The property gate over standard input -
  the editor and pre-commit case - reported under `--stdin-filename <name>`
  (default `<stdin>`), which also decides the handling: a `.view.xml` /
  `.fragment.xml` name (or content starting with `<`) goes down the raw-view
  path, anything else is read as an ABAP class. Exit codes and every
  `--format` behave exactly as for a file. The render gate stays off for a
  pipe, and `--fix`, `--render` and `--screenshot` are refused rather than
  silently ignored.

- **Four existing rules gained a `--fix`.** `escaped-brace-in-backtick`
  deletes the backslashes (a backtick literal has no escape processing, so
  they say nothing); `redundant-conv-i` unwraps the CONV (the rule already
  guarantees it is the entire right-hand side of an assignment into a
  `TYPE i` target declared in this file); `lifecycle-is-initial` rewrites
  `IS NOT INITIAL` on a lifecycle call to the predicative form and
  `IS INITIAL` to `= abap_false` — on a plain `abap_bool` variable only the
  `IS INITIAL` half is rewritten, because `= abap_true` vs `<> abap_false`
  for the NOT form is a choice, not a mechanical rewrite, and that one stays
  a finding; `trailing-empty-event-arg` deletes the trailing empty
  `` ( `` ) `` row (it never arrives, so nothing observable changes), whole
  line included when the row has it to itself, comments never.

- **`--cache`: an opt-in cross-run result cache, eslint-style.** Each file's
  full result (the findings, not just pass/fail - a baselined corpus needs
  the findings again on replay) is stored keyed by its content hash, under one
  context hash over the linter version, the metadata snapshot's ui5Version and
  every resolved setting that changes a verdict (floor, distribution, allow,
  gates, rules block). A hit skips both gates for that file; any relevant
  change is a miss. `--cache-location <file>` names the store (default
  `.abap2ui5lintcache`), `"cache": true` in the config turns it on for a repo,
  and a corrupt or foreign cache file reads as empty rather than as an error.
  `--fix` needs no special handling: it rewrites the file, so the stale entry
  never matches again.

- **`checkFiles` and `screenshotFiles` accept a caller-owned `renderer`.** An
  already-open session from `openRenderer( )` (the `./render` export) is used
  as-is and never closed - the caller owns its lifecycle - so a long-lived
  consumer (mcp-server's `validate_view`) can keep one warm Chromium across
  many calls instead of paying a browser start per call. Absent the option,
  behaviour is exactly the old open/close. A passed renderer's pool size and
  theme were decided at `openRenderer` time.

- **The render gate's page pool is a dial now.** `--render-pages <n>` on the
  CLI, `"render": { "pages": n }` in the config (which also ASKS for the gate,
  the way `"render": true` does), `renderPages` on `checkFiles`. The default
  stays 4, precedence stays CLI flag > config > default, and an unknown key or
  a non-positive count inside the render object fails loudly like every other
  config mistake.

- **`checkNodes` stops rebuilding its constants per document.** The
  known-library set (a key walk over ~1000 snapshot controls) is cached per
  snapshot object, and the built-in-roots set, the framework-attribute set and
  the relative-asset regex moved to module scope. `statementAt` in the
  reconstructor binary-searches the offset-sorted statement list instead of
  scanning it backwards. No verdict changes.

- **`scrub( )` and `blankLiterals( )` share a small bounded memo.** The
  comment scrub used to be recomputed about six times over the same source per
  file (reconstructor, ABAP rules, chain layout, source readers, directives),
  and `blankLiterals`' single-entry memo thrashed whenever two source views
  interleaved - while pinning two whole source copies for the life of the
  process. Both now keep their last four inputs in a recency-refreshing Map,
  so the `ifBranchEnd`/`ifBlockEnd` loops hit deterministically. Signatures
  and outputs are unchanged.

- **`applyRules` compiles a rule's config once per run, not once per finding.**
  Every finding used to recompile its rule's `exclude` regexes and re-spread
  the path-form set; the compiled config is now memoized per (rules object,
  rule id) and the form list is built once per file. No verdict changes - the
  exclude-semantics tests now also pin that one rules object walked over many
  files still decides per file.

## 0.6.1 - 2026-08-30

- **A bound control in a FOREIGN namespace makes its children rows again.**
  The property walk declines to look into a non-`sap.` namespace - abap2UI5's
  own `z2ui5.cc` controls, raw XHTML, any in-house library - because the UI5
  metadata can say nothing about it. It handed the children `null` for both
  owner and context, and "no aggregation here" quietly became "no ROW here":

      <z2ui5:CameraSelector items="{path:'/DEVICES'}">
        <core:Item key="{KEY}" text="{TEXT}"/>

  is the ordinary bound-template form, and `relative-binding-without-context`
  reported both attributes as resolving against nothing (abap2UI5/samples app
  306). Every one of these controls extends a real one - `CameraSelector`
  extends `sap.m.ComboBox` and inherits its `items` - so this fires on any
  bound custom control, as an **error**.

  The owner handed across stays opaque in every other respect (`control:
  null`, empty `aggRows`), so nothing guesses at an aggregation, which is what
  the foreign-namespace rule is actually protecting. Any binding on the tag
  counts, not only one that looks like an aggregation: on a control the
  metadata does not carry the two are indistinguishable, and being wrong is
  asymmetric - reading a property binding as a context only makes the two
  "is there a context here" rules go quiet on that subtree, while reading a
  real aggregation binding as none invents a defect.

  A foreign tag with no binding still opens no context, and its children are
  judged exactly as before; the regression test asserts both directions.
  Measured: no change over abap2UI5/samples-controls (752 findings before and
  after), which is the corpus with no custom controls in it.

## 0.6.0 - 2026-08-30

- **`WITH DEFAULT KEY` parses, and the rules that resolve against a row see
  something again.** A table declaration is anchored on its terminating dot,
  and only `WITH EMPTY KEY` was allowed in front of it — so `DATA t TYPE
  STANDARD TABLE OF ty WITH DEFAULT KEY`, the commonest spelling in ABAP, fell
  through to the scalar branch: the model carried `''` where a row array
  belongs, and every rule resolving against a ROW went quiet on it. `SORTED`
  and `HASHED` tables were not recognized as tables at all. This outranks any
  single rule below, because it decides whether those rules see anything.

- **17 new rules, mined from what was already written down.** The frontend's
  own declarations are read in full now rather than in projections:
  `control-call-arg-count` and `control-call-arg-kind` (arity *and* argument
  kinds, from the whole method map), `frontend-action-too-new` — a global
  target resolved through a lazy require is silent below its release, and
  `member-too-new` judged what the view writes while nothing judged what the
  class sends — and `invalid-aggregation-item`, where an
  `<id>/<aggregation>/<index>` reference was judged on its head segment only.
  From `z2ui5_if_client`'s own ABAP Doc and the app guide:
  `obsolete-bind-argument` (fixable), `lifecycle-is-initial`,
  `redundant-init-display`, `private-app-attribute`,
  `escape-sequence-in-backtick`, `abap-date-formatter-mismatch`. The
  activation traps `abap-check` had filed as open follow the
  `source-line-too-long` precedent: `value-header-default-reassigned`,
  `into-corresponding-inline-decl`, `class-constructor-visibility`,
  `redundant-conv-i`. A metadata harvest (`defaultValue`, `setterMin`,
  `widensAggregation`) unblocks `validating-setter-out-of-range` and
  `absent-boolean-overrides-default` — the bound is harvested rather than the
  bare fact that a setter throws, because 23 properties throw somewhere and
  for most of them the initial 0 is legal. Measured: **11 new findings over
  637 ports, all real**. `statement-too-long` was written, measured and
  deleted: a builder chain is one statement by construction, and the corpus
  median over-limit statement was 23,000 characters across 156 ports that all
  import fine — length is not the discriminator.

- **`properties: false` no longer takes the ABAP rules with it, and
  `commercial-ui5-host` judges a runtime load.** Two consumer-facing defects
  that a configuration reported rather than a finding: switching the property
  gate off silently removed the chain family and every ABAP-side rule as well,
  and the host rule counted a demo-kit hyperlink and a `/test-resources/`
  image as commercial dependencies.

- **A chained `DATA:` declaration is read past its first name.**
  `unused-public-attribute` and `private-app-attribute` collect the names of
  one SECTION, and their block regex ended on `…|$)` under `/m` — where `$`
  matches at the end of every LINE, so the lazy body always stopped at the
  first newline. Given

      PRIVATE SECTION.
        DATA: mv_alpha TYPE string,
              mv_beta  TYPE abap_bool,
              mv_gamma TYPE i.

  only `mv_alpha` was ever collected. Both rules were silent about the rest,
  and `private-app-attribute` is the one whose entire value is that the missed
  attribute otherwise answers `ASSERTION_FAILED` with nothing naming it. The
  same chain written as three separate `DATA` statements was reported
  correctly, which is why it read as covered.

  `instanceAttributes` — the third collector, which reads the whole class
  definition — has no `$` alternative and was never affected; that asymmetry is
  what isolated it. The two section-scoped collectors now share one helper that
  terminates on end of INPUT, stops the comma split at the statement's `.`, and
  walks each name's offset instead of searching for it (`indexOf(name, …)`
  resolved a later `mv_a` to an earlier `mv_alpha`, so a finding could point at
  the wrong line).

- **The CELL binding reconstructs.** `client->_bind( val = mt_emp[ 1 ]-picture
  tab = mt_emp tab_index = 1 )` binds one ROW of an internal table
  (`{/MT_EMP/0/PICTURE}`, ABAP counting rows from 1 and the client path from
  0). `bindingOf` refused every call carrying `tab`/`tab_index` and the whole
  expression came back unresolved — which takes the **attribute** out of the
  reconstructed view, so the property gate, the render gate and every
  consumer's structural diff stopped seeing that property at all. Exactly the
  blindness the `omit_initial_paths`/`json` gap caused, on the one `_bind`
  parameter pair whose path *is* computable.

  Both spellings resolve: the table expression `tab[ n ]-comp` and the
  ASSIGNED row `<emp>-comp`, which is what a class writes when it is
  downported (abaplint lowers the component-level table expression to a
  work-area copy, and the framework's reference match then refuses the cell).
  In both, the table and the row come from `tab`/`tab_index` — the arguments
  the framework resolves the row from — and `val` contributes the component.

  The table-expression form is reconstructed only when the three parts agree — `val` reads the table `tab`
  names, and the row number is a literal equal to `tab_index`. They cannot
  disagree in a call that works (the framework matches the cell by data
  reference and refuses a `val` outside the addressed row), so a disagreement
  means the call is broken and a path derived from it would be a guess
  reported as fact. A variable row number, a re-rooted model
  (`switch_default_model`) and a custom mapper stay unresolved as before.
- **`event-arg-out-of-range` and `event-arg-unresolved` read abap2UI5's `arg`
  shorthand.** `client->_event( arg = x )` is the one-value spelling of
  `t_arg` — the framework folds it into the same `string_table`, appending it
  behind any `t_arg` rows — but both rules built their argument list from the
  `t_arg = VALUE #( )` region alone. So every wire written that way looked
  like it sent nothing: `get_event_arg( 1 )` in its handler was reported as a
  read past the end, and a bare `{COL}` carried by `arg` was not checked at
  all. Measured on abap2UI5/samples-controls the day the corpus adopted the
  shorthand: **187 errors in 125 of 637 files, every one a false positive** —
  on the rule whose entire value is that a report means the read really does
  come back empty. Both spellings now count, including a non-literal
  `arg = lv_key`, which is one argument of a value the pass cannot know.

  Reading past what an event actually sends is still reported, and an event
  that genuinely sends nothing is unaffected — asserted both ways.

- **`rules[id].exclude` works on Windows.** The pattern is a path regex and
  both spellings the README gives are written with `/`, but the file was also
  matched in the forms `path.resolve` and `path.relative` return — which on
  Windows carry `\`. So `"^src/00/98/"` matched none of the three forms and the
  config silently waived **nothing**: the run that looked stricter was the
  broken one, the same failure mode as [#35], now on the other axis. Every form
  is matched with forward slashes as well.

  Found by the `windows-latest` leg added in [#67], and asserted on every
  platform: the suite now spells a `\`-separated path by hand, so the
  regression is reproducible on Linux rather than visible on one leg only.

- **`data/properties.json` no longer depends on readdir order.** The walk that
  builds the snapshot took `readdirSync` order as given, and that is a property
  of the *filesystem*: ext4 hands back `Dialog.js` before `delegate/`, NTFS
  sorts case-insensitively and hands back `delegate/` first. So Windows
  generated the same 973 controls with the same values in another sequence and
  the drift gate called the snapshot stale — on a tree byte-identical to the
  green ubuntu one. The walk sorts now, in the code-unit order the committed
  file already has, so no regeneration and no 473 KB of churn.

- **The drift gate says what drifted.** "Stale" is enough when you just edited
  the generator and useless on a machine you cannot reach — it is what left the
  cause above unknown for seven red runs. It now names the controls or enums
  added, lost or changed, and, when both sides carry the same keys with the same
  values, says that only their *order* differs. That is what identified the
  walk-order cause on the first Windows run after it shipped.

- **Three rules read the configuration instead of answering the same way
  everywhere.** `sapui5-only-control` fired only under `--distribution
  openui5`, so a default run said nothing at all about a SmartTable — and the
  repository that never thought about the distribution is exactly the one the
  surprise is waiting for. `distribution` is unset by default now and the rule
  has three answers: `openui5` is the error it always was, `sapui5` reports
  nothing, and unset is a hint naming the key to write (advisory under the
  default `failOn: warning`, so nobody's build turns red for it). The context
  line says `distribution unset` rather than claiming one nobody configured.
  `frozen-view-builder` drops from error to **warning** and leads with
  DEPRECATED: nothing about such a view gets checked, but that is a fact about
  the gate rather than about the app, which compiles and renders today — what
  is actually wrong is that `z2ui5_cl_xml_view` is retired into the frozen
  `src/99`. And one new rule, `literal-view-slot` (hint, fixable): a slot
  written as a literal travels to the browser as an object key, so a typo or a
  rename dispatches to no view, silently, while the `cs_view-` constant cannot
  fail that way because the compiler resolves the name. `--fix` substitutes
  the constant.

- **Three escapes that stopped one character short.** The markdown cell
  escaped `|` but not the backslash in front of it, so a message containing an
  escaped pipe opened a column of its own in a PR comment; a control name went
  into a `RegExp` with only its dots escaped; and the compiled-theme cache was
  `/tmp/abap2ui5-theme-css`, one path shared by every account on the machine —
  per user and `0700` now. Found with CodeQL's `security-extended`, which the
  pack `ci.yml` runs by default does not include.

- **`elementBoundSlots` can be imported from a browser build.** It decides
  `boundElement`, which suppresses the "this path has no context" findings for
  a `cs_event-bind_element` wire — but it was exported only from
  `lib/index.mjs`, and that module loads the renderer (`http`, `os`, `module`)
  at import time, which esbuild cannot resolve for `platform: browser`. A
  consumer assembling the pipeline itself was therefore *stricter* than the
  CLI, reporting `relative-binding-without-context` on a path the linter
  accepts — measured on a fixture, not assumed. It lives in
  `lib/abap-source.mjs` now and is re-exported from `./abap-rules`; a test
  asserts that neither path reaches the renderer.

- **`./icons` is a subpath export, and the typings say what the runtime
  takes.** `checkIcons` sat in a module the exports map does not name, and
  `exports` blocks a deep import — so a consumer that cannot hand over a
  snapshot path (a browser host has no filesystem) had icon rules on its ABAP
  path and none on its XML path: the same file judged differently by the
  editor and by CI, which is the divergence that gate exists to close. The
  typings had drifted the same way, in the direction that hurts — an option
  the runtime reads and `types.d.ts` omits cannot be passed from TypeScript
  without a cast, so a consumer silently does not pass it and the rules behind
  it never fire. They are declared now, measured against the runtime rather
  than guessed.

[#35]: https://github.com/abap2UI5/linter/issues/35
[#67]: https://github.com/abap2UI5/linter/pull/67

## 0.5.1 - 2026-08-27

- **`backToPage` joins the id-argument mirror.** abap2UI5 gave it the `pageId`
  kind ([#2670]) after measuring that an unprefixed page id is a **silent
  no-op**, so `check-upstream` re-derived the list and `CONTROL_METHOD_ID_ARG`
  was one entry short — turning a consumer's `check:mirrors` red on correct
  new code, which is the failure mode that gate exists to make loud.

  Worth keeping apart from `to`, and the comment now says so: `backToPage`
  **does** normalise a Control (`NavContainer.js:1065`, the same guard `to`
  has), so the kind is not there to rescue a Control. It is there because the
  id is matched against `_pageStack`, whose every entry was pushed as
  `page.getId()`, so `_findClosestPreviousPageInfo` compares with `===`
  (`NavContainer.js:1203`) and an unprefixed literal matches nothing, logs,
  and returns without navigating.

  Patch rather than minor: measured on samples-controls before shipping —
  **0** findings added, 60 advisory unchanged, so no consumer's verdict moves.

## 0.5.0 - 2026-08-27

- **The `pageId` argument kind, so the mirror stops calling `to` stale.**
  abap2UI5 moved `CONTROL_METHODS.to` from the `controlId` kind to a new
  `pageId` kind, because `sap.f.FlexibleColumnLayout.to` and
  `sap.m.SplitContainer.to` probe their columns with
  `aPages[i].getId() == pageId` — a comparison a Control can never win, so
  every probe missed and the trailing `else` navigated the last column.

  `check-upstream` derived the id-argument list from the `controlId` /
  `anchor` / `controlIdOrNull` kinds only, so the new kind read as *`to` is
  gone upstream* and failed the consumer's `check:mirrors`. But `pageId`
  still resolves a control id — `resolveControl( )` first, `.getId( )` after
  — so what an app writes on the ABAP side is unchanged and still has to
  exist in the view. The kind records a fact about the **container**, not
  about the argument this list checks, so `to` belongs in
  `CONTROL_METHOD_ID_ARG` exactly as before and the derivation now admits
  `pageId`. Without this, abap2UI5 cannot merge the fix that introduced the
  kind: its mirror gate is red until a linter that knows about it ships.

- **`date-type-without-source` reads the QUOTED key spelling.** A binding-info
  may be written `{ 'type': 'sap.ui.model.type.Date' }` as legitimately as with
  bare keys, and samples-controls apps 017/018 write all eight of their date
  bindings that way. The matcher required a bare `type:`, so it stopped at the
  first test and never judged them — blind, not wrong.

  The fix has to move **both** halves together, which is the whole point: the
  source test required a bare `source:` too, so teaching the rule the quoted
  `'type'` alone would have turned those eight correct bindings into findings,
  because their `'source'` is quoted as well. Value quotes may now be single or
  double for the same reason. Corpus after the change: 0 findings, total
  unchanged at 747 — the eight are now read and correctly cleared by their own
  source pattern, rather than skipped because the rule could not see them.

- **`control-state-lost-on-rebuild` (hint) — the inverse of
  `settable-property-via-action`, and exactly its blind spot.** That rule
  fires when a `CONTROL_BY_ID` `set…( )` names a **bindable property** and
  says *bind it instead*; it is deliberately silent for the three shapes where
  that answer does not exist — an **association** (`setNextStep`,
  `setSelectedSection`, `setActivePage`, `setCurrentStep`), a
  **function-typed property** (`sap.m.MessagePopover.asyncURLHandler`), and a
  method that is **no member at all** (`setBadgeMinValue`: `sap.m.Button`
  declares `badgeStyle` as its only badge property and keeps the bounds in the
  private fields `Button.init` resets to 1/9999).

  Those three are live control state, and abap2UI5 does not patch a view.
  `view_display( )` hands new XML to the VIEW_SLOTS action, whose `displayMain`
  destroys the MAIN slot — POPUP and POPOVER with it — and builds a fresh tree
  with `XMLView.create`; every control in it is a NEW object carrying what the
  XML declares and nothing else. A bound property survives that because the
  binding re-applies. This state does not. So a class that sets it from an
  event handler and never re-issues it from the display path loses it on the
  next rebuild — a restored draft, a called app handing control back, any later
  `view_display( )` — while the ABAP field describing it survives as class
  state, and the app then claims a state it does not show.

  Statement order in ABAP is irrelevant to this, which is why the rule reads
  METHODS rather than lines: `View1._processAfterRendering` awaits the whole
  T_SYSTEM phase (the displays) before it runs T_CUSTOM (`follow_up_action`),
  so a follow-up always lands *after* the rebuild of its own roundtrip — and is
  gone at the next one.

  Three conditions keep it quiet, each measured on the 637-file corpus before
  it shipped:

  - **The value has to be non-literal.** A constant carries no class state, so
    there is nothing for the rebuilt view to contradict — app 101's
    `setCurrentStep( 'ProductInfoStep' )` is a one-shot corrective jump and
    app 263's `setSelectedSection( '' )` a reset to null, and re-issuing
    either on every rebuild would BE the defect. Without this the rule reported
    both.
  - **Being on the display path is transitive.** App 534 ends `view_display( )`
    on `path_apply( )` and keeps the setters there, so the enclosing method is
    followed a few levels up; the same walk `missing-view-display-on-navigated`
    already uses. A wire is silent too when any method on that path issues the
    same **id + setter** — app 249's remedy, where `view_display( )` re-sends
    both badge bounds from the accepted values it kept.
  - **A control the snapshot cannot resolve falls back to a GLOBAL answer**
    ("is this a bindable property on *any* control?"), never to a guess — so a
    runtime id (`( step )` inside app 534's loop) is still judged, and a
    companion or custom-namespace control is not.

  Measured, pre-fix (`samples-controls` at `823e6dc`): **10 findings**, and it
  names every one of the four defects that repo fixed by hand this week, each
  at its own line — 249 `setBadgeMinValue`/`setBadgeMaxValue`, 534
  `setNextStep` in `path_apply( )`, 535 and 560 `setNextStep` on both wizard
  branch points. On the branch tip the 249 and 534 sites are silent and
  **7 remain**, all real residuals of the same class: 012's two Carousels
  (`first_item` survives, the rebuilt Carousels are back at page 0), 535/560's
  four `setNextStep` wires (the fix moved the branch *earlier*, it did not make
  it survive — `billing_validated` is bound and survives, so the rebuilt
  BillingStep shows a Next button with no branch at all) and 588's
  `setSelectedSection`. A **hint** for the same reason its sibling is one: the
  wire is not broken, it is incomplete, and only the app knows whether the
  state still matters once the screen has been rebuilt.

  Out of scope on purpose: `binding_call` filters and sorters and the
  `NavContainer.to( )` / `goToStep( )` family lose their state to the same
  rebuild, but they are not `set…( )` calls and their transient half
  (`focus`, `open`, `close`) has nothing to restore — reporting them would put
  the rule's precision where its evidence is not.

### Added

- **`picker-value-without-format`** — a date/time picker (`sap.m.DatePicker`,
  `DateTimePicker`, `TimePicker`, `DateRangeSelection`, `TimePickerSliders`, …)
  that binds `value` with neither a binding **type** nor a `valueFormat`. The
  control then formats the string it writes BACK through the two-way binding
  from the browser LOCALE, and `client->_bind( )`'s write-back is a bare ABAP
  assignment, so that string lands in the field. Measured on OpenUI5 (en-US,
  seed `"2018-07-09T09:00:00"`): a `DateTimePicker` still READS the ISO string
  but writes back `"Jul 12, 2018, 2:30:00 PM"`; a `DatePicker` does not read it
  at all and writes back `"7/12/18"`. In de-DE the field returns as
  `"04.03.2025, 10:15:00"`, which `new Date( )` parses month-first — an
  appointment picked for 4 March is drawn on 3 April, silently.

  The picker family is derived from the metadata (a control declaring both
  `value` and `valueFormat`), so a subclass is covered without a name list. A
  **warning**, and deliberately narrow: a typed binding is exempt (the type
  owns the pattern), a declared `valueFormat` is exempt, and the class must
  itself be an AUTHOR of the field — a field only the picker ever writes is
  self-consistent whatever the locale does, and one the class writes as
  digit-free text (`N/A`) is not a date. That last gate needs a new view of
  the class: `prepareAbap` now also returns `rootWrites`, what the ABAP writes
  into each root attribute, which the seeded `model` cannot stand in for.

  On the samples-controls corpus it reports 16 bindings across ports 547, 548,
  549, 555 and 609 at the pre-fix revision and **zero** once those declare an
  ISO `valueFormat`; the four untyped, format-less pickers that remain (ports
  101, 533, 535, 560, bound to `N/A`/never-written fields) are silent, as are
  all 20 typed bindings and the 18 pickers that bind no `value` at all.

- **`relative-binding-without-context` reads every shape a property binding
  takes, and `cs_event-bind_element` is scoped to the ONE slot it names.**
  `samples-controls` app 592 shipped **42 dead address bindings across 21
  sections** past a green gate. The shape was `text="{STREET} {HOUSENUMBER}"`
  — a COMPOSITE binding at the view root, no element binding anywhere, over
  root fields the class declares correctly — and the rule was silent, because
  `relativePath( )` is anchored `^{NAME}$`. So were the complex form
  (`{ path: 'PRICE', type: … }`, which only the AGGREGATION branch had ever
  matched) and the expression form (`{= ${STATUS} ? … }`). All four resolve a
  slashless path against a context that does not exist and render blank.

  A fourth hole sat between two rules: a relative name the model root does not
  have was "left to `unknown-binding-path`", whose relative arm needs a `ctx`
  that cannot exist here by construction. It is reported now, under a stricter
  gate — the verdict never depended on the NAME (a slashless path with no
  context resolves against nothing whatever it says), only the confidence that
  there is no context does.

  Widening the rule meant teaching it the contexts it could not see first, and
  the 637-file corpus named two — untaught, the widened rule reported **70**
  relative bindings across 11 correct ports:

  - **`binding="{/SUPPLIERS/0}"` IS a context.** Not a control property but a
    ManagedObject special setting handed to `bindObject( )` — the DECLARATIVE
    form of the `cs_event-bind_element` wire, and the form the corpus writes
    far more often. The context it opens is deliberately opaque: a row is set
    here, and the gate does not claim to know its fields.
  - **A per-row template aggregation is not only `template`.**
    `rowActionTemplate` and `rowSettingsTemplate` (and `creationTemplate`) are
    cloned per row by the same mechanism and take their context from the
    parent's own rows binding in a sibling aggregation this walk never
    descends into.

  And `cs_event-bind_element` was computed **per CLASS** from the source text,
  so one popup wire disarmed `relative-aggregation-without-context` for every
  document of that class — the main slot included, which was never
  element-bound. The wire's `view` parameter names the slot it binds (default
  `cs_view-main`; the constant NAMES are not their values — `cs_view-nested`
  is `NEST`), and a document knows the slot it lands in from its own display
  call. A wire whose slot is not a literal still suppresses everywhere: a
  wrong second guess is worse than silence.

  **0 findings added and 0 removed** across the 637-file `samples-controls`
  corpus, `view-gates` still 622 ports / 0 failing — and proven to see what it
  is for: the pre-fix app 592 reports its four distinct dead bindings, where
  v0.4.1 reports none of them.

- **`enum-field-unset-on-insert` reads the two construction sites it was blind
  to, and the aggregation it could not resolve.** A corpus sweep over
  `abap2UI5/samples-controls` found **ten** rows of this exact class by hand,
  across seven ports, that the rule reported none of. Four things were wrong,
  and each one alone was enough to hide a defect:

  - Only `INSERT`/`APPEND` of an inline `VALUE #( … )` was judged. The
    **dominant** seeding form in the corpus is `t = VALUE #( ( … ) ( … ) )` in
    `model_init` — including a table nested inside a row (`groups = VALUE #(
    ( elements = VALUE #( … ) ) )`) — and it was never scanned. A row assembled
    in a **work area** (`DATA(x) = VALUE ty_s( … ). … INSERT x INTO TABLE t.`)
    was out of scope by construction; two ports use exactly that.
  - A table only entered the field map when its aggregation binding was an
    **absolute** `/PATH`. Every nested aggregation (`{path: 'T_APPOINTMENTS'}`,
    `{path: 'GROUPS'}`) was dropped, so `INSERT … INTO TABLE
    <row>-t_appointments` resolved to a key that did not exist.
  - The fields under one bound aggregation were **pooled**, not keyed per
    aggregation. A PlanningCalendar binds `rows`, `specialDates` and a nested
    `appointments` at once, and pooling handed `specialDates` an `ariaHasPopup`
    from two levels down — a false positive the moment the seeds were read.
  - `sap.ui.core.aria.HasPopup` was **missing from the snapshot entirely**, and
    with it fifteen more enums, so `ariaHasPopup` had no type any rule could
    judge. That gap alone hid six of the ten findings.

  With the four fixed the rule reports all ten (and every one of the eleven
  seed sites individually, checked by removing each repair on its own), and
  still reports **zero** on the corpus with them fixed.

- **The metadata generator reads DOTTED enum names.** `parseLibraryEnums`
  matched `thisLib.<Name> = {` only, while a library groups part of its enums
  under a sub-namespace (`thisLib.aria.HasPopup = { … }`,
  `thisLib.dnd.DropPosition`, `thisLib.cards.SemanticRole`). UI5 registers those
  through `DataType.registerEnum` exactly like the flat ones and
  `validateProperty` is every bit as strict about them. The snapshot goes from
  **219 to 235 enums**; nothing was removed and no control entry changed.

- **Four false-positive guards, each a real port that reported clean before.**
  A component set once *before* the rows of a `VALUE` table is ABAP's per-table
  default and every row carries it (app 407). A comprehension row
  (`FOR row IN t_all … ( row )`) copies a whole structure and has no field list
  to read (app 505). A field the class fills **afterwards** — `LOOP … r->state
  = …`, or `t[ i ]-type = …` — is not missing, which is how a dozen ports move
  an original's frontend formatter server-side. And a **mixed-case** binding
  path is not an ABAP component name at all: `type="{Text}"` is the demo kit's
  own quirk, ported verbatim, and it resolves to nothing so UI5 keeps the
  default.


## 0.4.1 - 2026-08-25

- **`relative-aggregation-without-context` no longer fires on an element-bound
  slot.** A class that issues `cs_event-bind_element` sets a binding **context
  on a whole view slot at runtime**, so every relative path under it resolves
  against a row the document never names — which is the entire point of that
  idiom and invisible to a static walk over the document. `abap2UI5/samples`
  app 470 is the sample that *teaches* it: a popup element-bound to the pressed
  product row, whose component list binds `{T_ITEM}` relatively and correctly.
  0.4.0 called it broken. Which slot was bound is a second question, and a
  wrong second guess is worse than silence, so any `cs_event-bind_element` in
  the class silences the rule.

  Found the way it should be: the corpus bump workflow ran the new linter over
  `samples` before opening its PR, so the false positive failed the bump
  instead of landing on main.

## 0.4.0 - 2026-08-25

- **Four rules from re-reading a whole corpus against its originals.** Every
  one is a defect `abap2UI5/samples-controls` was carrying where no gate could
  see it, found by reading the 173 machine-generated ports against the archived
  demo-kit samples they came from.

  - `filter-groups-not-arrays` — a compound `binding_call` `filter` payload
    written as an array of **objects**. `buildFilterGroups` keeps only
    `Array.isArray(g) && g.length`, so the whole list empties and the binding is
    **cleared**, not filtered. Nothing logs it.
  - `event-arg-js-callback` — a JS callback in a `t_arg`. UI5's
    `ExpressionParser` has no `function` keyword and reads `{` as an object
    literal, so the **entire** handler fails to parse: not one bad argument, but
    every argument of that event, and the event never reaches the backend.
  - `enum-field-unset-on-insert` — a row built by `INSERT`/`APPEND VALUE #( … )`
    without a field the view binds to an **enum** property. A JS original omits
    the key and UI5 falls back to the default; ABAP has no absent field, so it
    ships as `""`, `validateProperty` throws inside a binding update, and
    `ManagedObjectBindingSupport` re-throws — the view dies. It fired once on
    637 files and that one hit was real, in a port eleven readers had passed.
  - `relative-aggregation-without-context` — a **root-level** aggregation bound
    with a relative path. `Model.resolve` returns `undefined`, `bindList` never
    resolves, and the aggregation renders empty with no error. It fell between
    `hardcoded-binding-path` (only matches paths starting with `/`) and
    `relative-binding-without-context` (deliberately skips aggregations).

- **Two version checks were looking at the wrong thing.** `member-too-new` now
  falls back to the **declaring class's** `@since` when a member carries none of
  its own — a member cannot predate the class that declares it, and
  `cards.BaseHeader` is @1.86 while its `press` has no own tag, so `press` was
  silently treated as ancient on a 1.71 floor. And an attribute whose value is a
  `COND #( )` / `SWITCH #( )` is recorded in `node.unresolvedAttrs` rather than
  invented, which made it invisible to every version rule; those attributes are
  now version-judged by name, which is all a `@since` check needs.

- **One rule was built and dropped rather than shipped.** A
  `bound-aggregation-over-size-limit` (a bound aggregation seeded past the
  JSONModel's 100-entry cap) worked exactly as specified and produced **101
  findings on 637 files, about one of them worth having** — almost all the
  123-row shared product mock, in ports whose *original* also caps at 100 and
  which are therefore faithful. Separating those needs knowledge of the
  original's own limit, which nothing in the source, the view or the sidecar
  records. The reasoning is written up in abap2UI5's backlog rather than lost.

- **`relative-asset-url`** — a document-relative asset URL in a view, which an
  abap2UI5 app has no root to resolve against. Merged after 0.3.0 was cut and
  therefore unpublished until now.

## 0.3.0 - 2026-08-23

- **The companion-control mirrors are a knowledge file now, and gated.** The
  render harness has to KNOW a control class before it can create a view that
  names one, so it booted metadata-only mirrors of the two bundled abap2UI5
  companion controls a view can name declaratively — written inline in
  `lib/render.mjs`, and the one mirror `check-upstream` did not compare. It
  rotted exactly the way the others did before they were gated: abap2UI5 added
  `TokenKeyCell` / `TokenTextCells` to `MultiInputExt` (the suggestion-row half
  of `MultiInput.addValidator`) and every view using them failed view
  **CREATION** here — which is worse than a property finding, because a
  downstream deviation can carry a property finding and cannot carry a dead
  document. The mirrors move to `lib/cc-controls.mjs`, the harness script is
  **generated** from that one source, and `check-upstream` compares each
  control's property names against `app/webapp/cc/<Name>.js` — in both
  directions, plus the case where the control is gone upstream and the mirror
  has no source any more.

- **`lib/released-api.mjs` follows upstream's interface move.** abap2UI5 put
  every type on the object that USES it — `ty_s_get`, `ty_s_event_control` and
  `cs_device` onto `z2ui5_if_client`, the three HTTP-config types onto
  `z2ui5_if_ui5_exit` — and retired the shared `z2ui5_if_types` into `src/99`
  together with `z2ui5_if_exit`, the exit interface's superseded name. The
  mirror still said the old thing, in both damaging directions at once:
  `z2ui5_if_ui5_exit` was reported as not released (correct code, flagged), and
  the two retired interfaces passed as released (an app naming them told
  nothing). They ship, so naming one compiles — which is exactly why it has to
  be reported, with the object the types moved to. Measured on
  `abap2UI5/samples-controls` app 252, which named `z2ui5_if_types=>cs_device`:
  the transpiled backend answered HTTP 500 because the retired interface's
  constants are not materialised there, and the corpus found it in an e2e
  sweep. The rule reports it statically now. The corpus is otherwise unchanged
  by the fix: 622 ports, 0 failing, before and after.

- **`scripts/check-upstream.mjs` is published.** The three hand-maintained
  mirrors in `lib/` — `formatters.mjs`, `frontend-actions.mjs`,
  `released-api.mjs` — are compared against abap2UI5 weekly *here*, which is the
  wrong end of that contract: the pull request that renames a formatter or
  splits an action module is in the other repository, green, and nothing tells
  it. Nothing was broken by that yet only because the drift always surfaced
  within the week; the mirror check had already been broken once by an upstream
  refactor it could not see coming. Shipping the script lets abap2UI5 run the
  same comparison against its own working tree, on the change that moves the
  source — `--local`, the mode it already had. No second implementation, and
  nothing about the script's behaviour changes for this repository.

  Consumers can call it as
  `node node_modules/@abap2ui5/linter/scripts/check-upstream.mjs --local <dir>`;
  it exits 0 in sync, 1 on drift and 2 when the sources cannot be read, so a
  caller can treat unreachable sources as a skip rather than a failure.

## 0.2.2 - 2026-08-18

- **The render-runtime peer range forbade the pairing both READMEs prescribe.**
  `peerDependencies` still said `^0.1.0` while the workspace had been released
  as 0.2.1 three times — and an out-of-range **optional** peer is not a quiet
  `npm ls` note, it is an `ERESOLVE` refusal, so
  `npm i @abap2ui5/linter@0.2.1 @abap2ui5/render-runtime@0.2.1` failed outright
  and the stale 0.1 line was the only one npm would accept. It now reads
  `^0.1.0 || ^0.2.0`: both published lines carry the same `@openui5` pins
  (1.151.0, the version `data/properties.json` was generated from), so both
  genuinely run the render gate, and every consumer keeps installing — narrowing
  to the newest line alone would have broken the three repos sitting on 0.1.1
  for no compatibility reason. `npm test` now gates the range against the
  workspace's own version, since `npm version --workspaces` moves versions and
  no dependency range, which is exactly how this rotted unnoticed.

- **`./rule-docs` is a public export.** The paragraph behind a rule id — what
  the defect is and what the fix looks like, the text the
  [rules page](https://abap2ui5.github.io/linter/) is generated from — was
  reachable only by a reader with a browser. A consumer that hands findings to
  someone who has none (mcp-server's `validate_view`, talking to an agent) can now
  read `RULE_DOCS` through the exports map instead of citing a URL.

- **Preview data, so a list stops photographing empty.** The model behind a
  screenshot is derived from what the class seeds *literally* — that is all a
  static reconstruction can know — so a table filled by a `SELECT` renders as
  *No data*, which is most real apps. A `<class>.mock.json` next to the source
  is now used as preview data, by convention and without a flag, and
  `--screenshot-model <file.json>` says it explicitly. It is **merged over**
  the derived model rather than replacing it: the derived one knows every field
  of every declared structure, which is what makes the remaining bindings
  resolve, so a two-line mock file can fill one table without restating the
  class's whole model. A mock file that does not parse is reported next to the
  picture it did not fill — silently going back to an empty table is the one
  failure nobody would investigate.

- **`--screenshot-size` takes a list.** `--screenshot-size 390x844,1280x900`
  renders both in ONE browser session and writes them side by side, viewport in
  the file name. The launch and the UI5 boot cost more than every render put
  together, so a device matrix is barely more expensive than a single picture —
  and responsive layout is precisely what nobody has in their head.

- **The Action can photograph what it checked.** `screenshots: build/screenshots`
  (with `screenshot-size` and `screenshot-theme` beside it) renders every
  checked view into a directory for the workflow to upload as an artifact or
  post on the pull request — the review artefact CI could not produce before,
  because seeing an abap2UI5 view needed a system. It runs whether the check
  passed or failed, since the run that failed is the one where a reviewer most
  wants to look at the view, and a view that cannot be photographed is a
  warning rather than a second reason to fail the job.

- **`--screenshot`: see the view, without a system.** An abap2UI5 view exists
  at runtime and nowhere else, so looking at one has meant activating the class
  on a system and launching the app. The render gate has been loading these
  views in a real browser all along — it just threw each one away the moment it
  knew the view survived creation. Now it can keep it:

      abap2ui5lint zcl_my_app.clas.abap --screenshot app.png

  The view is reconstructed from the builder calls, seeded with the model
  derived from the class's own `TYPES`/`DATA`, rendered against the local
  OpenUI5 runtime and written as a PNG — the same reconstruction the gate
  clears, in the theme (`--screenshot-theme`) and viewport (`--screenshot-size`,
  e.g. `390x844`) you name. It is a mode: nothing else runs, and stdout carries
  the written paths and nothing else, so an editor or a workflow can read them
  straight. Render errors do not suppress the picture — a view with one broken
  binding still comes up, and the half that rendered is the part worth seeing.

  Two things had to be true for a picture to be worth taking. The themes ship
  as `.less` in the `@openui5` sources and never as the `library.css` a browser
  asks for, so unstyled UI5 was all the gate had ever rendered; a screenshot
  session compiles the theme the way the UI5 build does (`less-openui5`, now in
  the render runtime), on demand and cached per runtime version and theme. And
  a `sap.m.Page` lays its content out absolutely against the height of its
  container, so in the gate's container — which never needed one — the picture
  came back as a header over an empty area, with the whole view present in the
  DOM and every check passing. Both are fixed where they belong, in the
  harness, which now also mirrors the body abap2UI5 itself serves
  (`sapUiBody sapUiSizeCompact`) so the content density in the picture is the
  content density on the system.

  The gate is untouched by all of it: it asks for no stylesheet, compiles
  nothing, and `less-openui5` is deliberately outside `RENDER_DEPS` so a
  missing theme compiler can never stop a check from running. `screenshotFiles`
  is the library form, returning buffers rather than writing files.

## 0.2.1 - 2026-08-16

The theme of this release is **the lifecycle rules seeing the code that is
there**. 0.2.0 was about findings that were not true; these three are about
code the rules could not read at all — a handle with another name, a branch
that does not exist, and an expression mistaken for a statement.

- **`COND`'s `ELSE` is not the `IF`'s `ELSE`.** `ifBranchEnd` scanned for the
  WORD `ELSE` to find where a lifecycle branch stops, and

      status = COND #( WHEN i MOD 2 = 0 THEN `open` ELSE `closed` ).

  puts one at IF-depth 0, so the branch ended there — four statements before
  the `view_display( )` it actually contains, which was then reported as a
  branch that never re-displays. Found on a real documentation page, not by
  reading. A false positive on idiomatic modern ABAP is the worst kind: it
  costs more than a suppression, it pushes people away from `COND` to satisfy
  a rule about something else. The scanner tracks parenthesis depth now, so
  inside an unclosed `(` nothing is a statement keyword. Two tests, both
  directions — the second (a `COND` must not HIDE a branch that genuinely
  never displays) is the one that matters, because a fix that blinds the
  scanner passes the first alone.

- **The lifecycle rules find a client handle that is not called `client`.**
  `missing-on-navigated-branch`, `missing-view-display-on-navigated` and
  `separate-lifecycle-ifs` all matched the receiver literally as `client->`.
  A class that names the handle differently was not judged leniently, it was
  **invisible**: `abap2UI5/samples-stack`'s app 319 calls it `m_client`, has no
  `check_on_navigated( )` branch, and no rule said a word. `mo_client` and
  `me->client` are in the corpora too. The handle is matched by shape now, and
  three assertions pin it.

- **New rule `missing-on-navigated-branch` (`warning`).** The complement of
  `missing-view-display-on-navigated`, which has always judged a
  `check_on_navigated( )` branch that never re-displays. The far more common
  shape in the wild has **no branch at all**, and nothing could see it.

  `check_on_init( )` means "this app INSTANCE never ran", not "the app starts"
  — abap2UI5 flips `mv_check_initialized` in `db_save( )` after the very first
  roundtrip. It is therefore false on three roundtrips that put the app back on
  screen: a called app leaving through `nav_app_leave( )`, one of the built-in
  `z2ui5_cl_pop_*` value helps returning (those run over `nav_app_call` too),
  and a bookmarked draft being restored. All three raise `check_on_navigated( )`
  alone; with no branch for it `main( )` does nothing, the response carries no
  display, and the model is pushed into a MAIN slot still holding the other
  app's view. The screen stays wrong with **no error anywhere** — which is why
  an app written this way works perfectly until the day something navigates
  into it, and why the defect is usually reported as "it broke when I put it
  behind a navigation" long after the app was written.

  Judged on the dispatcher, never on the absence of the word. Every lifecycle
  `IF … ENDIF` construct is cut out of `main( )` and what remains has to reach
  no display: an ungated `view_display( )` after the chain covers every
  roundtrip and is not reported (`samples`'s `z2ui5_cl_smp_app_025` is exactly
  that shape, and a text search called it broken), and so does the
  `client->nav_app_leave( )` a popup helper ends on (abap2UI5's own
  `z2ui5_cl_pop_data`). A class that displays nothing at all is a helper and
  belongs to `view-never-displayed`.

  **This rule adds findings to every corpus** — the first rule here that does
  on this scale, and deliberately: `samples` 85, `samples-controls` 425,
  `samples-stack` 27, `app-template` 0, one per class and none of them a
  duplicate. The 36 classes that a plain text search for `check_on_navigated`
  would have added on top are exactly the exemptions above. It ships as a
  `warning` rather than an error because the defect is **latent**: the app is
  not broken today, it breaks on the first hop into it, and for an app that is
  never navigated into that day may never come. Consumers absorb it at their
  pin bump — `npx abap2ui5lint --update-baseline` for the two baselined
  corpora, `ADVISORY_BUDGET` in samples-controls' `view-gates.mjs` — or fix the
  corpus, which is a two-line change per class. The downstream job is red until
  one of the two happens, which is what that job is for.

  The linter's own canonical fixtures (`good.clas.abap`, `viewbuilder.clas.abap`)
  did not have the branch either, and now do.

## 0.2.0 - 2026-08-16

The theme of this release is **findings that were not true**. Six defects, all
of the same shape: a rule reading the ABSENCE of something it could not see as
evidence that the code is wrong. Together they account for **31 of the 32
findings `abap2UI5/samples` had to keep in a baseline** — after the bump that
file is down to one deliberate row — and eight more in `samples-controls` and
`samples-stack`, where whole rules and whole folders had been switched off to
silence them. No finding anywhere in any corpus is added by them.

One rule is added, and it is the mirror image of the theme — a file the linter
was not judging at all, and did not say so.

### New: `frozen-view-builder`

An app written on `z2ui5_cl_xml_view` was not merely unchecked, it was
**invisible**. Files are collected by the builder factory they call, the frozen
builder is not one, and so a complete app on the retired API ended a run with:

    abap2ui5lint: no checkable app classes under src

and exit 0. Which reads like approval, and was the strongest possible false
green: not one control, property, binding or render had been looked at.

The old builder still compiles and still renders — it moved into the frozen
`src/99` rather than being deleted — so nothing else raises an eyebrow either.
And it is what nearly every blog post, forum answer and tutorial about
abap2UI5 shows, which makes it what a language model reproduces when asked to
write an abap2UI5 app. The most likely wrong answer was the one nothing here
could see.

Such a class is now collected and reported, at the factory call, as an `error`
— the severity is about what was *not* judged, and an unjudged view is worse
than any single finding. And **only** that one finding: the other ABAP rules
model the current dialect, and running them over `page( )`/`button( )` would
trade a silent miss for confident noise.

Measured before shipping, as every rule here is: `abap2UI5/samples` 0,
`samples-controls` 0, `samples-stack` 0, `app-template` 0. The only corpus it
lights up is the framework itself — 17 popup classes in `src/99/02`, which is
correct, since that package IS the frozen legacy and will never be migrated.

> **If you check a repository that keeps a legacy app on purpose**, say so once
> instead of arguing with it:
> `"rules": { "frozen-view-builder": { "exclude": ["src/99/"] } }`
> — or `"warning"` to keep it visible without failing.
> The abap2UI5 framework repository needs exactly this when it bumps to 0.2.0.

- **Four more ways an ABAP structure declaration hid its shape.** Every one of
  them ended in the same place — a correct binding reported as a path the model
  does not have, with nothing to do about it but a disable directive. Together
  they account for **16 findings across `abap2UI5/samples`, all of them false;
  nothing else in any corpus changes.**

  - *The same name nested at several levels.* `END OF ms_data` is a PREFIX of
    `END OF ms_data2`, so the outer structure ended at the inner one's close
    and kept only the fields written after it. Sample 138 nests seven deep on
    purpose; the depth limit on the mock model (5) cut it short as well.
  - *`INCLUDE TYPE`.* The period-terminated `DATA BEGIN OF x. INCLUDE TYPE y.
    DATA END OF x.` form was not read at all — a different statement, not a
    spelling variant, and the only one that can carry an include. The included
    fields land flat, as components of the including structure.
  - *A type owned by another class.* `DATA s TYPE zcl_other=>ty_s_result.` was
    not merely typed as unknown, it was dropped: the type matcher accepted no
    `=>`, so the declaration did not match and the variable never existed. Now
    it is registered and takes the "shape not knowable here" branch, where
    paths below it are accepted rather than guessed at.
  - *A model declared by the view.* `<template:repeat var="L0">` creates the
    model `L0>` for its subtree. Enumerating models from the ABAP source cannot
    see it, so every templated view reported its own aliases as models nothing
    has.

  A structure whose shape IS known still catches a typo through it — the
  fixture asserts both halves.

- **A `rules.*.exclude` meant different things depending on how the run was
  started** ([#35](https://github.com/abap2UI5/linter/issues/35)). The pattern
  was tested against whatever string the file was collected under, and that is
  absolute or relative depending on the invocation — a discovered config joins
  `paths` onto its absolute dirname, while `abap2ui5lint src` and
  `--config abap2ui5lint.jsonc` both leave it relative.

  So the same config on the same tree waived different things, and it was the
  run that *looked* stricter that was broken: in `abap2UI5/samples-stack`,
  whose config excludes the Smart Controls package with abaplint's leading
  slash (`["/src/02/"]`), `abap2ui5lint` reported nothing while
  `abap2ui5lint src` reported 25 findings the repository had waived on purpose
  — with nothing in the output connecting them to the exclusion that should
  have caught them. The mirror case is equally silent: `["^src/00/98/"]`,
  written the way the report prints the path, matched only the relative form.

  Both spellings now work from any invocation. The test asserts each pattern
  against an absolute, a relative and a dot-prefixed path — and that neither
  stops excluding only what it names.

- **An ABAP keyword inside a string literal counted as structure.** A
  MessageStrip whose text reads *"…share the state with someone else. Enter a
  quantity…"* ended its enclosing `IF` branch at that `else`, four statements
  before the real `ENDIF` — so the `view_display( )` after it stopped counting
  and a correct view was reported as never displayed. `scrub( )` keeps literal
  contents on purpose (the value resolver reads them); the rules that look for
  STRUCTURE now read a view with literal contents blanked and offsets
  preserved. Any English sentence long enough contains one of these words, so
  this was a coin flip on the wording of a message.

- **Three rules judged code they could not see.** Each read the ABSENCE of
  something as a defect, where the truth was that this pass cannot resolve it.
  Eight more false findings across `abap2UI5/samples`, and no finding anywhere
  else changes.

  - `missing-view-display-on-navigated` read only the branch text, so the
    normal shape - `ELSEIF client->check_on_navigated( ). on_navigation( ).` -
    was reported as never handing a view back, and the fix it proposed would
    have displayed the view twice. A call to a method of the same class is now
    followed a few levels deep. It still reports a branch that displays
    nowhere; the test asserts both halves, with the helper named `paint( )` so
    the method NAME cannot be what satisfies it.
  - `missing-accessibility` read a button whose caption is
    `COND #( … )` / `SWITCH #( … )` / `|{ count }|` as having no text at all.
    An unresolvable value is dropped rather than invented (a made-up value
    would be judged as if it had been written), but the fact that the
    attribute WAS written is real, and the reconstruction now records it for
    the rules that ask only that.

- **A structure declared inside another one was dropped, and every path
  through it reported.** ABAP nests `BEGIN OF` freely:

  ```abap
  BEGIN OF ty_s_row,
    id TYPE string,
    BEGIN OF s_details,
      create_date TYPE d,
    END OF s_details,
  END OF ty_s_row.
  ```

  `s_details` names no `TYPE`, so the field matcher could not see it and the
  whole subtree vanished from the derived model — `{S_DETAILS/CREATE_DATE}`
  then read as *"the rows have no such field"* on correct code, with no way to
  act on it beyond a disable directive. Nested blocks are now lifted into
  structures of their own, at any depth, filed under a name qualified with
  their parent so two structures can each carry an `s_details`. Two false
  findings disappear from `abap2UI5/samples`; **nothing else in any corpus
  changes.**

- **A namespace prefix with a dot in it read as undeclared.** `xmlns:viz.data`
  and `xmlns:viz.feeds` are what the `sap.viz` controls are written with, and
  an XML prefix is an NCName, where a dot is perfectly legal. The declaration
  matcher used `\w`, so it saw no declaration and then reported every use as
  `undeclared-namespace` — four errors on one correct class.

- **An aggregation under a control the snapshot does not have was blamed on
  the nearest one it does.** The metadata covers OpenUI5; a SAPUI5-only
  control (`sap.ui.vbm`, `sap.ui.comp`, `sap.suite.*`) is outside it, and its
  children kept the last known ancestor as their owner. So `vos` inside
  `vbm:AnalyticMap` came out as *"sap.m.Page has no aggregation vos"* — a
  finding pointing at a control that is not the one in question, which nobody
  can act on. `abap2UI5/samples-stack` had excluded a whole package to silence
  the shape. Eighteen such findings across the sample corpora; **no finding
  anywhere else changes.**

  The mirror image was the worse half and invisible: an aggregation whose name
  happened to exist on that distant ancestor was silently *excused*. Both are
  guesses, and this rule's promise is that a chain leaving the snapshot is not
  guessed about — now the owner goes opaque and nothing below it is judged.

- **The rule reference showed code the builder cannot run.** Eleven of the 49
  examples on the rules page and in the README called `view->leaf( … )`,
  `)->open( … )` or `->_generic( name = … )` — the role names
  `lib/builders.mjs` uses internally, which were the verbs of a builder that is
  gone. The current one has `ele`, `tag`, `a`, `end`. Every example is now
  written in it, and a gate derives the allowed spellings from the builder
  definition itself, so a future rename takes the documentation with it rather
  than leaving it behind.

- **Every rule now has to fire in the test suite.** 83 of the 84 did;
  `escaped-brace-in-backtick` had no test of any kind, and nothing in the
  repository was in a position to say so — a rule that stops firing keeps a
  green suite, ships, and reports nothing until somebody notices by hand. The
  suite records the rule ids the checks actually produce and asserts the
  registry against them, so a new rule cannot land without a source that
  triggers it. `escaped-brace-in-backtick` got the four cases it was missing,
  including both correct spellings it must stay silent on.

- **`event-without-handler` reads `WHEN OTHERS`.** A dispatcher that ends in

  ```abap
  WHEN OTHERS.
    client->message_box_display( type = client->get_event( ) ... )
  ```

  handles every event there is, including the ones no `WHEN` names — and the
  rule read only the literals, so all five message types raised in
  `abap2UI5/samples` app 382 were reported dead. That is the expensive kind of
  finding: the reader has to prove the tool wrong before ignoring it, and the
  next real one is read the same way.

  Conservative on purpose in one direction: the CASE body is matched to the
  first `ENDCASE`, so a nested CASE hides the catch-all and the events keep
  being reported. Missing a catch-all costs a hint; inventing one would hide a
  genuinely dead event.

- **`abap2ui5lint --init`** writes a commented `abap2ui5lint.jsonc` to start
  from. The documented route was three steps — read the README, copy the
  block, fix the `$schema` path — and one of them was silently wrong: the
  README's `$schema` pointed at `main`, so an editor validated the file
  against rules the pinned CLI does not have, accepting what the run then
  refused. `--init` resolves it against the installed copy, and refuses to
  overwrite a file that is already there.

- **The README opens with the thing you came for.** `## Install` used to sit
  on line 165, behind ninety lines of rule catalogue; the run that needs no
  install at all now comes first, with the sample output it produces. The
  catalogue is unchanged, just no longer in front of the door. It also names
  [app-template](https://github.com/abap2UI5/app-template) — the repository
  that already has all of this wired up, and the answer for anyone starting a
  new project, which this README did not mention at all.

## 0.1.1 - 2026-08-15

- **The advertised `npx @abap2ui5/linter src` lints again.** The render gate
  is on by default and its ~118 MB runtime is deliberately *not* installed by
  default, so the first command the README gives a new user did nothing at
  all: exit 2, no findings, a refusal naming the package to install. That was
  the state of 0.1.0 on npm.

  A render gate that nobody **asked** for now steps aside for the property
  gate and says so on stderr (`--json` on stdout stays parseable). Asking for
  it keeps the hard refusal, because a gate that silently does not run is how
  a green CI stops meaning anything — and asking is now writable from both
  sides: the new `--render` flag, or `"render": true` in `abap2ui5lint.jsonc`.
  `--no-render` is unchanged and silent.

- **`event-without-handler` reads two more handler shapes.** It knew
  ``check_on_event( `X` )``, ``get_event( ) = `X` `` and ``WHEN `X`.``, and
  called everything else no handler at all — so two shapes that are all over
  the corpora reported an event that IS handled:

  - ``WHEN `A` OR `B`.`` — only the first literal of the alternatives list
    was read, so the second name was reported dead (samples-stack app 319);
  - ``IF client->get( )-event = `X`.`` — the spelled-out form of
    ``get_event( ) = `X` `` matched nothing (samples-stack app 487).

  A false hint is the expensive kind: the reader has to prove the tool wrong
  before ignoring it, and the next real finding is read the same way.

## 0.1.0 - 2026-08-15

First public release — of both packages, from one tag:

| Package | What it is |
| --- | --- |
| `@abap2ui5/linter` | the CLI, the library and the GitHub Action (~240 kB, no dependencies) |
| `@abap2ui5/render-runtime` | the UI5 runtime the render gate serves (`@openui5/*` + playwright) |

Everything below is what changed while preparing that release. Nothing was
published before it, so none of it can break an installed consumer — which is
exactly why these were worth doing now rather than later.

- **New rule `chain-house-layout`, and the first opt-in rule.** It judges a
  builder chain against one canonical form — one call per line *including
  attributes*, four spaces per level of the tree, the closing call in the
  column of the element it closes — and carries fixes, so `--fix` reformats.

  Its two neighbours judge a chain against itself and deliberately do not name
  a step, because demanding one lit up the corpus. That is still the right
  doctrine; what changed is the corpus. abap2UI5, abap2UI5/samples and
  abap2UI5/samples-controls were unified onto this layout, where the rule now
  reports nothing across all 575 builder classes — and on their previous state
  it reports 149 of 150 samples classes and 77 of 417 ports. Those 77 are what
  motivated it: their whole chain sat one level too deep, which
  `chain-indentation` cannot see, because a uniformly wrong rhythm is a rhythm.

  **It is off unless asked for** — `"rules": { "chain-house-layout": "warning" }`.
  A house style shipped as everyone's default is what `lib/chain-layout.mjs`
  argues against, and a whole-chain fix would defer any other rule's fix
  inside the same chain to a second `--fix` pass. The mechanism is general:
  `OPT_IN` in `lib/findings.mjs`, honoured before the rule is even emitted.

- **`./fix` is an export**, so a generator can format what it emits with the
  same code `--fix` runs rather than reimplementing the layout downstream.

- **The UI5 runtime moved into its own package.** It used to be declared as
  `optionalDependencies` of the linter, which does not mean what the name
  suggests: **npm installs optional dependencies by default**. So the
  advertised `npx @abap2ui5/linter src` — *"no install, one run"* — pulled 15
  packages and ~123 MB before it linted anything, and `--omit=optional`, the
  documented way out, is not a flag `npx` accepts. The runtime is now
  `@abap2ui5/render-runtime`, declared as an **optional peer**, which is the
  one kind npm leaves alone. A default install is 1 package.

  Adding the render gate is one command: `npm i -D @abap2ui5/render-runtime`.
  Without it every property-gate rule still runs, and asking for a render
  names that one package instead of listing twelve.

- **The render gate resolves through the runtime package.** `@openui5/*` and
  `playwright` used to be looked up relative to the linter itself, which finds
  them only because a flat npm tree hoists them to the top. Under pnpm and
  other nested layouts it would have called a complete install missing. Both
  lookups now go through `@abap2ui5/render-runtime` first and fall back to the
  hoisted tree.

- **One binary: `abap2ui5lint`.** `abap2ui5-linter` is gone as a command name.
  Two names for one tool means two things to document and two to keep forever;
  the surviving spelling is the one that matches the config file
  (`abap2ui5lint.jsonc`). Adding an alias later breaks nobody — removing one
  would have. The tool still calls itself `abap2ui5-linter` in reports and in
  the SARIF `tool.driver.name`: that is the product's name, not the command's.

- **The Action can skip the render gate.** `render: false` skips the runtime
  and the Chromium download and passes `--no-render`, which turns a
  property-only job from a ~123 MB install into a small one. It stays **on** by
  default, because switching a gate off silently would make findings disappear
  from a pipeline that still reports green.

- **`keywords` added** so the package is findable on npm at all.
