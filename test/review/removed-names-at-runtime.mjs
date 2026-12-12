/*
 * A removed framework object named in a string the runtime resolves: rules
 * removed-api and non-released-api, the literal half
 * (runtimeNameLiterals( ) in lib/abap-helpers.mjs). Added 2026-12.
 *
 * The occasion: after a migration a helper still created the vendored
 * S-RTTI class abap2UI5 had renamed (z2ui5_cl_srt_typedescr) with CREATE
 * OBJECT … TYPE ( … ) and raised at runtime, and the names of the built-in
 * popups survived in string constants. Both rules read names as code
 * references and skip every literal - a name in a message is prose. A
 * literal in a position that RESOLVES a name is not.
 */
import fs from 'fs';
import { abapModel } from '../../lib/abap-model.mjs';
import { runtimeNameLiterals } from '../../lib/abap-helpers.mjs';

export default function ({ section, assert, f, checkAbapSource }) {
  const findings = (src, opts = {}) => checkAbapSource(src, { render: false, ...opts }).findings
    .filter((x) => x.type === 'removed-api' || x.type === 'non-released-api');
  const show = (list) => [...list].sort((a, b) => a.line - b.line).map((x) => `${x.type}:${x.value}@${x.line}`).join(' ');
  const app = (body, head = '') => `CLASS zcl_l DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\n${head}ENDCLASS.\n\n`
    + `CLASS zcl_l IMPLEMENTATION.\n  METHOD z2ui5_if_app~main.\n    DATA lo TYPE REF TO object.\n    ${body}\n  ENDMETHOD.\nENDCLASS.\n`;

  section('runtimeNameLiterals: the positions that resolve a name, and only those', () => {
    const src = fs.readFileSync(f('runtimenames.clas.abap'), 'utf8');
    const got = runtimeNameLiterals(abapModel(src)).map((x) => `${x.how}:${x.name}`).join(' ');
    assert(got === 'constant:z2ui5_cl_pop_to_confirm constant:z2ui5_cl_pop_js_loader variable:z2ui5_cl_util_api_cloud dynamic:z2ui5_cl_srt_typedescr dynamic:z2ui5_cl_pop_js_loader describe:z2ui5_cl_util_api_cloud describe:z2ui5_cl_pop_js_loader',
      `a constant, a variable a dynamic CREATE reads, CREATE OBJECT/CALL METHOD ( ), describe_by_name( ) (${got})`);
  });

  section('removed-api / non-released-api: a literal the runtime resolves', () => {
    const got = findings(fs.readFileSync(f('runtimenames.clas.abap'), 'utf8'));
    assert(show(got) === 'non-released-api:z2ui5_cl_pop_to_confirm@4 removed-api:z2ui5_cl_pop_js_loader@5 removed-api:z2ui5_cl_util_api_cloud@13 non-released-api:z2ui5_cl_srt_typedescr@14 removed-api:z2ui5_cl_pop_js_loader@15 removed-api:z2ui5_cl_util_api_cloud@16 removed-api:z2ui5_cl_pop_js_loader@17',
      `each name by the rule that owns it as a code reference (${show(got)})`);
    const literal = got.find((x) => x.type === 'removed-api' && x.line === 15);
    assert(literal.literal === true && /at runtime/.test(literal.message) && !/does not compile/.test(literal.message),
      `a string fails when it is resolved, not at activation (${literal.message})`);
    assert(got.filter((x) => x.type === 'removed-api').every((x) => x.severity === 'error'), 'a removed object is an error');
  });

  section('removed-api / non-released-api: a literal that resolves nothing is prose', () => {
    assert(findings(app("DATA(msg) = `z2ui5_cl_pop_js_loader`. client->message_toast_display( msg ).")).length === 0, 'a message');
    assert(findings(app("IF lv_class = 'Z2UI5_CL_POP_JS_LOADER'. ENDIF.")).length === 0, 'a comparison');
    assert(findings(app("CREATE OBJECT lo TYPE ('Z2UI5_CL_POP_JS_LOADER and more').")).length === 0, 'a literal that is not one name');
    assert(findings(app("CREATE OBJECT lo TYPE ('ZCL_MY_POPUP').")).length === 0, 'a name that is no framework object');
  });

  section('removed-api / non-released-api: a consumer\'s own object of that name', () => {
    const src = app("CREATE OBJECT lo TYPE ('Z2UI5_CL_POP_JS_LOADER').\n    CREATE OBJECT lo TYPE ('Z2UI5_CL_SRT_TYPEDESCR').");
    assert(findings(src).length === 2, 'reported without ownObjects');
    assert(findings(src, { ownObjects: ['z2ui5_cl_pop_js_loader', 'z2ui5_cl_srt_typedescr'] }).length === 0, 'silent when the repository defines them');
  });

  section('removed-api: a literal is gated by the configured release', () => {
    const src = app("CREATE OBJECT lo TYPE ('Z2UI5_CL_POP_JS_LOADER').");
    assert(findings(src, { abap2ui5: '1.144.0' }).length === 0, 'still there on 1.144.0');
    assert(findings(src, { abap2ui5: '1.145.0' }).length === 1, 'gone from 1.145.0');
  });
}
