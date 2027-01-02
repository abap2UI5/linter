# Changelog

## Unreleased

- **`--fix` keeps what stands around a finding.** `separate-lifecycle-ifs`
  deleted a comment between the two blocks it folds; it now stays above the
  `ELSEIF`. `chain-house-layout` pushed the arguments of a call written
  mid-line to column 0; they now go one step inside the call, and a chain
  whose parentheses do not close is reported without a fix.
- `handler-without-event` sees that `CLIENT` is handed to another object in
  upper case too, where it reported the handler as dead.
- New rule `argument-type-not-compatible` (error, fixable): a number, date,
  NUMC, `c` field or text symbol passed to a `string` or `clike` parameter of
  the view builder or `client` - the class does not activate. `--fix` writes
  `|{ x }|`. The `with-abaplint` preset turns it off: abaplint's
  `check_syntax` reports the same lines. samples-controls: no finding.
- New rule `enum-field-invalid-value` (error): a literal the class writes into
  a field the view binds to an enum-typed property, and which is no value of
  that enum - `type = 'E'` in a message row, a typo, a colour name. A bound
  value goes to the setter as it is, which throws, and the view does not
  render. Silent where the class reads the field and may map it first.
  samples-controls: no finding.
- New rule `setting-without-enabling-property` (hint): a setting UI5 reads
  only while another property is on, which is off - `suggestionItems` without
  `showSuggestion`, `growingThreshold` without `growing`, `demandPopin`
  without `minScreenWidth`. samples-controls: two findings (app 283, demo
  005).
- **`event-without-enabling-property`** knows 25 more events (`press` of an
  ObjectStatus without `active`, `expand` of a Panel without `expandable`) and
  `press` of a row that a click selects. It no longer reports a MultiInput's
  `suggest`, an ActionListItem's `press` or a FacetFilterList's
  `selectionChange`.
- `invalid-property-value` also reports the literals one property alone
  refuses, taking the whole view down: a `minScreenWidth` without a unit, a
  blank after the comma in `sticky` / `hiddenInPopin`, and a date written as
  text into `dateValue` or `startDate`. Found by setting 13,000 literals in
  UI5 1.154 and comparing the verdicts. samples-controls: no finding.
- **Fewer false `unknown-binding-path` and `non-table-bound-to-aggregation`**:
  declarations are read from their tokens, not from a list of spellings. A
  structure with an `INCLUDE TYPE` in its chain, `RENAMING WITH SUFFIX`, a
  component `LIKE` another, a constant behind `LENGTH` or `VALUE`, a pragma
  or `TYPE ty_s-field` lost those fields, and every binding to one was "no
  such field". A method's local no longer replaces the attribute of the same
  name, and an attribute of the superclass or behind an `ALIASES` is unknown,
  not a string. samples-controls: unchanged.
- **`unescaped-text-in-attribute`** no longer reports a number behind a
  component, a loop row, an inline declaration or `lines( )`.
- New rule `nest-view-target` (error): a `nest_view_display( )` whose anchor
  is not there or cannot take the view - an `id` no view declares,
  `addContent` on a `VBox` (its aggregation is `items`), `addItem` on a
  `List`. The frontend logs it and discards the nested view.
  samples-controls: no finding.
- New rule `event-arg-invalid-expression` (error): an event argument UI5
  cannot evaluate - `?.`, `??`, `==`, `$source.getValue()`, `$source>/value`
  without its `${ }`, `Math.…`. The event never reaches the app, and only the
  browser console says so; `$event>sId` is a comparison and arrives as
  false. `--fix` repairs the `$source`, `$parameters` and `$event` forms.
  samples-controls: no finding.
- **`event-arg-unresolved` says what happens.** A bare `{COL}` does not arrive
  empty, it loses the event. A real object (`{ID: ${ID}}`) is no longer
  reported, and `{= … }` is fixed by taking the wrapper off.
- **`undeclared-namespace` reads the prefix of an attribute too.**
  `core:require` without an `xmlns:core` is refused by the browser as a whole.
- **`malformed-xml` judges the characters between the tags**: an attribute
  without a value, a `--` in a comment, an open quote, a late `<?xml`, text
  outside the root. A processing instruction holding a `<`, an entity the
  DOCTYPE declares and a hyphenated tag name are no longer reported.
- New rule `unknown-filter-operator` (warning): a filter in a binding info
  whose operator `sap.ui.model.FilterOperator` does not have - `CP`, `=`,
  `eq` - or that names none. UI5 logs a line and lets every row through.
  `--fix` corrects the letter case. samples-controls: no finding.
- New rule `ignored-binding-option` (warning): a key of a binding info UI5
  never reads - `formatOptions` or `constraints` without a `type`, `max` for
  `maximum`, `desc` in a sorter, `value` for `value1` in a filter, `filter`
  for `filters`. Run in UI5 1.154. `--fix` corrects the letter case.
  samples-controls: four findings (apps 507 and 613, `ascending: false`).
- `invalid-property-value` judges the types with a grammar of their own: a
  Grid's `defaultSpan = S12 M6 L4` or `L4, M6, S12` takes the whole view
  down - the sizes go in the order XL L M S, one blank between them - and
  only the render gate said so. Also GridIndent, BoxesPerRowConfig, the lines
  of a CSS grid (`1/3` for `1 / 3`), `areaShrinkRatio` and the column counts
  of a ColumnLayout. Order, commas and blanks are fixable.
  `invalid-css-value` takes `gap` / `gridGap`. samples-controls: no finding.
- `unknown-sorter-or-filter-path` judges `sortProperty` and `filterProperty`
  of a `sap.ui.table.Column`. Run in UI5 1.154: sorting by a field the rows
  do not have changes nothing, filtering leaves no row, nothing is logged.
  Not judged where the table wires `sort` / `filter`. samples-controls: no
  finding.
- **An element's name and namespace are read like any other value.**
  `ele( n = `SimpleForm` ns = c_form )` was read as an element without a
  namespace and reported as sap.m.SimpleForm, a control that does not exist;
  `tag( c_text )` was missing from the view. Constants, locals, templates,
  concatenations and helper parameters resolve now, and where one does not,
  nothing is judged against the element above it and the render is skipped.
- New rule `unreachable-lifecycle-branch` (warning): a `check_on_init( )`
  or `check_on_nav_back( )` branch behind `check_on_navigated( )`. Both imply
  it, so the branch never runs and its setup is silently missing.
  samples-controls: no finding.
- **`nest-view-without-destroy` no longer claims that nested views stack**:
  the frontend destroys the previous one itself. It now reports only a
  container that shows one page at a time and already holds one, where the
  nested view never appears. Its fix, which removed the anchor's own content,
  is gone.
- New rule `session-state-lost` (warning): a `CLASS-DATA` attribute filled on
  init or by one event and read by another event, or an `ENQUEUE_*` lock one
  roundtrip takes and a later event releases. Every roundtrip of a stateless
  app is a session of its own and the draft keeps the app instance only, so
  the value and the lock are gone. A buffer filled where it is read, a class
  that calls `set_session_stateful( )` and one that inherits are not
  reported. samples-controls: no finding.
- New rule `one-way-binding-on-input` (warning): an input control whose value
  is bound in a form UI5 never writes back - an expression (`selected =
  {= ${/STATUS} === 'X' }`), text around a binding (`EUR {/PRICE}`), a
  `formatter`. The value shows, the user changes it, the ABAP attribute keeps
  the old one. Which forms those are was asked of UI5 1.154 itself; a `parts`
  list without a formatter is two-way and not reported. Nor is a control
  switched off by a literal, one with an event to the backend, or one whose
  other value property is bound plainly, or an expression that writes a
  binding for XML templating. samples-controls: no finding.
- New rule `unknown-sorter-or-filter-path` (warning): the `sorter` or
  `filters` of an aggregation's binding info names a field the row type does
  not declare - `sorter: { path: 'Name' }` over rows whose field is `NAME`.
  `unknown-binding-path` judges the binding's own path and the template's
  fields, and stopped there. Run in UI5 1.154: the list stays in model order,
  no group header appears, and a filter lets no row through whatever its
  operator; nothing is logged. Nested `filters` are read too; only a row the
  class declares is judged. samples-controls: two findings (apps 106 and
  107 sort on `Name`, the rows have `TYPE` only).
- New rule `misspelt-spacing-class` (warning): a `class` token that is no UI5
  margin or padding class but one of them up to a typo or letter case -
  `sapUiSmalMargin`, `sapUiContentPading`, `sapuitinymargin` - or named the
  way they are and not there (`sapUiSmallMarginLeft`). The control renders
  without the spacing and nothing is logged; `undefined-css-class` did not
  report it, because UI5's class families are known by prefix and the token
  starts with `sapUi`. The spacing utilities are a closed set, harvested from
  the OpenUI5 stylesheets (58 classes, `lib/css-classes.mjs`); a test repeats
  the harvest. samples-controls names them some 2,400 times: one finding,
  app 085's `sapUiTinyMarginStart`, which no UI5 source contains.
- `invalid-aggregation-child` judges ten more controls. The harvest flagged
  every class that overrides `addAggregation( )` as widening its
  aggregations, and such an owner was not judged - but ten of the sixteen
  overrides in OpenUI5 only do their bookkeeping and pass the call on, so
  UI5 refuses a wrong child there like anywhere else: `sap.m.Select`,
  `sap.ui.table.Table` (with `TreeTable`, `AnalyticalTable`), `Popover`,
  `TabContainer`, `TabStrip`, `ViewSettingsDialog`, `ViewSettingsFilterItem`,
  `UploadSet`, `XMLComposite`, `WebComponent`. A `sap.m.Column` in a
  `sap.ui.table.Table` and a `StandardListItem` in a `Select` were reported
  by the render gate alone. The flag stays for an override that decides
  (`ObjectPageSubSection`, `HeaderContainer`, `SplitContainer`, the semantic
  controls). Held against the runtime on 142 generated views; `data/
  properties.json` changes in that flag only.
- New rule `non-table-bound-to-aggregation` (error): `items =
  client->_bind( name )` with `name TYPE string`, or an aggregation bound to
  the structure rather than the table in it. The view loads and nothing is
  logged; the list is empty - for a string UI5 makes one empty child per
  character, for a structure one per field. The mirror of
  `collection-bound-to-property`, judged on the declaration: a field declared
  with a built-in type, or a structure whose every field is one. A structure
  with a table in it, a type the sources do not show, a `json = abap_true`
  bind and a named model are not judged. `DATA … TYPE RANGE OF` is read as a
  table on the way (it was "no DATA declaration").
