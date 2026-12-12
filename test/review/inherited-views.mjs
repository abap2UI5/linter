/*
 * Inherited views: an app by inheritance that builds nothing itself displays
 * the view an ancestor builds, with its own methods where it redefines them
 * (lib/inherited-view.mjs, read by prepareAbap( )). Found when the linter was
 * introduced into a downstream repository on an in-house app framework: 42
 * of 57 app classes were "building no view here", their attributes, bindings
 * and handlers never judged against the view they display.
 *
 * The fixtures (test/fixtures/inherited-view/) are one family: a base whose
 * render( ) hands the content to a hook, a plain subclass, one redefining the
 * hook (and extending it through super->), one redefining render( ) itself,
 * an abstract middle class with an ABSTRACT hook and a subclass leaving it
 * unimplemented, and a subclass of a class outside the repository.
 */
import fs from 'fs';
import path from 'path';
import { classIndexOf, classIndexDeps } from '../../lib/guide-rules.mjs';
import { printViews } from '../../lib/cli/print-view.mjs';
import { recase } from './core.mjs';

export default async function ({ section, assert, f, checkAbapSource, prepareAbap }) {
  const dir = f('inherited-view');
  const names = fs.readdirSync(dir).filter((n) => n.endsWith('.clas.abap')).sort();
  const sources = Object.fromEntries(names.map((n) => [n.replace(/\.clas\.abap$/, '').replace(/^zcl_fx_iv_/, ''), fs.readFileSync(path.join(dir, n), 'utf8')]));
  const index = classIndexOf(Object.values(sources));
  const check = (src, classIndex = index) => checkAbapSource(src, { render: false, classIndex });
  const types = (r) => r.findings.map((x) => `${x.type}@${x.line}`).sort();
  const lineOf = (src, text) => src.slice(0, src.indexOf(text)).split('\n').length;

  section('inherited view: a subclass that builds nothing displays its base\'s render( )', () => {
    const base = check(sources.base);
    const plain = check(sources.plain);
    assert(plain.docs.length === 1 && plain.docs[0] === base.docs[0], `the base's document, unchanged (${plain.docs})`);
    assert(JSON.stringify(plain.inheritedView) === '["zcl_fx_iv_base"]', `and says whose (${plain.inheritedView})`);
    assert(!plain.appWithoutView, 'it is no longer an app without a view');
    assert(types(plain).length === 0, `SAVE is raised by the view it displays and handled here: nothing to report (${types(plain)})`);
    // the subclass's constructor seeds the inherited title, and that is what it renders with
    assert(plain.model.MV_TITLE === 'Orders', `rendered with the subclass's seed (${JSON.stringify(plain.model)})`);
    const alone = check(sources.plain, classIndexOf([sources.plain]));
    assert(alone.docs.length === 0 && !alone.inheritedView, 'without its base in the index there is nothing to replay');
  });

  section('inherited view: a redefined hook is replayed from the subclass, super-> from the base', () => {
    const hook = check(sources.hook);
    const doc = hook.docs[0] ?? '';
    assert(/<ObjectStatus text="Status"/.test(doc), `the base's part, reached through super->add_content( ) (${doc})`);
    assert(/<Text text="\{\/MV_NOTE\}"/.test(doc) && /<ObjectNumber /.test(doc), 'and the subclass\'s own part');
    assert(types(hook).join() === `unknown-property@${lineOf(sources.hook, 'wrapText')}`,
      `judged where the subclass writes it, and only there (${types(hook)})`);
    // the enum is seeded in the base's init( ), which the subclass's init( ) calls through super->
    const noSuper = sources.hook.replace('    super->init( ).', '    CLEAR mv_note.');
    const cut = check(noSuper, classIndexOf([...Object.values(sources).filter((s) => s !== sources.hook), noSuper]));
    assert(types(cut).includes(`enum-bound-to-initial-field@${lineOf(noSuper, 'client->_bind( mv_state )')}`),
      `without super->init( ) the start path leaves the enum initial (${types(cut)})`);
  });

  section('inherited view: what is wrong in the base is reported on the base, once', () => {
    const broken = sources.base.replace('v = `Save`', 'v = `Save` )->a( n = `bogus` v = `x`');
    const family = classIndexOf([broken, ...Object.values(sources).filter((s) => s !== sources.base)]);
    assert(types(check(broken, family)).some((t) => t.startsWith('unknown-property@')), 'the base reports its own defect');
    const plain = check(sources.plain, family);
    assert(/bogus="x"/.test(plain.docs[0] ?? ''), 'the subclass displays it');
    assert(types(plain).length === 0, `and is not told about code it does not contain (${types(plain)})`);
  });

  section('inherited view: undecidable families keep today\'s verdict', () => {
    const own = check(sources.own);
    const ownAlone = prepareAbap(sources.own);
    assert(own.docs.join() === ownAlone.docs.join() && /title="Own"/.test(own.docs[0]) && !own.inheritedView,
      'a subclass that redefines render( ) and builds its own view is read as it always was');
    const frameless = check(sources.frameless);
    assert(frameless.docs.length === 0 && frameless.appWithoutView === true && !frameless.inheritedView,
      'an ABSTRACT hook nobody implements: no view, an app without one');
    const orphan = check(sources.orphan);
    const orphanAlone = check(sources.orphan, null);
    assert(orphan.docs.length === 0 && !orphan.inheritedView && types(orphan).join() === types(orphanAlone).join(),
      `a superclass outside the repository: silent (${types(orphan)})`);
    const cyclic = classIndexOf([sources.plain.replace('zcl_fx_iv_base', 'zcl_fx_iv_plain')]);
    assert(check(sources.plain.replace('zcl_fx_iv_base', 'zcl_fx_iv_plain'), cyclic).docs.length === 0, 'a class inheriting from itself ends the walk');
  });

  section('inherited view: recased family, same documents and findings', () => {
    for (const mode of ['upper', 'lower']) {
      const recased = Object.fromEntries(Object.entries(sources).map(([k, s]) => [k, recase(s, mode)]));
      const other = classIndexOf(Object.values(recased));
      for (const k of Object.keys(sources)) {
        const a = check(sources[k]);
        const b = check(recased[k], other);
        assert(a.docs.join('\n') === b.docs.join('\n'), `${k} ${mode}: the same documents`);
        assert(types(a).join() === types(b).join(), `${k} ${mode}: the same findings (${types(a)} / ${types(b)})`);
      }
    }
  });

  section('inherited view: the cache key and --print-view follow the base', () => {
    const edited = classIndexOf([sources.base.replace('`Save`', '`Store`'), ...Object.values(sources).filter((s) => s !== sources.base)]);
    assert(classIndexDeps(sources.plain, index) !== classIndexDeps(sources.plain, edited), 'an edit to the base re-judges the subclass under --cache');
    const said = [];
    const file = path.join(dir, 'zcl_fx_iv_hook.clas.abap');
    printViews([file], { classIndex: index, say: (l) => said.push(l), print: () => {} });
    assert(/built in render\( \) of zcl_fx_iv_base, inherited$/.test(said[0] ?? ''), `the header names the ancestor (${said[0]})`);
  });
}
