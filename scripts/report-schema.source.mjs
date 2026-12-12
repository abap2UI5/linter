/*
 * report-schema.source — the hand-written part of data/report.schema.json,
 * the JSON schema of the document `abap2ui5lint --format json` (and
 * `--json-out`) writes. scripts/generate-report-schema.mjs is the only
 * reader: it hands in what the code decides (the shape version, the
 * severities, the URL) and writes the result.
 *
 * What is written by hand is what code cannot say: which fields there are,
 * what each means and under which option an optional one appears. Each of
 * those is a claim about `formatJson( )` in lib/report.mjs, and the generator
 * checks it against that function's own output before it writes anything:
 *
 *   - `SAMPLE` below is one run's input with every conditional field
 *     switched on. Its document is validated CLOSED (scripts/validate-report.mjs:
 *     an object listing `properties` admits no other key), so a field
 *     formatJson( ) writes and this file does not describe fails the generator;
 *   - and every property this file describes has to occur in that document,
 *     so a field formatJson( ) no longer writes cannot stay described.
 *
 * A field added to formatJson( ) therefore lands here in the same change,
 * with its sentence, and in SAMPLE if it is conditional.
 *
 * Draft-07, like data/abap2ui5lint.schema.json. The objects stay OPEN in the
 * published schema (no `additionalProperties: false`): within one
 * schemaVersion the report only gains fields, and a reader validating a newer
 * document against an older release's schema keeps accepting it.
 */

const count = { $ref: '#/definitions/count' };
const counts = (names, what) => Object.fromEntries(names.map((n) => [n, { ...count, description: what[n] }]));

