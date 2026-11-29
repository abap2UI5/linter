/*
 * The render runtime where a real install puts it: a pnpm tree served
 * package by package, a linter outside the project finding the project's
 * runtime, a runtime of another UI5 release, a browser that will not start,
 * the render gate's bounded waits, generate-metadata reading the @openui5
 * sources through linter-render, and the linter-render peer floor. From the
 * 2026-09-29 round - defects reported against the published 0.8.3 (the
 * render gate under pnpm and without a browser), each reproduced first and
 * pinned here with the input that showed it. See test/review/README.md for
 * the harness.
 */
import cp from 'child_process';
import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';
import { pathToFileURL } from 'url';
import { libRoots, missingRenderDeps, runtimeSnapshotMismatch, browserLaunchError } from '../../lib/render.mjs';

export default async function ({ section, assert, f, FIX, tempDir }) {
  const ENV = { ...process.env, NO_COLOR: '1', GITHUB_ACTIONS: '' };

  /* ── the render runtime where a real install puts it ───────── */

  /* A pnpm-shaped install, built from the packages this checkout has: every
   * @openui5 package in a store directory OF ITS OWN (a real directory with
   * its package.json, `src` linked to the real sources), linter-render seeing
   * them through symlinks, and the project's node_modules linking to it. And
   * beside the project, a copy of the linter with no node_modules at all -
   * the shape of `npx --yes @abap2ui5/linter` or a global install, which can
   * only find the runtime through the project it is run in. */
  const ROOT = path.join(FIX, '..', '..');
  const pnpmTree = ({ playwright = null, coreVersion = null } = {}) => {
    const T = tempDir('a2l-pnpm-');
    const L = path.join(T, 'linter');
    fs.mkdirSync(L);
    for (const x of ['cli.mjs', 'package.json']) fs.copyFileSync(path.join(ROOT, x), path.join(L, x));
    for (const d of ['lib', 'data']) fs.cpSync(path.join(ROOT, d), path.join(L, d), { recursive: true });
    const P = path.join(T, 'project');
    const store = path.join(P, 'node_modules', '.pnpm');
    const lr = path.join(store, '@abap2ui5+linter-render@0.0.0', 'node_modules');
    fs.mkdirSync(path.join(lr, '@abap2ui5', 'linter-render'), { recursive: true });
    fs.mkdirSync(path.join(lr, '@openui5'));
    fs.copyFileSync(path.join(ROOT, 'linter-render', 'package.json'), path.join(lr, '@abap2ui5', 'linter-render', 'package.json'));
    const real = path.join(ROOT, 'node_modules', '@openui5');
    for (const lib of fs.readdirSync(real)) {
      const own = path.join(store, `@openui5+${lib}@0.0.0`, 'node_modules', '@openui5', lib);
      fs.mkdirSync(own, { recursive: true });
      const pkg = JSON.parse(fs.readFileSync(path.join(real, lib, 'package.json'), 'utf8'));
      if (coreVersion && lib === 'sap.ui.core') pkg.version = coreVersion;
      fs.writeFileSync(path.join(own, 'package.json'), JSON.stringify(pkg));
      fs.symlinkSync(path.join(real, lib, 'src'), path.join(own, 'src'));
      fs.symlinkSync(own, path.join(lr, '@openui5', lib));
    }
    if (playwright) {
      fs.mkdirSync(path.join(lr, 'playwright'));
      fs.writeFileSync(path.join(lr, 'playwright', 'package.json'), '{"name":"playwright","main":"index.js"}');
      fs.writeFileSync(path.join(lr, 'playwright', 'index.js'), playwright);
    } else {
      fs.symlinkSync(path.join(ROOT, 'node_modules', 'playwright'), path.join(lr, 'playwright'));
    }
    fs.mkdirSync(path.join(P, 'node_modules', '@abap2ui5'));
    fs.symlinkSync(path.join(lr, '@abap2ui5', 'linter-render'), path.join(P, 'node_modules', '@abap2ui5', 'linter-render'));
    fs.copyFileSync(f('good.clas.abap'), path.join(P, 'good.clas.abap'));
    const cli = (args, opts = {}) => {
      const r = cp.spawnSync('node', [path.join(L, 'cli.mjs'), ...args], {
        encoding: 'utf8', cwd: P, env: { ...ENV, ...opts.env }, timeout: 180_000,
      });
      return { out: r.stdout ?? '', err: r.stderr ?? '', code: r.status, signal: r.signal };
    };
    const node = (code) => {
      const r = cp.spawnSync('node', ['--input-type=module', '-e', code], { encoding: 'utf8', cwd: P, env: ENV, timeout: 180_000 });
      return { out: r.stdout ?? '', err: r.stderr ?? '', code: r.status, signal: r.signal };
    };
    return { T, L, P, lr, cli, node, renderUrl: pathToFileURL(path.join(L, 'lib', 'render.mjs')).href };
  };

  section('the runtime of a pnpm tree is served package by package', () => {
    const t = pnpmTree();
    const req = createRequire(path.join(t.lr, '@abap2ui5', 'linter-render', 'package.json'));
    const roots = libRoots(req);
    assert(roots.length === 11, `every @openui5 package of RENDER_DEPS is a source root, each from its own store directory (${roots.length})`);
    assert(roots.some((r) => r.includes('@openui5+sap.m@')) && roots.some((r) => r.includes('@openui5+sap.ui.core@')),
      `sap.m comes from its own directory, not from the one sap.ui.core sits in (${roots.slice(0, 2).join(', ')})`);
    assert(missingRenderDeps(req.resolve).length === 0, 'and nothing is reported missing');
  });

  section.browser('a linter outside the project finds the project\'s runtime, and renders under pnpm', () => {
    const t = pnpmTree();
    const r = t.cli(['good.clas.abap', '--render', '--no-config', '--no-progress']);
    assert(r.signal === null, `the run ends on its own - it used to hang on a runtime whose libraries were not served (${r.signal})`);
    assert(r.code === 0 && /Success!/.test(r.out), `the good fixture renders clean, from the project's runtime (${r.code}: ${r.err.slice(0, 300)})`);
    assert(!/missing/.test(r.err), `nothing is called missing (${r.err.slice(0, 200)})`);
    // and the gate really ran: a broken view is a render error, not a pass
    fs.copyFileSync(f('broken.clas.abap'), path.join(t.P, 'broken.clas.abap'));
    const b = t.cli(['broken.clas.abap', '--render', '--no-config', '--no-progress', '--json']);
    let renderErrors = -1;
    try { renderErrors = JSON.parse(b.out).results[0].renderErrors.length; } catch { /* not json */ }
    assert(renderErrors > 0, `the broken fixture fails view creation there (${renderErrors} render errors)`);
  });

  section.browser('a runtime of another UI5 release than the snapshot is said out loud', () => {
    assert(runtimeSnapshotMismatch('1.152.0', '1.152.3') === null, 'a patch release is the same API');
    assert(runtimeSnapshotMismatch('1.152.0', null) === null, 'no runtime, nothing to say');
    assert(/serves OpenUI5 1\.151\.0.*snapshot is 1\.152\.0/.test(runtimeSnapshotMismatch('1.152.0', '1.151.0') ?? ''),
      'a minor apart is named, both versions in the sentence');
    const t = pnpmTree({ coreVersion: '1.151.0' });
    const r = t.cli(['good.clas.abap', '--render', '--no-config', '--no-progress']);
    assert(/serves OpenUI5 1\.151\.0/.test(r.err) && r.code === 0,
      `the CLI warns on stderr and the run goes on (${r.code}: ${r.err.slice(0, 200)})`);
    const quiet = t.cli(['good.clas.abap', '--no-render', '--no-config', '--no-progress']);
    assert(!/serves OpenUI5/.test(quiet.err), 'and not when the render gate is off');
  });

  section.browser('a browser that will not start is a clean tool error, or a fallback', () => {
    const t = pnpmTree({
      playwright: 'exports.chromium = { launch: async () => { throw new Error("browserType.launch: Executable doesn\'t exist at /nowhere/chrome\\n\u2554\u2550\u2550\u2557\\n\u2551 Looks like Playwright was just installed \u2551"); } };',
    });
    const asked = t.cli(['good.clas.abap', '--render', '--no-config', '--no-progress']);
    assert(asked.code === 2, `an ASKED-for gate without a browser is the tool-error exit 2, not the findings exit 1 (${asked.code})`);
    assert(/could not start Chromium \(browserType\.launch: Executable doesn't exist at \/nowhere\/chrome\)/.test(asked.err)
      && /npx playwright install chromium/.test(asked.err),
    `one sentence naming the cause and the command (${asked.err.slice(0, 300)})`);
    assert(!/\n\s+at /.test(asked.err) && asked.err.trim().split('\n').length === 1, `no stack trace, no banner (${asked.err.split('\n').length} lines)`);
    const left = t.cli(['good.clas.abap', '--no-config', '--no-progress']);
    assert(left.code === 0 && /Success!/.test(left.out), `a DEFAULT-on gate steps aside, the property gate still runs (${left.code}: ${left.out.slice(0, 120)})`);
    assert(/render gate is OFF for this run - it could not start Chromium/.test(left.err), `and says so on stderr (${left.err.slice(0, 200)})`);
    const e = browserLaunchError(new Error('browserType.launch: boom\n╔══╗'));
    assert(e.code === 'ERR_RENDER_BROWSER_MISSING' && /\(browserType\.launch: boom\)/.test(e.message), 'the library error carries the first line of the cause');
    // openRenderer closes the server it had already started: the process ends
    const lib = t.node(`const r = await import(${JSON.stringify(t.renderUrl)});
      try { await r.openRenderer(); } catch (e) { console.log(e.code); }`);
    assert(lib.signal === null && lib.out.trim() === 'ERR_RENDER_BROWSER_MISSING',
      `openRenderer rejects and leaves nothing running behind it (${lib.signal ?? lib.out.trim()} ${lib.err.slice(0, 200)})`);
  });

  section.browser('the render gate\'s waits are bounded', () => {
    const t = pnpmTree();
    const boot = t.node(`const r = await import(${JSON.stringify(t.renderUrl)});
      try { await r.openRenderer({ bootTimeout: 1 }); console.log('opened'); } catch (e) { console.log(e.code); console.log(e.message); }`);
    assert(boot.signal === null && /^ERR_RENDER_RUNTIME_BROKEN\n.*did not boot within/.test(boot.out),
      `a UI5 that does not boot in time is an error, and nothing is left running (${boot.signal ?? ''} ${boot.out.slice(0, 200)} ${boot.err.slice(0, 200)})`);
    const render = t.node(`const r = await import(${JSON.stringify(t.renderUrl)});
      const x = await r.openRenderer({ renderTimeout: 1 });
      console.log(JSON.stringify(await x.render({ xml: '<mvc:View xmlns:mvc="sap.ui.core.mvc" xmlns="sap.m"><Text text="a"/></mvc:View>' })));
      await x.close();`);
    assert(render.signal === null && /HARNESS: the document did not finish rendering within/.test(render.out),
      `a render that does not finish is that document's error, and the renderer still closes (${render.signal ?? ''} ${render.out.slice(0, 200)} ${render.err.slice(0, 200)})`);
  });

  section('generate-metadata finds the @openui5 sources through linter-render', () => {
    const t = pnpmTree();
    fs.mkdirSync(path.join(t.L, 'scripts'));
    fs.copyFileSync(path.join(ROOT, 'scripts', 'generate-metadata.mjs'), path.join(t.L, 'scripts', 'generate-metadata.mjs'));
    const out = path.join(t.T, 'properties.json');
    const r = cp.spawnSync('node', [path.join(t.L, 'scripts', 'generate-metadata.mjs'), '--out', out], { encoding: 'utf8', cwd: t.P, env: ENV });
    assert(r.status === 0 && !/no sources/.test(r.stderr), `every library resolves from the project's pnpm runtime (${r.status}: ${r.stderr.slice(0, 200)})`);
    const same = fs.existsSync(out) && fs.readFileSync(out, 'utf8') === fs.readFileSync(path.join(ROOT, 'data', 'properties.json'), 'utf8');
    assert(same, 'and writes the committed snapshot byte for byte');
  });

  /* ── the peer ranges say what can be installed ───────────────────── */

  section('the linter-render floor is its first published line', async () => {
    const { FLOOR, LEGACY, satisfies } = await import('../../scripts/peer-range.mjs');
    const pkg = JSON.parse(fs.readFileSync(path.join(FIX, '..', '..', 'package.json'), 'utf8'));
    const range = pkg.peerDependencies['@abap2ui5/linter-render'];
    // @abap2ui5/linter-render was first published as 0.8.0; 0.7.0 is the last
    // line of the pre-rename name and was never published under this one
    assert(FLOOR === '0.8.0' && satisfies(range, '0.7.0') === false && satisfies(range, '0.8.0') === true,
      `the range starts at 0.8.0, the script and package.json agreeing (${FLOOR}, '${range}')`);
    // the legacy range stays frozen on purpose (see LEGACY in the script):
    // narrowing it would be an ERESOLVE for every 0.1-0.6 install, and the
    // version gap those lines have is named by runtimeSnapshotMismatch instead
    assert(satisfies(LEGACY.range, '0.6.1') === true && satisfies(LEGACY.range, '0.7.0') === true,
      `the legacy range still admits the installed lines (${LEGACY.range})`);
  });
}