- A declaration that borrows its type is read: `DATA ms_row LIKE LINE OF
  mt_rows`, `TYPE LINE OF ty_rows`, `LIKE ms_screen-title`, `LIKE
  [STANDARD|SORTED|HASHED] TABLE OF ms_row`. Each was a bound variable "with
  no DATA declaration", mocked as a string - so a work area declared the
  ordinary way had every field bound to an Input reported as
  `unknown-binding-path` on code that is right, and a table declared `LIKE
  TABLE OF` had no rows a template could be judged against. The lender is
  followed now; a field the borrowed type does not have is reported, and a
  lender the source does not show leaves a declared variable of unknown
  shape, with no path below it judged.
- A binding UI5 cannot parse is reported without a browser. The property
  gate now follows UI5's own binding parser (`lib/binding-syntax.mjs`:
  `BindingParser.complexParser`, `ExpressionParser`, `JSTokenizer.parseJS`),
  syntax only. `invalid-expression-binding` counted braces and parentheses;
  it now reports every expression the parser rejects, with its reason — an
  operator without an operand (`{= ${/N} === }`), a `?` without its `:`,
  `==` for `===`, a string that is never closed. The new
  `invalid-binding-syntax` (error) reports a `{` that is never closed
  (`Use { to open`) and a binding-info object that is none
  (`{path: '/A', type: }`). Each of these made the view fail to load, and
  only the render gate said so. A value the reconstructor read in part is
  not judged. Held against the real UI5 modules on 445,000 generated values
  without a disagreement; on samples-controls (690 views that load) it
  judged about 6,000 values with a brace and reported nothing.
- `unknown-control` tells a wrong namespace from a typo. A name another
  library spells exactly (`tag( \`ObjectPageLayout\` )` without `ns`, a
  `form:Title` inside a SimpleForm) said "typo?" with nothing to offer, since
  the nearest name was looked for in the same library only. The finding now
  names the control it is and the prefix the view declares for its library,
  or says that none is declared (`elsewhere`, `prefix`); several libraries
  are listed. Such a name is no longer also fixed as a case slip of a name
  here: `form:Title` was rewritten to the form's `title` aggregation.
- `unescaped-text-in-attribute` no longer reports a numeric, date or time
  system field (`|Row { sy-tabix }|`, `v = sy-index`), nor a braceless value
  written with a format option (`|{ sy-datum DATE = ISO }|`,
  `|{ mv_count WIDTH = 5 }|`). `sy-uname` and the message variables stay data.
- **A chain that ends in `stringify( )` is a document in every class.** In a
  class that holds builder handles,
  `client->popup_display( z2ui5_cl_ui5_view_builder=>factory( )->…->stringify( ) )`,
  `DATA(xml) = z2ui5_cl_ui5_view_builder=>factory( )->…->stringify( )` and
  `client->view_display( page->tag( … )->stringify( ) )` reconstructed no
  document: the popup was not checked at all, and a typo in it passed a green
  run. Such a class can report findings now that it did not before.
- **`ns = c_ns` is the namespace the constant holds.** `ele( )` and `tag( )`
  read `ns` as a literal only, so a view root written with a constant was an
  unknown `sap.m.View` (two errors on a view that runs). A prefix that does
  not resolve leaves the element unjudged, as an unresolved name does.
- **A brace in a literal inside a string template does not end the embedded
  expression**: `|{ `{` }/MV_TEXT{ `}` }|` is the binding `{/MV_TEXT}`.
- **`--fix` leaves a file that is not UTF-8 alone** and names it on stderr. It
  used to write a Latin-1 class back with every umlaut replaced by U+FFFD.