/** The schema, from what the code decides. */
export function reportSchema({ id, schemaVersion, severities, ruleIdPattern }) {
  const severity = { enum: [...severities] };
  return {
    $schema: 'http://json-schema.org/draft-07/schema#',
    $id: id,
    title: 'abap2ui5lint --format json',
    description: 'The report of one abap2UI5 linter run (https://github.com/abap2UI5/linter), as `--format json` prints it on stdout and `--json-out <file>` writes it. Within one `schemaVersion` fields are only added, never removed or retyped; an optional field says under which option it appears.',
    type: 'object',
    required: ['schemaVersion', 'files', 'failing', 'skipped', 'problems', 'totals', 'failOn', 'stats', 'results'],
    properties: {
      $schema: { type: 'string', format: 'uri', description: 'The URL of this schema for the linter release that wrote the document (`reportSchemaUrl( )` in lib/report.mjs). Absent only when the package version cannot be read.' },
      schemaVersion: { const: schemaVersion, description: 'The version of this document\'s shape (`JSON_SCHEMA_VERSION` in lib/report.mjs): raised when a field is removed or retyped, never when one is added. A reader checks it before trusting the rest.' },
      files: { ...count, description: 'Sources checked: the results below.' },
      failing: { ...count, description: 'Results with a problem at or above `failOn` (a render error counts as an error unless rules[\'render-error\'] gave it a severity). Zero next to a failing exit code: the reason is in `baseline.stale` or `unresolved.fails`, or --max-warnings.' },
      skipped: { ...count, description: 'Results the render gate skipped and that have nothing else to report.' },
      problems: { ...count, description: 'Findings plus render errors over all results: the sum of `totals`.' },
      totals: {
        type: 'object',
        description: 'Problems per severity.',
        required: [...severities],
        properties: Object.fromEntries(severities.map((s) => [s, { ...count, description: `Problems of severity ${s}.` }])),
      },
      failOn: { enum: [...severities, 'never'], description: 'The lowest severity that fails the run (--fail-on, config failOn; never under --advisory). The CLI always writes it; a library caller of formatJson( ) that passes none gets a document without it.' },
      stats: { $ref: '#/definitions/runStats' },
      results: { type: 'array', items: { $ref: '#/definitions/result' }, description: 'One entry per checked source, in the order the files were collected.' },
      unresolved: { $ref: '#/definitions/unresolved' },
      baseline: { $ref: '#/definitions/baseline' },
    },
    definitions: {
      count: { type: 'integer', minimum: 0 },
      countMap: { type: 'object', additionalProperties: count },
      severity: { ...severity, description: 'A finding\'s severity after the config\'s rules block.' },
      runStats: {
        type: 'object',
        description: 'The run summary as data - what the run LOOKED at, aggregated over the results (`runStats( )` in lib/report.mjs). Always written, whether or not the stylish report prints the summary.',
        required: ['abap', 'xml', 'builder', 'emptyViews', 'emptyApps', 'appsWithoutView', 'interfaceOnly', 'documents', 'controls', 'aggregations', 'attributes', 'bindings', 'icons', 'depth', 'paths', 'pathsOpaque', 'readInPart', 'unread', 'rendered', 'renderSkipped', 'timings', 'types', 'rules', 'ruleHits', 'abap2ui5'],
        properties: {
          ...counts(['abap', 'xml', 'builder', 'emptyViews', 'emptyApps', 'appsWithoutView', 'interfaceOnly', 'documents', 'controls', 'aggregations', 'attributes', 'bindings', 'icons', 'depth', 'paths', 'pathsOpaque', 'readInPart', 'unread', 'rendered', 'renderSkipped'], {
            abap: 'ABAP classes read as classes of the corpus (not counting `interfaceOnly`).',
            xml: 'View and fragment XML files.',
            builder: 'ABAP classes that build a view with z2ui5_cl_ui5_view_builder.',
            emptyViews: 'Builder classes whose reconstruction produced no document - the number that says the gate is not seeing the corpus.',
            emptyApps: 'Of `emptyViews`, the APP classes (`results[].emptyView`): what --fail-on-unresolved fails on.',
            appsWithoutView: 'App classes whose view is built in another class (`results[].appWithoutView`): judged by the source-side and lifecycle rules only.',
            interfaceOnly: 'Class includes and classes that are no app and build no view, read only for the abap2UI5 interface methods they implement (`results[].interfaceOnly`).',
            documents: 'View documents reconstructed or read.',
            controls: 'Controls judged.',
            aggregations: 'Aggregation tags judged.',
            attributes: 'Attributes judged.',
            bindings: 'Attribute values holding a binding.',
            icons: 'Attribute values holding an sap-icon:// URI.',
            depth: 'Deepest nesting of any document.',
            paths: 'Binding paths the property gate asked the derived model about.',
            pathsOpaque: 'Of `paths`, those into a type the class does not declare: not judged.',
            readInPart: 'Sources whose view was read in part (an unread note; `results[].unread`).',
            unread: 'Values and calls the reconstructor could not read, over all sources.',
            rendered: 'Documents the render gate loaded. 0 under --no-render.',
            renderSkipped: 'Results the render gate skipped (`results[].skippedRender`).',
          }),
          timings: { type: 'object', additionalProperties: { type: 'number' }, description: 'Under --timing: label -> milliseconds (one decimal), slowest first - every rule as `rule:<id>`, the passes around them. {} without --timing.' },
          types: { $ref: '#/definitions/countMap', description: 'Control name -> occurrences, most frequent first. Only here: per result it would repeat every name over a corpus.' },
          rules: { $ref: '#/definitions/countMap', description: 'Rule id -> problems reported (after the rules block, directives and the baseline), most first. Render errors count as `render-error`.' },
          ruleHits: { $ref: '#/definitions/countMap', description: 'Rule id -> findings the gate produced BEFORE the rules block, directives and the baseline suppressed anything, most first.' },
          abap2ui5: {
            type: ['object', 'null'],
            description: 'The abap2UI5 release the sources need at least: the newest `since` among the dated abap2UI5 names they use, with those names newest first. null when no source uses one.',
            required: ['minimum', 'uses'],
            properties: {
              minimum: { type: 'string', description: 'A release (`1.151.0`), or `main` / `DEV` for a name in no release yet.' },
              uses: { type: 'array', minItems: 1, items: { $ref: '#/definitions/abap2ui5Use' } },
            },
          },
        },
      },
      resultStats: {
        type: 'object',
        description: 'The structural profile of this source - the per-result parts of the run summary, without the control histogram.',
        required: ['documents', 'controls', 'aggregations', 'attributes', 'bindings', 'icons', 'depth', 'rendered', 'paths', 'pathsOpaque'],
        properties: counts(['documents', 'controls', 'aggregations', 'attributes', 'bindings', 'icons', 'depth', 'rendered', 'paths', 'pathsOpaque'], {
          documents: 'Documents reconstructed (ABAP) or read (XML).',
          controls: 'Controls judged.',
          aggregations: 'Aggregation tags judged.',
          attributes: 'Attributes judged.',
          bindings: 'Attribute values holding a binding.',
          icons: 'Attribute values holding an sap-icon:// URI.',
          depth: 'Deepest nesting.',
          rendered: 'Documents the render gate loaded.',
          paths: 'Binding paths asked about.',
          pathsOpaque: 'Binding paths into a type the class does not declare: not judged.',
        }),
      },
      result: {
        type: 'object',
        description: 'The verdict on one source. The reconstructed documents and the model stay out of the report - they can be megabytes.',
        required: ['file', 'kind', 'usesBuilder', 'findings', 'renderErrors', 'skippedRender', 'helperTokens', 'notes', 'unread'],
        properties: {
          file: { type: 'string', description: 'The path as the file was collected (relative when it was named relatively).' },
          kind: { enum: ['abap', 'xml'], description: 'An ABAP class, or a view/fragment XML file.' },
          usesBuilder: { type: 'boolean', description: 'Whether the class calls z2ui5_cl_ui5_view_builder. true for XML.' },
          findings: { type: 'array', items: { $ref: '#/definitions/finding' }, description: 'What the property gate and the source rules report, after the rules block, directives and the baseline.' },
          renderErrors: { type: 'array', items: { type: 'string' }, description: 'Render-gate failures: what XMLView.create threw. Empty under --no-render.' },
          renderSeverity: { ...severity, description: 'Present when the config\'s rules[\'render-error\'] gives render errors a severity: what `renderErrors` count as. Without it they are errors.' },
          skippedRender: { type: 'boolean', description: 'The render gate skipped this source (view parts built in helper methods it cannot attribute).' },
          helperTokens: { ...count, description: 'View parts built in helper methods the reconstruction could not attribute.' },
          notes: { type: 'array', items: { type: 'string' }, description: 'What the reconstructor and the run say about this source, as text.' },
          unread: { type: 'array', items: { $ref: '#/definitions/unreadNote' }, description: 'Each unread note of `notes` (`unresolved …` / `unparsed …`) again, with where it was written: a value or a call no rule judged. Empty for XML.' },
          emptyView: { const: true, description: 'Present on an APP class that opened a builder and produced no view - what --fail-on-unresolved fails on beside `unread`.' },
          appWithoutView: { const: true, description: 'Present on an app class whose view is built in another class: judged by the source-side and lifecycle rules only, no view was checked.' },
          interfaceOnly: { const: true, description: 'Present on a class include, or a class that is no app and builds no view, read only for the abap2UI5 interface methods it implements. Collected without --all-classes; not counted in `stats.abap`.' },
          inheritedView: { type: 'array', minItems: 1, items: { type: 'string' }, description: 'Present on an app by inheritance that builds no view itself: the ancestors whose view it was judged against, nearest first.' },
          stats: { $ref: '#/definitions/resultStats' },
          abap2ui5Uses: { type: 'array', minItems: 1, items: { $ref: '#/definitions/abap2ui5Use' }, description: 'Present on an ABAP source that uses a dated abap2UI5 name: those names, newest first - what `stats.abap2ui5` is made of.' },
        },
      },
      finding: {
        type: 'object',
        description: 'One finding. The fields listed are common to every rule; a rule adds fields of its own (`since`, `allowed`, `replacement`, …), which this schema leaves open - `--explain <type>` says what a rule reports.',
        required: ['type', 'severity', 'message', 'url'],
        properties: {
          type: { type: 'string', pattern: ruleIdPattern, description: 'The rule id - what a config rules block, a directive and a baseline key name.' },
          severity: { $ref: '#/definitions/severity' },
          message: { type: 'string', description: 'The sentence the stylish report prints.' },
          url: { type: 'string', format: 'uri', description: 'The rule\'s card on the rules page.' },
          offset: { ...count, description: 'Character offset into the checked file. Absent where the finding has no place in it (a view part inlined from a helper method).' },
          line: { type: 'integer', minimum: 1, description: '1-based line, with `column`. Absent with `offset`.' },
          column: { type: 'integer', minimum: 1, description: '1-based column; a leading byte-order mark is not counted.' },
          control: { type: 'string', description: 'The control the finding is about. Part of the baseline key.' },
          member: { type: 'string', description: 'The property, aggregation, event or other member the finding is about. Part of the baseline key; never a position.' },
          value: { type: ['string', 'number'], description: 'The value the finding is about (a written value, a binding path, a length). Part of the baseline key; never a position.' },
          fixes: { type: 'array', items: { $ref: '#/definitions/fix' }, description: 'Present on a finding whose correction is mechanical: what --fix applies.' },
        },
        additionalProperties: true,
      },
      fix: {
        type: 'object',
        description: 'One edit: replace the characters [start, end) of the checked source with `text`.',
        required: ['start', 'end', 'text'],
        properties: {
          start: count,
          end: count,
          text: { type: 'string' },
        },
      },
      unreadNote: {
        type: 'object',
        required: ['line', 'column', 'text'],
        properties: {
          line: { type: 'integer', minimum: 1 },
          column: { type: 'integer', minimum: 1 },
          text: { type: 'string', description: 'The note, exactly as it stands in `notes`.' },
        },
      },
      abap2ui5Use: {
        type: 'object',
        description: 'A dated abap2UI5 name as a person writes it, and the release that brought it.',
        required: ['name', 'since'],
        properties: {
          name: { type: 'string', description: 'E.g. `component_path( )`, `cs_event-stop_timer`, `nav_app_leave( keep_messages = )`.' },
          since: { type: 'string', description: 'A release, or `main` / `DEV` for a name in no release yet.' },
        },
      },
      unresolved: {
        type: 'object',
        description: 'Present under --fail-on-unresolved (config failOnUnresolved): what the flag counted, and whether it failed the run - so a document saying `failing: 0` next to exit 1 names its reason.',
        required: ['readInPart', 'unread', 'emptyViews', 'fails'],
        properties: {
          readInPart: { ...count, description: 'Sources whose view was read in part (`stats.readInPart`).' },
          unread: { ...count, description: 'Values and calls left unread (`stats.unread`).' },
          emptyViews: { ...count, description: 'App classes with builder calls and no view (`stats.emptyApps`).' },
          fails: { type: 'boolean', description: 'Whether it failed the run: something was counted, and failOn is not never.' },
        },
      },
      baseline: {
        type: 'object',
        description: 'Present when a baseline was applied (--baseline, config baseline, or abap2ui5lint-baseline.json found by default) - also on a run that collected no file.',
        required: ['file', 'suppressed', 'byRule', 'stale', 'falsePositives'],
        properties: {
          file: { type: 'string', description: 'The baseline file, as the run names it.' },
          suppressed: { ...count, description: 'Findings the baseline suppressed (not in `results`).' },
          byRule: { $ref: '#/definitions/countMap', description: 'Rule id -> suppressed findings.' },
          stale: {
            type: 'array',
            description: 'Entries whose finding is gone. Each fails the run on its own (not under failOn never).',
            items: {
              type: 'object',
              required: ['key', 'count'],
              properties: {
                key: { type: 'string', description: 'The baseline key: `file|rule|control|member|value`.' },
                count: { type: 'integer', minimum: 1, description: 'How many findings of that key are gone.' },
              },
            },
          },
          falsePositives: { ...count, description: 'Of `suppressed`, the findings under an entry marked as a false positive - a defect of a rule, not debt.' },
        },
      },
    },
  };
}

