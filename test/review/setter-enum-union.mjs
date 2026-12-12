/*
 * A `string` property whose setter accepts only the values of some enums,
 * and a literal-seeded row table that is also filled from outside the class.
 * Both from abap2UI5's ui5-check skill, section 4 (2026-12-12). See
 * test/review/README.md for the harness.
 *
 *   1. `sap.m.ObjectStatus.state` is declared `type: "string"`: its setter
 *      takes a ValueState or an IndicationColor and throws on anything else,
 *      `""` included, and `ListItemBase.highlight` does the same with
 *      MessageType or IndicationColor. No rule saw either - samples-controls
 *      ports `state="Indication09"`…`"Indication20"` (@since 1.120) and the
 *      1.71 floor was silent. The generator records the setter's enums as
 *      `setterEnums`, and the enum rules read them through enumTypesOf( )
 *      (lib/ui5-meta.mjs). sap.ui.table.RowSettings.highlight validates in
 *      validateProperty, not in its setter, and is not read.
 *   2. enum-binding-no-fallback stood down for any table with a literal row.
 *      A table seeded from literals and then filled by a SELECT (or another
 *      class's method) can hand the field "" all the same; such a table is
 *      reported now. A copy of the class's own tables, a CLEAR with a refill
 *      that sets the field and a CLEAR alone are not (samples-controls app
 *      308 survives emptying a table whose rows all carry the field).
 */
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const GENERATOR = path.join(ROOT, 'scripts', 'generate-metadata.mjs');

/* an app class whose page content is `chain`; `decl` goes into the public
 * section, `init` into check_on_init( ), `events` after it, `methods` after
 * main( ) */
const app = ({ chain, decl = '', init = '', events = '', methods = '' }) =>
  'CLASS zcl_se DEFINITION PUBLIC FINAL CREATE PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\n'
  + '    TYPES: BEGIN OF ty_row,\n             name  TYPE string,\n             state TYPE string,\n           END OF ty_row.\n'
  + '    DATA t_rows TYPE STANDARD TABLE OF ty_row WITH EMPTY KEY.\n    DATA t_all TYPE STANDARD TABLE OF ty_row WITH EMPTY KEY.\n'
  + `${decl}ENDCLASS.\n\nCLASS zcl_se IMPLEMENTATION.\n  METHOD z2ui5_if_app~main.\n`
  + `    IF client->check_on_init( ).\n${init}    ENDIF.\n${events}`
  + '    IF client->check_on_navigated( ).\n      DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).\n'
  + '      view->ele( n = `View` ns = `mvc`\n          )->a( n = `xmlns:mvc` v = `sap.ui.core.mvc`\n          )->a( n = `xmlns` v = `sap.m`\n'
  + '          )->ele( `Page`\n              )->ele( `content`\n'
  + `${chain}.\n      client->view_display( view->stringify( ) ).\n    ENDIF.\n  ENDMETHOD.\n${methods}ENDCLASS.\n`;

const status = (state) => `                  )->tag( \`ObjectStatus\`\n                      )->a( n = \`text\` v = \`x\`\n                      )->a( n = \`state\` v = ${state} )`;
/* a List of t_rows, its template an ObjectStatus with `state` bound as given */
const rowsList = (state = '`{STATE}`') => '                  )->ele( `List`\n                      )->a( n = `items` v = client->_bind( t_rows )\n'
  + '                      )->ele( `items`\n                          )->ele( `CustomListItem`\n'
  + '                              )->tag( `ObjectStatus`\n                                  )->a( n = `text` v = `{NAME}`\n'
  + `                                  )->a( n = \`state\` v = ${state} )`;
const SEED = '      t_rows = VALUE #( ( name = `a` state = `Success` ) ( name = `b` state = `Error` ) ).\n';
const LOAD = (body) => `    IF client->check_on_event( \`LOAD\` ).\n${body}    ENDIF.\n`;

