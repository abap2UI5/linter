/*
 * A nearest known name in the MESSAGE of a finding about an unknown name,
 * never as a fix - from abap2UI5's backlog item
 * linter-suggestion-by-edit-distance (2026-12-10). See test/review/README.md
 * for the harness.
 *
 * `caseMatch( )` (lib/suggest.mjs) names a suggestion only up to case and
 * separators, because the suggestion is also the fix. A transposed or
 * doubled letter got "typo?" and nothing else. `near` is the second answer:
 * the one known name an edit or two away, for the reader, with no fix.
 */
const app = (chain) => 'CLASS zcl_nn DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\n    DATA mv_val TYPE string.\n'
  + 'ENDCLASS.\n\nCLASS zcl_nn IMPLEMENTATION.\n  METHOD z2ui5_if_app~main.\n'
  + '    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).\n'
  + '    view->ele( n = `View` ns = `mvc` )->a( n = `xmlns` v = `sap.m` )->a( n = `xmlns:mvc` v = `sap.ui.core.mvc` )->ele( `Page`\n'
  + chain + ' ).\n'
  + '    client->view_display( view->stringify( ) ).\n  ENDMETHOD.\nENDCLASS.\n';

export default async function ({ section, assert, checkAbapSource, checkXmlSource }) {
  const opts = { render: false };
  const find = (src, type, o = {}) => checkAbapSource(src, { ...opts, ...o }).findings.filter((x) => x.type === type);
  const xml = (body, type) => checkXmlSource(`<mvc:View xmlns="sap.m" xmlns:mvc="sap.ui.core.mvc"><Page>${body}</Page></mvc:View>`, opts).findings.filter((x) => x.type === type);

  section('near names: the closest known name is named in the message', () => {
    const prop = find(app('        )->tag( `Input` )->a( n = `valeu` v = client->_bind( mv_val )'), 'unknown-property');
    assert(prop.length === 1 && /closest: value\b/.test(prop[0].message ?? ''), `a transposition on a property (${prop[0]?.message})`);
    assert(prop[0]?.member === 'valeu' && prop[0]?.near === 'value', `member stays as written, near carries the name (${prop[0]?.member}, ${prop[0]?.near})`);
    assert(!prop[0]?.suggestion && !prop[0]?.fixes, `no suggestion and no fix (${JSON.stringify(prop[0]?.fixes)})`);

    const enumv = find(app('        )->tag( `Button` )->a( n = `type` v = `Emphasised`'), 'invalid-property-value');
    assert(enumv.length === 1 && /closest: Emphasized/.test(enumv[0].message ?? ''), `an enum value (${enumv[0]?.message})`);
    assert((enumv[0]?.message ?? '').indexOf('closest') < (enumv[0]?.message ?? '').indexOf('allowed'), 'in front of the allowed list');
    assert(enumv[0]?.value === 'Emphasised' && !enumv[0]?.fixes, 'value unchanged, no fix');

    const icon = find(app('        )->tag( `Button` )->a( n = `icon` v = `sap-icon://acceptt`'), 'unknown-icon');
    assert(icon.length === 1 && /closest: accept\b/.test(icon[0].message ?? '') && !icon[0].fixes, `an icon (${icon[0]?.message})`);

    const ctl = xml('<Buton text="x"/>', 'unknown-control');
    assert(ctl.length === 1 && /closest: Button\b/.test(ctl[0].message ?? '') && !ctl[0].fixes, `a control (${ctl[0]?.message})`);

    const agg = xml('<contnet><Text text="x"/></contnet>', 'unknown-aggregation');
    assert(agg.length === 1 && /closest: content\b/.test(agg[0].message ?? '') && !agg[0].fixes, `an aggregation (${agg[0]?.message})`);

    // two edits for a name of eight characters or more
    const long = find(app('        )->tag( `Input` )->a( n = `placehodlr` v = `x`'), 'unknown-property');
    assert(long.length === 1 && /closest: placeholder\b/.test(long[0].message ?? ''), `two edits on a long name (${long[0]?.message})`);
  });

  section('near names: what is not named', () => {
    // a case-only difference keeps its suggestion and fix, and gets no near
    const cased = find(app('        )->tag( `Input` )->a( n = `Value` v = client->_bind( mv_val )'), 'unknown-property');
    assert(cased[0]?.suggestion === 'value' && !cased[0]?.near, `the case match is the suggestion (${cased[0]?.suggestion}, ${cased[0]?.near})`);
    // two edits on a short name: too far
    const far = find(app('        )->tag( `Input` )->a( n = `vlaeu` v = `x`'), 'unknown-property');
    assert(far.length === 1 && !/closest/.test(far[0].message ?? ''), `two edits on a short name (${far[0]?.message})`);
    // two candidates equally close: none
    const tie = find(app('        )->tag( `Input` )->a( n = `type` v = `Tex`'), 'invalid-property-value');
    assert(tie.length === 1 && !tie[0].near, `Tex, one edit from Tel and from Text, is named neither (${tie[0]?.near})`);
    // a member the floor does not have yet is not offered
    const tooNew = find(app('        )->tag( `Button` )->a( n = `ariaHasPopp` v = `x`'), 'unknown-property', { minUi5: '1.71' });
    assert(tooNew.length === 1 && !/closest/.test(tooNew[0].message ?? ''), `a member newer than the floor (${tooNew[0]?.message})`);
    const inFloor = find(app('        )->tag( `Button` )->a( n = `ariaHasPopp` v = `x`'), 'unknown-property', { minUi5: '1.84' });
    assert(/closest: ariaHasPopup\b/.test(inFloor[0]?.message ?? ''), `the same member within the floor (${inFloor[0]?.message})`);
  });
}
