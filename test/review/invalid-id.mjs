/*
 * invalid-id - an id UI5 refuses, found without the render gate and with a
 * position, from abap2UI5's backlog item linter-invalid-id-in-view
 * (2026-12-11). See test/review/README.md for the harness.
 *
 * UI5 creates no control whose id holds a character outside
 * [-A-Za-z0-9_.:] (sap.ui.core.ID; ManagedObject throws `"…" is not a valid
 * ID.`), and the view does not load. Inside a view the id is prefixed with
 * the view's, so a leading digit is fine there.
 */
const RULE = 'invalid-id';
const app = (chain, { root = '' } = {}) => 'CLASS zcl_id DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\n    DATA mv_id TYPE string.\n'
  + 'ENDCLASS.\n\nCLASS zcl_id IMPLEMENTATION.\n  METHOD z2ui5_if_app~main.\n    DATA(lv_id) = get_id( ).\n'
  + '    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).\n'
  + `    view->ele( n = \`View\` ns = \`mvc\` )${root}->a( n = \`xmlns\` v = \`sap.m\` )->a( n = \`xmlns:mvc\` v = \`sap.ui.core.mvc\` )->ele( \`Page\`\n`
  + chain + ' ).\n'
  + '    client->view_display( view->stringify( ) ).\n  ENDMETHOD.\nENDCLASS.\n';
const text = (id) => `        )->tag( \`Text\` )->a( n = \`id\` v = ${id} )->a( n = \`text\` v = \`x\``;

export default async function ({ section, assert, checkAbapSource, checkXmlSource }) {
  const opts = { render: false };
  const of = (src) => checkAbapSource(src, opts).findings.filter((x) => x.type === RULE);
  const show = (fs) => fs.map((x) => x.value).join() || 'none';

  section('invalid-id: a literal id with a character UI5 refuses', () => {
    const src = app(text('`my text`'));
    const got = of(src);
    assert(got.length === 1 && got[0].value === 'my text' && got[0].severity === 'error', `a blank (${show(got)})`);
    const line = src.split('\n').findIndex((l) => l.includes('my text')) + 1;
    assert(got[0]?.line === line, `at the attribute (${got[0]?.line}, want ${line})`);
    for (const bad of ['`a/b`', '`ä`', '`x#1`', '`a,b`', '`a+b`']) {
      const g = of(app(text(bad)));
      assert(g.length === 1, `${bad} (${show(g)})`);
    }
    const empty = of(app(text('``')));
    assert(empty.length === 1, `an empty id (${show(empty)})`);
    const root = of(app('', { root: '->a( n = `id` v = `main view` )' }));
    assert(root.length === 1, `the view's own id (${show(root)})`);
    const xml = checkXmlSource('<mvc:View xmlns="sap.m" xmlns:mvc="sap.ui.core.mvc"><Page><Text id="a b" text="x"/></Page></mvc:View>', opts)
      .findings.filter((x) => x.type === RULE);
    assert(xml.length === 1, `in an XML view (${show(xml)})`);
  });

  section('invalid-id: what is not reported', () => {
    const none = (id, why) => {
      const got = of(app(text(id)));
      assert(got.length === 0, `${why} (${show(got)})`);
    };
    none('`1st`', 'a leading digit - inside a view the id is prefixed');
    none('`-x`', 'a leading -');
    none('`.x`', 'a leading .');
    none('`ns:x.y_z-1`', 'every allowed character');
    none('client->_bind( mv_id )', 'a binding');
    none('lv_id', 'a value the reconstructor could not resolve');
    none('|row_{ sy-tabix }|', 'a value the reconstructor guessed');
    const assoc = of(app('        )->tag( `Label` )->a( n = `text` v = `x` )->a( n = `labelFor` v = `a b`'));
    assert(assoc.length === 0, `an association target is association-unknown-id's (${show(assoc)})`);
  });
}
