/*
 * A boolean event parameter compared in the handler with the text `true`:
 * rule event-arg-boolean-as-text. Added 2026-12.
 *
 * The occasion: a user of the live demo found an OrgChart sample whose
 * handler read `WHEN client->get_event_arg( 2 ) = \`true\` THEN \`Folded\`
 * ELSE \`Opened\`` while the wire sent `${$parameters>/collapsed}`, an event
 * parameter of type boolean. The browser sends a JSON boolean, the framework
 * hands it to the app as X or empty (z2ui5_cl_ui5_handler=>
 * request_parse_event_args( )), and the comparison was never true.
 */
import fs from 'fs';
import { applyFixes } from '../../lib/fix.mjs';

const RULE = 'event-arg-boolean-as-text';

export default function ({ section, assert, f, checkAbapSource }) {
  const judge = (src) => checkAbapSource(src, { render: false }).findings;
  const hits = (src) => judge(src).filter((x) => x.type === RULE);
  const fixture = fs.readFileSync(f('eventboolean.clas.abap'), 'utf8');

  /* one Panel whose expand event sends the boolean `expand` as argument
   * `index`, and a TOGGLE handler holding `cmp` */
  const app = (args, cmp, { event = 'expand', control = 'Panel' } = {}) => 'CLASS zcl_b DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\n    DATA state TYPE string.\nENDCLASS.\n\n'
    + 'CLASS zcl_b IMPLEMENTATION.\n  METHOD z2ui5_if_app~main.\n    CASE client->get_event( ).\n      WHEN `TOGGLE`.\n'
    + `        ${cmp}\n    ENDCASE.\n`
    + '    client->view_display( z2ui5_cl_ui5_view_builder=>factory( )->ele( n = `View` ns = `mvc` )->a( n = `xmlns` v = `sap.m` )->a( n = `xmlns:mvc` v = `sap.ui.core.mvc`\n'
    + `      )->ele( \`Page\` )->a( n = \`title\` v = client->_bind( state ) )->ele( \`content\` )->tag( \`${control}\` )->a( n = \`${event}\` v = client->_event( val = \`TOGGLE\` ${args} ) )->stringify( ) ).\n`
    + '  ENDMETHOD.\nENDCLASS.\n';
  const param = (name = 'expand') => `\`\${$parameters>/${name}}\``;

  section('event-arg-boolean-as-text: the fixture, three comparisons that never match', () => {
    const found = hits(fixture);
    assert(found.map((x) => `${x.line}:${x.value}:${x.index}:${x.word}`).join(' ') === '37:TOGGLE:2:true 38:TOGGLE:2:false 49:EXPAND:1:false',
      `a COND, a literal on the left in another case, a template literal with <> (${found.map((x) => `${x.line}:${x.value}:${x.index}:${x.word}`)})`);
    assert(found.every((x) => x.severity === 'error' && x.control === 'sap.m.Panel' && x.member === 'expand'), 'errors, naming the control and the parameter');
    assert(!found.some((x) => x.line === 44 || x.line === 54), 'not argument 1 of TOGGLE ($source>), not the string value of liveChange');
  });

  section('event-arg-boolean-as-text: the fix writes the flag', () => {
    const out = applyFixes(fixture, hits(fixture)).output;
    assert(/WHEN client->get_event_arg\( 2 \) = abap_true THEN/.test(out), 'true becomes abap_true');
    assert(/IF abap_false = client->get_event_arg\( 2 \)\./.test(out), 'false on the left becomes abap_false');
    assert(/get_event_arg\( \) <> abap_false\./.test(out), 'a template literal too');
    assert(hits(out).length === 0, 'and the fixed class is clean');
  });

  section('event-arg-boolean-as-text: the index, t_arg rows before arg', () => {
    assert(hits(app(`arg = ${param()}`, 'IF client->get_event_arg( ) = `TRUE`. ENDIF.')).length === 1, 'arg alone is argument 1, any case of the literal');
    assert(hits(app(`arg = ${param()}`, "IF client->get_event_arg( 1 ) EQ 'true'. ENDIF.")).length === 1, 'EQ, a quoted literal');
    assert(hits(app(`t_arg = VALUE #( ( \`x\` ) ) arg = ${param()}`, 'IF client->get_event_arg( 2 ) = `true`. ENDIF.')).length === 1, 'arg comes behind the rows');
    assert(hits(app(`t_arg = VALUE #( ( \`x\` ) ) arg = ${param()}`, 'IF client->get_event_arg( 1 ) = `true`. ENDIF.')).length === 0, 'the row before it is not the parameter');
  });

  section('event-arg-boolean-as-text: not reported', () => {
    assert(hits(app(`arg = ${param()}`, "IF client->get_event_arg( ) = 'X'. ENDIF.")).length === 0, "compared with 'X'");
    assert(hits(app(`arg = ${param()}`, 'IF client->get_event_arg( ) = abap_false. ENDIF.')).length === 0, 'compared with abap_false');
    assert(hits(app('arg = `${$parameters>/expand} ? \'yes\' : \'no\'`', 'IF client->get_event_arg( ) = `true`. ENDIF.')).length === 0, 'an expression around the parameter sends a string');
    assert(hits(app('arg = `${$source>/expanded}`', 'IF client->get_event_arg( ) = `true`. ENDIF.')).length === 0, 'a $source> value');
    assert(hits(app(`arg = ${param('value')}`, 'IF client->get_event_arg( ) = `true`. ENDIF.', { event: 'liveChange', control: 'Input' })).length === 0, 'a string-typed parameter');
    assert(hits(app(`arg = ${param()}`, 'IF client->get_event_arg( lv_i ) = `true`. ENDIF.')).length === 0, 'an index that is no literal');
    assert(hits(app(`arg = ${param()}`, 'IF client->get_event_arg( 2 ) = `true`. ENDIF.')).length === 0, 'another index');
    assert(hits(app(`t_arg = mt_args arg = ${param()}`, 'IF client->get_event_arg( 1 ) = `true`. ENDIF.')).length === 0, 'rows this source cannot count');
    assert(hits(app(`arg = ${param()}`, 'state = `get_event_arg( ) = \'true\'`.')).length === 0, 'a comparison quoted in a literal');
  });
}
