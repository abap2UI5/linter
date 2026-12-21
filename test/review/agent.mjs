import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { applyFixes } from '../../lib/fix.mjs';
import { agentRules } from '../../lib/cli/agent-rules.mjs';

export default function ({ section, assert, checkAbapSource, f, FIX, tempDir }) {
  const fixture = fs.readFileSync(f('agent-pair.clas.abap'), 'utf8');
  const insert = code => fixture.replace('  ENDMETHOD.', code + '\n  ENDMETHOD.');
  const rules = { ...Object.fromEntries(agentRules.map(id => [id, true])), 'crlf-line-ending': false };
  const check = source => checkAbapSource(source, { rules }).findings;
  const cli = (cwd, ...args) => spawnSync(process.execPath, [path.join(FIX, '../../cli.mjs'), ...args],
    { cwd, encoding: 'utf8', env: { ...process.env, ABAP2UI5LINT_FIX_DRY_RUN: 'false' } });

  section('agent profile recognises generated defects without judging quoted examples', () => {
    const cases = {
      'embedded-filename': 'zcl_detail.clas.abap',
      'multiple-global-classes': 'CLASS zcl_detail DEFINITION PUBLIC. ENDCLASS.',
      'foreign-source': 'function Object() { [native code] }',
      'invalid-inline-declaration': 'DATA(names) TYPE string_table.',
      'missing-builder-argument': 'view->tag( ns = `mvc` ).',
      'transpiler-identifier-case': 'DATA(rowCode) = view->ele( `HBox` ).',
      'unstable-row-action': 'client->_event( val = `OPEN` arg = sy-tabix ).',
      'ambiguous-row-delete': 'DELETE catalog WHERE name = selected-name.',
      'navigation-state-reset': 'IF client->check_on_navigated( ). CLEAR search. ENDIF.',
      'popup-state-not-cleared': 'pending_id = id. CASE event. WHEN `CANCEL`. client->popup_destroy( ). ENDCASE.',
    };
    for (const id of agentRules) {
      const bad = insert(cases[id]);
      assert(check(bad).some(x => x.type === id), id + ' is recognised');
      assert(!checkAbapSource(bad).findings.some(x => x.type === id), id + ' stays opt-in');
      assert(!check(insert('" ' + cases[id])).some(x => x.type === id), id + ' ignores comments');
    }
    const inline = insert('DATA(names) TYPE string_table.');
    assert(applyFixes(inline, check(inline)).output.includes('DATA names TYPE string_table.'), 'keep explicit declaration type');
    assert(check(insert('```abap')).some(x => x.type === 'foreign-source'), 'pasted Markdown fence');
    const good = insert('DATA(row_code) = view->ele( `HBox` ). other->tag( ). DATA(s) = `DATA(x) TYPE i.`.');
    assert(!check(good).some(x => agentRules.includes(x.type)), 'positional name, unrelated receiver and quoted declaration');
  });

  section('agent namespace fixes leave a separate root and standalone receiver intact', () => {
    const findings = check(fixture);
    assert(findings.some(x => x.type === 'undeclared-namespace' && !x.fixes), 'do not guess a root');
    const duplicate = fixture.replace('    view->tag', '    view->a( n = `xmlns` v = `sap.m` ).\n    view->tag');
    assert(check(duplicate).some(x => x.type === 'duplicate-property' && !x.fixes), 'no orphan receiver');
  });

  section('agent wraps only whole statements and preserves CRLF, comments and literal periods', () => {
    const long = '    ' + 'DATA(label) = `A. B`. '.repeat(14) + '" leave this here';
    const rows = insert('DATA(rows) = VALUE ty_rows( ' + '( text = `Keep ) ( as text` ) '.repeat(12) + ').');
    const wrapped = applyFixes(rows, check(rows)).output;
    assert(wrapped.includes('`Keep ) ( as text` )\n(') && !check(wrapped).some(x => x.type === 'source-line-too-long'), 'only real row boundaries');
    const source = insert(long).replaceAll('\n', '\r\n');
    const findings = check(source).filter(x => x.type === 'source-line-too-long');
    const fixed = applyFixes(source, findings).output;
    assert(fixed.includes('`A. B`.\r\n    DATA') && fixed.includes('`A. B`. " leave this here'), 'safe boundaries');
    assert(!check(fixed).some(x => x.type === 'source-line-too-long'), 'settled');
    assert(check(insert('DATA(x) = `' + 'x'.repeat(260) + '`.')).some(x => x.type === 'source-line-too-long' && !x.fixes), 'no split inside a literal');
  });

  section('agent CLI budgets the report, explains rules and rejects invalid candidates before writing', () => {
    const dir = tempDir('agent-review-');
    const file = path.join(dir, 'zcl_agent_pair.clas.abap');
    const args = ['--no-render', '--no-config', '--format', 'agent', '--profile', 'agent', file];
    fs.writeFileSync(file, fixture + 'zcl_detail.clas.abap\nCLASS zcl_detail DEFINITION PUBLIC. ENDCLASS.\n');
    const grouped = JSON.parse(cli(dir, ...args).stdout);
    assert(grouped.findings.some(g => g.rule === 'embedded-filename' && g.related?.[0].rule === 'multiple-global-classes'), 'linked file boundary');
    const long = '    ' + 'view->tag( `Text` ). '.repeat(15);
    fs.writeFileSync(file, insert(long));
    const r = cli(dir, ...args, '--max-findings', '1');
    const report = JSON.parse(r.stdout);
    assert(r.status === 1 && report.findings.length === 1 && report.omittedGroups > 0, 'limit leaves status intact');
    assert(JSON.parse(cli(dir, '--explain-json', 'source-line-too-long').stdout)[0].fixable, 'rule card');
    const dry = cli(dir, ...args, '--fix-safe', '--fix-dry-run');
    assert(dry.status === 1 && fs.readFileSync(file, 'utf8') === insert(long), 'dry run never writes ' + dry.stderr);
    const fixed = cli(dir, ...args, '--fix-safe');
    assert(fixed.status === 1 && !fs.readFileSync(file, 'utf8').includes(long), 'valid candidate applied ' + fixed.stderr);
    const bad = insert(long + '\n    view.');
    fs.writeFileSync(file, bad);
    const rejected = cli(dir, ...args, '--fix', '--verify');
    assert(rejected.status === 2 && /verification rejected/.test(rejected.stderr) && fs.readFileSync(file, 'utf8') === bad, 'no partial rewrite');
  });
}
