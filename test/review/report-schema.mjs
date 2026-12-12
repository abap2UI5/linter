/*
 * The published schema of `--format json` (2026-12): data/report.schema.json,
 * the one open item of the 1.0 criteria (docs/agents/release.md). Generated
 * by scripts/generate-report-schema.mjs from scripts/report-schema.source.mjs
 * and checked here the way the config schema is - plus what a config schema
 * does not need: the REAL output of the CLI has to fit it.
 *
 *   1. the committed file is what the generator writes, its `$id` names a
 *      release, the package serves it, and it uses only keywords the
 *      validator implements
 *   2. the validator (scripts/validate-report.mjs - the package has no JSON
 *      Schema library and takes none) refuses what does not fit, so a pass
 *      below is a verdict and not an empty loop
 *   3. the source module and formatJson( ) agree: the generator's SAMPLE run
 *      fits CLOSED, and every field the schema describes occurs in it
 *   4. the fixtures run fits - with `$schema` naming this schema - and so do
 *      a run with a baseline and --fail-on-unresolved, and an empty run
 *   5. a --no-render run over samples-controls fits, where a checkout of it
 *      is beside this one (ABAP2UI5LINT_SAMPLES_CONTROLS names another place)
 */
import cp from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { render, buildReportSchema, driftOf, REPORT_SCHEMA_PATH } from '../../scripts/generate-report-schema.mjs';
import { validate, schemaKeywords } from '../../scripts/validate-report.mjs';
import { reportSchemaUrl, REPORT_SCHEMA_FILE } from '../../lib/report.mjs';