/* ── the run the generator checks the schema against ───────────────────── */

/* One run's input to formatJson( ) with every conditional field switched on:
 * the CLI's options (failOn, unresolved, baseline) and results that carry
 * every field a result can carry. Three results, because no one source is an
 * app with a view, an app without one and an interface implementation at
 * once. Field VALUES only have to be well-formed; what matters is which keys
 * there are. */
const finding = {
  type: 'invalid-property-value', severity: 'error', message: 'sap.m.Button.type: \'Bad\' is not a ButtonType', url: 'https://abap2ui5.github.io/linter/#invalid-property-value',
  offset: 120, line: 9, column: 7, control: 'sap.m.Button', member: 'type', value: 'Bad',
  fixes: [{ start: 130, end: 133, text: 'Emphasized' }],
  allowed: ['Default', 'Emphasized'],
};
const resultStats = { documents: 1, controls: 3, aggregations: 1, attributes: 6, bindings: 2, icons: 1, depth: 3, rendered: 1, paths: 2, pathsOpaque: 1, types: { 'sap.m.Page': 1, 'sap.m.Button': 1 } };
const bare = { documents: 0, controls: 0, aggregations: 0, attributes: 0, bindings: 0, icons: 0, depth: 0, rendered: 0, paths: 0, pathsOpaque: 0, types: {} };

