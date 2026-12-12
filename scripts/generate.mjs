#!/usr/bin/env node
/*
 * generate — every OFFLINE generator, in one command.
 *
 *   npm run generate              rewrite every generated file that is stale
 *   npm run generate -- --check   write nothing; exit 1 when any is stale
 *
 * After adding or changing a rule this is the one command to run (the
 * schema, the rule page and the rule map read the registry). The generators
 * that need the network (icons, dependents, abap2ui5-since, the three
 * sync-* scripts) and generate-metadata (it reads the @openui5 packages of
 * linter-render) are left out on purpose: their committed output is the
 * contract, and each has its own script and workflow.
 *
 * The order matters only where one output feeds another: the sets module is
 * read by nothing here, the two schemas by nothing, the rule page and map by the
 * registry alone - so the order below is simply the one the README lists.
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const GENERATORS = [
  'generate-sets.mjs',
  'generate-schema.mjs',
  'generate-report-schema.mjs',
  'generate-rules-page.mjs',
  'generate-rule-map.mjs',
  'generate-compat.mjs',
  'peer-range.mjs',
];

const check = process.argv.includes('--check');
let stale = 0;
for (const script of GENERATORS) {
  const run = spawnSync(process.execPath, [path.join(HERE, script), ...(check ? ['--check'] : [])], { stdio: 'inherit' });
  if (run.status !== 0) stale++;
}
if (stale) {
  console.error(`${stale} of ${GENERATORS.length} generated files ${check ? 'are stale - run npm run generate' : 'failed to generate'}`);
  process.exit(1);
}
