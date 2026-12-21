import { defineRule } from '../rule.mjs';
import { isBuilderMethod } from '../builders.mjs';
import { builderCalls } from '../builder-calls.mjs';

function check({ code, report }) {
  for (const call of builderCalls(code)) {
    if (isBuilderMethod(call.name, { statics: call.static })) continue;
    report({ member: call.name, value: call.static ? 'static' : 'instance', dedupe: String(call.offset), offset: call.offset });
  }
}

export default defineRule({
  id: 'unknown-builder-method',
  severity: 'error',
  category: 'structure',
  scope: 'app',
  message: (f) => `${f.member}( ) is no method of z2ui5_cl_ui5_view_builder - it has ${f.value === 'static' ? 'the static factory( ) and escape_literal( )' : 'ele( ), tag( ), a( ), end( ) and stringify( )'} (a per-control method is z2ui5_cl_xml_view's API), so the class does not activate: write the control as ele( \`${f.member.charAt(0).toUpperCase()}${f.member.slice(1)}\` ) / tag( … ) and its properties with a( n = … v = … )`,
  check,
});
