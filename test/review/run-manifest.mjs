/*
 * A run's own abap2UI5 manifest (`abap2ui5Manifest` - the parsed object for
 * the library and ./check, `--abap2ui5-manifest <file>` and the config's
 * `abap2ui5Manifest` for the CLI): the closed sets of that run are read from
 * it instead of the bundled data/abap2ui5-manifest.json (lib/closed-sets.mjs).
 *
 * The occasion: abap2UI5's own main went red twice because the framework
 * added a name to a closed set before the linter knew it - the frontend
 * action SET_CONTENT_DENSITY (abap2UI5#3175) and the FileUploader event
 * typeMissmatch. The mirrors are module constants, so the framework had to
 * wait for a linter release; with the option its CI hands the linter the
 * manifest it just generated. See test/review/README.md for the harness.
 */
import cp from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { closedSetsOf, BUNDLED_SETS } from '../../lib/closed-sets.mjs';
import { ccMirrorScript } from '../../lib/cc-controls.mjs';
import { cacheContext } from '../../lib/cache.mjs';
import { parseConfig, loadConfig, applyConfig } from '../../lib/config.mjs';

export default async function ({ section, assert, FIX, tempDir, checkAbapSource, checkXmlSource, checkFiles }) {
  const ROOT = path.join(FIX, '..', '..');
  const CLI = path.join(ROOT, 'cli.mjs');
  const ENV = { ...process.env, NO_COLOR: '1', GITHUB_ACTIONS: '' };
  const run = (args, cwd) => {
    const r = cp.spawnSync(process.execPath, [CLI, ...args], { cwd, encoding: 'utf8', env: ENV });
    return { out: r.stdout ?? '', err: r.stderr ?? '', code: r.status };
  };
  const bundled = () => JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'abap2ui5-manifest.json'), 'utf8'));
  /* the framework one commit later: an action, a CONTROL_GLOBAL target, a
   * companion control event and a released object the release has not */
  const newer = () => {
    const m = bundled();
    m.frontendEvents.push('SET_FANCY_MODE');
    m.clientEvents.push('SET_FANCY_MODE');
    m.globalTargets.NEW_TARGET = ['run'];
    m.companionControls.FileUploader.events.push('typeMismatchNew');
    m.objects['src/02'].push('z2ui5_cl_ui5_brand_new');
    return m;
  };
  const app = (body) => 'CLASS zcl_m DEFINITION PUBLIC FINAL CREATE PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\nENDCLASS.\n\n'
    + 'CLASS zcl_m IMPLEMENTATION.\n  METHOD z2ui5_if_app~main.\n'
    + '    client->view_display( z2ui5_cl_ui5_view_builder=>factory( )->shell( )->page( `x` )->stringify( ) ).\n'
    + `${body}  ENDMETHOD.\nENDCLASS.\n`;
  const WIRES = app('    client->follow_up_action( val = `SET_FANCY_MODE` ).\n'
    + '    client->follow_up_action( val = client->cs_event-control_global t_arg = VALUE #( ( `NEW_TARGET` ) ( `run` ) ) ).\n'
    + '    DATA(x) = NEW z2ui5_cl_ui5_brand_new( ).\n');
  const opts = { render: false };
  const types = (r) => r.findings.map((f) => f.type).sort().join() || 'none';
  const XML = '<mvc:View xmlns:mvc="sap.ui.core.mvc" xmlns="sap.m" xmlns:z2ui5="z2ui5.cc"><Page>'
    + '<z2ui5:FileUploader typeMismatchNew=".onMismatch" path="/x"/></Page></mvc:View>';

  section('run manifest: a name the newer manifest adds is known for the run, through ./check\'s object option', () => {
    const before = checkAbapSource(WIRES, opts);
    assert(['unknown-frontend-action', 'invalid-frontend-action', 'non-released-api'].every((t) => types(before).includes(t)),
      `the bundled sets do not know the three names (${types(before)})`);
    const after = checkAbapSource(WIRES, { ...opts, abap2ui5Manifest: newer() });
    assert(!/unknown-frontend-action|invalid-frontend-action|non-released-api/.test(types(after)),
      `handed the manifest that has them, the run knows the action, the target and the released class (${types(after)})`);
    assert(/unknown-property/.test(types(checkXmlSource(XML, opts))) && !/unknown-property/.test(types(checkXmlSource(XML, { ...opts, abap2ui5Manifest: newer() }))),
      'a companion control event the manifest adds is no unknown-property for the property walk');
    assert(ccMirrorScript(undefined, closedSetsOf(newer()).ccControls).includes('"typeMismatchNew"') && !ccMirrorScript().includes('typeMismatchNew'),
      '...and the render harness boots the companion control with it (an undeclared event fails view CREATION)');
    const frozen = Object.freeze(newer());
    assert(closedSetsOf(frozen).frontendEvents.includes('SET_FANCY_MODE') && closedSetsOf(frozen) === closedSetsOf(frozen),
      'a frozen manifest is read, not written to, and derived once per object');
  });

  section('run manifest: its sets REPLACE the bundled ones - a name it dropped is unknown', () => {
    const m = bundled();
    m.frontendEvents = m.frontendEvents.filter((n) => n !== 'SET_TITLE');
    m.clientEvents = m.clientEvents.filter((n) => n !== 'SET_TITLE');
    const src = app('    client->follow_up_action( val = `SET_TITLE` t_arg = VALUE #( ( `t` ) ) ).\n');
    assert(!types(checkAbapSource(src, opts)).includes('unknown-frontend-action'), 'SET_TITLE is an action of the bundled release');
    const dropped = checkAbapSource(src, { ...opts, abap2ui5Manifest: m }).findings.find((f) => f.type === 'unknown-frontend-action');
    assert(dropped?.value === 'SET_TITLE' && !dropped.allowed.includes('SET_TITLE'),
      'on a release whose manifest has no SET_TITLE it is reported, and the list it names is that release\'s');
  });

  section('run manifest: the bundled manifest handed over is the bundled run, set for set', () => {
    const sets = closedSetsOf(bundled());
    const canon = (v) => JSON.stringify(v, (k, x) => (Array.isArray(x) && x.every((e) => typeof e === 'string') ? [...x].sort()
      : x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x));
    const differ = Object.keys(BUNDLED_SETS).filter((k) => k !== 'manifest' && canon(sets[k]) !== canon(BUNDLED_SETS[k]));
    assert(!differ.length, `every set derived from data/abap2ui5-manifest.json is the mirror's (differ: ${differ.join(', ') || 'none'})`);
    assert(JSON.stringify(sets.viewSlots) === JSON.stringify(BUNDLED_SETS.viewSlots), 'and a list a message prints keeps the mirror\'s order');
    assert(closedSetsOf(null) === BUNDLED_SETS && closedSetsOf(undefined) === BUNDLED_SETS, 'no manifest is the bundled sets');
    assert(types(checkAbapSource(WIRES, { ...opts, abap2ui5Manifest: bundled() })) === types(checkAbapSource(WIRES, opts)),
      'and judges a class exactly as the run without one');
  });

  section('run manifest: one that is not one fails loudly, saying what is wrong', () => {
    const refused = (m) => {
      try { checkAbapSource(WIRES, { ...opts, abap2ui5Manifest: m }); } catch (e) { return e.message; }
      return 'accepted';
    };
    assert(/^abap2ui5Manifest: schema 2 - this linter reads schema 1/.test(refused({ ...bundled(), schema: 2 })), `another format version (${refused({ ...bundled(), schema: 2 })})`);
    assert(/'frontendEvents' must be an array/.test(refused({ ...bundled(), frontendEvents: undefined })), 'a missing set');
    assert(/companionControls\.FileUploader/.test(refused((() => { const m = bundled(); m.companionControls.FileUploader.events.push('a</script>'); return m; })())),
      'a companion control name that could not be one (it would reach the render harness as a script)');
    assert(/expected the parsed manifest/.test(refused('data/abap2ui5-manifest.json')), 'a path where the object belongs');

    const dir = tempDir('a2ui5-run-manifest-bad-');
    fs.writeFileSync(path.join(dir, 'zcl_m.clas.abap'), WIRES);
    fs.writeFileSync(path.join(dir, 'old.json'), JSON.stringify({ ...bundled(), schema: 0 }));
    const r = run(['zcl_m.clas.abap', '--no-render', '--no-config', '--abap2ui5-manifest', 'old.json'], dir);
    assert(r.code === 2 && /old\.json: not an abap2UI5 manifest this linter reads - schema 0/.test(r.err), `the CLI names the file and exits 2 (${r.code}: ${r.err.trim()})`);
    const gone = run(['zcl_m.clas.abap', '--no-render', '--no-config', '--abap2ui5-manifest', 'nope.json'], dir);
    assert(gone.code === 2 && /nope\.json: no such file/.test(gone.err), `a missing file too (${gone.err.trim()})`);
    let msg = '';
    try { parseConfig('x.jsonc', '{ "abap2ui5Manifest": true }'); } catch (e) { msg = e.message; }
    assert(/'abap2ui5Manifest' must be the path/.test(msg), `the config key takes a path (${msg})`);
  });

  section('run manifest: the CLI reads it from the config, relative to it, and says so', () => {
    const dir = tempDir('a2ui5-run-manifest-cfg-');
    fs.mkdirSync(path.join(dir, 'src'));
    fs.mkdirSync(path.join(dir, '.github', 'shared'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'src', 'zcl_m.clas.abap'), WIRES);
    fs.writeFileSync(path.join(dir, '.github', 'shared', 'linter-manifest.json'), JSON.stringify(newer()));
    fs.writeFileSync(path.join(dir, 'abap2ui5lint.jsonc'), '{ "abap2ui5Manifest": ".github/shared/linter-manifest.json", "render": false }');
    const r = run(['.'], path.join(dir, 'src'));
    assert(r.code === 0 && !/unknown-frontend-action|invalid-frontend-action/.test(r.out), `the config's manifest decides the run (${r.code}: ${r.out.slice(0, 300)})`);
    assert(/abap2UI5 sets from .*linter-manifest\.json/.test(r.out), `the context line names it (${r.out.split('\n').filter((l) => /abap2ui5-linter:/.test(l)).join()})`);
    const flag = run(['src', '--abap2ui5-manifest', path.join(ROOT, 'data', 'abap2ui5-manifest.json')], dir);
    assert(flag.code !== 0 && /unknown-frontend-action/.test(flag.out), 'the flag wins over the config');
    /* a library consumer that lays the config over its options (mcp-server)
     * gets the path under its own key - never a string where the parsed
     * manifest belongs, which would fail every check */
    const cfg = loadConfig(path.join(dir, 'abap2ui5lint.jsonc'));
    const opt = applyConfig({ allow: [] }, new Set(), cfg);
    assert(cfg.abap2ui5Manifest === path.join(dir, '.github', 'shared', 'linter-manifest.json')
      && opt.abap2ui5ManifestFile === cfg.abap2ui5Manifest && !('abap2ui5Manifest' in opt),
    'loadConfig resolves the path against the config, applyConfig hands it over as abap2ui5ManifestFile');
    assert(checkAbapSource(WIRES, { ...opts, ...opt }).findings.length > 0, '...which a check ignores: the bundled sets, no crash');
  });

  section('run manifest: the cache is keyed by its content', () => {
    const base = { version: 'x', snapshot: '1.0', options: { minUi5: '1.71' } };
    const a = cacheContext({ ...base, options: { ...base.options, abap2ui5Manifest: bundled() } });
    assert(a !== cacheContext(base) && a === cacheContext({ ...base, options: { ...base.options, abap2ui5Manifest: bundled() } })
      && a !== cacheContext({ ...base, options: { ...base.options, abap2ui5Manifest: newer() } }),
    'no manifest, a manifest and another manifest are three contexts; the same content is one');

    const dir = tempDir('a2ui5-run-manifest-cache-');
    fs.writeFileSync(path.join(dir, 'zcl_m.clas.abap'), WIRES);
    const M = path.join(dir, 'm.json');
    const reported = () => /unknown-frontend-action/.test(run(['zcl_m.clas.abap', '--no-render', '--no-config', '--cache', '--abap2ui5-manifest', 'm.json'], dir).out);
    fs.writeFileSync(M, JSON.stringify(bundled()));
    assert(reported(), 'the bundled sets report the action');
    fs.writeFileSync(M, JSON.stringify(newer()));
    assert(!reported(), 'the framework regenerates the manifest in place: the cached finding is dropped, not replayed');
  });

  section('run manifest: the worker threads judge with it too', async () => {
    const dir = tempDir('a2ui5-run-manifest-jobs-');
    const files = Array.from({ length: 130 }, (_, i) => {
      const file = path.join(dir, `zcl_m${i}.clas.abap`);
      fs.writeFileSync(file, WIRES.replaceAll('zcl_m', `zcl_m${i}`));
      return file;
    });
    const results = await checkFiles(files, { ...opts, jobs: 2, abap2ui5Manifest: newer() });
    assert(results.length === 130 && results.every((r) => !/unknown-frontend-action|invalid-frontend-action/.test(types(r))),
      'a pooled run hands the manifest to every thread');
  });
}
