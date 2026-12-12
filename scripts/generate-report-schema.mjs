#!/usr/bin/env node
/*
 * generate-report-schema — data/report.schema.json, the JSON schema of the
 * document `abap2ui5lint --format json` prints (and `--json-out` writes).
 *
 * The 1.0 promise for `--format json` is "fields only added, never removed or
 * retyped" (docs/agents/release.md); a published schema is what lets a
 * consumer hold the linter to it. Generated like the config schema
 * (scripts/generate-schema.mjs), so it cannot drift:
 *
 *   - what the code decides is read from the code: the shape version
 *     (JSON_SCHEMA_VERSION), the severities, the URL (reportSchemaUrl( ),
 *     the same function that writes the document's `$schema`), the form of
 *     a rule id (checked against every id of the registry);
 *   - what only prose can say - the fields, their meaning, the option an
 *     optional one appears under - is written in ONE module,
 *     scripts/report-schema.source.mjs, and checked against formatJson( )'s
 *     own output for that module's SAMPLE run before anything is written:
 *     the document has to fit the schema with every object closed, and every
 *     field the schema describes has to occur in it. Either failing is exit 1,
 *     with --check too.
 *
 *   node scripts/generate-report-schema.mjs           write the file
 *   node scripts/generate-report-schema.mjs --check   exit 1 if the committed
 *                                                     file is stale
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { SEVERITIES, RULES, RENDER_RULE } from '../lib/findings.mjs';
import { JSON_SCHEMA_VERSION, REPORT_SCHEMA_FILE, reportSchemaUrl, formatJson, summarize } from '../lib/report.mjs';
import { reportSchema, SAMPLE } from './report-schema.source.mjs';
import { validate, schemaKeywords } from './validate-report.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const REPORT_SCHEMA_PATH = path.join(ROOT, REPORT_SCHEMA_FILE);
export const VERSION = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;

/* kebab-case, ui5lint's form (docs/agents/output.md). A pattern and not an
 * enum of today's ids: rules are added in minors, and an enum would make every
 * newer document invalid under an older release's schema. */
const RULE_ID = '^[a-z0-9]+(?:-[a-z0-9]+)*$';

export function buildReportSchema() {
  const badIds = [...RULES, RENDER_RULE].filter((id) => !new RegExp(RULE_ID).test(id));
  if (badIds.length) throw new Error(`rule ids outside ${RULE_ID}: ${badIds.join(', ')}`);
  return reportSchema({ id: reportSchemaUrl(VERSION), schemaVersion: JSON_SCHEMA_VERSION, severities: [...SEVERITIES], ruleIdPattern: RULE_ID });
}

/** The document formatJson( ) writes for the source module's SAMPLE run. */
export function sampleDocument() {
  const summary = { ...summarize(SAMPLE.results), failing: 1 };
  return JSON.parse(formatJson(SAMPLE.results, summary, SAMPLE.opt));
}

/** The properties `schema` describes that never occur in `doc`, as
 *  `<definition or root>.<property>` - a field formatJson( ) does not write
 *  (any more), or a conditional one SAMPLE does not switch on. */
export function undescribedCoverage(schema, doc) {
  const seen = new Map(); // object schema -> keys met in the document
  const stack = [[schema, doc]];
  while (stack.length) {
    const [s, v] = stack.pop();
    if (!s || typeof s !== 'object') continue;
    if (s.$ref) stack.push([schema.definitions[s.$ref.split('/').pop()], v]);
    if (Array.isArray(v) && s.items) for (const item of v) stack.push([s.items, item]);
    if (v && typeof v === 'object' && !Array.isArray(v)) {
      if (s.properties && !seen.has(s)) seen.set(s, new Set());
      for (const [k, item] of Object.entries(v)) {
        if (s.properties && Object.hasOwn(s.properties, k)) { seen.get(s).add(k); stack.push([s.properties[k], item]); }
        else if (typeof s.additionalProperties === 'object') stack.push([s.additionalProperties, item]);
      }
    }
  }
  const missing = [];
  const visit = (s, where) => {
    if (!s || typeof s !== 'object') return;
    if (s.properties) {
      for (const [k, p] of Object.entries(s.properties)) {
        if (!seen.get(s)?.has(k)) missing.push(`${where}.${k}`);
        visit(p, `${where}.${k}`);
      }
    }
    if (s.items) visit(s.items, `${where}[]`);
  };
  visit(schema, 'root');
  for (const [name, def] of Object.entries(schema.definitions ?? {})) visit(def, name);
  return missing;
}

/** What is wrong between the schema and formatJson( ): [] when they agree. */
export function driftOf(schema) {
  const doc = sampleDocument();
  return [
    ...schemaKeywords(schema).map((k) => `the schema uses '${k}', which scripts/validate-report.mjs does not implement`),
    ...validate(schema, doc, { closed: true }).map((e) => `formatJson( ) writes what the schema does not describe - ${e}`),
    ...undescribedCoverage(schema, doc).map((p) => `the schema describes ${p}, which formatJson( ) did not write for SAMPLE`),
  ];
}

export const render = () => `${JSON.stringify(buildReportSchema(), null, 2)}\n`;

const invokedDirectly = process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  const drift = driftOf(buildReportSchema());
  if (drift.length) {
    console.error(`${REPORT_SCHEMA_FILE}: scripts/report-schema.source.mjs and formatJson( ) in lib/report.mjs disagree:`);
    for (const d of drift) console.error(`  ${d}`);
    process.exit(1);
  }
  const text = render();
  if (process.argv.includes('--check')) {
    const current = fs.existsSync(REPORT_SCHEMA_PATH) ? fs.readFileSync(REPORT_SCHEMA_PATH, 'utf8') : '';
    if (current !== text) {
      console.error(`${REPORT_SCHEMA_FILE} is stale — run: npm run generate-report-schema`);
      process.exit(1);
    }
    console.log(`${REPORT_SCHEMA_FILE} is up to date`);
  } else {
    fs.writeFileSync(REPORT_SCHEMA_PATH, text);
    console.log(`wrote ${REPORT_SCHEMA_FILE}`);
  }
}
