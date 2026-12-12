/*
 * Where the view was NOT read: every unread note of the reconstructor (a
 * value or a call it could not read - `unresolved …` / `unparsed …`) carries
 * the line and column it was written at (`result.unread`), the json and
 * SARIF reports carry them, and `--fail-on-unresolved` / `failOnUnresolved`
 * can fail a run on them and on an app class whose builder calls produced no
 * view. See test/review/README.md for the harness.
 *
 * The occasion: a green run is the strongest false green this tool can
 * produce when part of the view was never judged. The notes said so only
 * under --verbose, without a position, absent from SARIF, and nothing could
 * fail on them; a downstream repository once reconstructed none of its views
 * with exit 0, noticed only through --stats.
 */
import cp from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { recase } from './core.mjs';

export default async function ({ section, assert, f, FIX, tempDir, checkAbapSource, checkXmlSource, checkFiles, prepareAbap }) {
  const CLI = path.join(FIX, '..', '..', 'cli.mjs');
  const ENV = { ...process.env, NO_COLOR: '1', GITHUB_ACTIONS: '' };
  const run = (args, cwd) => {
    const r = cp.spawnSync('node', [CLI, ...args], { cwd, encoding: 'utf8', env: ENV });
    return { out: r.stdout ?? '', err: r.stderr ?? '', code: r.status };
  };
  const opts = { render: false };
  // the 1-based line of the first line containing `marker` (after `from`),
  // and the column of the builder call's `->` on it - where a call's
  // offset points, as a finding's does
  const at = (source, marker, from = 0) => {
    const lines = source.split('\n');
    const i = lines.findIndex((l, n) => n >= from && l.includes(marker));
    return { line: i + 1, column: lines[i].indexOf('->') + 1 };
  };
  const shape = (u) => u.map((x) => `${x.line}:${x.column} ${x.text.replace(/\s+/g, ' ').trim()}`);

  section('unread: every kind of note carries the place it was written', () => {
    const source = fs.readFileSync(f('unread-linear.clas.abap'), 'utf8');
    const r = checkAbapSource(source, opts);
    const unreadNotes = r.notes.filter((n) => /^(?:unresolved|unparsed) /.test(n));
    assert(Array.isArray(r.unread) && r.unread.length === unreadNotes.length,
      `one entry per unread note (${r.unread?.length} entries, ${unreadNotes.length} notes)`);
    assert(r.unread.every((u, i) => u.text === unreadNotes[i]), 'in note order, each with the text of its note');
    assert(r.unread.every((u) => Object.keys(u).sort().join() === 'column,line,text'
      && Number.isInteger(u.line) && Number.isInteger(u.column) && u.line >= 1 && u.column >= 1),
    `exactly { line, column, text }, 1-based (${JSON.stringify(r.unread[0])})`);
    const want = (kind, marker) => {
      const u = r.unread.find((x) => x.text.startsWith(kind));
      const p = at(source, marker);
      assert(u && u.line === p.line && u.column === p.column,
        `${kind}: at ${p.line}:${p.column}, the call it was written in (got ${u ? `${u.line}:${u.column}` : 'none'})`);
    };
    want('unresolved template expression', '{ lines( items ) }');
    want('unresolved value expression dropped: get_text', 'v = get_text( )');
    want('unparsed attribute call', 'v = `orphan`');
    want('unparsed element call', 'ele( n = get_text( )');
    // the editor gate reads the reconstruction itself: the same list there
    assert(JSON.stringify(prepareAbap(source).unread) === JSON.stringify(r.unread),
      'prepareAbap( ) returns the same unread list beside its notes');
    // the notes themselves are unchanged: a consumer parses them
    assert(r.notes.every((n) => typeof n === 'string'), 'notes stays the plain string list');
  });

  section('unread: a note inside a helper - at the call when inlined, in the body when replayed', () => {
    const source = fs.readFileSync(f('unread-helpers.clas.abap'), 'utf8');
    const r = checkAbapSource(source, opts);
    const lines = source.split('\n');
    const call = lines.findIndex((l) => /^\s+add_text\( io = content \)/.test(l));
    const body = lines.findIndex((l) => /io->tag\( `Title` \)/.test(l));
    assert(r.unread.length === 2, `two unread values (${shape(r.unread).join(' | ')})`);
    assert(r.unread.some((u) => u.line === call + 1 && u.column === lines[call].search(/\S/) + 1),
      `the one-statement helper is inlined without positions: its note stands at the call, line ${call + 1} (${shape(r.unread).join(' | ')})`);
    assert(r.unread.some((u) => u.line === body + 1 && u.column === lines[body].indexOf('->a(') + 1),
      `the replayed helper's note stands in its body, line ${body + 1}`);
  });

  section('unread: recased upper and lower, the same places (rule 2)', () => {
    for (const name of ['unread-linear.clas.abap', 'unread-helpers.clas.abap']) {
      const source = fs.readFileSync(f(name), 'utf8');
      const base = checkAbapSource(source, opts).unread.map((u) => `${u.line}:${u.column}`).join(' ');
      for (const mode of ['upper', 'lower']) {
        const other = checkAbapSource(recase(source, mode), opts).unread.map((u) => `${u.line}:${u.column}`).join(' ');
        assert(base && other === base, `${name} ${mode}: ${other} (original ${base})`);
      }
    }
  });

  section('unread: a byte-order mark is no column, and an XML result has none', () => {
    const source = fs.readFileSync(f('unread-linear.clas.abap'), 'utf8');
    const plain = checkAbapSource(source, opts).unread;
    const bom = checkAbapSource(`﻿${source}`, opts).unread;
    assert(shape(bom).join() === shape(plain).join(), 'the same places behind a byte-order mark');
    const xml = checkXmlSource(fs.readFileSync(f('badvalue.view.xml'), 'utf8'), { file: 'badvalue.view.xml' });
    assert(Array.isArray(xml.unread) && xml.unread.length === 0, 'an XML result carries an empty list');
  });

  /* A helper of ANOTHER class of the run, replayed into this one: an offset
   * read there is one into that class's source, so the note is pinned to
   * the call in this one. */
  const foreignPair = (dir, text) => {
    fs.writeFileSync(path.join(dir, 'zcl_unread_views.clas.abap'), [
      'CLASS zcl_unread_views DEFINITION PUBLIC.',
      '  PUBLIC SECTION.',
      '    CLASS-METHODS factory',
      '      RETURNING VALUE(result) TYPE REF TO z2ui5_cl_ui5_view_builder.',
      '    CLASS-METHODS add_title',
      '      IMPORTING io TYPE REF TO z2ui5_cl_ui5_view_builder.',
      'ENDCLASS.',
      '',
      'CLASS zcl_unread_views IMPLEMENTATION.',
      '  METHOD factory.',
      '    result = z2ui5_cl_ui5_view_builder=>factory( ).',
      '  ENDMETHOD.',
      '  METHOD add_title.',
      `    io->tag( \`Title\` )->a( n = \`text\` v = ${text} ).`,
      '  ENDMETHOD.',
      'ENDCLASS.',
      '',
    ].join('\n'));
    const app = [
      'CLASS zcl_unread_fapp DEFINITION PUBLIC.',
      '  PUBLIC SECTION.',
      '    INTERFACES z2ui5_if_app.',
      '  PROTECTED SECTION.',
      '    DATA client TYPE REF TO z2ui5_if_client.',
      '    METHODS view_display.',
      'ENDCLASS.',
      '',
      'CLASS zcl_unread_fapp IMPLEMENTATION.',
      '  METHOD z2ui5_if_app~main.',
      '    me->client = client.',
      '    IF client->check_on_navigated( ).',
      '      view_display( ).',
      '    ENDIF.',
      '  ENDMETHOD.',
      '  METHOD view_display.',
      '    DATA(view) = zcl_unread_views=>factory( ).',
      '    DATA(content) = view->ele( n = `View` ns = `mvc`',
      '        )->a( n = `xmlns`     v = `sap.m`',
      '        )->a( n = `xmlns:mvc` v = `sap.ui.core.mvc`',
      '        )->ele( `Page`',
      '            )->ele( `content` ).',
      '    zcl_unread_views=>add_title( io = content ).',
      '    client->view_display( view->stringify( ) ).',
      '  ENDMETHOD.',
      'ENDCLASS.',
      '',
    ].join('\n');
    fs.writeFileSync(path.join(dir, 'zcl_unread_fapp.clas.abap'), app);
    return app;
  };

  section('unread: a note from another class\'s helper stands at the call in this one', async () => {
    const dir = tempDir('a2l-unread-foreign-');
    const app = foreignPair(dir, 'zcl_texts=>title( )');
    const results = await checkFiles(fs.readdirSync(dir).map((n) => path.join(dir, n)), opts);
    const r = results.find((x) => /fapp/.test(x.file));
    const line = app.split('\n').findIndex((l) => l.includes('zcl_unread_views=>add_title')) + 1;
    assert(r?.unread.length === 1 && r.unread[0].line === line && r.unread[0].column === 5,
      `at the call, ${line}:5 (${shape(r?.unread ?? []).join(' | ')})`);
  });

  section('unread: --format json carries them per file, SARIF as notifications that are no results', () => {
    const dir = tempDir('a2l-unread-report-');
    fs.copyFileSync(f('unread-linear.clas.abap'), path.join(dir, 'zcl_fixture_unread_linear.clas.abap'));
    const source = fs.readFileSync(f('unread-linear.clas.abap'), 'utf8');
    const expected = checkAbapSource(source, opts).unread;
    const base = ['zcl_fixture_unread_linear.clas.abap', '--no-render', '--no-config', '--no-progress', '--fail-on', 'error'];

    const json = JSON.parse(run([...base, '--json'], dir).out);
    assert(JSON.stringify(json.results[0].unread) === JSON.stringify(expected),
      `the json result carries result.unread as it is (${JSON.stringify(json.results[0].unread?.[0])})`);
    assert(Array.isArray(json.results[0].notes) && json.results[0].notes.every((n) => typeof n === 'string'), 'notes stays a string list');
    assert(json.unresolved === undefined, 'no `unresolved` block without the flag');

    const sarif = JSON.parse(run([...base, '--format', 'sarif'], dir).out);
    const runs = sarif.runs[0];
    const notes = runs.invocations?.[0]?.toolExecutionNotifications ?? [];
    assert(notes.length === expected.length && runs.invocations[0].executionSuccessful === true,
      `one notification per unread note in invocations[0] (${notes.length} of ${expected.length})`);
    assert(notes.every((n, i) => n.level === 'note' && n.message.text === expected[i].text
      && n.locations[0].physicalLocation.artifactLocation.uri === 'zcl_fixture_unread_linear.clas.abap'
      && n.locations[0].physicalLocation.region.startLine === expected[i].line
      && n.locations[0].physicalLocation.region.startColumn === expected[i].column),
    `each a note with its physical location (${JSON.stringify(notes[0])})`);
    assert(runs.results.every((x) => !/^(?:unresolved|unparsed) /.test(x.message.text)), 'none of them is a result');

    const verbose = run([...base, '--verbose'], dir);
    const p = at(source, 'v = get_text( )');
    assert(verbose.out.includes(`zcl_fixture_unread_linear.clas.abap:${p.line}:${p.column}  note  unresolved value expression dropped: get_text( )`),
      `--verbose prints file:line:col on stdout, the report (${verbose.out.split('\n').filter((l) => / note /.test(l))[0]})`);
    assert(/^note: zcl_fixture_unread_linear\.clas\.abap: 1 level\(s\) left open/m.test(verbose.out), 'the other notes as before');
    // the other XML formats carry problems only, and still parse as before
    assert(!/unresolved|unparsed/.test(run([...base, '--format', 'checkstyle'], dir).out), 'checkstyle carries no note');
  });

  section('--fail-on-unresolved: fails on a view read in part, says so, and respects --advisory', () => {
    const dir = tempDir('a2l-unread-flag-');
    fs.copyFileSync(f('unread-linear.clas.abap'), path.join(dir, 'zcl_fixture_unread_linear.clas.abap'));
    const base = ['zcl_fixture_unread_linear.clas.abap', '--no-render', '--no-config', '--no-progress', '--fail-on', 'error'];
    const plain = run(base, dir);
    assert(plain.code === 0, `without the flag nothing changes: exit 0 (${plain.code}: ${plain.err.trim()})`);
    const flagged = run([...base, '--fail-on-unresolved'], dir);
    assert(flagged.code === 1 && /--fail-on-unresolved: 1 source with 5 values or calls the reconstructor could not read/.test(flagged.err),
      `with it: exit 1 and the line naming what (exit ${flagged.code}: ${flagged.err.trim()})`);
    const adv = run([...base, '--fail-on-unresolved', '--advisory'], dir);
    assert(adv.code === 0 && /\(not failing: --fail-on never \/ --advisory\)/.test(adv.err), `--advisory: still said, exit 0 (exit ${adv.code}: ${adv.err.trim()})`);
    const json = run([...base, '--fail-on-unresolved', '--json'], dir);
    const doc = JSON.parse(json.out);
    assert(json.code === 1 && doc.failing === 0 && doc.unresolved?.fails === true && doc.unresolved.readInPart === 1 && doc.unresolved.unread === 5,
      `the json document names the reason for its exit code (${JSON.stringify(doc.unresolved)})`);

    // the config key, and its type
    fs.writeFileSync(path.join(dir, 'abap2ui5lint.json'), '{ "failOnUnresolved": true, "failOn": "error" }');
    const cfg = run(['zcl_fixture_unread_linear.clas.abap', '--no-render', '--no-progress'], dir);
    assert(cfg.code === 1 && /--fail-on-unresolved:/.test(cfg.err), `"failOnUnresolved": true fails it too (exit ${cfg.code})`);
    fs.writeFileSync(path.join(dir, 'abap2ui5lint.json'), '{ "failOnUnresolved": "yes" }');
    const bad = run(['zcl_fixture_unread_linear.clas.abap', '--no-render', '--no-progress'], dir);
    assert(bad.code === 2 && /'failOnUnresolved' must be true or false/.test(bad.err), `a non-boolean is refused (exit ${bad.code}: ${bad.err.trim()})`);

    // the default summary points at the flag
    fs.rmSync(path.join(dir, 'abap2ui5lint.json'));
    const stats = run([...base, '--stats'], dir);
    assert(/read in part .*--fail-on-unresolved fails the run on them/.test(stats.out), `the read in part line names the flag (${stats.out.split('\n').find((l) => /read in part/.test(l))})`);
  });

  const appClass = (name, viewBody) => [
    `CLASS ${name} DEFINITION PUBLIC.`,
    '  PUBLIC SECTION.',
    '    INTERFACES z2ui5_if_app.',
    '  PROTECTED SECTION.',
    '    DATA client TYPE REF TO z2ui5_if_client.',
    '    METHODS view_display.',
    'ENDCLASS.',
    '',
    `CLASS ${name} IMPLEMENTATION.`,
    '  METHOD z2ui5_if_app~main.',
    '    me->client = client.',
    '    IF client->check_on_navigated( ).',
    '      view_display( ).',
    '    ENDIF.',
    '  ENDMETHOD.',
    '  METHOD view_display.',
    ...viewBody,
    '  ENDMETHOD.',
    'ENDCLASS.',
    '',
  ].join('\n');

  section('--fail-on-unresolved: an app class whose builder calls produced no view fails it, a view built elsewhere does not', () => {
    const base = ['--no-render', '--no-config', '--no-progress', '--fail-on', 'error'];

    // the builder opened here, the document handed over by a call the
    // reconstructor does not follow: nothing of the view was judged
    const empty = tempDir('a2l-unread-empty-');
    fs.writeFileSync(path.join(empty, 'zcl_unread_empty.clas.abap'), appClass('zcl_unread_empty', [
      '    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).',
      '    view->ele( `Page` ).',
      '    client->view_display( zcl_elsewhere=>stringify( view ) ).',
    ]));
    const e0 = run(['.', ...base, '--stats'], empty);
    assert(e0.code === 0 && /produced none \(an app class: --fail-on-unresolved fails the run on it\)/.test(e0.out),
      `without the flag exit 0, and the views line points at the flag (exit ${e0.code}: ${e0.out.split('\n').find((l) => /^views/.test(l))})`);
    const e1 = run(['.', ...base, '--fail-on-unresolved', '--json'], empty);
    const doc = JSON.parse(e1.out);
    assert(e1.code === 1 && /1 app class with builder calls and no view reconstructed/.test(e1.err)
      && doc.results[0].emptyView === true && doc.stats.emptyApps === 1,
    `with it exit 1, named (exit ${e1.code}: ${e1.err.trim()})`);
    const one = run(['zcl_unread_empty.clas.abap', ...base], empty);
    assert(/opened a builder and produced no view \(an app class: --fail-on-unresolved/.test(one.out),
      `a one-file run's line points at the flag too (${one.out.trim().split('\n').pop()})`);

    // an app whose view comes from another class builds none HERE by design
    const viewless = tempDir('a2l-unread-viewless-');
    fs.writeFileSync(path.join(viewless, 'zcl_unread_viewless.clas.abap'), appClass('zcl_unread_viewless', [
      '    client->view_display( zcl_views=>main_view( ) ).',
    ]));
    const v = run(['.', ...base, '--fail-on-unresolved'], viewless);
    assert(v.code === 0 && !/--fail-on-unresolved:/.test(v.err), `an app without a view of its own does not fail it (exit ${v.code}: ${v.err.trim()})`);

    // …and neither does a helper class that builds into the handle it hands
    // out: the app over it is read whole
    const helper = tempDir('a2l-unread-helper-');
    foreignPair(helper, '`Title`');
    // (a factory helper is reported as a view never displayed - not this test's business)
    fs.writeFileSync(path.join(helper, 'abap2ui5lint.json'), '{ "rules": { "view-never-displayed": false } }');
    const h = run(['.', '--no-render', '--no-progress', '--fail-on', 'error', '--fail-on-unresolved', '--json'], helper);
    const hdoc = JSON.parse(h.out);
    assert(h.code === 0 && hdoc.stats.emptyViews === 1 && hdoc.stats.emptyApps === 0,
      `a helper class that produces no document of its own does not fail it (exit ${h.code}, emptyViews ${hdoc.stats.emptyViews}, emptyApps ${hdoc.stats.emptyApps}: ${h.err.trim()})`);
  });
}
