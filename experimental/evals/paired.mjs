// One saved attempt per case. Only the dedicated copies are ever rewritten.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { parseArgs } from 'node:util';

const string = { type: 'string' };
const { values: { input, out, framework } } = parseArgs({
  options: { input: string, out: string, framework: string },
});
if (!input || !out) throw new Error('Supply --input <trial> and --out <new directory>');
const cli = fileURLToPath(new URL('../../cli.mjs', import.meta.url));
function lint(dir, fix = false) {
  const args = [cli, 'src', '--profile', 'agent', '--all-classes', '--no-config', '--format', 'agent', '--no-render', '--fail-on', 'never'];
  if (fix) args.push('--fix-safe');
  const child = spawnSync(process.execPath, args, { cwd: dir, encoding: 'utf8',
    env: { ...process.env, ABAP2UI5LINT_FIX_DRY_RUN: 'false' }, maxBuffer: 32 * 1024 * 1024 });
  if (child.error) throw child.error;
  if (child.status === 2 && child.stderr.includes('verification rejected')) return { rejected: child.stderr.trim() };
  if (child.status !== 0) throw new Error(child.stderr);
  const report = JSON.parse(child.stdout);
  if (!report.summary.files) throw new Error('No classes checked in ' + dir);
  return report;
}

const load = name => import(pathToFileURL(path.resolve(framework, 'tools/app-benchmark', name + '.mjs')));
const harness = framework && await load('grade');
const tasks = framework && [...(await load('cases')).tasks(), ...(await load('transfer')).transferTasks()];
if (framework && fs.existsSync(path.resolve(framework, 'tools/app-benchmark/extension.mjs'))) {
  tasks.push(...(await load('extension')).extensionTasks());
}
const entries = fs.readdirSync(input, { withFileTypes: true })
  .filter(e => e.isDirectory() && fs.existsSync(path.join(input, e.name, '1/src')));
if (!entries.length) throw new Error('Expected <case>/1/src directories');
fs.mkdirSync(out);
const browser = harness && await harness.launch();
const rows = [];
try {
  for (const { name } of entries) {
    const task = tasks && tasks.find(t => t.id === name);
    if (framework && !task) throw new Error('Unknown benchmark task ' + name);
    const dir = path.join(out, name);
    const src = path.join(input, name, '1/src');
    const files = fs.readdirSync(src, { withFileTypes: true }).filter(f => f.isFile() && /\.clas\.abap$/i.test(f.name));
    if (!files.length) throw new Error('Missing class sources for ' + name);
    fs.mkdirSync(path.join(dir, 'src'), { recursive: true });
    for (const file of files) fs.copyFileSync(path.join(src, file.name), path.join(dir, 'src', file.name));
    const evaluate = async () => {
      const lintReport = lint(dir);
      if (lintReport.summary.files !== files.length) throw new Error('Incomplete file coverage for ' + name);
      if (!browser) return { lint: lintReport };
      const { compiled, rendered, passed, reason } = await harness.grade(browser, task, dir);
      return { lint: lintReport, compiled, rendered, passed, reason };
    };
    const before = await evaluate();
    const { rejected } = lint(dir, true);
    const after = await evaluate();
    const changed = files.some(f => !fs.readFileSync(path.join(src, f.name)).equals(fs.readFileSync(path.join(dir, 'src', f.name))));
    const row = { name, before, after, changed, rejected };
    rows.push(row);
    fs.writeFileSync(path.join(dir, 'pair.json'), JSON.stringify(row));
  }
} finally {
  await browser?.close();
}
const totals = phase => ({
  clean: rows.filter(r => !r[phase].lint.summary.totals.error).length,
  browser: browser ? rows.filter(r => r[phase].passed).length : null,
  both: browser ? rows.filter(r => r[phase].passed && !r[phase].lint.summary.totals.error).length : null,
});
const regressions = rows.filter(r => (r.before.passed && !r.after.passed)
  || r.after.lint.summary.totals.error > r.before.lint.summary.totals.error).map(r => r.name);
console.log(JSON.stringify({ cases: rows.length, changed: rows.filter(r => r.changed).length,
  rejected: rows.filter(r => r.rejected).length, before: totals('before'), after: totals('after'), regressions }));
if (regressions.length) process.exitCode = 1;