export const SAMPLE = {
  results: [
    {
      file: 'src/zcl_app.clas.abap', kind: 'abap', usesBuilder: true,
      findings: [finding], renderErrors: ['Error: failed to load \'sap/m/Bad.js\''], renderSeverity: 'warning', skippedRender: false, helperTokens: 0,
      notes: ['unresolved attribute value: lv_x'], unread: [{ line: 12, column: 5, text: 'unresolved attribute value: lv_x' }],
      inheritedView: ['zcl_app_base'], stats: resultStats, abap2ui5Uses: [{ name: 'component_path( )', since: '1.151.0' }],
      timings: { 'rule:invalid-property-value': 0.42 }, ruleHits: { 'invalid-property-value': 2 },
    },
    {
      file: 'src/zcl_empty.clas.abap', kind: 'abap', usesBuilder: true, appWithoutView: true, emptyView: true,
      findings: [], renderErrors: [], skippedRender: true, helperTokens: 1, notes: [], unread: [], stats: bare,
    },
    {
      file: 'src/zcl_exit.clas.testclasses.abap', kind: 'abap', usesBuilder: false, interfaceOnly: true,
      findings: [], renderErrors: [], skippedRender: false, helperTokens: 0, notes: [], unread: [], stats: bare,
    },
  ],
  opt: {
    failOn: 'warning',
    unresolved: { readInPart: 1, unread: 1, emptyViews: 1, fails: true },
    baseline: { file: 'abap2ui5lint-baseline.json', suppressed: 3, byRule: { 'missing-accessibility': 3 }, staleEntries: [{ key: 'src/zcl_app.clas.abap|unknown-property|sap.m.Page|titel|', count: 1 }], falsePositives: 1 },
  },
};
