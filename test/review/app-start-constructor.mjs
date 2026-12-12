/*
 * An app class whose constructor declares a mandatory parameter: rule
 * app-constructor-mandatory-parameter. Added 2026-12.
 *
 * The occasion: a consumer app met three production dumps `APP_START_ERROR …
 * CX_SY_DYN_CALL_PARAM_MISSING: Call of the method CONSTRUCTOR … failed; the
 * mandatory parameter … was not filled` - the app was opened directly with
 * `?app_start=<class>`, and abap2UI5 creates the class with CREATE OBJECT
 * … TYPE (name) and no parameters. The fix taken there: the parameter
 * OPTIONAL, and a nav_app_leave( ) to the start app while it is initial.
 */
import fs from 'fs';
import { classIndexOf } from '../../lib/guide-rules.mjs';
import { abapModel } from '../../lib/abap-model.mjs';
import { BASE } from './inherited-apps.mjs';

const RULE = 'app-constructor-mandatory-parameter';

export default function ({ section, assert, f, checkAbapSource }) {
  const hits = (src, opts = {}) => checkAbapSource(src, { render: false, ...opts }).findings.filter((x) => x.type === RULE);
  const app = (ctor, { iface = '    INTERFACES z2ui5_if_app.\n', head = 'CLASS zcl_c DEFINITION PUBLIC.' } = {}) => `${head}\n  PUBLIC SECTION.\n${iface}${ctor ? `    ${ctor}\n` : ''}ENDCLASS.\n\n`
    + `CLASS zcl_c IMPLEMENTATION.\n${ctor ? '  METHOD constructor.\n  ENDMETHOD.\n' : ''}${iface ? '  METHOD z2ui5_if_app~main.\n  ENDMETHOD.\n' : ''}ENDCLASS.\n`;

  section('abap-model: a parameter records OPTIONAL', () => {
    const sig = abapModel('CLASS zcl_s DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    METHODS m IMPORTING a TYPE i OPTIONAL b TYPE i c TYPE i DEFAULT 1.\nENDCLASS.\n').signature('m');
    const got = sig.params.map((p) => `${p.name}${p.optional ? '?' : ''}${p.default !== undefined ? '=' : ''}`).join(' ');
    assert(got === 'a? b c=', `OPTIONAL is read and does not end the parameters behind it (${got})`);
  });

  section('app-constructor-mandatory-parameter: the fixture, one finding on the mandatory parameter', () => {
    const found = hits(fs.readFileSync(f('appconstructor.clas.abap'), 'utf8'));
    assert(found.length === 1 && found[0].member === 'workplace' && found[0].line === 7 && found[0].severity === 'warning',
      `workplace, not the OPTIONAL mode nor the DEFAULT title (${found.map((x) => `${x.member}@${x.line}`)})`);
    assert(/CX_SY_DYN_CALL_PARAM_MISSING/.test(found[0].message) && /nav_app_call/.test(found[0].message), 'the message names the dump and the exception');
  });

  section('app-constructor-mandatory-parameter: every spelling of a mandatory parameter', () => {
    assert(hits(app('METHODS constructor IMPORTING VALUE(key) TYPE string.')).length === 1, 'VALUE( )');
    assert(hits(app('METHODS: constructor IMPORTING key TYPE string, other.')).length === 1, 'a chained METHODS:');
    assert(hits(app('METHODS constructor IMPORTING a TYPE string b TYPE i.')).map((x) => x.member).join() === 'a,b', 'two, each its own');
    assert(hits(app('methods CONSTRUCTOR importing KEY type STRING.')).length === 1, 'any case');
  });

  section('app-constructor-mandatory-parameter: not reported', () => {
    assert(hits(app(null)).length === 0, 'no constructor');
    assert(hits(app('METHODS constructor.')).length === 0, 'a constructor without parameters');
    assert(hits(app('METHODS constructor IMPORTING a TYPE string OPTIONAL b TYPE i DEFAULT 3.')).length === 0, 'all OPTIONAL or DEFAULT');
    assert(hits(app('METHODS constructor IMPORTING key TYPE string.', { iface: '' }), { allClasses: true }).length === 0, 'a class that is no app');
    const waived = app('" abap2ui5lint-disable-next-line app-constructor-mandatory-parameter\n    METHODS constructor IMPORTING key TYPE string.');
    const r = checkAbapSource(waived, { render: false });
    assert(!r.findings.some((x) => x.type === RULE || x.type === 'unused-directive'), 'a nav_app_call( NEW … ) target says so with a directive, which is used');
  });

  section('app-constructor-mandatory-parameter: an app by inheritance', () => {
    const child = app('METHODS constructor IMPORTING key TYPE string.', { iface: '', head: 'CLASS zcl_c DEFINITION PUBLIC INHERITING FROM zcl_base.' });
    const index = classIndexOf([BASE, child]);
    assert(hits(child, { classIndex: index }).length === 1, 'judged with its base app in the class index');
    assert(hits(child, { allClasses: true }).length === 0, 'without it, the class is no app here');
  });
}
