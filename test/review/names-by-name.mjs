/*
 * An element's name and namespace given by anything but a literal (2027-01).
 * `ele( n = `SimpleForm` ns = c_form )` was read as an element WITHOUT a
 * namespace, and the SimpleForm of a correct class was reported as
 * sap.m.SimpleForm, a control that does not exist. `tag( c_text )` - the
 * name without `n =` - was read as no name at all: the element was missing
 * from the view, and a typo on it unseen.
 *
 *   1. both resolve: a constant, a local, a template, a concatenation, a
 *      helper's parameter - an omitted `ns` parameter is no namespace
 *   2. where one does not resolve, the element is a hole and not a finding:
 *      nothing is judged against the element above it, nothing is called
 *      missing that may be that element, and the render gate is skipped
 *   3. a name two IF / CASE arms write is neither of the two
 *
 * Fixture: test/fixtures/namesbyname.clas.abap. See test/review/README.md for
 * the harness.
 */
import fs from 'node:fs';

const app = (body) => `CLASS zcl_names DEFINITION PUBLIC.
  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
    TYPES: BEGIN OF ty_s_row, name TYPE string, END OF ty_s_row.
    DATA t_row TYPE STANDARD TABLE OF ty_s_row WITH EMPTY KEY.
    DATA key TYPE string.
ENDCLASS.
CLASS zcl_names IMPLEMENTATION.
  METHOD z2ui5_if_app~main.
    DATA(lv) = client->get( )-s_config-hash.
    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).
    DATA(page) = view->ele( n = \`View\` ns = \`mvc\`
        )->a( n = \`xmlns\` v = \`sap.m\`
        )->a( n = \`xmlns:mvc\` v = \`sap.ui.core.mvc\`
        )->a( n = \`xmlns:form\` v = \`sap.ui.layout.form\`
        )->ele( \`Page\` ).
${body}
    client->view_display( view->stringify( ) ).
  ENDMETHOD.
ENDCLASS.
`;
const TABLE = '    DATA(table) = page->ele( `Table` )->a( n = `items` v = client->_bind( t_row ) ).\n';
const column = (on) => `    ${on}->ele( \`Column\` )->tag( \`Text\` )->a( n = \`text\` v = \`A\` ).\n`;
const STRUCTURE = new Set(['unknown-control', 'unknown-property', 'unknown-aggregation', 'invalid-aggregation-child', 'undeclared-namespace',
  'unused-namespace-declaration', 'bound-aggregation-without-template', 'missing-required-aggregation', 'column-cell-count-mismatch',
  'selected-key-without-item-key']);

