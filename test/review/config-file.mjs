/*
 * The config file and how it is read: a byte-order mark, a missing extends
 * target, the $schema --init writes, `true` for an opt-in rule, a numeric
 * `ui5`. The first three are from the 2026-09-29 round (defects reported
 * against the published 0.8.3), the last two from the 2026-10-08 plumbing
 * audit. See test/review/README.md for the harness.
 */
import cp from 'child_process';
import fs from 'fs';
import path from 'path';
import { isOptInEnabled } from '../../lib/findings.mjs';
import { parseConfig } from '../../lib/config.mjs';

export default async function ({ section, assert, f, FIX, tempDir, checkAbapSource }) {
  const opts = { render: false };
  const CLI = path.join(FIX, '..', '..', 'cli.mjs');
  const ENV = { ...process.env, NO_COLOR: '1', GITHUB_ACTIONS: '' };
  const run = (args, { cwd, input, env = {} } = {}) => {
    const r = cp.spawnSync('node', [CLI, ...args], { encoding: 'utf8', env: { ...ENV, ...env }, cwd, input });
    return { out: r.stdout ?? '', err: r.stderr ?? '', code: r.status };
  };

  section('a byte-order mark in the config or the baseline is not an error', async () => {
    const { loadConfig } = await import('../../lib/config.mjs');
    const { loadBaseline } = await import('../../lib/baseline.mjs');
    const dir = tempDir('a2l-bom-');
    fs.writeFileSync(path.join(dir, 'abap2ui5lint.jsonc'), '﻿{\n  // a comment\n  "ui5": "1.96"\n}\n');
    let cfg = null;
    try { cfg = loadConfig(path.join(dir, 'abap2ui5lint.jsonc')); } catch (e) { cfg = e.message; }
    assert(cfg?.minUi5 === '1.96', `a config saved with a BOM loads (${typeof cfg === 'string' ? cfg : cfg?.minUi5})`);
    fs.writeFileSync(path.join(dir, 'b.json'), '﻿{ "findings": { "x.clas.abap|unknown-control|||": 1 } }\n');
    let map = null;
    try { map = loadBaseline(path.join(dir, 'b.json')); } catch (e) { map = e.message; }
    assert(map instanceof Map && map.size === 1, `and so does a baseline (${map instanceof Map ? map.size : map})`);
  });

  section('a missing extends target names extends, not --config', () => {
    const dir = tempDir('a2l-ext-');
    fs.writeFileSync(path.join(dir, 'abap2ui5lint.jsonc'), '{ "extends": "./shared/base.jsonc" }\n');
    fs.copyFileSync(f('good.clas.abap'), path.join(dir, 'good.clas.abap'));
    const r = run(['good.clas.abap', '--no-render'], { cwd: dir });
    assert(r.code === 2 && /'extends' names \.\/shared\/base\.jsonc, which does not exist/.test(r.err) && !/--config/.test(r.err),
      `the message points at the extends line (${r.err.trim()})`);
    fs.mkdirSync(path.join(dir, 'shared', 'base.jsonc'), { recursive: true });
    const d = run(['good.clas.abap', '--no-render'], { cwd: dir });
    assert(d.code === 2 && /which is a directory/.test(d.err) && !/--config/.test(d.err), `and a directory is named as one (${d.err.trim()})`);
    // a --config path that is missing keeps its own message
    const c = run(['good.clas.abap', '--no-render', '--config', 'nope.jsonc'], { cwd: dir });
    assert(c.code === 2 && /check the --config path/.test(c.err), 'a missing --config file is still about --config');
  });

  section('--init writes the $schema the new file can actually reach', () => {
    const root = tempDir('a2l-init-');
    const proj = path.join(root, 'proj');
    fs.mkdirSync(path.join(proj, 'node_modules', '@abap2ui5'), { recursive: true });
    fs.mkdirSync(path.join(proj, 'packages', 'app'), { recursive: true });
    fs.symlinkSync(path.join(FIX, '..', '..'), path.join(proj, 'node_modules', '@abap2ui5', 'linter'));
    const schemaOf = (cwd) => {
      run(['--init'], { cwd });
      return /"\$schema": "([^"]+)"/.exec(fs.readFileSync(path.join(cwd, 'abap2ui5lint.jsonc'), 'utf8'))?.[1];
    };
    assert(schemaOf(proj) === './node_modules/@abap2ui5/linter/data/abap2ui5lint.schema.json', 'installed beside the file: the relative path');
    assert(schemaOf(path.join(proj, 'packages', 'app')) === '../../node_modules/@abap2ui5/linter/data/abap2ui5lint.schema.json',
      'in a monorepo package: the path up to the node_modules that holds it');
    const bare = path.join(root, 'bare');
    fs.mkdirSync(bare);
    const { version } = JSON.parse(fs.readFileSync(path.join(FIX, '..', '..', 'package.json'), 'utf8'));
    assert(schemaOf(bare) === `https://unpkg.com/@abap2ui5/linter@${version}/data/abap2ui5lint.schema.json`,
      'nowhere near an install (npx, global): the published schema of this version');
  });

  section('`true` switches an opt-in rule on', () => {
    assert(isOptInEnabled({ 'chain-house-layout': true }, 'chain-house-layout'), 'isOptInEnabled( true )');
    assert(!isOptInEnabled({ 'chain-house-layout': false }, 'chain-house-layout') && !isOptInEnabled({}, 'chain-house-layout'), 'false and absent stay off');
    const src = fs.readFileSync(f('nested.clas.abap'), 'utf8');
    const n = (r) => checkAbapSource(src, { ...opts, rules: r }).findings.filter((x) => x.type === 'chain-house-layout').length;
    assert(n({ 'chain-house-layout': true }) > 0 && n({ 'chain-house-layout': true }) === n({ 'chain-house-layout': 'warning' }),
      `"chain-house-layout": true reports what "warning" reports (${n({ 'chain-house-layout': true })})`);
    assert(n({ 'unknown-control': true }) === 0, 'and true on a default rule changes nothing about the opt-in one');
  });

  section('a numeric ui5 in the config is refused', () => {
    let msg = '';
    try { parseConfig('x.json', '{ "ui5": 1.120 }'); } catch (e) { msg = e.message; }
    assert(/'ui5' must be a version string/.test(msg) && /1\.12\b/.test(msg), `refused, and the message says why (${msg})`);
    try { parseConfig('x.json', '{ "minUi5": 1.71 }'); msg = ''; } catch (e) { msg = e.message; }
    assert(/'minUi5' must be a version string/.test(msg), `the alias too, under its own name (${msg})`);
    assert(parseConfig('x.json', '{ "ui5": "1.120" }').minUi5 === '1.120', 'the quoted form keeps its trailing zero');
  });
}
