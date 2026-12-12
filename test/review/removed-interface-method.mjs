/*
 * Implementing an interface method abap2UI5 removed: rule removed-api, the
 * implementation half, and the class includes it needs collected. Added
 * 2026-12.
 *
 * The occasion: a local test double in a downstream repository implemented
 * all of z2ui5_if_client, `METHOD z2ui5_if_client~_event_client.` included;
 * on a system with a current abap2UI5 the class did not activate - `The
 * method "Z2UI5_IF_CLIENT~_EVENT_CLIENT" is not declared or inherited` -
 * while CI was green. The double sat in `.clas.testclasses.abap`, which the
 * directory walk did not collect at all (rule 4): no rule could have seen it.
 * Such an include is collected now when it implements a framework interface,
 * and judged by removed-api alone - not as an app class, not as a view.
 */
import fs from 'fs';
import path from 'path';
import { collectFiles } from '../../lib/index.mjs';
import { runStats } from '../../lib/report.mjs';

const DOUBLE = 'CLASS ltd_client DEFINITION FOR TESTING.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_client PARTIALLY IMPLEMENTED.\n'
  + '    ALIASES on_event FOR z2ui5_if_client~set_nav_back.\nENDCLASS.\n\n'
  + 'CLASS ltd_client IMPLEMENTATION.\n  METHOD z2ui5_if_client~get_event.\n    result = `GO`.\n  ENDMETHOD.\n'
  + '  METHOD z2ui5_if_client~_event_client.\n  ENDMETHOD.\n  METHOD on_event.\n  ENDMETHOD.\nENDCLASS.\n\n'
  + 'CLASS ltcl_app DEFINITION FOR TESTING DURATION SHORT RISK LEVEL HARMLESS.\n  PRIVATE SECTION.\n    METHODS run FOR TESTING.\nENDCLASS.\n\n'
  + 'CLASS ltcl_app IMPLEMENTATION.\n  METHOD run.\n    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( )->ele( `Page` )->stringify( ).\n  ENDMETHOD.\nENDCLASS.\n';

export default function ({ section, assert, tempDir, checkAbapSource, checkFiles }) {
  const removed = (src, opts = {}) => checkAbapSource(src, { render: false, ...opts }).findings.filter((x) => x.type === 'removed-api');

  section('removed-api: a METHOD and an ALIASES of a removed z2ui5_if_client method', () => {
    const got = removed(DOUBLE);
    const shown = got.map((x) => `${x.member}:${x.value}@${x.line}`).join(' ');
    assert(shown === 'implementation:z2ui5_if_client~set_nav_back@4 implementation:z2ui5_if_client~_event_client@11',
      `the alias and the implementation, not get_event (${shown})`);
    assert(got.every((x) => x.severity === 'error') && /not declared or inherited/.test(got[1].message), 'errors, in the words the system uses');
  });

  section('removed-api: an implementation is gated by the configured release', () => {
    assert(removed(DOUBLE, { abap2ui5: '1.151.0' }).map((x) => x.value).join() === 'z2ui5_if_client~set_nav_back', '_event_client is still there on 1.151.0');
    assert(removed(DOUBLE, { abap2ui5: '1.142.0' }).length === 0, 'and set_nav_back on 1.142.0');
  });

  section('removed-api: no implementation, no finding', () => {
    const other = DOUBLE.replace(/z2ui5_if_client/g, 'lif_client');
    assert(removed(other).length === 0, 'another interface with methods of the same names');
    const partial = DOUBLE.replace('  METHOD z2ui5_if_client~_event_client.\n  ENDMETHOD.\n', '').replace('    ALIASES on_event FOR z2ui5_if_client~set_nav_back.\n', '').replace('  METHOD on_event.\n  ENDMETHOD.\n', '');
    assert(removed(partial).length === 0, 'PARTIALLY IMPLEMENTED without the removed methods');
    assert(removed(DOUBLE.replace('METHOD z2ui5_if_client~_event_client.', 'METHOD z2ui5_if_client~follow_up_action.')).length === 1, 'a method that is still there');
  });

  section('collection: a class include that implements a framework interface is collected, and judged by removed-api alone', async () => {
    const dir = tempDir('removed-interface-method-');
    fs.writeFileSync(path.join(dir, 'zcl_app.clas.abap'), 'CLASS zcl_app DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\nENDCLASS.\nCLASS zcl_app IMPLEMENTATION.\n  METHOD z2ui5_if_app~main.\n  ENDMETHOD.\nENDCLASS.\n');
    fs.writeFileSync(path.join(dir, 'zcl_app.clas.testclasses.abap'), DOUBLE);
    fs.writeFileSync(path.join(dir, 'zcl_app.clas.locals_imp.abap'), 'CLASS lcl_helper DEFINITION.\nENDCLASS.\nCLASS lcl_helper IMPLEMENTATION.\nENDCLASS.\n');
    fs.writeFileSync(path.join(dir, 'zcl_other.clas.testclasses.abap'), DOUBLE.replace(/z2ui5_if_client~_event_client/, 'z2ui5_if_client~get_event_arg').replace(/ALIASES.*\n/, ''));
    fs.writeFileSync(path.join(dir, 'zcl_double.clas.abap'), DOUBLE.replace('ltd_client DEFINITION FOR TESTING.', 'zcl_double DEFINITION PUBLIC.').replace('CLASS ltd_client IMPLEMENTATION.', 'CLASS zcl_double IMPLEMENTATION.').replace(/CLASS ltcl_app[\s\S]*$/, ''));
    const names = collectFiles([dir]).map((p) => path.basename(p)).sort();
    assert(names.join() === 'zcl_app.clas.abap,zcl_app.clas.testclasses.abap,zcl_double.clas.abap,zcl_other.clas.testclasses.abap',
      `the includes and the class implementing z2ui5_if_client, not the include implementing none (${names})`);
    const results = await checkFiles(collectFiles([dir]), { render: false });
    const include = results.find((r) => r.file.endsWith('zcl_app.clas.testclasses.abap'));
    assert(include.interfaceOnly === true && include.docs.length === 0 && !include.appWithoutView, 'the include builds no view and is no app');
    assert(include.findings.every((x) => x.type === 'removed-api') && include.findings.length === 2,
      `only removed-api, though the include calls the builder (${include.findings.map((x) => x.type)})`);
    const clean = results.find((r) => r.file.endsWith('zcl_other.clas.testclasses.abap'));
    assert(clean.findings.length === 0, 'an include implementing only current methods is clean');
    const s = runStats(results);
    assert(s.abap === 1 && s.interfaceOnly === 3, `counted apart from the classes (${s.abap} classes, ${s.interfaceOnly} read for removed methods)`);
  });
}
