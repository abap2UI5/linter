/*
 * view-never-displayed on a views helper (2026-12): a class whose method
 * returns the builder handle from factory( ) to a caller in another class,
 * which displays it, was reported "built but never displayed" - an error.
 * See test/review/README.md for the harness.
 *
 * test/fixtures/views-helper/ is one run: the helper (the handle returned
 * straight, and through a local as an EXPORTING parameter), the app that
 * displays it, and a class that builds a view and hands out only a string -
 * which is still reported.
 */
import fs from 'fs';
import path from 'path';

const RULE = 'view-never-displayed';

export default async function ({ section, assert, f, checkFiles, checkAbapSource }) {
  const dir = f('views-helper');

  section('view-never-displayed: a helper handing its builder out is not reported, one keeping it is', async () => {
    const results = await checkFiles(fs.readdirSync(dir).sort().map((n) => path.join(dir, n)), { render: false });
    const hits = (name) => results.find((r) => r.file.endsWith(name))?.findings.filter((x) => x.type === RULE) ?? [];
    assert(results.length === 3, `the helper, the app and the lost view in one run (${results.map((r) => path.basename(r.file))})`);
    assert(hits('zcl_fx_vh_views.clas.abap').length === 0, 'the helper returning the handle is not reported');
    assert(hits('zcl_fx_vh_app.clas.abap').length === 0, 'the app displaying it is not either');
    assert(hits('zcl_fx_vh_lost.clas.abap').length === 1, 'a view built and handed out as nothing is still an error');
  });

  section('view-never-displayed: the handle handed out through a local counts on its own', () => {
    const src = fs.readFileSync(path.join(dir, 'zcl_fx_vh_views.clas.abap'), 'utf8');
    const only = (keep, drop) => src
      .replace(new RegExp(`    " [^\\n]*\\n    CLASS-METHODS ${drop}[\\s\\S]*?\\.\\n`), '')
      .replace(new RegExp(`  METHOD ${drop}\\.[\\s\\S]*?ENDMETHOD\\.\\n`), '');
    const local = only('details', 'page');
    assert(!/METHOD page\./.test(local) && /METHOD details\./.test(local), 'the variant holds the local form alone');
    const of = (s) => checkAbapSource(s, { render: false }).findings.filter((x) => x.type === RULE);
    assert(of(local).length === 0, 'a local assigned to an EXPORTING parameter hands the builder out');
    assert(of(local.replace('    view = builder.\n', '')).length === 1, 'without that assignment the view goes nowhere');
    assert(of(local.replace('EXPORTING view', 'IMPORTING view')).length === 1, 'an IMPORTING parameter is no way out');
  });
}
