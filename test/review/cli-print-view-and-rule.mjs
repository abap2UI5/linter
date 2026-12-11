/*
 * Two flags for the question "what did the linter see?" - from abap2UI5's
 * backlog item linter-cli-print-view-and-rule-filter (2026-12-10). See
 * test/review/README.md for the harness.
 *
 *   --print-view   prints the reconstructed document(s) of the files named,
 *                  with a dropped attribute shown as a comment, and exits -
 *                  no file written, no verdict changed
 *   --rule <id>    runs the rules named and nothing else; the exit code and
 *                  the summary follow them; an opt-in rule named runs, an
 *                  `exclude` still applies; no stale baseline entry and no
 *                  unused directive of a rule that did not run; the cache key
 *                  does not move with it
 */
import cp from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const CLASS = `CLASS zcl_pv DEFINITION PUBLIC.
  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
    DATA mv_val TYPE string.
    METHODS get_text RETURNING VALUE(r) TYPE string.
ENDCLASS.

CLASS zcl_pv IMPLEMENTATION.
  METHOD get_text.
    r = \`x\`.
  ENDMETHOD.
  METHOD z2ui5_if_app~main.
    DATA(lv_txt) = get_text( ).
    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).
    view->ele( n = \`View\` ns = \`mvc\` )->a( n = \`xmlns\` v = \`sap.m\` )->a( n = \`xmlns:mvc\` v = \`sap.ui.core.mvc\` )->ele( \`Page\`
        )->tag( \`Button\` )->a( n = \`text\` v = lv_txt )->a( n = \`typ\` v = \`Emphasized\`
        )->tag( \`Input\` )->a( n = \`value\` v = client->_bind( mv_val ) ).
    client->view_display( view->stringify( ) ).
  ENDMETHOD.
ENDCLASS.
`;
const NOVIEW = `CLASS zcl_pv_none DEFINITION PUBLIC.
  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
ENDCLASS.

CLASS zcl_pv_none IMPLEMENTATION.
  METHOD z2ui5_if_app~main.
    client->message_toast_display( \`hi\` ).
  ENDMETHOD.
ENDCLASS.
`;
const XMLVIEW = '<mvc:View xmlns="sap.m" xmlns:mvc="sap.ui.core.mvc">\n  <Text text="hello"/>\n</mvc:View>\n';

