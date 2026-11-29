#!/usr/bin/env node
/*
 * corpus-snapshot — what the linter makes of a corpus, as one comparable file.
 *
 *   node scripts/corpus-snapshot.mjs <corpus-dir> <out-file> [--linter <checkout>]
 *
 * One line per collected file: the documents the reconstructor built from it
 * and every finding it carries (without the message text, which is prose),
 * sorted, with every opt-in rule switched on and the render gate off. Two
 * snapshots of the same corpus taken from two checkouts are byte-identical
 * exactly when a change moved neither a reconstructed view nor a finding:
 *
 *   git worktree add ../linter-main main
 *   node scripts/corpus-snapshot.mjs ../samples-controls/src /tmp/a.txt --linter ../linter-main
 *   node scripts/corpus-snapshot.mjs ../samples-controls/src /tmp/b.txt
 *   cmp /tmp/a.txt /tmp/b.txt
 *
 * The gate for a change to the reconstructor or the shared model that is
 * meant to change nothing ("Rules of the trade", docs/agents/roadmap.md);
 * for one that is meant to change something, the diff is the measurement.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const at = args.indexOf('--linter');
const root = at >= 0 ? path.resolve(args.splice(at, 2)[1]) : path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const [corpus, out] = args;
if (!corpus || !out) {
  console.error('usage: node scripts/corpus-snapshot.mjs <corpus-dir> <out-file> [--linter <checkout>]');
  process.exit(2);
}
const { checkFiles, collectFiles } = await import(pathToFileURL(path.join(root, 'lib', 'index.mjs')).href);
const { OPT_IN } = await import(pathToFileURL(path.join(root, 'lib', 'findings.mjs')).href);
const rules = Object.fromEntries([...(OPT_IN ?? [])].map((id) => [id, true]));
const collected = collectFiles([corpus]);
const files = Array.isArray(collected) ? collected : collected.files;
const results = await checkFiles(files, { render: false, jobs: 1, rules });
const lines = results.map((r) => JSON.stringify({
  file: path.relative(corpus, r.file ?? ''),
  docs: r.docs ?? null,
  findings: (r.findings ?? []).map(({ message, url, ...f }) => JSON.stringify(f)).sort(),
})).sort();
fs.writeFileSync(out, `${lines.join('\n')}\n`);
const count = (key) => results.reduce((n, r) => n + (r[key]?.length ?? 0), 0);
console.error(`${results.length} files, ${count('docs')} documents, ${count('findings')} findings -> ${out}`);
