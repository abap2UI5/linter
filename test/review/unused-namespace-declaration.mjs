/*
 * unused-namespace-declaration: when a declaration is unused, what its --fix
 * removes, and where the rule stands down because the view is not fully
 * seen. The fix section is from the 2026-09-27 round (linter 0.8.0 over the
 * abap2UI5 corpora: the last declaration of a chain carried no fix); the
 * stand-down from the 2026-09-29 round (defects reported against the
 * published 0.8.3: a `--fix` that deleted a namespace a helper still used).
 * See test/review/README.md for the harness.
 */
import cp from 'child_process';
import fs from 'fs';
import path from 'path';
import { applyFixes } from '../../lib/fix.mjs';

export default async function ({ section, assert, f, FIX, checkAbapSource }) {
  const CLI = path.join(FIX, '..', '..', 'cli.mjs');
  const ENV = { ...process.env, NO_COLOR: '1', GITHUB_ACTIONS: '' };
  const run = (args, { cwd, input, env = {} } = {}) => {
    const r = cp.spawnSync('node', [CLI, ...args], { encoding: 'utf8', env: { ...ENV, ...env }, cwd, input });
    return { out: r.stdout ?? '', err: r.stderr ?? '', code: r.status };
  };
  const opts = { render: false, properties: true, minUi5: '1.120' };
  const judge = (src) => checkAbapSource(src, opts).findings;
  const of = (src, type) => judge(src).filter((x) => x.type === type);

  // ------------------------------------------------ unused-namespace-declaration --fix

  section('unused-namespace-declaration: the fix removes the LAST declaration of a chain too, closing it on the line before', () => {
    const root = (decls) => 'CLASS zcl_review_ns0927 DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\n    DATA mv_text TYPE string.\n'
      + '  PROTECTED SECTION.\n  PRIVATE SECTION.\nENDCLASS.\n\nCLASS zcl_review_ns0927 IMPLEMENTATION.\n\n  METHOD z2ui5_if_app~main.\n\n'
      + '    DATA(view) = z2ui5_cl_ui5_view_builder=>factory(\n'
      + '        )->ele( n = `View` ns = `mvc`\n'
      + '            )->a( n = `xmlns`      v = `sap.m`\n'
      + decls
      + '    view->ele( `Page` )->tag( `Input` )->a( n = `value` v = client->_bind( mv_text ) ).\n'
      + '    client->view_display( view->stringify( ) ).\n\n  ENDMETHOD.\n\nENDCLASS.\n';
    const fixAll = (src) => {
      for (let pass = 0; pass < 4; pass++) {
        const hits = of(src, 'unused-namespace-declaration');
        const out = applyFixes(src, hits).output;
        if (out === src) break;
        src = out;
      }
      return src;
    };
    const clean = root('            )->a( n = `xmlns:mvc`  v = `sap.ui.core.mvc` ).\n');
    const one = root('            )->a( n = `xmlns:mvc`  v = `sap.ui.core.mvc`\n            )->a( n = `xmlns:form` v = `sap.ui.layout.form` ).\n');
    const hit = of(one, 'unused-namespace-declaration');
    assert(hit.length === 1 && hit[0].fixes?.length === 1, `the last declaration carries a fix (${hit.map((x) => x.member).join(', ')})`);
    assert(fixAll(one) === clean, 'its statement end moves onto the line before');
    const two = root('            )->a( n = `xmlns:mvc`  v = `sap.ui.core.mvc`\n            )->a( n = `xmlns:core` v = `sap.ui.core`\n            )->a( n = `xmlns:form` v = `sap.ui.layout.form` ).\n');
    assert(fixAll(two) === clean, 'two stale ones in a row, the last of them ending the chain (--fix run to the end)');
    const fixed = judge(fixAll(two)).map((x) => x.type);
    assert(fixed.length === 0, `the fixed source is clean and balanced (${fixed.join(', ') || 'none'})`);
    // the line before carries a comment: the paren cannot be moved behind it
    const comment = root('            )->a( n = `xmlns:mvc`  v = `sap.ui.core.mvc` " the root\'s own\n            )->a( n = `xmlns:form` v = `sap.ui.layout.form` ).\n');
    assert(of(comment, 'unused-namespace-declaration')[0]?.fixes === undefined, 'a comment on the line before leaves it without a fix');
  });

  /* ── a namespace the reconstruction did not see used is not unused ── */

  /* helperns.clas.abap is the shape of abap2UI5's z2ui5_cl_ui5_app_start:
   * the root declares xmlns:form for a SimpleForm a RETURNING helper adds,
   * and the caller assigns the helper's result - a call the reconstructor
   * does not follow. The finding came with a deleting --fix, which broke the
   * view. unplacedns.clas.abap builds on a handle the reconstruction cannot
   * place, with the prefix in a variable: nothing in the text shows the use. */
  section('unused-namespace-declaration stands down where the view is not fully seen', () => {
    const opts = { render: false, properties: true };
    const ns = (src) => checkAbapSource(src, opts).findings.filter((x) => x.type === 'unused-namespace-declaration');
    const helper = fs.readFileSync(f('helperns.clas.abap'), 'utf8');
    const unplaced = fs.readFileSync(f('unplacedns.clas.abap'), 'utf8');
    assert(ns(helper).length === 0,
      `a prefix a helper the reconstructor does not follow writes is not reported, so no fix deletes it (${ns(helper).map((x) => x.member).join(',')})`);
    assert(ns(unplaced).length === 0,
      `a class with a builder call the reconstruction could not place is not judged (${ns(unplaced).map((x) => x.member).join(',')})`);
    const fixed = run([f('helperns.clas.abap'), '--no-render', '--no-config', '--fix-dry-run']);
    assert(!/unused-namespace-declaration/.test(fixed.out), `--fix would not touch the declaration (${fixed.out.slice(0, 200)})`);
    // the rule still works where it can see: a prefix used nowhere at all
    const stale = helper.replace('`xmlns:form` v = `sap.ui.layout.form`', '`xmlns:form` v = `sap.ui.layout.form`\n          )->a( n = `xmlns:f`    v = `sap.f`');
    assert(ns(stale).map((x) => x.member).join() === 'f',
      `beside it, a prefix the class writes nowhere is still reported (${ns(stale).map((x) => x.member).join(',')})`);
    // and a second stringify( ) of a finished view is not an incomplete one
    const docrules = fs.readFileSync(f('docrules.clas.abap'), 'utf8');
    assert(ns(docrules).length === 3, `a re-display in ELSEIF keeps the verdict (${ns(docrules).length})`);
  });
}
