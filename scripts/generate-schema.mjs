#!/usr/bin/env node
/*
 * generate-schema — data/abap2ui5lint.schema.json from the rule registry.
 *
 * abaplint's config gets editor completion because a JSON schema describes
 * it; ours is generated so the rule list in the schema can never drift from
 * the rule list in lib/findings.mjs. The way a repo should point at it is the
 * INSTALLED copy, which is what `abap2ui5lint --init` writes where the linter
 * is installed (the path from the new file to it, e.g.):
 *
 *   { "$schema": "./node_modules/@abap2ui5/linter/data/abap2ui5lint.schema.json" }
 *
 * A URL works too, but pick a versioned one - `main` gives the editor rules the
 * pinned CLI does not have. --init writes the unpkg URL of its own version
 * where there is no install to point at (npx, a global install). The `$id`
 * below is versioned for the same reason.
 *
 *   node scripts/generate-schema.mjs           write the file
 *   node scripts/generate-schema.mjs --check   exit 1 if the committed file
 *                                              is stale (the test uses this)
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { RULES, SEVERITIES, defaultSeverityOf, RENDER_RULE } from '../lib/findings.mjs';
import { BADGE_KINDS } from '../lib/report.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const SCHEMA_FILE = path.join(ROOT, 'data', 'abap2ui5lint.schema.json');
export const VERSION = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).version;

const severity = { enum: [...SEVERITIES] };

export function buildSchema() {
  const rules = {};
  for (const id of RULES) {
    rules[id] = {
      $ref: '#/definitions/rule',
      description: `abap2UI5 linter rule '${id}' — default severity: ${defaultSeverityOf(id)}`,
    };
  }
  // the render gate's pseudo-rule: waive or downgrade render failures per
  // file instead of switching the gate off wholesale with `render: false`
  rules[RENDER_RULE] = {
    $ref: '#/definitions/rule',
    description: "render-gate failures — false or a matching 'exclude' waives them (a waived file that renders clean is called out as stale), a severity decides what they count as. Default severity: error",
  };
  return {
    $schema: 'http://json-schema.org/draft-07/schema#',
    /* Versioned, not `main`. A `$id` on the moving branch recreates exactly the
     * skew `--init` exists to solve: an editor validating a pinned CLI's config
     * against whatever rules main happens to hold, so a rule id the installed
     * version does not have completes cleanly and then fails loudly on the
     * command line. The tag is pushed by the release workflow, so this URL is
     * resolvable for every published version and never moves under a reader. */
    $id: `https://raw.githubusercontent.com/abap2UI5/linter/v${VERSION}/data/abap2ui5lint.schema.json`,
    title: 'abap2ui5lint.jsonc',
    description: 'Configuration for abap2UI5 linter (https://github.com/abap2UI5/linter)',
    type: 'object',
    additionalProperties: false,
    properties: {
      $schema: { type: 'string', description: 'URL of this schema — editor completion only' },
      extends: {
        type: 'string',
        description: 'A preset - "abap2ui5:recommended" (the defaults), "abap2ui5:strict" (hints fail, the house chain layout and the size-limit rule on), "abap2ui5:with-abaplint" (the rules abaplint decides too are off - for a repository that runs both), "abap2ui5:adopt" (only errors fail) - or the path (relative to this config) of another abap2ui5lint.jsonc/.json whose settings are the base. This file wins per key; the two "rules" blocks merge per rule id. Chains follow; a cycle is refused.',
        examples: ['abap2ui5:recommended', 'abap2ui5:strict', 'abap2ui5:adopt', 'abap2ui5:with-abaplint'],
      },
      paths: {
        type: 'array',
        items: { type: 'string' },
        description: 'Files or directories to check. Used only when the CLI got no positional paths.',
      },
      ignore: {
        type: 'array',
        items: { type: 'string', format: 'regex' },
        description: 'Regex patterns; a path reached by a directory walk that one of them matches is not collected at all. Repo-level counterpart of rules[id].exclude, which is per rule. A path named explicitly on the command line is still checked.',
      },
      ui5: {
        type: 'string',
        pattern: '^\\d+\\.\\d+(\\.\\d+)?$',
        description: 'The UI5 version the target system runs. Controls and members introduced later are reported; deprecations are reported once in effect at this version.',
      },
      minUi5: { type: 'string', pattern: '^\\d+\\.\\d+(\\.\\d+)?$', description: 'Alias of "ui5".' },
      deprecatedAt: {
        type: 'string',
        pattern: '^\\d+\\.\\d+(\\.\\d+)?$',
        description: 'The deprecation horizon past "ui5", e.g. "1.136" (the legacy-free baseline). Deprecations that take effect after the target and up to this version are reported as deprecated-after-target hints, naming the replacement and whether the target has it yet. Must not be below "ui5".',
      },
      abap2ui5: {
        type: 'string',
        pattern: '^\\d+\\.\\d+\\.\\d+$',
        description: 'The abap2UI5 release the app runs on, e.g. "1.140.0" - the version constant of z2ui5_if_app on that system. A client API name added after it (a cs_event constant, a client method) is reported as abap2ui5-api-too-new: the class does not activate there. Leave it out and nothing is judged against a release.',
      },
      abap2ui5Manifest: {
        type: 'string',
        minLength: 1,
        description: 'The path (relative to this config) of a manifest of abap2UI5\'s closed sets, in the format of its .github/shared/linter-manifest.json. The frontend actions, formatters, companion controls, released objects and the other closed sets of the run are read from it instead of the manifest this linter release bundles - so the framework\'s own CI judges its samples against the sets it just generated, and an app pinned to a framework commit against that commit\'s. A file of another schema or missing a set fails the run.',
        examples: ['.github/shared/linter-manifest.json'],
      },
      distribution: {
        enum: ['sapui5', 'openui5'],
        description: 'Which distribution the target system serves. On "openui5", controls from SAPUI5-only libraries are errors; on "sapui5" they are not reported at all. Leave the key out and they are hints - the run cannot tell which system you deploy to.',
      },
      allow: {
        type: 'array',
        items: { type: 'string' },
        description: 'Control or control.member names accepted despite the version floor, e.g. "sap.m.Avatar.displaySize".',
      },
      render: {
        anyOf: [
          { type: 'boolean', description: 'false skips the render gate (no browser needed); true requires it.' },
          {
            type: 'object',
            additionalProperties: false,
            required: ['pages'],
            properties: {
              pages: { type: 'integer', minimum: 1, description: 'Size of the render gate’s page pool (default 4). Each page carries its own UI5 boot; a corpus render divides its wall clock by roughly the pool size.' },
            },
            description: 'Require the render gate and size its page pool.',
          },
        ],
        description: 'false skips the render gate (no browser needed); true requires it; { "pages": N } requires it and sizes its page pool (default 4).',
      },
      properties: { type: 'boolean', description: 'false skips the property gate.' },
      allClasses: {
        type: 'boolean',
        description: 'true collects every .clas.abap, not only the classes that build a view; a class that builds no view is judged by the source-side rules alone (the abapGit round-trip family, the activation and hygiene rules, the released-API check). Same as --all-classes.',
      },
      cache: {
        type: 'boolean',
        description: 'true stores each file’s result across runs and replays it while nothing relevant changed (file content, linter version, metadata snapshot, resolved settings). Same as --cache; --cache-location names the file (default .abap2ui5lintcache).',
      },
      failOn: {
        enum: [...SEVERITIES, 'never'],
        description: 'Lowest severity that fails the build. Everything is always reported — this only decides the exit code.',
      },
      maxWarnings: {
        type: 'integer',
        minimum: 0,
        description: 'More warnings than this fail the run, whatever failOn says - except never (--advisory), which promises exit 0 (same as --max-warnings). The way to fail on errors only while still capping the warning debt.',
      },
      failOnUnresolved: {
        type: 'boolean',
        description: 'true fails the run when part of a view was never judged: a value or a call the reconstructor could not read (the read in part line of the run summary), or an app class that opened a builder and produced no view. A helper class that builds no document of its own, and an app whose view comes from another class, do not count. Not under failOn never (--advisory). Same as --fail-on-unresolved.',
      },
      baseline: {
        type: 'string',
        description: 'Path (relative to this config) of the baseline file: findings frozen at adoption time are suppressed, new findings fail, a stale entry fails too. Create/refresh it with --update-baseline.',
      },
      badge: {
        anyOf: [
          { type: 'string', description: 'Path (relative to this config) of the shields.io endpoint JSON to write. Writes the verdict badge.' },
          { $ref: '#/definitions/badge' },
          { type: 'array', items: { $ref: '#/definitions/badge' }, description: 'One entry per badge kind.' },
        ],
        description: 'Write shields.io endpoint JSON for every run, so the README can show what the corpus IS ("abap2UI5 | 148 apps · 172 views · 2,176 controls") and what the gate said about it ("check-abap2UI5 | 205 rules passed").',
      },
      rules: {
        type: 'object',
        additionalProperties: false,
        description: 'Per rule: false to switch it off, a severity string, or { severity, exclude }.',
        properties: rules,
      },
    },
    definitions: {
      badge: {
        type: 'object',
        additionalProperties: false,
        required: ['file'],
        properties: {
          kind: { enum: [...BADGE_KINDS], description: '"corpus" (what the repository is, blue) or "checks" (what the gate said, green/red). Default: "checks".' },
          file: { type: 'string', description: 'Path (relative to this config) of the endpoint JSON to write.' },
          label: { type: 'string', description: 'Left half of the badge. Default: "abap2UI5" for corpus, "check-abap2UI5" for checks.' },
          logo: { type: ['string', 'null'], description: 'simple-icons logo name, or null for none. Default: none.' },
          labelColor: { type: 'string', description: 'Colour of the left half. Default: shields grey "555".' },
        },
      },
      rule: {
        anyOf: [
          { type: 'boolean', description: 'false switches the rule off' },
          { ...severity, description: 'severity override' },
          {
            type: 'object',
            additionalProperties: false,
            properties: {
              severity: { ...severity, description: 'severity override' },
              exclude: {
                type: 'array',
                items: { type: 'string', format: 'regex' },
                description: 'File regex patterns this rule is not applied to, case insensitive.',
              },
            },
          },
        ],
      },
    },
  };
}

export const render = () => `${JSON.stringify(buildSchema(), null, 2)}\n`;

const invokedDirectly = process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  const text = render();
  if (process.argv.includes('--check')) {
    const current = fs.existsSync(SCHEMA_FILE) ? fs.readFileSync(SCHEMA_FILE, 'utf8') : '';
    if (current !== text) {
      console.error('data/abap2ui5lint.schema.json is stale — run: npm run generate-schema');
      process.exit(1);
    }
    console.log('data/abap2ui5lint.schema.json is up to date');
  } else {
    fs.writeFileSync(SCHEMA_FILE, text);
    console.log(`wrote ${path.relative(ROOT, SCHEMA_FILE)} (${RULES.length} rules)`);
  }
}
