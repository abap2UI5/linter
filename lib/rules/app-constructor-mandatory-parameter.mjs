import { defineRule } from '../rule.mjs';

/*
 * An app class whose `constructor` declares an IMPORTING parameter that is
 * neither OPTIONAL nor given a DEFAULT. abap2UI5 starts an app named in the
 * URL (`?app_start=<class>`, a launchpad tile, a hash route) with
 * `CREATE OBJECT result TYPE (lv_app_start)` - no parameters
 * (z2ui5_cl_ui5_action=>app_create( )) - and that ends in
 * `APP_START_ERROR … CX_SY_DYN_CALL_PARAM_MISSING: … the mandatory parameter
 * … was not filled`, a dump the compiler cannot see: the call is dynamic.
 *
 * A warning: an app meant only as the target of
 * `client->nav_app_call( NEW zcl_x( param ) )` is created by its caller and
 * never by the URL, and says so with a directive. The source does not show
 * which of the two a class is.
 *
 * Read off the model (signaturesOf( ) records OPTIONAL and DEFAULT), on the
 * class definition that makes the source an app: the one with `INTERFACES
 * z2ui5_if_app`, or - an app by inheritance (`isApp`) - the one INHERITING
 * FROM its base. A class without a constructor of its own is not judged:
 * one it inherits is its base class's finding.
 */
const isWord = (t, upper) => t?.kind === 'word' && t.upper === upper;

function appDefinition(model) {
  const defs = model.classes.filter((c) => c.part === 'definition' && c.statement);
  const declaring = defs.find((c) => model.statementsOf('INTERFACES')
    .some((s) => s.start >= c.start && s.start < c.end && s.tokens.some((t) => t.kind === 'word' && t.upper === 'Z2UI5_IF_APP')));
  return declaring ?? defs.find((c) => c.statement.tokens.some((t, k) => isWord(t, 'INHERITING') && isWord(c.statement.tokens[k + 1], 'FROM'))) ?? null;
}

function check({ model, isApp, report }) {
  if (!isApp) return;
  const cls = appDefinition(model);
  const ctor = cls?.signatures.find((s) => s.name === 'constructor' && !s.static);
  if (!ctor) return;
  for (const p of ctor.params) {
    if (p.direction !== 'importing' || p.optional || p.default !== undefined) continue;
    report({ value: cls.name, member: p.name, offset: p.start });
  }
}

export default defineRule({
  id: 'app-constructor-mandatory-parameter',
  severity: 'warning',
  category: 'lifecycle',
  scope: 'app',
  message: (f) => `the app class ${f.value} has a constructor with the mandatory parameter ${f.member} — started from the URL (?app_start=), abap2UI5 creates it without parameters and it dumps (CX_SY_DYN_CALL_PARAM_MISSING); make it OPTIONAL and handle the initial value, or waive a pure nav_app_call( NEW … ) target with a directive`,
  check,
});