export default function ({ section, assert, FIX, tempDir }) {
  const CLI = path.join(FIX, '..', '..', 'cli.mjs');
  const ENV = { ...process.env, NO_COLOR: '1', GITHUB_ACTIONS: '' };
  const run = (args, cwd) => {
    const r = cp.spawnSync('node', [CLI, ...args], { cwd, encoding: 'utf8', env: ENV });
    return { out: r.stdout ?? '', err: r.stderr ?? '', code: r.status };
  };
  const base = ['--no-render', '--no-config', '--no-progress'];
  const corpus = (prefix, files = { 'zcl_pv.clas.abap': CLASS }) => {
    const dir = tempDir(prefix);
    fs.mkdirSync(path.join(dir, 'src'));
    for (const [name, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, 'src', name), text);
    return dir;
  };
  const types = (r) => {
    try { return JSON.parse(r.out).results.flatMap((x) => x.findings.map((f) => f.type)); } catch { return null; }
  };

  section('--print-view: the reconstructed document, under a line naming the file and the method', () => {
    const dir = corpus('a2l-pv-', { 'zcl_pv.clas.abap': CLASS, 'zcl_pv_none.clas.abap': NOVIEW, 'hello.view.xml': XMLVIEW });
    const before = fs.readdirSync(dir, { recursive: true }).sort().join();
    const r = run(['src', ...base, '--print-view'], dir);
    assert(r.code === 0, `exit 0 although the class has findings (${r.code}: ${r.err.split('\n')[0]})`);
    assert(/zcl_pv\.clas\.abap.*z2ui5_if_app~main/i.test(r.out), `a line names the file and the method (${r.out.split('\n')[0]})`);
    assert(r.out.includes('<mvc:View') && r.out.includes('<Button') && r.out.includes('typ="Emphasized"'), 'the document as the rules judged it');
    assert(r.out.includes('<!-- text: unresolved (lv_txt) -->'), `a dropped attribute is shown as dropped (${r.out.match(/<!--[^>]*-->/g)?.join(' ') ?? 'no comment'})`);
    assert(!/unknown-property|error/.test(r.out), 'no finding is printed - it is no report');
    assert(/zcl_pv_none\.clas\.abap.*no view/i.test(r.out), `a class without a document says why (${r.out.split('\n').find((l) => l.includes('zcl_pv_none')) ?? 'nothing'})`);
    assert(r.out.includes('<Text text="hello"/>'), 'an XML view is printed as it is');
    assert(fs.readdirSync(dir, { recursive: true }).sort().join() === before, 'no file is written');
    // beside a machine format the header lines go to stderr
    const json = run(['src/zcl_pv.clas.abap', ...base, '--print-view', '--format', 'json'], dir);
    assert(json.out.includes('<mvc:View') && !/zcl_pv\.clas\.abap/.test(json.out) && /zcl_pv\.clas\.abap/.test(json.err), 'beside a machine format the header goes to stderr');
    // a mode that writes nothing does not combine with one that writes
    for (const clash of [['--fix'], ['--update-baseline'], ['--watch']]) {
      const c = run(['src', ...base, '--print-view', ...clash], dir);
      assert(c.code === 2 && c.err.includes('--print-view'), `--print-view with ${clash[0]} is refused (${c.code}: ${c.err.split('\n')[0]})`);
    }
  });

  section('--rule: the rules named and nothing else', () => {
    const dir = corpus('a2l-rule-');
    const all = run(['src', ...base, '--format', 'json'], dir);
    const allTypes = types(all) ?? [];
    assert(allTypes.includes('unknown-property') && allTypes.some((t) => t !== 'unknown-property'), `the full run has more than one rule (${[...new Set(allTypes)].join()})`);
    const one = run(['src', ...base, '--format', 'json', '--rule', 'unknown-property'], dir);
    const oneTypes = types(one) ?? ['unparsed'];
    assert(oneTypes.length >= 1 && oneTypes.every((t) => t === 'unknown-property'), `only the rule named (${oneTypes.join()})`);
    assert(JSON.parse(one.out || '{}').problems === oneTypes.length, 'the summary counts what ran');
    // repeatable
    const two = types(run(['src', ...base, '--format', 'json', '--rule', 'unknown-property', '--rule', 'missing-accessibility'], dir)) ?? [];
    assert(two.includes('unknown-property') && two.every((t) => t === 'unknown-property' || t === 'missing-accessibility'), `repeatable (${[...new Set(two)].join()})`);
    // the exit code follows the rules that ran
    assert(all.code === 1, `the full run fails (${all.code})`);
    const quiet = run(['src', ...base, '--rule', 'boolc-instead-of-xsdbool'], dir);
    assert(quiet.code === 0, `a run of a rule with nothing to say passes (${quiet.code}: ${quiet.out.split('\n').slice(-3).join(' / ')})`);
    // an unknown id fails as in the config
    const bad = run(['src', ...base, '--rule', 'unknown-propertee'], dir);
    assert(bad.code === 2 && /unknown rule/.test(bad.err), `an unknown id is bad usage (${bad.code}: ${bad.err.split('\n')[0]})`);
    const cased = run(['src', ...base, '--rule', 'Unknown_Property'], dir);
    assert(cased.code === 2 && /did you mean 'unknown-property'/.test(cased.err), `with the case-only suggestion (${cased.err.split('\n')[0]})`);
  });

  section('--rule: an opt-in rule named runs, an exclude still applies', () => {
    const dir = corpus('a2l-rule-optin-');
    const optIn = types(run(['src', ...base, '--format', 'json', '--rule', 'chain-house-layout'], dir)) ?? [];
    assert(optIn.includes('chain-house-layout'), `the opt-in layout rule runs when named (${optIn.join() || 'none'})`);
    const plain = types(run(['src', ...base, '--format', 'json'], dir)) ?? [];
    assert(!plain.includes('chain-house-layout'), 'and not without it');
    fs.writeFileSync(path.join(dir, 'abap2ui5lint.jsonc'), JSON.stringify({ paths: ['src'], render: false, rules: { 'unknown-property': { exclude: ['zcl_pv'] } } }));
    const excluded = run(['--rule', 'unknown-property', '--format', 'json', '--no-progress'], dir);
    assert((types(excluded) ?? ['unparsed']).length === 0, `the config's exclude still applies (${(types(excluded) ?? ['unparsed']).join()})`);
  });

  section('--rule: no stale baseline entry and no unused directive of a rule that did not run', () => {
    const dir = corpus('a2l-rule-baseline-');
    const bl = path.join(dir, 'bl.json');
    assert(run(['src', ...base, '--baseline', bl, '--update-baseline'], dir).code === 0, 'the class is baselined');
    const r = run(['src', ...base, '--baseline', bl, '--rule', 'unknown-property'], dir);
    assert(r.code === 0 && !/STALE|stale:/.test(r.out), `nothing stale, exit 0 (${r.code}: ${r.out.split('\n').filter((l) => /stale|baseline/i.test(l)).join(' / ')})`);
    // a directive naming a rule that did not run
    const src = CLASS.replace('        )->tag( `Input` )', '        " abap2ui5lint-disable-next-line missing-accessibility\n        )->tag( `Input` )');
    const dir2 = corpus('a2l-rule-directive-', { 'zcl_pv.clas.abap': src });
    const d = types(run(['src', ...base, '--format', 'json', '--rule', 'unknown-property'], dir2)) ?? [];
    assert(!d.includes('unused-directive'), `no unused-directive from a partial run (${d.join()})`);
    // and an update of the baseline over a partial run would drop the other rules' entries
    const u = run(['src', ...base, '--baseline', bl, '--update-baseline', '--rule', 'unknown-property'], dir);
    assert(u.code === 2 && u.err.includes('--rule'), `--rule with --update-baseline is refused (${u.code}: ${u.err.split('\n')[0]})`);
  });

  section('--rule: the cache key does not move with it', () => {
    const dir = corpus('a2l-rule-cache-');
    const cache = path.join(dir, 'c.json');
    run(['src', ...base, '--cache', '--cache-location', cache], dir);
    const ctx = () => JSON.parse(fs.readFileSync(cache, 'utf8')).context;
    const first = ctx();
    const r = run(['src', ...base, '--cache', '--cache-location', cache, '--rule', 'unknown-property', '--format', 'json'], dir);
    assert(ctx() === first, 'the same context');
    assert((types(r) ?? ['unparsed']).every((t) => t === 'unknown-property'), 'a replayed result is filtered too');
    const again = types(run(['src', ...base, '--cache', '--cache-location', cache, '--format', 'json'], dir)) ?? [];
    assert(again.some((t) => t !== 'unknown-property'), `the full run after it is the full verdict (${[...new Set(again)].join()})`);
  });
}