- **`z2ui5.cc.ExcelBridge` and `z2ui5.cc.NativeBridgeScan` are reported as
  removed after 1.153.0.** abap2UI5 removes both with its next release
  (abap2UI5/abap2UI5#3201); `obsolete-custom-control` already reported them, as
  kept for existing apps, and now says that a later release fails to load the
  view. The replacement is unchanged: `z2ui5_cci.cc.ExcelBridge` and
  `z2ui5_cci.cc.NativeBridgeScan` of abap2UI5-addons/custom-controls.
- **`z2ui5_cl_ui5_test` is no longer a released object.** abap2UI5 removes the
  test harness with its next release (abap2UI5/abap2UI5#3185); its successor is
  `z2ui5_cl_frontend_sim` of abap2UI5/headless-frontend. `non-released-api`
  gives no verdict on it - its prefix would read as the internal core engine -
  and leaves it to `removed-api`, which reports it once the deprecations of
  abap2UI5/docs that date the removal are vendored (`npm run
  sync-deprecations`). The manifest copy and the mirrors follow.
- **`message-box-removed-parameter` no longer reports `icon`.** The parameter
  of `message_box_display( )` is back since abap2UI5 1.151.0, so a call naming
  it compiled and failed the run as an error. It is reported only when
  `abap2ui5` configures a release that lacked it (1.144.1 to 1.150.0). A
  configured release older than 1.144.1 still has all the other parameters,
  and the rule is silent there.
- **`trailing-empty-event-arg` judges the last row, not the last literal.**
  `t_arg = VALUE #( ( `A` ) ( `` ) ( lv_id ) )` was reported although the empty
  row stands between filled ones, and `--fix` deleted it, which moved `lv_id`
  into the slot in front of it; the same with `arg =` behind the rows. An empty
  row behind a variable, which was missed, is reported.
- **`event-without-handler` stands down for a dispatcher that does not spell
  the event out.** `WHEN cs_ev-go.`, `IF client->get_event( ) = c_go.` and a
  `CP` pattern were read as no handler, so the event they handle was called
  dead; only `check_on_event( c_go )` was known. The guard `IF
  client->get_event( ) <> `GO`. RETURN. ENDIF.` counts as the handler of GO.
- Compare app manifests and reconstructed UI5 controls with explicit JSON requirements using `--contract`. Ten opt-in checks cover trigger wiring, output bindings and review hints.

- Guard namespace and duplicate attribute fixes in apps with several roots
  or standalone calls. Wrap long ABAP lines at statement and row boundaries
  when every part fits.
- Add ten opt-in checks for generated apps, grouped agent output,
  a finding budget and machine-readable rule explanations.
- Add `--fix-safe` and `--fix --verify`. Both check staged edits before
  writing and use the optional `@abaplint/core` parser for changed ABAP.
  The paired evaluation runner compares saved submissions on copies.

## 0.14.0 - 2026-12-20

### Read before upgrading

- **A minor, not a patch: severities were raised, and 0.13.3 was never
  published.** The obsolete-* rules (`obsolete-model-update`,
  `obsolete-binder`, `obsolete-frontend-event`, `obsolete-bind-argument`)
  report a name abap2UI5 has removed as an **error** on the configured
  release (or with `abap2ui5` unset), and `enum-value-too-new` reports a
  value below its `@since` on a property whose setter throws as an error - a
  run that passed under `failOn: error` with such a call now fails.
  Policy (`docs/agents/release.md`): a severity is raised only in a minor.
  Measured with the downstream workflow on main 6a4d97b (2026-12-20): 0
  errors in abap2UI5, samples, samples-stack, samples-controls, app-template
  and the seven abap2UI5-addons it checks. An installation that stays on an
  older framework release keeps the warning by configuring `abap2ui5`, or
  overrides the rule in `rules`. The 0.13.3 section below was prepared but
  never released; its changes ship with 0.14.0. A consumer on `^0.13.x`
  has to move its range to `^0.14.0` (npm's caret does not cross a 0.x
  minor).

### Added

- **`z2ui5.cc.ExcelBridge` and `z2ui5.cc.NativeBridgeScan` are obsolete.**
  abap2UI5 marked both `// OBSOLETE:` (abap2UI5/abap2UI5#3205): they moved to
  abap2UI5-addons/custom-controls as `z2ui5_cci.cc.ExcelBridge` and
  `z2ui5_cci.cc.NativeBridgeScan`, same properties and events. They still ship
  in the core, so `obsolete-custom-control` reports a view naming one as the
  "kept only so existing apps keep running" kind, with no `removedAfter`. The
  frozen builder never had a helper for either, so an `obsolete` block's
  `helper` is optional now and `OBSOLETE_CC_HELPERS` maps only the ones that
  have one. `check-upstream` against abap2UI5 main is in sync again (its
  `check_gates` had been red on this drift).

- **`sap.m.ObjectStatus.state` and `sap.m.ListItemBase.highlight` are judged
  as the enums their setters accept.** Both are declared `type: "string"`,
  and their setters throw on any value outside ValueState or IndicationColor
  (ObjectStatus) and MessageType or IndicationColor (ListItemBase) - `""`
  included, which is what an unfilled ABAP field sends - so the whole view
  fails to load, and no rule saw it. The metadata generator now records, for
  a `string` property whose hand-written setter throws unless a negated
  `DataType.getType( … ).isValid( <its parameter> )` holds, the types it
  names (`setterEnums`, a new field; nothing existing changes shape), and
  `invalid-property-value`, `enum-value-too-new`, `enum-field-unset-on-insert`,
  `enum-bound-to-initial-field`, `enum-bound-to-conditional-field`,
  `enum-cond-without-else` and `enum-binding-no-fallback` read the union
  (`enumTypesOf( )`, `lib/ui5-meta.mjs`). `enum-value-too-new` reports such a
  value as an ERROR (per finding): below the value's `@since` the setter
  throws rather than keeping the default. `sap.ui.table.RowSettings.highlight`
  validates in `validateProperty`, not in its setter, and is not read.
  Measured on samples-controls: +26 errors, all `enum-value-too-new` for
  `state="Indication06"`…`"Indication20"` in apps 042 and 132 - real on the
  1.71 floor (the corpus documents them as POST-1.71 deviations); +13
  `enum-binding-no-fallback` hints on `state`, the rule's existing "rows the
  class does not show" case (tables filled through the class's own methods,
  nested rows, a cart restored from storage) - correct ports whose rows do
  set the field, the hint's known limit. abap2UI5 unchanged.

- **A published JSON schema of the `--format json` report** - the one open
  item of the 1.0 criteria. `data/report.schema.json` (draft-07, like the
  config schema; the `./report-schema` export) describes the whole document:
  the totals, `stats` with `abap2ui5`, `emptyApps` and `interfaceOnly`, every
  field a result can carry, the finding (the fields common to every rule
  required, a rule's own fields admitted), the `unresolved` block of
  `--fail-on-unresolved` and the `baseline` block - each optional field with
  the option it appears under. Generated by `scripts/generate-report-schema.mjs`
  (in `npm run generate` and its `--check`) from one hand-written module,
  `scripts/report-schema.source.mjs`, and checked against `formatJson( )`'s
  own output: a field the report writes and the schema does not describe, or
  the other way round, fails the generator. The suite validates the CLI's
  real reports against it - the fixtures, a baselined `--fail-on-unresolved`
  run, an empty run, a samples-controls checkout where one is beside the
  repository - with a validator for exactly the keywords the schema uses
  (`scripts/validate-report.mjs`; still no dependency), and the downstream
  workflow validates each app corpus's report. Additive fields in the
  document: `$schema` (the versioned URL of that schema, so an editor or a
  validator finds it), and per result `appWithoutView`, `interfaceOnly` and
  `inheritedView`, which the run summary counted and the document did not say
  of which source.
- **Inherited views**: an app by inheritance that builds no view itself is
  judged against the view an ancestor builds for it - the base-app design,
  where the base's `render( )` builds on `me->` attributes and hands a handle
  to hooks the concrete app redefines. Introduced into a downstream
  repository on an in-house app framework, the linter left 42 of 57 app
  classes "building no view here". The reconstructor replays the class the
  runtime executes (`lib/inherited-view.mjs`): the subclass's own methods,
  the ancestors' where it does not redefine them, `super->m( )` as the next
  implementation above; attributes, seeds and the start path over the whole
  family. Only when decidable - the chain in the run up to the app class, a
  complete replay; an ABSTRACT hook nobody implements or a superclass outside
  the repository leaves the class as it was. Findings in the inherited code
  stay on the ancestor (reported once there, not once per subclass); the
  subclass gets what it contributes - its hooks, the ABAP-side rules with the
  ids and bound fields of its view - and the render gate renders its view
  with its model. The result says whose (`inheritedView`), `--print-view`
  names the ancestor, and the `--cache` key carries the ancestors' text.
  samples-controls and abap2UI5 snapshots unchanged (no app by inheritance
  there); a synthetic family of 400 samples-controls apps with empty
  subclasses: 400 subclasses gain a document, no new finding.
- **Every unread note has a place, and a run can fail on them**
  (`--fail-on-unresolved`, config `failOnUnresolved`). A value or a call the
  reconstructor could not read (`unresolved value expression dropped: …`,
  `unresolved template expression: …`, `unparsed …`) is missing from the
  view every rule judged, and said so only under `--verbose`, without a
  position, absent from SARIF, and nothing could fail on it - the strongest
  false green left. `prepareAbap( )` and each check result now carry
  `unread: [{ line, column, text }]` beside the unchanged `notes` strings
  (1-based, `text` the note; typed as `UnreadNote`): `--verbose` prints them as `file:line:col  note  …`,
  `--format json` per result, SARIF as `toolExecutionNotifications` (level
  `note`, with a physical location) in `invocations[0]`, so they are no
  alerts. The opt-in flag fails the run, with one line on stderr naming the
  sources, values and classes, when a source was read in part or an APP
  class opened a builder and produced no view (`result.emptyView`,
  `stats.emptyApps`) - not a helper class that builds into a handle it hands
  out, not an app whose view comes from another class; not under
  `--advisory` / `--fail-on never`. The json document says why under the
  flag (`unresolved`). The summary's `read in part` line and its empty-view
  count point at the flag. Measured: abap2UI5 35 positions in 9 sources
  (30 distinct places - a helper replayed per call notes each call) and one
  empty app class; samples-controls 145 in 28 sources (100 distinct), no
  empty view. Findings and documents unchanged on both
  (scripts/corpus-snapshot.mjs byte-identical).
- **A run's own abap2UI5 manifest** - `--abap2ui5-manifest <file>`, the
  config key `abap2ui5Manifest` (relative to the config) and the library /
  `./check` option `abap2ui5Manifest` (the parsed object, so a browser
  bundle needs no file system). The closed sets the wire, formatter,
  companion-control and released-API rules judge against - frontend
  actions, CONTROL_GLOBAL targets, cs_event values, formatters, CSS
  properties, the CONTROL_BY_ID denylist and method kinds, filter operators,
  shortcut tables, URL helper actions and policies, message box types, view
  slots, the released package and the companion controls with their
  properties and events - are then read from that file instead of the
  bundled data/abap2ui5-manifest.json, for that run only. Why: abap2UI5's
  own main went red twice because the framework added a name before a
  linter release knew it (the frontend action `SET_CONTENT_DENSITY`,
  abap2UI5#3175, which took a preview list and a manifest sync here and left
  the framework merged red in between; the FileUploader event
  `typeMissmatch`). The mirrors were module constants, read per import; the
  sets are now resolved per run (`lib/closed-sets.mjs`) and handed to every
  rule and reader as `sets`, with the bundled mirrors as the default. The
  manifest REPLACES the bundled sets - it describes the release the app runs
  on, so a name a newer framework dropped is unknown too; how a removed name
  is described stays with lib/deprecations.mjs, and `removed-api` (a
  `cs_event-<name>` constant) and `unknown-frontend-action` (a literal) never
  judge the same token. What a manifest cannot carry stays the mirror's: the
  release a CONTROL_GLOBAL method needs, a companion control property's type
  (a name only the manifest has is untyped), an obsolete control's
  replacement; the DEV preview is not added. A manifest of another schema,
  missing a set or with a companion control name that is no identifier fails
  the run, naming the file. The `--cache` key carries the manifest's content
  hash, the context line names it, worker threads and the render harness
  (`openRenderer({ ccControls })`) get it too. `unknown-message-box-type`
  findings carry the run's types as `allowed`. `./check` exports
  `closedSetsOf( )` for a consumer that runs `checkNodes( )` /
  `checkAbapRules( )` itself (their new `sets` option). `loadConfig( )`
  resolves the key against the config file, and `applyConfig( )` hands it
  over as `abap2ui5ManifestFile` - a consumer that lays the config over its
  options (mcp-server, the VS Code extension) keeps the bundled sets until it
  reads that file and passes the object. The manifest's shape moved
  from scripts/check-upstream.mjs to `lib/abap2ui5-manifest.mjs`, which both
  read. Tests: test/review/run-manifest.mjs.
- **`dialog-without-initial-focus`** (hint, data, opt-in): a `sap.m.Dialog`,
  `Popover` or `ResponsivePopover` without `initialFocus` whose first
  focusable control is a field that opens the on-screen keyboard (any
  `InputBase`, a `SearchField`, a `StepInput`). From a consumer app whose
  shop-floor users on touch scanners got the keyboard with every popup, from
  a table's SearchField. The order is UI5's (1.71 and 1.154): a Dialog looks
  in its custom header, subHeader, content and then its buttons (and focuses
  an input only on a device UI5 calls a desktop), a Popover takes a begin/end
  button first. The search walks through text and layout containers only; a
  Button, Select, CheckBox, a list's rows, a read-only field or any control
  it does not know ends it without a finding, and a disabled or invisible
  field is skipped. Any `initialFocus` silences it (`association-unknown-id`
  checks the id). Opt-in because it encodes a touch-device preference. Over
  samples-controls (24) and abap2UI5 (4) with the rule switched on, every
  finding is a form dialog or popover whose first field is an input - which
  is what UI5 focuses; adding `initialFocus` to a reported port silences it.

- **`display-root-mismatch` judges every root a view slot is fed**, not only
  a `core:FragmentDefinition`: `view_display( )` and the nested slots go
  through `XMLView.create`, which takes the root element as the view itself -
  a `Page` or `Table` root is never created (1.71 drops it; later releases log
  "XMLView's root node must be 'View'", and UI5's future mode rejects the
  view). The shape a migration from the frozen builder leaves (that builder
  wrote the `mvc:View` root and its `xmlns` itself): the probe
  `factory( )->ele( \`Page\` )->a( n = \`titel\` … )` handed to
  `view_display( )` had zero findings, because without a namespace nothing in
  it resolves to a UI5 control. A popup root in NO namespace (no prefix, no
  `xmlns`) is reported too - Fragment.load wraps a bare control root, but UI5
  looks for `null.<Name>`. The controls under such a root are deliberately
  not judged against `sap.m`, which is not what UI5 does. The two directions
  the rule had keep their `value`; the new findings sit on the root element.
  The card's own remedy (a `Dialog` root without `xmlns`) was the second
  shape and is replaced. Over samples-controls and abap2UI5: no finding over
  820 displayed roots; a real port with its `mvc:View` line removed is
  reported.

- **`aggregation-as-attribute`** (error, metadata): an attribute naming an
  AGGREGATION of the control that XMLTemplateProcessor drops - a 0..1
  aggregation without `altTypes` whatever its value (`Column header="Name"`,
  from a consumer app whose tables showed no column headers), and a 0..n
  aggregation with a value that is not a binding (`List items="Rows"`).
  `unknown-property` accepts every member name, aggregations included, so
  the property gate was green; the view loads with the slot empty (an
  "unknown setting" assertion, a `Log.error` for 0..n) and UI5's future mode
  rejects it - read off `createRegularControls` in 1.71 and 1.154. A bound
  0..n aggregation and a 0..1 one with `altTypes` (`tooltip`, a Form's
  `title`, a ui5.table Column's `label`/`template`) stay silent. The metadata
  snapshot now carries `altTypes` on the 14 aggregations that declare them
  (the generator, a commented-out `altTypes` is not one). Over
  samples-controls and abap2UI5: no finding, over 1,000 aggregation
  attributes judged in silence; the header of a real port's Column, moved
  into an attribute, is reported.
- **`data-reference-to-local`** (warning, lifecycle): in an app class, an
  attribute (`DATA`/`CLASS-DATA`, `me->` or not, or a component of one)
  assigned `REF #( x )`, `REF type( x )` or `GET REFERENCE OF x INTO …`,
  where `x` - or its table line or component - is a `DATA` / inline
  `DATA( )` / `FINAL( )` of the same method, a parameter passed by value, or
  a field symbol whose every assignment points into one. The reference is a
  stack reference: invalid once the method returns, and nothing the draft
  can carry across the roundtrip (proposed in a downstream discussion to
  avoid copying a table into a public attribute). Silent on a reference to
  another attribute, `STATICS`, a parameter passed by reference (the
  caller's data, unknown), `NEW #( )` and `CREATE DATA`. Read off the shared
  model (`resolve( )`); none of `binding-to-local`,
  `data-reference-below-app-attribute`, `nonpublic-data-reference` reads
  what a reference is pointed at. Over abap2UI5 and samples-controls: no
  finding (their `REF #( )` point at attributes); injected into a port,
  reported.

- **`event-arg-boolean-as-text`** (error, frontend-wires, fixable): an
  event argument that is exactly `${$parameters>/p}`, where `p` is a
  parameter the control's metadata (UI5 snapshot, custom controls) types
  `boolean`, compared in that event's handler branch with the text `true` or
  `false` (`=`, `<>`, `EQ`, `NE`, either side, any quote, any case). The
  framework hands a boolean argument to the app as `X` or empty
  (`request_parse_event_args( )`), so the comparison never matches - a user
  of the live demo found it in a sample as a tree node that always said
  "Opened". The fix writes `abap_true` / `abap_false`. A node rule, run
  beside `unknown-event-parameter`; event and handler are tied together
  with `eventScopes( )` as the other event-arg rules do. Not judged: string
  parameters, an expression around the parameter, `$source>` values, an
  index that is no literal, rows this source cannot count. Over abap2UI5
  and samples-controls: no finding (the boolean arguments there are compared
  with `abap_true`); the defect injected into a port is reported.

- **`app-constructor-mandatory-parameter`** (warning, lifecycle): an app
  class (`INTERFACES z2ui5_if_app`, or an app by inheritance) whose
  `constructor` declares an IMPORTING parameter without `OPTIONAL` or
  `DEFAULT`. abap2UI5 starts an app named in the URL (`?app_start=`) with
  `CREATE OBJECT … TYPE (name)` and no parameters, so it dumps with
  `CX_SY_DYN_CALL_PARAM_MISSING` - a consumer app met it as three production
  `APP_START_ERROR` dumps. An app that is only a `nav_app_call( NEW … )`
  target waives it with a directive. The model's signature reader now
  records `OPTIONAL` (`optional: true`). Over abap2UI5 and samples-controls:
  no finding (no app there has a constructor with parameters); injected into
  a port, reported.
- **The run summary names the abap2UI5 release the sources need.** A
  consumer app called `z2ui5_cl_ui5_view_builder=>component_path( )` (new
  in 1.151.0) and did not activate on a system with an older framework
  (`Method "COMPONENT_PATH" is unknown`); `abap2ui5-api-too-new` reports
  that only with `abap2ui5` configured, and it did not read the builder at
  all. Now every run prints the newest release among the dated names its
  sources use - `abap2UI5   1.144.1 or later - a( t = ),
  cs_event-hash_attach_changed and 3 more` on samples-controls - with the
  names that need exactly that release, `abap2UI5's main - in no release
  yet` for a name only main or DEV has, and whether a configured release is
  enough. `--format json` carries it as `stats.abap2ui5` (`{ minimum, uses
  }`, null without one) and each result's `abap2ui5Uses`; the markdown
  summary lists the row. The dated names are read in one place
  (`lib/abap2ui5-usage.mjs`): the client's cs_event constants and methods,
  a parameter a client method gained (`nav_app_leave( keep_messages = )`),
  the builder's statics (`factory( )` 1.143.0, `component_path( )`) and,
  new in `data/abap2ui5-since.json`, a parameter a builder method gained
  (`builderParameters`: `a( t = )` came with 1.144.1, generated from the
  builder at every release tag). About 2% of a `--no-render` run.

- **`abap2ui5-api-too-new` reads the same list**, so with `abap2ui5`
  configured a builder static, a client parameter or a builder parameter
  newer than the release is an error at the call too (`member`
  `builder-static`, `parameter`, `builder-parameter`). Only where the
  release is configured: samples-controls against 1.148.0 stays at 0
  findings; against 1.140.0 it goes from 1,633 to 3,936 (each builder
  `factory( )`, which 1.140.0 does not have, and the parameters
  `follow_up_action( t_arg = )`, `_event( arg = )` and the like).

- **`data-reference-below-app-attribute`** (warning, lifecycle): a `REF TO
  data` the framework's dissolve walk does not reach, so it goes into the
  draft as it is and `CALL TRANSFORMATION` refuses it once it points to data
  of a type without a name (`APP_SERIALIZATION_ERROR`,
  `CX_REFERENCE_NOT_SERIALIZABLE`; abap2UI5-addons/abap-cloud-gui#108): one
  in a table line below an instance attribute of an app, one below a
  non-public attribute, and a non-public `REF TO data` attribute of a
  serializable class of the run the app keeps an object of. A REF TO data in
  a PUBLIC structure or a PUBLIC attribute of a held object is dissolved and
  stays silent. Reads the TYPES of the class, inline `DATA: BEGIN OF`
  structures and the types of other classes of the run; the class index
  carries each class's `REF TO data` attributes (`dataRefs`), and the
  `--cache` key what the rule reads of them. Over abap2UI5, samples,
  samples-controls and samples-stack: no finding. The card of
  `nonpublic-data-reference` says that the transpiled runtime refuses such a
  reference from @abap2ui5/node-runtime 1.152.0 on.

- **`binding-to-read-only`** (warning, bindings): a property the control
  writes back when the user acts on it (`value` of an input, `selected` of a
  CheckBox, `state` of a Switch, `pressed` of a ToggleButton, `selectedKey`,
  `selectedIndex`, …) bound to an attribute the class declares `READ-ONLY`,
  or to a component of a `READ-ONLY` structure. The framework writes the edit
  back from outside the class: since abap2UI5 #3129 it is skipped and traced,
  before it was `MOVE_TO_LIT_NOTALLOWED_NODATA`; the transpiled runtime takes
  it. Display properties, a literal `editable`/`enabled` "false", an
  attribute behind a data reference and one the source does not declare stay
  silent. Over abap2UI5, samples, samples-controls and samples-stack: no
  finding (the five READ-ONLY bindings there are display properties); an
  `Input` bound to one of them, injected, is reported.

- **`--print-view` and `--rule <id>`: what did the linter see?** `--print-view`
  prints the reconstructed document(s) of the files named - the view every
  view rule judged - as indented XML, each under a line naming the file and
  the method it is built in (on stderr beside a machine format), and exits 0.
  An attribute whose value the reconstructor dropped is shown as dropped
  (`<!-- text: unresolved (lv_txt) -->`; the reconstructor keeps the
  expression in the node's `unresolvedValues`), and a class without a
  document says why. It writes no file and runs no gate, and is refused with
  `--fix`, `--update-baseline`, `--watch`, `--screenshot` and the outputs
  that write a file. `--rule <id>` (repeatable, an alias accepted, an unknown
  id exit 2 with the case-only suggestion) runs the rules named and nothing
  else: the report, the summary, the exit code and the baseline follow them;
  a baseline entry or a directive of a rule that did not run is never stale
  or unused; an opt-in rule named runs, the config's `exclude` still applies;
  the render gate runs only when `render-error` is named. The gates compute
  the full verdict as before and the report is narrowed after them, so the
  `--cache` key does not move. Refused with `--update-baseline` and
  `--report-false-positives`.

- **`event-without-enabling-property`** (hint, frontend-wires): an event
  wired on a control whose property that switches it on is absent or a
  literal that switches it off - `navButtonPress` without `showNavButton`,
  `valueHelpRequest` without `showValueHelp`, `suggest` and
  `suggestionItemSelected` without `showSuggestion`, `press` of a list item
  and `itemPress` of a list over items whose `type` is Inactive,
  `selectionChange` under mode None, `delete` under a mode other than Delete.
  A hand-kept table; `sap.m.MultiInput` and the NotificationListBase family
  switch the property on in their own `init( )` and are left out. A bound or
  unresolved property counts as on, and `itemPress` is judged only over items
  the document holds. Over abap2UI5, samples, samples-controls and
  samples-stack: no finding; removing the `showNavButton` of a real sample
  (samples `z2ui5_cl_smp_app_004`) is reported at both pages.

- **A deprecated value of an enum is reported.** The metadata snapshot
  carries `enumDeprecated` beside `enumSince` - the `@deprecated` of every
  enum value whose JSDoc has one, keyed by the key an XML view writes
  (71 values in 15 enums of OpenUI5 1.154, among them `sap.m.InputType.Date`
  and its five siblings, the misspelled `PlacementType` values,
  `OverflowToolbarPriority.Never`/`Always`, `ListMode.SingleSelect`). The value
  check reports one under the existing ids, with the value in the message:
  `member-deprecated` when the deprecation is in effect at the target,
  `deprecated-after-target` up to the horizon - no config learns a new rule.
  A bound or unresolved value, a guessed one and a single branch of a literal
  `COND` are not judged, nor is a string property that holds such a text.
  Over abap2UI5, samples, samples-controls and samples-stack: no finding, with
  a 1.136 horizon as well; `type = \`Date\`` injected into an Input of
  samples app 009 is reported.

- **`selected-key-without-item-key`** (warning, data): a Select, ComboBox,
  SegmentedButton or IconTabBar whose `selectedKey` is bound (`selectedKeys`
  of a MultiComboBox), with items in the document - the template of a bound
  aggregation, or every literal item - written without `key`: every item has
  the same empty key, so whatever the user picks the bound attribute reads
  initial. A key the reconstructor could not resolve counts as a key; an item
  type without a key property (IconTabSeparator), items built elsewhere, a
  literal `selectedKey` and some items with a key and some without stay
  silent. Over abap2UI5, samples, samples-controls and samples-stack: no
  finding; dropping the keys of a SegmentedButton in samples
  `z2ui5_cl_smp_app_019` is reported.

- **`expression-compares-boolean-to-string`** (warning, data): an expression
  binding that compares an attribute the model carries as a boolean
  (`abap_bool`, `abap_boolean`, `xsdboolean`, `flag`, `xfeld`) with a string
  literal under `===`, `!==`, `==` or `!=`, or a numeric one under `===` /
  `!==` - `{= ${/MV_LOCKED} === 'X' }` is false for every value, because
  abap2UI5 sends `true`/`false`. The type is read off the typed mock model
  the class derives, for root paths and for a field of the row a template is
  bound against; a string, `c`, `n`, `d` or `t` attribute, a type the source
  does not show, a named model and a path with a formatter stay silent. Over
  abap2UI5, samples, samples-controls and samples-stack: no finding; retyping
  the string attribute behind samples-controls 578's comparisons to `i` is
  reported at each of them.

- **`dynpro-statement-in-app`** (warning, lifecycle): a dialog statement of
  classic ABAP in a method of an app class - what a report moved into an
  app carries along. In the HTTP request an app runs in, a `MESSAGE` of type
  I, S or W is ignored and one of type E, A or X ends the request with a
  rollback; `WRITE`/`ULINE`/`SKIP`, `CALL SCREEN`, `CALL SELECTION-SCREEN`,
  `SET PF-STATUS`/`TITLEBAR`, `LEAVE TO SCREEN`, the `POPUP_*`,
  `REUSE_ALV_*` and `F4IF_*` function modules and `cl_gui_*=>` have no GUI.
  The message names the abap2UI5 call that does the job. Not reported:
  `MESSAGE … INTO` / `RAISING`, `RAISE EXCEPTION … MESSAGE`, `WRITE … TO`,
  a variable, component or method named `message`/`write`, `SUBMIT` and
  `CALL TRANSACTION`. Also judged for an app without a view of its own and
  one on the frozen builder. Over abap2UI5, samples, samples-controls,
  samples-stack and four abap2UI5-addons app repositories: no finding.

- **`invalid-id`** (error, structure): a literal `id` with a character
  outside `[-A-Za-z0-9_.:]`, or an empty one - UI5 creates no control for it
  (`"__xmlview0--my text" is not a valid ID.`) and the view does not load.
  Until now only the render gate found it, as a `render-error` without a
  position, and only with the render runtime installed. A leading digit,
  `-`, `.` or `:` is valid inside a view (the id is prefixed with the
  view's) and not reported; a bound, unresolved or guessed id and an
  association target are not judged. Over abap2UI5, samples,
  samples-controls and samples-stack (about 2,500 literal ids): no finding;
  a blank injected into an id of samples 000 is reported.

- **A release no longer needs a hand-pushed tag.** Every release so far
  needed an annotated tag created and pushed from a maintainer's machine;
  cloud sessions cannot push tags, and 0.13.3 sat on main untagged.
  `node scripts/release-prepare.mjs patch|minor|<x.y.z>` now writes the
  release commit (both versions, the lockfile, the generated files, the
  Unreleased block under `## X.Y.Z - <date>`), a pull request merges it, and
  dispatching `release.yml` on `main` with the new `publish` input creates
  the annotated tag `vX.Y.Z` on that commit after the same gates as a tag
  run, then publishes, moves `v0`, writes the GitHub release and dispatches
  `evals.yml` - a tag created with the workflow's token starts no workflow
  by itself. Refused from any ref but main, when the tag exists, when the
  two package versions differ, or when the CHANGELOG has no section for the
  version or entries left under Unreleased (`scripts/release-check.mjs`,
  shared by both paths). The workflow is split into `verify` (the suite,
  read-only, no environment) and `publish` (environment `release`, which
  now approves a green run; no `npm ci` and no suite next to the publishing
  identity). A pushed `v*.*.*` tag releases as before. RELEASING.md,
  `test/review/release.mjs`.

### Changed

- **CONTROL_BY_ID and the shortcut aliases follow abap2UI5 main (52cea06).**
  `check-upstream` reported three sets of the vendored manifest behind main
  (most likely from abap2UI5/abap2UI5#3251); `npm run sync-manifest`
  refreshed `data/abap2ui5-manifest.json` and `lib/abap2ui5-sets.mjs`. The
  frontend's `CONTROL_METHOD_DENY_EXACT` now holds the lifecycle hooks
  `init`, `onBeforeRendering` and `onAfterRendering`, so
  `denied-control-method` reports a CONTROL_BY_ID wire calling one of them.
  `toDetail` and `toMaster` take a transition name after the page id
  (`["controlId","string"]`, as `to` does), so `control-call-arg-count` no
  longer reports a second argument to them (a third still is). `plus` is an
  alias of `+` in a `KEYBOARD_SHORTCUT` combo; no verdict moves, since
  `plus` already counted as a non-modifier key. `test/review/control-method-sets.mjs`
  pins all three.

- **The portable profile follows abap2UI5/protocol 0bedae8** (protocol #39:
  the app state is KEEP routing). `data/portable-v1.json` is re-vendored: the
  wire's `navOptions` lose `setAppStateActive`, and `foldedIntoNav` now folds
  `SET_APP_STATE_ACTIVE` into `setNavRouting`. `portable-app` reads neither
  list for an app's verdict - `SET_APP_STATE_ACTIVE` stays in the client API
  (`actions.api`), so `cs_event-app_state_set_active` is still portable and
  no finding moves on the fixtures (#266).

- **`enum-binding-no-fallback` reports a literal-seeded table that the class
  also fills from outside.** It stood down for any table with a literal row,
  so a seed followed by a `SELECT` into the table - or a `CLEAR` and another
  class's rows - was silent. It now reports those (`risk: 'filled'`), read by
  `rowFieldWrites( )` (`lib/abap-helpers.mjs`, the full answer behind
  `rowFieldAlwaysSet( )`): a `SELECT`, or the result of another class's or
  object's method. A copy of one of the class's own tables or its own
  method's result stays silent (on samples-controls those reported 21
  correct ports), and so does emptying the table on its own: app 308 empties
  a table whose rows all carry `type` and survives it. Measured: no new
  finding on samples-controls or abap2UI5 from this half.

- **A name abap2UI5 removed is an error in the obsolete-* rules, and says
  since when.** `obsolete-model-update` called `client->view_model_update( )`
  (and its four siblings) a call that "does nothing" - a warning - although
  abap2UI5 removed all five in 1.151.0, so on a current framework the class
  does not activate; the same held for `_bind_edit( )` (`obsolete-binder`,
  removed 1.151.0), `_event_client( )` (`obsolete-frontend-event`, 1.152.0)
  and `_bind( view = )` (`obsolete-bind-argument`, 1.144.1), tokens
  `removed-api` leaves to these rules. Each now asks the vendored
  deprecations: removed on the configured `abap2ui5` release - or with
  `abap2ui5` unset, which means abap2UI5 from main - the finding is an
  **error** whose message says "was removed from abap2UI5 in X — the class
  does not activate from that release on" and keeps its fix; on an older
  configured release it is the warning it was. The rules' default severity is
  `error`; a `rules` override still wins. A run that passed under
  `failOn: error` with one of these calls now fails. No such call in
  abap2UI5 or samples-controls.
- **`removed-api` reports an implementation of a removed interface method,
  and the class includes it needs are read.** `METHOD
  z2ui5_if_client~<name>.` - or `ALIASES … FOR z2ui5_if_client~<name>` - of
  a method the deprecations data marks removed is an error, gated by the
  configured `abap2ui5` release as every removed-api finding: on that
  release the class does not activate (`The method … is not declared or
  inherited`). A downstream test double implementing `_event_client` passed
  a green CI that way - from a `.clas.testclasses.abap` the directory walk
  did not collect at all (rule 4). A class include (`.clas.testclasses.abap`,
  `.clas.locals_imp.abap`, `.clas.locals_def.abap`, `.clas.macros.abap`) is
  now collected when it implements a method of an abap2UI5 interface, and so
  is a class that is neither an app nor builds a view; both are judged by
  `removed-api` alone (`INTERFACE_ONLY_RULE`, `lib/check.mjs`), are never
  reconstructed, stay out of the class index, carry `interfaceOnly: true`
  on the result and are counted apart in the run summary (`interfaceOnly`
  in the stats, "N implementations of an abap2UI5 interface … read for
  removed methods") - not as app classes or views. `--watch` watches the
  includes too. Over abap2UI5 the walk now reads 27 more sources (its test
  includes, exits and the client implementation) and reports nothing in
  them; samples-controls has none. A test double injected beside a port is
  reported.

- **`removed-api` and `non-released-api` read a name the runtime resolves
  from a string.** A literal that is exactly the name of a removed or moved
  framework object (removed-api) or one the released-API mirror knows
  (non-released-api, e.g. the renamed S-RTTI class `z2ui5_cl_srt_typedescr`)
  is reported where the runtime resolves it as a name: the parentheses of
  `CREATE OBJECT … TYPE ( … )`, `CREATE DATA`, `CALL METHOD ( … )=>`,
  `describe_by_name( … )`, a `CONSTANTS` value, and a literal such a position
  reads through a variable (`runtimeNameLiterals( )` in
  `lib/abap-helpers.mjs`, read off the model's tokens). It compiles and fails
  when it runs, and the message says so - after a migration, a downstream
  helper still created the renamed class dynamically and popup names
  survived in string constants. Only those positions: over abap2UI5 and
  samples-controls, a literal anywhere would have been reported 20 times
  (internal app names in the framework's own tests, a framework repository's
  own objects), the positions hold 151 runtime names and none of them is a
  framework object - no finding. `NEW ( … )` is no ABAP and is not read. An
  object the linted repository defines (`ownObjects`) stays silent, and the
  configured `abap2ui5` release gates as for a code reference.

- **A finding about an unknown name names the nearest known one in its
  message.** `unknown-property`, `unknown-aggregation`, `unknown-control`,
  `unknown-icon`, `invalid-property-value` and `unknown-directive-rule`
  suggested a name only when the written one differed in case or separators
  (`caseMatch( )`, which also writes the fix). A transposed or doubled letter
  - `valeu`, `acceptt`, `Emphasised` - got "typo?" or the whole list of
  allowed values. Where `caseMatch( )` finds nothing, `nearMatch( )`
  (`lib/suggest.mjs`) now names the one known name within one edit (two for
  a name of eight characters or more; a transposition is one edit) as
  `near`, and the message ends "typo? (closest: value)" - in front of the
  allowed list for `invalid-property-value`. No fix carries it, two equally
  near names name neither, and `unknown-property`/`unknown-aggregation` do
  not offer a member newer than the UI5 floor. `value` and `member` are
  unchanged, so no baseline moves. Over abap2UI5, samples, samples-controls
  and samples-stack no finding and no message changed (none of the six
  types occurs there); on 2,888 single-edit typos of real sap.m member names
  it named the meant member 2,861 times, nothing 27 times, another member
  never.

- **The assignment reader of `parseRootWrites( )` reads the shared ABAP
  model.** The writes `picker-value-without-format` asks about (does the
  class assign the field, and only plain text?) were read with a regular
  expression over `splitStatements( )`; they are the statements and tokens
  of `lib/abap-model.mjs` now - the first reader step of moving the
  reconstructor onto the model, which `docs/agents/roadmap.md` now lists as
  a candidate with the order of the steps. The corpus snapshots of abap2UI5
  (src, node/srv), samples, samples-controls and samples-stack are
  byte-identical before and after. One difference, a defect of the old
  reader: `ME->mv_x = …` in upper case was no write of `mv_x` (its `me->`
  was matched case-sensitively, AGENTS.md rule 2); it is one now.

- **The replay reads the IF / CASE keywords from `lib/abap-model.mjs`.**
  The arms a property write sits in (`ARMS`, what `duplicate-property`
  reads) and the handle frames that drop a handle two arms leave at
  different places were kept by regular expressions over each statement's
  text (`/^(IF|CASE)\b/i` and the like); `runStatements( )` reads the
  statement's first token now (`branchKeyword( )`). On 104,206 statements of
  1,138 files of samples-controls, samples, samples-stack, abap2UI5 and
  abap-cloud-gui both readers classify every statement the same, and the
  corpus snapshots before and after are byte-identical.

- **The seeds of the derived model are read from `lib/abap-model.mjs`.**
  `scalarSeeds( )` (the literal an attribute is rendered with) was a regular
  expression over lines, and `unconditionalSeeds( )` (which start-path seeds
  hold on every path, what `enum-bound-to-conditional-field` asks) split the
  text with `splitStatements( )` and read IF / CASE / LOOP / TRY with
  regular expressions of its own. Both read the statements of
  `statementSpans( )` now, the target with `assignmentHead( )` and the
  keyword from the first token; `splitStatements( )` is no longer imported
  by the module. The seed maps and the unconditional seeds are the same on
  1,138 files (3,492 start-path spans) of samples-controls, samples,
  samples-stack, abap2UI5 and abap-cloud-gui and on the 105 ABAP fixtures,
  and the corpus snapshots are byte-identical.

- **The table and derived seeds are read from `lib/abap-model.mjs`.**
  `tableSeeds( )` reads the statements and tokens of `statementSpans( )`:
  the target with `assignmentHead( )`, `VALUE #(` / `VALUE ty(` and
  `table[ n ]-field` from the tokens, the constructor's body still with
  `parenRegion( )`. Same seeds as the reader before it in all 1,243 files of
  samples-controls, samples, samples-stack, abap2UI5, abap-cloud-gui and
  the fixtures (718 table seeds, 12 derived ones); the corpus snapshots are
  byte-identical. `buildModel( )` holds no regular expression over the
  source any more.

- **The start path's writes are read from `lib/abap-model.mjs`.**
  `scalarWrites( )` (which fields the start path writes with something other
  than a literal) reads the statements and tokens of `statementSpans( )`
  now: the assignment with `assignmentHead( )` (and `name ?=`), the value
  with `seedOf( )`, the targets behind INTO, behind IMPORTING / CHANGING /
  RECEIVING and behind the last TO of a MOVE, MOVE-CORRESPONDING or ASSIGN
  from the tokens. It is the same set as the reader before it on all 931
  start paths of samples-controls, samples, samples-stack, abap2UI5,
  abap-cloud-gui and the fixtures, and the corpus snapshots are
  byte-identical.

- **`lib/reconstruct.mjs` is split along its exports.** The module (3,556
  lines) is the entry point now - `prepareAbap( )` and the routing between
  the linear scanner and the handle-aware replay, 208 lines - and re-exports
  what `./reconstruct` exported before, name for name. Its parts:
  `lib/reconstruct-resolve.mjs`, the value resolver (`makeResolver( )`,
  `bindingOf( )`, and what every part shares: `assignmentHead( )`, `OWN`,
  the unread notes); `lib/reconstruct-replay.mjs`, the replay
  (`extractDocs( )`, `extractDocsWithHelpers( )`, `builderHelpersOf( )`);
  `lib/reconstruct-model.mjs`, the model derivation (`declaredTypesOf( )`,
  `declarationElements( )`, `deriveModel( )`); `lib/reconstruct-xml.mjs`, the
  serializer (`toXml( )`). The resolver imports no other part; the rules and
  readers inside `lib/` import the part they use. Every line moved
  unchanged (an `export` added where another part uses a name); the corpus
  snapshots are byte-identical.

### Fixed

- **The scan for a dynamic call is linear.** `DYNAMIC_CALL`
  (`lib/lifecycle-rules.mjs`, run over every class by the lifecycle rules and
  `lib/guide-rules.mjs`) read `->( name )( )` as `->\s*\(\s*[^()]*\)`: the
  `\s*` and `[^()]*` both matched blanks, so `->(` before a long run of them
  - a blanked comment or literal - cost the square of its length (80,000
  blanks: 3.7 s). The `\s*` is gone; the regex matches the same strings.
  CodeQL reported it as a polynomial regular expression.
- **A SELECT into a whole table runs once; one with PACKAGE SIZE loops.**
  Which start-path seeds hold on every path (`unconditionalSeeds( )`, what
  `enum-bound-to-conditional-field` asks) took a SELECT for a loop unless it
  said SINGLE or INTO TABLE: `INTO CORRESPONDING FIELDS OF TABLE` and
  `APPENDING [CORRESPONDING FIELDS OF] TABLE` opened a loop that never
  closed, so every seed behind them counted as conditional. A SELECT with
  PACKAGE SIZE, a loop over packages, was taken to run once. No start path
  of the five corpora changes; the corpus snapshots are byte-identical.

- **An EXPORTING actual after IMPORTING is no write.** `scalarWrites( )`
  took every `formal = name` behind an IMPORTING, CHANGING or RECEIVING up
  to the end of the statement, so in `m( IMPORTING ev = a EXPORTING iv =
  status )` the field `status` - only read - counted as written on the start
  path and was never reported initial. Each section of the call is read on
  its own now: IMPORTING, CHANGING, RECEIVING and TABLES write, EXPORTING and
  EXCEPTIONS do not. No start path of the five corpora changes; the corpus
  snapshots are byte-identical.

- **A compound assignment on the start path is a write.** `status &&= …`,
  `+=`, `-=`, `*=` and `/=` were not counted by `scalarWrites( )`, so a field
  the start path only appends to or counts up was reported initial on the
  first display (`enum-bound-to-initial-field`) and given the empty value
  in the first-display model. No start path of the five corpora uses one;
  the corpus snapshots are byte-identical.

- **Table seeds are read where a statement assigns them.** The rows a
  bound table is rendered and judged with (`mt_rows = VALUE #( … )`) and
  the derived seeds (`mv_sel = mt_rows[ 1 ]-name.`) were read line by line:
  a line `name = VALUE #( …` inside another statement - a named argument
  (`t_arg = VALUE #( … )` in a `client->_event( )` call), a component of an
  outer row - seeded a table `name`, the last one winning over the real
  seed, and the last parameter line of a `CALL METHOD … EXPORTING` was a
  derived seed; a seed behind another statement on its line was not read.
  They are read per statement of `lib/abap-model.mjs` now (`tableSeeds( )`
  in `lib/reconstruct-model.mjs`). The old reader took such lines in 457 of
  1,243 files of samples-controls, samples, samples-stack, abap2UI5,
  abap-cloud-gui and the fixtures, none on a table a view binds; the corpus
  snapshots are byte-identical.

- **The start path's writes are read where a statement writes.** Which
  fields the start path writes with something other than a literal (a
  runtime value, so not initial on the first display - `scalarWrites( )`,
  what `enum-bound-to-initial-field` asks) was read with regular expressions
  over lines and the raw text. A line `name = …` inside another statement -
  a component of a `VALUE #( )` row, a named argument on its own line, a
  condition of a `WHERE` - counted as a write of the attribute `name`, and
  so did `MOVE … TO name` or `INTO name` in a string literal, `cls=>attr =
  …` (a write of `cls`) and `INTO TABLE <fs>` (a write of `table`); a field
  bound on the first display and named like one of them was never reported
  as initial. The other way round, `me->name = 'a'.` and a literal on the
  line after `name =` counted as runtime writes, so the first display took
  the class-wide value (a handler's) instead of the start path's literal,
  and a write behind another statement on its line (`IF x. status =
  lo->get( ). ENDIF.`) was not counted. An assignment is read per statement
  of `lib/abap-model.mjs`, whether its value is a literal from the whole
  statement (`seedOf( )`), and the keywords outside literals.
  On 931 start paths of samples-controls, samples, samples-stack, abap2UI5,
  abap-cloud-gui and the fixtures the old reader counted such names in 460
  (none of them a field the model asks about); the corpus snapshots are
  byte-identical.

- **The seeds of the derived model are read per statement and per word.**
  Three defects of the readers `lib/abap-model.mjs` replaced in
  `scalarSeeds( )` and `unconditionalSeeds( )`: a literal seed was read only
  where it stood alone on its line (`IF client IS BOUND. status =
  \`Ready\`. ENDIF.` left `status` unseeded); a keyword was the part of a
  word before a `-`, so `do-x = 1.` (a component of a structure named `do`)
  opened a DO and the seeds behind it counted as conditional; and a SELECT
  whose literal said `'SINGLE'` was taken for one that reads once, so a seed
  in its loop counted as running on every path. The statement, the whole
  first word and the SELECT's words are read now. No file of the five
  corpora or the fixtures changes its seeds; the corpus snapshots are
  byte-identical.

- **A parameter or a condition that ends another statement is no seed.**
  The literal seeds of the derived model (`scalarSeeds( )` in
  `lib/reconstruct.mjs`, the value an attribute is rendered with) were read
  line by line, so a line `name = <literal>.` that closes another statement
  counted as a write of the attribute `name`: the last parameter of `CALL
  METHOD … EXPORTING` or of `CALL FUNCTION … EXCEPTIONS`, the last condition
  of `SELECT … WHERE`. A seed is only a line that starts a statement of
  `lib/abap-model.mjs` now. In samples-stack and abap2UI5 three files had
  such a line (`others = 3.`, `val = …`), on names no view binds; the corpus
  snapshots are byte-identical.

- **A component of a structure named like a keyword no longer splits an IF
  arm.** The regular expression the replay kept its IF / CASE arms by matched
  `ELSE\b`, so `else-x = 1.` (a component of a structure named `else`) inside
  an IF was read as an ELSE: a property written before and after it counted
  as two writes in exclusive arms, and `duplicate-property` stayed silent on
  a real second write. The keyword is the whole first token of the
  statement now (`branchKeyword( )`). No statement of the five corpora
  starts that way; the corpus snapshots are byte-identical.

- **The choice of reconstruction counts handles per statement.** Whether a
  class takes the linear scanner or the handle-aware replay depends on how
  many handles it captures and how many statements start on one of them
  (`handleCounts( )` in `lib/reconstruct.mjs`). Both counts were regular
  expressions over the whole text: a named argument (`render_item( node =
  lo_line->ele( … ) )`) counted as a capture, and every later line starting
  with `node->tag(` as a statement on it, though `node` is a parameter of the
  method. They are read from the statements and tokens of
  `lib/abap-model.mjs` now, with `assignmentHead( )`. On 1,043 classes of
  samples-controls, samples, samples-stack, abap2UI5 and abap-cloud-gui no
  class changes path (the counts differ in three classes of abap-cloud-gui),
  and the corpus snapshots are byte-identical.

- **A builder call inside a string literal is no builder call for the
  linear scanner.** `extractDocs( )` searched the source with its literals
  in place, so a factory chain quoted inside a string literal (an example
  in a text, ending in `stringify( )`) opened a document of its own - an
  empty `</>` beside the class's view. It searches the source with every
  literal blanked now and reads the arguments from the original, as the
  handle-aware replay always did. The corpus snapshots are byte-identical.

- **The reconstructor reads assignment targets and builder handles from
  `lib/abap-model.mjs`.** The target of an assignment - `DATA(x) =`,
  `FINAL(x) =`, `me->x =`, `x =`, `x &&=` - is read from the statement's
  tokens (`assignmentHead( )`) by the value resolver and by the handle
  replay, instead of seven regular expressions each spelling the head
  again. The handles a class holds in attributes are the model's attributes,
  and whether a method hands one on (`handleEscapes( )`) is read from its
  tokens. A chained `DATA: mo_view TYPE REF TO z2ui5_cl_ui5_view_builder,
  mo_page TYPE REF TO z2ui5_cl_ui5_view_builder.` declared only its first
  name as a handle, so what another method built on `mo_page` was missing
  from the view (`<Page/>` instead of `<Page><Button/></Page>`). On
  samples-controls, samples, samples-stack, abap2UI5 and abap-cloud-gui the
  corpus snapshots before and after are byte-identical. Still on regular
  expressions: the routing count of captured handles in `reconstructClass( )`
  and the seeds of `deriveModel( )`.

- **The reconstructor reads its statement boundaries from `lib/abap-model.mjs`.**
  The value resolver (`makeResolver( )`), the chain replay (`extractDocs( )`),
  the helper readers (`parseHelpers( )`, `builderHelpersOf( )`) and the
  statement runner took their statements from `splitStatements( )`, which
  counts parentheses over the whole text: one `)` too many in one chain left
  the count below zero for the rest of the class, so every statement behind
  it became part of that chain. A value written there was not read - a
  `` mv_title = `Hello`. `` in a later method reconstructed as `title=""`.
  They now read `statementSpans( )`, a new export of `lib/abap-model.mjs`: the
  statements in the same `{ text, offset }` shape, with the model's
  boundaries (a `)` never takes the depth below zero, a period followed by a
  blank ends the statement at any depth). On a class that compiles both give
  the same list: the corpus snapshots of samples-controls, samples,
  samples-stack and abap2UI5 are byte-identical before and after
  (`scripts/corpus-snapshot.mjs`). The seed reader of `deriveModel( )` is the
  roadmap's later step and still splits on its own.

- **The action no longer reports the counts of an earlier run.** The JSON
  report the `problems`/`errors`/`warnings`/`hints`/`files` outputs are read
  from sits in `$RUNNER_TEMP`, which outlives the step. A run that stopped
  before writing it (exit 2: an unknown flag, an unreadable path) - or a
  second use of the action in the same job - published the previous run's
  counts as its own. The step removes the file before the run now.
- **`enum-field-unset-on-insert` read a row copied out of another table as a
  row literal.** `INSERT VALUE #( t_cart[ id = x ] OPTIONAL ) INTO TABLE
  t_saved` took the lookup's `id =` for a component and reported every enum
  field the copy carries as missing (samples-controls demo 004, surfaced by
  `ObjectStatus.state` above). A body that does not start with a component,
  `BASE` or `LET` is a whole row now, and not judged.
- **`undeclared-namespace` counts a declaration it cannot read.** An
  `xmlns:x` written with a value the reconstructor could not resolve (`v =
  get_namespace( )`) declared nothing to the rule, and every use of `x` was
  an error - unknown read as missing. Such a declaration now declares its
  prefix, to a library nobody here knows (the walk judges the controls under
  it no further, as before), and an attribute whose NAME does not resolve
  (`n = |xmlns:{ prefix }|`) may declare any prefix on its element and below
  (the reconstructed node carries `unresolvedAttrName: true`). A prefix
  outside both stays reported. samples-controls and abap2UI5: 0 -> 0; the
  case is the `get_namespace( )` view of `test/fixtures/viewroot.clas.abap`.

- **`view-never-displayed` is silent on a views helper that hands out its
  builder.** A class whose method returns the handle from `factory( )` - as
  `result = z2ui5_cl_ui5_view_builder=>factory( )`, or through a local
  assigned to a RETURNING, EXPORTING or CHANGING parameter - to a caller in
  another class that displays it was reported "built but never displayed",
  an error; the stringified handover (`result = view->stringify( )`) was
  already exempt, the handle was not (`handsOutBuilder( )` in
  `lib/lifecycle-rules.mjs`). A class that builds a view and hands out
  something else is still reported. samples-controls and abap2UI5: 0 -> 0
  (neither has such a helper); reproduced with a helper and an app class in
  one run (`test/fixtures/views-helper/`).

- **`event-parameter-too-new` reports one finding per event read.** The
  parameters one `_event( )` call hands back that the floor does not have
  were one finding each at one position: a samples-controls app reading
  `ctrlKey`, `shiftKey`, `altKey` and `metaKey` in three press handlers drew
  12. They are one finding per read now, its message naming them all; the
  finding adds `params` (`[{ name, since }]`, read order), `member` is the
  first of them and `since` the newest. A single parameter keeps its
  sentence and its baseline key. A baseline written before holds one entry
  per parameter: the collapsed finding matches the first and absorbs the
  others (`applyBaseline( )`), so nothing goes stale and no update is
  needed; `--update-baseline` then writes one entry. samples-controls:
  18 -> 9; abap2UI5 unchanged (0).

- **`client-handle-capture` reports a handle decided per arm as a hint.** A
  name written in two or more exclusive arms of one IF / CASE - `press =
  client->_event( … )` in one arm, `press = link_press( … )` in the next -
  and read once after the branch is correct code the rule cannot fix: the
  control is opened after the branch, so writing the call at it would move
  the call into every arm with a handle on that control. Resolving the read
  per arm is not exact either (an arm may write a method result, and the
  document carries one value per attribute), so the finding stays - the
  attribute is still not judged - but as a hint, with the arms named in the
  message and an added `arms` field; one capture in one arm is the warning
  it was. samples-controls: the overview app's header press, warning ->
  hint (its configs switch the rule off there); abap2UI5 unchanged.

- **`unknown-event-parameter` does not judge an event whose parameters the
  class does not spell.** ColorPickerPopover re-fires its inner
  ColorPicker's `oEvent.getParameters( )` on `change` and `liveChange`, so
  `$parameters>/colorString` on it is right; the metadata generator read only
  literal `fire<Event>({ … })` calls and the 5 reads in a samples-controls
  app were hints. The generator now flags such an event `paramsOpen: true`
  in `data/properties.json` (an added field, written only on an event with
  `params`, never `false`; no existing field changed): a fire call handing
  over a variable, a call or a literal with a spread. Read as the literal it
  is: a local object the function builds and writes itself (SearchField's
  `mParams`), and a `fire<Event>` override passing its own argument on
  (Select's `fireChange`). 42 events are open in the snapshot (NavContainer
  `navigate`, Slider `change`, SelectDialog `confirm`, …); SearchField
  `search` and Select `change` stay closed. Inheriting the inner control's
  list was not done: it needs the event object traced through a stored copy.
  samples-controls: `unknown-event-parameter` 5 -> 0; abap2UI5 unchanged.

- **`editable-control-without-binding` names a property the control has.**
  The message and the `member` were the input family's first property, also
  on a control without it: 18 MultiComboBox hints in samples-controls said
  "bind selectedKey", which a MultiComboBox does not have, and following the
  advice drew `unknown-property`. The member is now the first family
  property the control has per the metadata snapshot (`selectedKeys`). The
  `member` is part of the baseline key: `migrateKey( )` reads a key written
  before (`…|sap.m.MultiComboBox|selectedKey|`) as the new one, so a
  baseline needs no update. Counts unchanged (samples-controls 311, abap2UI5
  0); only the 18 MultiComboBox findings changed their member.

- **`editable-control-without-binding` lets a RadioButtonGroup answer for
  its buttons.** A RadioButton in a group is one option of the group's
  value; a group whose `selectedIndex` is bound (or unresolved), whose
  `select` is wired, or that a literal disables carries the choice back, and
  its buttons were reported regardless - 45 of the 62 grouped buttons in
  samples-controls. A group with a literal index and no event is still
  reported on each button, and so is a button outside any group.
  samples-controls: 356 -> 311 findings of the rule (RadioButton 69 -> 24:
  17 in a literal group, 7 ungrouped); abap2UI5 unchanged (0).

- **`enum-binding-no-fallback` is silent where every row the class writes
  sets the field.** On a consumer app's board it reported `backgroundColor`
  bound to `AVATAR_COLOR` "with no fallback — an initial cell ships "" … the
  whole view fails to render" although the class set the colour on every
  card it wrote (a work area filled in a loop, an inline row inserted at an
  index), and the agent writing it stepped over "the known false alarm". The
  rule now reads every write to the bound table the class shows and stands
  down when each sets the field to a non-initial literal or to a
  `COND`/`SWITCH` with an `ELSE` whose every branch is one - `VALUE` rows, a
  `FOR` comprehension, `APPEND`/`INSERT VALUE`, a work area given the field
  in the same block before its `APPEND`, a cursor or `t[ … ]-field` write -
  and nothing it cannot see fills the table (a `SELECT`, a method result,
  `MOVE-CORRESPONDING`, `LINES OF`, `INITIAL LINE`, a parameter, a
  `CHANGING` argument keep the finding). The message says "if a row leaves
  it initial, …" instead of asserting the failure. Over samples-controls, abap2UI5 (src and node), mcp-server (bench and tests), vscode-extension, browser-playground and the linter's own test and experimental trees, all with `--all-classes`: 1 finding before, 1 after - a nested path over a table read from another class, which stays. The corpora carry almost no such finding because the older literal-row stand-down already covers seeded demo tables; the shapes this adds (a work area filled in a loop, `INSERT … INDEX`, a `FOR` comprehension, a cursor fix-up) are held by `test/fixtures/enumfallbackfilled.clas.abap`, which drew the finding before.

- **`FileUploader httpRequestMethod`: one clean spelling at every target.**
  At a target from 1.145 on, `httpRequestMethod="POST"` was refused as the
  enum VALUE ("Write the key: Post") while `"Post"` was reported deprecated
  ("use …POST instead"), so no spelling passed. The snapshot named one key
  per value; `FileUploaderHttpRequestMethod` has two (`Post`, and `POST`
  beside it since `Post` was deprecated). The generator now writes every key
  of a value with several into a new, additive section `enumAliases`, with
  the release each came (its own `@since`, else the release of the
  deprecation that points to it); a view may write each key from that release
  on, and a suggestion or the allowed list of `invalid-property-value` never
  names a key deprecated at the target. Below 1.145 `Post` stays right and
  `POST` is the value form it was, its message now saying from which release
  it is a key. `enumKeys` keeps its shape. Generic over every enum with that
  pattern - in UI5 1.154 this one.

- **`unknown-property` judges a member name whose value the reconstructor
  could not resolve.** An attribute written with a local variable, a method
  result or a `COND` is dropped from the reconstructed view into
  `unresolvedAttrs`, and the property walk ran only `member-too-new` and the
  enum checks on its name - so `a( n = \`texxt\` v = lv_txt )` was green while
  the same typo with a literal or a binding was an error. The name is now
  looked up the way a resolved one is (properties, events, associations,
  aggregations, the inherited ones, the `allow` list, the snapshot hint, the
  case-only suggestion and its fix), at the attribute's position, and
  `member-deprecated` reads it too. Framework attributes, a name that is no
  literal and the members of an unknown control stay unjudged. Over abap2UI5
  (src, node/srv), samples, samples-controls and samples-stack: no new
  finding; a typo injected into a real sample (`n = \`colr\` t = color`) is
  reported, and was not before.

- **`member-deprecated` no longer prints `[object Object]`** for a
  deprecation whose text the snapshot holds empty (UI5 wrote it on the line
  after `@deprecated Since version …`); it names the release instead.

- **`unknown-builder-method` no longer reports the statements behind a chain
  with one `)` too many.** The statement reader counts the stray `)` to
  depth -1 and does not split at the chain's `.`, so every `client->` call
  up to the end of the method was read as a call of the builder:
  `chain-unbalanced-parens` warned about the one line to fix, and three
  errors followed about correct code ("view_display( ) is no method of
  z2ui5_cl_ui5_view_builder … write the control as ele( `View_display` )").
  The rule now ends the chain at the first `.` after the stray `)` and reads
  what follows as statements again: the chain's own calls before the stray
  `)` and a second, balanced chain further down are judged as before.
  Corpus runs (abap2UI5, samples, samples-controls, samples-stack)
  unchanged.

## 0.13.3 - 2026-12-08

### Added

- **`SET_CONTENT_DENSITY` is a known frontend action.** abap2UI5 adds it
  (abap2UI5/abap2UI5#3175, `cs_event-set_content_density`: the page between
  compact and cozy) - `data/abap2ui5-manifest.json` synced from abap2UI5's
  main, which also drops `z2ui5_cl_ui5_srv_window` (windowed tables removed
  there); `abap2ui5-api-too-new` dates the action `main` until a release
  carries it. Without it the linter-mirror gate of abap2UI5 failed, and an
  app wiring the action met `unknown-frontend-action`.

### Fixed

- **Six app rules judge an app that inherits `main( )` from a base class.**
  The base-app design with a hook - the base implements `z2ui5_if_app~main`
  once (often `FINAL`) and hands the client to a method every concrete app
  redefines (`app_main( client )`) - left these rules off every concrete
  app, although such an app has been collected and judged as an app since
  0.12.0: `unbound-public-attribute` and `private-app-attribute` asked for
  the class's own `INTERFACES z2ui5_if_app`, `missing-on-navigated-branch`
  and `unconditional-popup-display` for its own `METHOD z2ui5_if_app~main`,
  `redundant-serializable` for its own statement, and
  `nav-target-never-displays` skipped every target with a superclass.
  Found on an ERP app suite moving its apps onto such a base: a waiver of
  `unbound-public-attribute` went "suppressed nothing", and a private
  attribute in a migrated app - which fails every roundtrip on the
  transpiled runtime - was no longer reported. Two facts of `appFacts( )`
  answer it once: `isApp` (own interface, or a superclass chain of the run
  reaching one) and `dispatchers` (`z2ui5_if_app~main`, or the hooks the
  app ancestor's `main( )` hands the client to that the class implements).
  The class index records those hooks per app class (`hooks`, `appHooks( )`
  in `lib/guide-rules.mjs`), and `inheritedShows( )` judges a called app
  over its family - the base handing the client to the subclass's hook is
  not "given away". A chain that leaves the run is unknown, not "no app":
  without the base such a class is judged as before. The `--cache` key
  follows the target's family. Regression sections in
  `test/review/inherited-apps.mjs`.

### Removed

- **Windowed tables are no longer modelled.** abap2UI5 removed
  `client->window_bind_tab( )`, its types and `cs_window_reason`, the model
  key `/__WINDOW/<path>` and the windowed list binding after 1.152.0
  (abap2UI5/abap2UI5#3160, shipping with 1.153.0); an app binds the rows on
  screen with `_bind( )` and reads the next page on an event
  ([Paging in the App](https://abap2ui5.github.io/docs/cookbook/model/tables#paging-in-the-app)).
  The linter follows: `window_bind_tab( )` - and `_bind_tab( )`, its
  pre-release name - is no list binding any more, so a table bound with it
  has an unresolved `items` and its row template is not judged;
  `{/__WINDOW/<table>/TOTAL}` is an `unknown-binding-path` like any path the
  model does not have (its own sentence and its did-you-mean are gone);
  `event-without-handler` no longer reads `window_bind_tab( event = )`.
  `windowed` left the result of `prepareAbap( )` and the options of
  `checkNodes( )` (`types.d.ts`).

### Changed

- **`removed-api` reports `client->window_bind_tab( )`** (error, removed in
  1.153.0, with the replacement) - the deprecations were refreshed from
  abap2UI5/docs (`data/deprecations.json`, 51 entries). Two names arrived:
  `window_bind_tab` as `removed`, and `_event_client` moved from
  `deprecated` to `removed` (1.152.0) - that token stays
  `obsolete-frontend-event`'s, which carries the fix. A method that is gone
  is one finding per call; `t_sort` / `t_filter` are no longer reported
  beside it. The types and the constant that went with the method are not in
  the data and not judged.
- **`removed-api` reads the configured release.** With `"abap2ui5"` (or
  `--abap2ui5`) set, a name removed or moved in a LATER release is not
  reported - it is still there on that system: on `1.152.0`,
  `window_bind_tab( )` is no finding and its `t_sort` (gone since 1.151.0)
  is. Unset, every entry is judged as before. `checkSourceRules( )` takes
  `abap2ui5` too.
- **`handler-without-event` counts the `event =` of a removed client call as
  raised**, read from the deprecations: the `ROWS` handler of a class that
  still calls `window_bind_tab( )` is not called a dead branch on top of the
  `removed-api` error. Once the call is replaced, the handler is reported.
- `data/abap2ui5-since.json` regenerated over the release tags up to
  1.152.0 (no name was added; `latest` moved).

## 0.13.2 - 2026-12-01

### Fixed

- **`enum-binding-no-fallback` no longer throws on a check without ABAP
  source.** The cache of the literal tables started as `{ source: null,
  names: null }`, so the first call that handed the rule no source - an
  XML-only check, as the VS Code extension's gate runs one - hit that entry
  and threw `Cannot read properties of null (reading 'has')`.

### Changed

- **The run summary says when a view was read in part.** A value or a call
  the reconstructor could not read is missing from the document the rules
  judge; until now only `--verbose` in the stylish format said so. The
  summary has a `read in part` line (`stats.readInPart`, `stats.unread` in
  the JSON document), printed only where there is something to say.

### Added

- **Preset `abap2ui5:with-abaplint`.** For a repository that runs abaplint
  beside the linter: the ten rules about ABAP as a language that abaplint
  decides too are off (`boolc-instead-of-xsdbool`, `abapdoc-html-tag`,
  `delete-index-in-loop`, `empty-catch-block`, `trailing-whitespace`, …), so
  one defect is one finding. `lib/presets.mjs` names the abaplint rule and
  version behind each.
- **`builder-call-raises`** (error): a builder call `z2ui5_cl_ui5_view_builder`
  refuses at run time - `a( n = … )` with none of `v`, `b` and `t`, `a( )` with
  more than one of them, a namespace prefix with a colon, a prefixed name
  beside `ns`, a name that is no XML name. The builder raises in `main( )`,
  so the app answers with an error; until now the first was dropped as an
  "unparsed attribute call" note and the second read as its `v`.
- **`server-action-wired-in-view`** (error): `cs_event-hash_set`,
  `hash_replace`, `hash_attach_changed`, `hash_routing` or
  `app_state_set_active` in `_event_client( )` or in a `follow_up_action( )`
  whose result is wired. The server consumes these five; wired, the frontend
  logs an unknown action and does nothing.
- **`hash-write-without-listener`** (warning): `hash_set( )` /
  `hash_replace( )` in a class that never registers
  `cs_event-hash_attach_changed`, or that runs under `hash_routing` - nothing
  is written. Not judged for a class that inherits or hands its client on.
- **`hash-mode-conflict`** (warning): two of `hash_routing`,
  `hash_attach_changed` and `app_state_set_active( )` in one class; each
  claims the whole app hash.
- **`rtti-attribute-in-app-state`** (warning): an instance attribute of an
  app typed `REF TO cl_abap_*descr` or `abap_component_tab` - a type
  description does not survive the draft.
- **`event-without-handler` reads the event a client call declares**:
  `window_bind_tab( event = )` and `timer_set( event = )` without a handler.

### Fixed

- **`handler-without-event` counts `window_bind_tab( event = )` and
  `timer_set( event = )` as a raise.** The `ROWS` handler of every windowed
  table was reported as dead (samples apps 546, 547). A non-literal `event`
  makes the raised set unknowable and the class is not judged.
- **`namespaced-row-binding` leaves a name alone that starts with a literal
  other than a slash.** `DATA(name) = |COL{ sy-index … }|` can never be
  `/NS/COLUMN` (samples-stack app 027); a head that is an embed, a second
  value from a component and a value an `INTO` gives are still reported.

## 0.13.1 - 2026-12-01

### Changed

- **The test suite is organized by topic.** The occasion-named review files
  (`corpus-defects-0.8.0.mjs`, `published-0.8.3-defects.mjs`,
  `plumbing-audit.mjs`, `plumbing-audit-leftovers.mjs`) are dissolved into
  topic files such as `baseline.mjs`, `cache.mjs`, `render-runtime.mjs` and
  `report-formats.mjs`, `test/sections/late.mjs` is `source-reading.mjs`, and
  section names no longer start with a round or audit date - same sections,
  same assertions.

- **The reconstructor reads declarations and signatures through the shared
  model.** `declarationElements( )` takes its statements and chained elements
  from `lib/abap-model.mjs` instead of splitting statements itself, and the
  value resolver takes every method's parameters, their DEFAULT values and
  every method's local variables from the model instead of regexes of its
  own. `scripts/corpus-snapshot.mjs` is the measurement: every reconstructed
  document and finding of a corpus in one file, to compare two checkouts.
  The reconstructed views of samples-controls (792 documents) and every finding are unchanged.

- **`npm test` runs the suite on every core.** `test/parallel.mjs` runs
  `test/run.mjs` as one shard per core (section k in shard k mod n) and runs
  the two suite-wide gates - every rule fires somewhere, every message is
  within its budget - over the union of what the shards produced. On four
  cores the static half went from 2:17 to 0:55 and the whole suite from
  4:05 to 2:08. `node --test test/run.mjs` still runs everything in one
  process, gates included.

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

### Fixed

- **`z2ui5.cc.FileUploader` has the event `typeMissmatch`** (`fileName`,
  `fileType`, `mimeType`), as abap2UI5 1.152.0 fires it for a file of a type
  the uploader does not accept - wiring it was reported as an unknown event.

- **A DEFAULT no longer ends a method's parameter list in the shared model**
  (`signature( )`, `resolve( )`): `IMPORTING a TYPE string DEFAULT \`x\` b
  TYPE i` has two parameters, and each carries its `default`. And a
  parameter called `type` no longer turns the name of the type before it
  into a parameter (`page TYPE REF TO zcl_x type TYPE string`).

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

## 0.1.0 - 0.9.0

See [`docs/changelog/0.1-0.9.md`](docs/changelog/0.1-0.9.md).