export default function ({ section, assert, f, FIX, tempDir }) {
  const ROOT = path.join(FIX, '..', '..');
  const CLI = path.join(ROOT, 'cli.mjs');
  const ENV = { ...process.env, NO_COLOR: '1', GITHUB_ACTIONS: '' };
  const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8'));
  const schema = () => JSON.parse(fs.readFileSync(REPORT_SCHEMA_PATH, 'utf8'));
  const report = (args, cwd = ROOT) => {
    const r = cp.spawnSync('node', [CLI, ...args, '--no-render', '--no-progress', '--format', 'json'], { cwd, encoding: 'utf8', env: ENV, maxBuffer: 256 * 1024 * 1024 });
    let doc = null;
    try { doc = JSON.parse(r.stdout); } catch { /* reported by the caller */ }
    return { doc, code: r.status, err: r.stderr ?? '' };
  };
  const fits = (doc) => validate(schema(), doc, { closed: true });

  section('report schema: generated, versioned, published', () => {
    assert(fs.readFileSync(REPORT_SCHEMA_PATH, 'utf8') === render(), `report schema: ${REPORT_SCHEMA_FILE} is in sync (npm run generate-report-schema)`);
    const check = cp.spawnSync('node', [path.join(ROOT, 'scripts', 'generate-report-schema.mjs'), '--check'], { encoding: 'utf8' });
    assert(check.status === 0, `report schema: generate-report-schema --check agrees, from the command line (${check.stderr.trim().slice(0, 300)})`);
    const s = schema();
    assert(s.$id === `https://raw.githubusercontent.com/abap2UI5/linter/v${pkg.version}/data/report.schema.json` && s.$id === reportSchemaUrl(pkg.version),
      `report schema: the $id names a release, not a branch (${s.$id})`);
    assert(s.$schema === 'http://json-schema.org/draft-07/schema#' && JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'abap2ui5lint.schema.json'), 'utf8')).$schema === s.$schema,
      'report schema: the same draft as the config schema');
    assert(pkg.exports['./report-schema'] === `./${REPORT_SCHEMA_FILE}` && pkg.files.includes('data/'),
      'report schema: exported as ./report-schema and shipped with data/');
    assert(!schemaKeywords(s).length, `report schema: every keyword it uses is one the validator implements (${schemaKeywords(s).join(', ') || 'none beyond'})`);
    const scripts = fs.readFileSync(path.join(ROOT, 'scripts', 'generate.mjs'), 'utf8');
    assert(/'generate-report-schema\.mjs'/.test(scripts), 'report schema: npm run generate (and its --check) runs the generator');
  });

  section('report schema: the validator refuses what does not fit', () => {
    const s = buildReportSchema();
    const why = (doc, closed = true) => validate(s, doc, { closed }).join(' | ');
    assert(/'results' is required/.test(why({ schemaVersion: 1 })), `a missing required field (${why({ schemaVersion: 1 }).slice(0, 120)})`);
    assert(/must be 1/.test(why({ schemaVersion: 2 })), 'another schemaVersion');
    assert(/is string, not integer/.test(why({ files: '3' })), 'a retyped count');
    assert(/is not one of/.test(why({ failOn: 'fatal' })), 'a value outside an enum');
    assert(/below 0/.test(why({ failing: -1 })), 'a count below zero');
    assert(/does not match/.test(why({ results: [{ findings: [{ type: 'Not_A_Rule' }] }] })), 'a rule id that is not one');
    assert(/\/results\/0\/surprise: not described/.test(why({ results: [{ surprise: 1 }] })), 'closed: a result field the schema does not describe');
    assert(!/surprise/.test(why({ results: [{ surprise: 1 }] }, false)), 'open: the published reading admits it');
    assert(!/ruleSpecific/.test(why({ results: [{ findings: [{ ruleSpecific: 1 }] }] })), 'a finding\'s rule-specific field is admitted even closed');
    assert(/does not implement/.test(validate({ oneOf: [] }, 1).join()), 'a keyword outside the subset is an error, not a pass');
  });

  section('report schema: the source module and formatJson( ) agree', () => {
    const drift = driftOf(buildReportSchema());
    assert(!drift.length, `report schema: scripts/report-schema.source.mjs describes exactly what formatJson( ) writes (${drift.join('; ') || 'no drift'})`);
  });

  section('report schema: the fixtures run, a baselined one and an empty one fit it', () => {
    const all = report([FIX]);
    assert(all.doc && all.doc.results.length > 50, `the fixtures run prints a document (${all.code}: ${all.err.slice(0, 200)})`);
    const errors = fits(all.doc);
    assert(!errors.length, `the fixtures report fits the schema closed (${errors.slice(0, 5).join('; ') || 'fits'})`);
    assert(all.doc.$schema === reportSchemaUrl(pkg.version), `the document names its schema (${all.doc.$schema})`);
    assert(all.doc.results.some((r) => r.emptyView) && all.doc.results.some((r) => r.abap2ui5Uses) && all.doc.results.some((r) => r.appWithoutView),
      'the fixtures run carries the conditional result fields it can');

    // a baseline with a stale entry, --fail-on-unresolved: the two blocks
    const dir = tempDir('a2l-report-schema-');
    for (const n of ['abaprules.clas.abap', 'structure.clas.abap']) fs.copyFileSync(f(n), path.join(dir, n));
    const write = cp.spawnSync('node', [CLI, '.', '--no-render', '--no-progress', '--update-baseline'], { cwd: dir, encoding: 'utf8', env: ENV });
    const file = path.join(dir, 'abap2ui5lint-baseline.json');
    assert(write.status === 0 && fs.existsSync(file), `the baseline is written (${write.status}: ${write.stderr.slice(0, 200)})`);
    const base = JSON.parse(fs.readFileSync(file, 'utf8'));
    base.findings['abaprules.clas.abap|unknown-property|sap.m.Page|titel|'] = 1;
    fs.writeFileSync(file, JSON.stringify(base));
    const baselined = report(['.', '--fail-on-unresolved', '--baseline', file], dir);
    assert(baselined.doc?.baseline?.stale.length === 1 && baselined.doc?.unresolved,
      `the document carries baseline and unresolved (${JSON.stringify(baselined.doc?.baseline ?? null).slice(0, 200)})`);
    const errs = fits(baselined.doc);
    assert(!errs.length, `the baselined, --fail-on-unresolved report fits the schema closed (${errs.slice(0, 5).join('; ') || 'fits'})`);

    const empty = tempDir('a2l-report-schema-empty-');
    const none = report(['.', '--baseline', file], empty);
    assert(none.doc && none.doc.files === 0 && none.doc.baseline, `an empty run prints its document with the baseline block (${none.err.slice(0, 200)})`);
    const errsEmpty = fits(none.doc);
    assert(!errsEmpty.length, `the empty report fits the schema closed (${errsEmpty.slice(0, 5).join('; ') || 'fits'})`);
  });

  section('report schema: a samples-controls run fits it', () => {
    const corpus = process.env.ABAP2UI5LINT_SAMPLES_CONTROLS || path.join(ROOT, '..', 'samples-controls', 'src');
    if (!fs.existsSync(corpus)) {
      assert(true, `report schema: no samples-controls checkout at ${corpus} - skipped (the downstream workflow validates the app corpora's reports)`);
      return;
    }
    const run = report([corpus]);
    assert(run.doc && run.doc.files > 100, `the corpus run prints a document (${run.code}: ${run.err.slice(0, 200)})`);
    const errors = fits(run.doc);
    assert(!errors.length, `the samples-controls report fits the schema closed (${errors.slice(0, 5).join('; ') || `${run.doc.files} files, fits`})`);
  });
}