export default async function ({ section, assert, FIX, checkAbapSource, checkXmlSource }) {
  const run = (src, minUi5 = '1.71') => checkAbapSource(src, { render: false, minUi5 }).findings;
  const of = (fs, type) => fs.filter((x) => x.type === type);
  const show = (fs) => fs.map((x) => `${x.type}:${x.member}=${x.value}`).join() || 'none';
  const ENUM_RULES = /^(?:invalid-property-value|enum-value-too-new|enum-field-unset-on-insert|enum-bound-to-initial-field|enum-binding-no-fallback|enum-cond-without-else)$/;

  section('setter enums: the generator records the enums a string setter validates against', () => {
    const out = JSON.parse(execFileSync(process.execPath,
      [GENERATOR, '--parse', path.join(FIX, 'metadata', 'setter-enums.js'), '--base', 'my/lib'], { encoding: 'utf8' }));
    const p = out.controls['my.lib.Status']?.properties ?? {};
    assert(JSON.stringify(p.state?.setterEnums) === '["sap.ui.core.ValueState","sap.ui.core.IndicationColor"]',
      `a negated isValid( ) of the setter's own parameter per enum, in a body that throws (${JSON.stringify(p.state)})`);
    assert(!p.band?.setterEnums, 'a check in validateProperty is not the setter');
    assert(!p.level?.setterEnums, 'a property declared as the enum says it itself');
    assert(!p.tone?.setterEnums, 'a setter that falls back instead of throwing');
    assert(!p.mood?.setterEnums, 'a check of another variable');
  });

  section('setter enums: the snapshot carries ObjectStatus.state and ListItemBase.highlight, not RowSettings', async () => {
    const fs = await import('node:fs');
    const c = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'properties.json'), 'utf8')).controls;
    const all = Object.entries(c).flatMap(([n, e]) => Object.entries(e.properties ?? {}).filter(([, d]) => d.setterEnums).map(([m]) => `${n}.${m}`));
    assert(all.join() === 'sap.m.ListItemBase.highlight,sap.m.ObjectStatus.state', `exactly the two (${all.join()})`);
    assert(c['sap.m.ObjectStatus'].properties.state.type === 'string', 'the declared type is unchanged - fields are added, never changed');
    assert(!c['sap.ui.table.RowSettings'].properties.highlight.setterEnums, 'RowSettings.highlight is not read');
  });

  section('setter enums: a literal outside the union, or newer than the floor, is an error', () => {
    const bad = run(app({ chain: status('`Errorr`') }));
    const inv = of(bad, 'invalid-property-value');
    assert(inv.length === 1 && inv[0].control === 'sap.m.ObjectStatus' && inv[0].severity === 'error', `state="Errorr" (${show(bad)})`);
    assert(/closest: Error; expected a value of sap\.ui\.core\.ValueState or sap\.ui\.core\.IndicationColor/.test(inv[0].message) && /throws on any other/.test(inv[0].message),
      `the message names the enums and says it throws (${inv[0].message})`);
    assert(inv[0].allowed.includes('Indication20') && inv[0].allowed.includes('None'), 'the finding still carries the allowed values');
    const nine = run(app({ chain: status('`Indication09`') }));
    const tooNew = of(nine, 'enum-value-too-new');
    assert(tooNew.length === 1 && tooNew[0].severity === 'error' && tooNew[0].since === '1.120', `Indication09 on 1.71: an error (${show(nine)})`);
    assert(/throws on one its release does not know/.test(tooNew[0].message), `and says why (${tooNew[0].message})`);
    assert(of(run(app({ chain: status('`Indication09`') }), '1.120'), 'enum-value-too-new').length === 0, 'from 1.120 on, nothing');
    assert(of(run(app({ chain: status('`Indication08`') })), 'enum-value-too-new')[0]?.since === '1.75', 'Indication06-08 are 1.75');
    for (const ok of ['`Error`', '`Information`', '`Indication05`', '`None`']) {
      const got = run(app({ chain: status(ok) })).filter((x) => ENUM_RULES.test(x.type));
      assert(!got.length, `state=${ok} passes on 1.71 (${show(got)})`);
    }
    // ListItemBase.highlight: MessageType or IndicationColor - Information is no newer than MessageType
    const hl = (v) => checkXmlSource(`<mvc:View xmlns:mvc="sap.ui.core.mvc" xmlns="sap.m"><List><StandardListItem title="x" highlight="${v}"/></List></mvc:View>`,
      { render: false, minUi5: '1.71' }).findings.filter((x) => ENUM_RULES.test(x.type));
    assert(hl('Information').length === 0 && hl('Indication03').length === 0, `highlight: Information and Indication03 pass (${show(hl('Information'))})`);
    assert(hl('Errorr')[0]?.type === 'invalid-property-value', `highlight="Errorr" (${show(hl('Errorr'))})`);
  });

  section('setter enums: what is not judged', () => {
    const none = (chain, why, more = {}) => {
      const got = run(app({ chain, ...more })).filter((x) => ENUM_RULES.test(x.type));
      assert(!got.length, `${why} (${show(got)})`);
    };
    none(status("`{= ${/FLAG} ? 'Indication05' : null }`"), 'an expression binding that may return null - the setter maps it to None', { decl: '    DATA flag TYPE abap_bool.\n' });
    none(status('get_state( )'), 'an unresolved value', { decl: '    METHODS get_state RETURNING VALUE(result) TYPE string.\n', methods: '  METHOD get_state.\n    result = zcl_states=>current( ).\n  ENDMETHOD.\n' });
    // RowSettings validates in validateProperty, not in its setter: not read
    const rs = checkXmlSource('<mvc:View xmlns:mvc="sap.ui.core.mvc" xmlns:t="sap.ui.table"><t:Table><t:rowSettingsTemplate><t:RowSettings highlight="Bogus"/></t:rowSettingsTemplate></t:Table></mvc:View>',
      { render: false, minUi5: '1.71' }).findings.filter((x) => ENUM_RULES.test(x.type));
    assert(!rs.length, `sap.ui.table.RowSettings highlight is not judged (${show(rs)})`);
  });

  section('setter enums: the row and root rules read the union too', () => {
    const unset = run(app({ chain: rowsList(), init: '      t_rows = VALUE #( ( name = `a` ) ( name = `b` state = `Error` ) ).\n' }));
    const u = of(unset, 'enum-field-unset-on-insert');
    assert(u.length === 1 && u[0].member === 'STATE', `a seed row without STATE (${show(unset)})`);
    /* the view on the start path - check_on_init( ) displays it */
    const startApp = 'CLASS zcl_se_root DEFINITION PUBLIC FINAL CREATE PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\n    DATA mv_state TYPE string.\n'
      + 'ENDCLASS.\n\nCLASS zcl_se_root IMPLEMENTATION.\n  METHOD z2ui5_if_app~main.\n    IF client->check_on_init( ).\n'
      + '      client->view_display( z2ui5_cl_ui5_view_builder=>factory( )->ele( n = `View` ns = `mvc`\n          )->a( n = `xmlns:mvc` v = `sap.ui.core.mvc`\n          )->a( n = `xmlns` v = `sap.m`\n'
      + '          )->ele( `Page`\n              )->tag( `ObjectStatus`\n                  )->a( n = `text` v = `x`\n                  )->a( n = `state` v = client->_bind( mv_state ) )->stringify( ) ).\n'
      + '    ELSEIF client->check_on_event( `GO` ).\n      mv_state = `Error`.\n    ENDIF.\n  ENDMETHOD.\nENDCLASS.\n';
    const root = run(startApp);
    const r = of(root, 'enum-bound-to-initial-field');
    assert(r.length === 1 && /no sap\.ui\.core\.ValueState or sap\.ui\.core\.IndicationColor/.test(r[0].message), `a root field nothing seeds (${show(root)})`);
    const opaque = run(app({ chain: rowsList(), init: '      t_rows = zcl_rows=>read( ).\n' }));
    const h = of(opaque, 'enum-binding-no-fallback');
    assert(h.length === 1 && h[0].memberType === 'sap.ui.core.ValueState or sap.ui.core.IndicationColor' && /'None'/.test(h[0].message),
      `rows the class does not show, and the fallback named is None (${show(opaque)})`);
  });

  section('enum-binding-no-fallback: a literal seed also filled from outside the class', () => {
    const hint = (label, events, more = {}) => {
      const got = run(app({ chain: rowsList(more.state), init: SEED, events, ...more }));
      const h = of(got, 'enum-binding-no-fallback');
      assert(h.length === 1 && h[0].value === 'STATE' && h[0].risk === 'filled', `${label} (${show(got)})`);
      assert(/literal-seeded table is also filled from outside/.test(h[0].message) && h[0].message.length <= 400, `the message says why (${h[0].message})`);
    };
    hint('a SELECT after the seed', LOAD('      SELECT name, state FROM zrows INTO TABLE @t_rows.\n'));
    hint('a CLEAR and another class\'s rows', LOAD('      CLEAR t_rows.\n      t_rows = zcl_rows=>read( ).\n'));
    hint('INSERT LINES OF an object\'s result', LOAD('      INSERT LINES OF lo_api->rows( ) INTO TABLE t_rows.\n'), { decl: '    DATA lo_api TYPE REF TO zcl_api.\n' });

    const silent = (label, events, more = {}) => {
      const got = run(app({ chain: rowsList(more.state), init: SEED, events, ...more })).filter((x) => /^enum-/.test(x.type));
      assert(!got.length, `${label} (${show(got)})`);
    };
    silent('the seed alone', '');
    silent('a CLEAR alone - the emptied table is not the risk', LOAD('      CLEAR t_rows.\n'));
    silent('REFRESH, FREE, DELETE and VALUE #( )', LOAD('      REFRESH t_rows.\n      FREE t_rows.\n      DELETE t_rows WHERE name = `a`.\n      t_rows = VALUE #( ).\n'));
    silent('a CLEAR and a refill that sets the field', LOAD('      CLEAR t_rows.\n      APPEND VALUE #( name = `c` state = `Warning` ) TO t_rows.\n'));
    silent('a copy of its own table', LOAD('      t_rows = t_all.\n'), { init: `${SEED}      t_all = t_rows.\n` });
    silent('a SELECT, bound with a fallback', LOAD('      SELECT name, state FROM zrows INTO TABLE @t_rows.\n'), { state: "`{= ${STATE} || 'None' }`" });
    silent('a SELECT, bound through a formatter', LOAD('      SELECT name, state FROM zrows INTO TABLE @t_rows.\n'), { state: "`{ path: 'STATE', formatter: 'Formatter.x' }`" });

    // a row appended without the field is enum-field-unset-on-insert's error, not a second finding
    const add = run(app({ chain: rowsList(), init: SEED, events: LOAD('      APPEND VALUE #( name = `c` ) TO t_rows.\n') }));
    assert(of(add, 'enum-field-unset-on-insert').length === 1 && !of(add, 'enum-binding-no-fallback').length, `APPEND without STATE (${show(add)})`);
  });

  section('enum-field-unset-on-insert: a row copied out of another table sets nothing it can read', () => {
    const copy = run(app({ chain: rowsList(), init: SEED, events: LOAD('      INSERT VALUE #( t_all[ name = `a` ] OPTIONAL ) INTO TABLE t_rows.\n') }));
    assert(!of(copy, 'enum-field-unset-on-insert').length, `the key of the lookup is no component of the row (${show(copy)})`);
  });
}