export default function ({ section, assert, f, checkAbapSource, prepareAbap }) {
  const found = (src) => checkAbapSource(src, { render: false }).findings.filter((x) => STRUCTURE.has(x.type)).map((x) => `${x.line}:${x.type}:${x.control}.${x.member ?? ''}`);
  const none = (body, what) => { const got = found(app(body)); assert(!got.length, `${what} (${got.join(' | ') || 'none'})`); };

  section('names by name: a constant, a local, a template, a parameter', () => {
    const src = fs.readFileSync(f('namesbyname.clas.abap'), 'utf8');
    const xml = prepareAbap(src).docs.join('');
    assert((xml.match(/<form:SimpleForm editable="true"\/>/g) ?? []).length === 3, `three SimpleForms with their prefix (${xml})`);
    assert(xml.includes('<core:Icon src="sap-icon://add"') && xml.includes('<VBox width="100%"/>'), 'the Icon, and the VBox whose call leaves iv_ns out');
    assert(xml.includes('<columns><Column><Text text="Name"/>') && xml.includes('<cells><Text text="{NAME}"/>'), 'names without n =, one of them concatenated');
    const got = found(src);
    assert(got.map((x) => x.replace(/^\d+:/, '')).join() === 'unknown-property:sap.m.Text.txet,unknown-property:sap.ui.layout.form.SimpleForm.editabel',
      `the two typos, and nothing on the correct part (${got.join(' | ') || 'none'})`);
  });

  section('names by name: a DEFAULT is the namespace of a call that leaves it out', () => {
    const helper = (dflt) => app('    add( page )->a( n = `editable` b = abap_true ).')
      .replace('    DATA key TYPE string.\n', `    DATA key TYPE string.\n    METHODS add IMPORTING io TYPE REF TO z2ui5_cl_ui5_view_builder iv_ns TYPE string ${dflt} RETURNING VALUE(r) TYPE REF TO z2ui5_cl_ui5_view_builder.\n`)
      .replace(/ENDCLASS\.\n$/, '  METHOD add.\n    r = io->ele( n = `SimpleForm` ns = iv_ns ).\n  ENDMETHOD.\nENDCLASS.\n');
    assert(prepareAbap(helper('DEFAULT `form`')).docs.join('').includes('<form:SimpleForm editable="true"/>'), 'the DEFAULT');
    assert(found(helper('OPTIONAL')).some((x) => x.includes('unknown-control:sap.m.SimpleForm')), 'without one, a SimpleForm of sap.m is still reported');
  });

  section('names by name: what does not resolve is a hole, not a finding', () => {
    none('    page->ele( n = `SimpleForm` ns = lv )->a( n = `editable` b = abap_true ).', 'a library nobody here knows');
    none(`${TABLE}${column('table->ele( `columns` )')}    table->ele( lv )->ele( \`ColumnListItem\` )->tag( \`Text\` )->a( n = \`text\` v = \`{NAME}\` ).`, 'the tag of the row template');
    none(`${TABLE}${column('table->ele( lv )')}    table->ele( \`items\` )->ele( \`ColumnListItem\` )->tag( \`Text\` )->a( n = \`text\` v = \`{NAME}\` ).`, 'the tag of the columns');
    none(`${TABLE}    DATA(columns) = table->ele( \`columns\` ).\n${column('columns')}    columns->tag( lv ).\n`
      + '    DATA(cells) = table->ele( `items` )->ele( `ColumnListItem` )->ele( `cells` ).\n    cells->tag( `Text` )->a( n = `text` v = `{NAME}` ).\n    cells->tag( `Text` )->a( n = `text` v = `{NAME}` ).', 'one of two columns');
    none('    page->ele( `List` )->a( n = `items` v = client->_bind( t_row ) )->tag( lv )->a( n = `title` v = `{NAME}` ).', 'the row control itself');
    none('    DATA(items) = page->ele( `Select` )->a( n = `selectedKey` v = client->_bind( key ) )->ele( `items` ).\n    items->tag( n = `Item` ns = lv )->a( n = `key` v = `a` ).', 'the item that carries the key');
    none('    page->ele( lv )->a( n = `xmlns:l` v = `sap.ui.layout` )->tag( n = `VerticalLayout` ns = `l` ).', 'a namespace declared on it');
    const hole = prepareAbap(app('    page->ele( `List` )->a( n = `items` v = client->_bind( t_row ) )->tag( lv ).'));
    assert(hole.helperTokens === 1 && hole.unplacedTokens === 1, `the document is incomplete, its render skipped (${hole.helperTokens}/${hole.unplacedTokens})`);
    // the same views with the names written out are still judged
    const list = found(app('    page->ele( `List` )->a( n = `items` v = client->_bind( t_row ) ).'));
    assert(list.some((x) => x.includes('bound-aggregation-without-template')), `a List without a template (${list.join(' | ') || 'none'})`);
  });

  section('names by name: a name two arms write is neither', () => {
    const arms = (use) => `    DATA name TYPE string.\n    IF key = \`A\`.\n      name = \`Input\`.\n    ELSE.\n      name = \`Text\`.\n    ENDIF.\n    page->tag( ${use} )->a( n = \`value\` v = client->_bind( key ) ).`;
    none(arms('name'), 'value on the Input of the other arm');
    none(arms('n = name'), 'the same with n =');
    const inside = found(app('    DATA name TYPE string.\n    IF key = `A`.\n      name = `Text`.\n      page->tag( name )->a( n = `value` v = `x` ).\n    ENDIF.')).filter((x) => !x.includes('unused-namespace'));
    assert(inside.length === 1 && inside[0].includes('unknown-property:sap.m.Text.value'), `used in the arm that wrote it, it is that name (${inside.join(' | ') || 'none'})`);
  });
}
