/*
 * The report as a document: it arrives whole through a pipe, an empty run
 * still prints the empty machine document and writes its sidecars, and the
 * XML formats and the annotations write what their readers can take (`/`
 * paths, no control characters). See test/review/README.md for the harness.
 *
 *   - a failing report piped into a slow reader: the 2026-09-29 round,
 *     defects reported against the published 0.8.3 (the report cut off at
 *     64 KiB when it went into a pipe)
 *   - `/` paths in annotations, checkstyle and junit: the 2026-10-08
 *     plumbing audit
 *   - the empty run and the XML control characters: the second read of that
 *     audit (2026-10-08b)
 */
import cp from 'child_process';
import fs from 'fs';
import path from 'path';
import { githubAnnotations, formatCheckstyle, formatJunit } from '../../lib/report.mjs';

export default async function ({ section, assert, f, FIX, tempDir }) {
  const CLI = path.join(FIX, '..', '..', 'cli.mjs');
  const ENV = { ...process.env, NO_COLOR: '1', GITHUB_ACTIONS: '' };
  // run(args, cwd) or run(args, { cwd, input, env }) - the sections below
  // came from files that spelled it either way
  const run = (args, where = {}) => {
    const { cwd, input, env = {} } = typeof where === 'string' ? { cwd: where } : where;
    const r = cp.spawnSync('node', [CLI, ...args], { encoding: 'utf8', env: { ...ENV, ...env }, cwd, input });
    return { out: r.stdout ?? '', err: r.stderr ?? '', code: r.status };
  };

  /* ── a report into a pipe is the whole report ─────────────────────── */

  /* `process.exit( )` after a report dropped whatever the pipe had not taken
   * yet: a failing `--json` run piped into a reader that is not instantly
   * there came out as exactly 65,536 bytes. The reader here sleeps before it
   * reads, which is what any real consumer (jq behind a slow job log, a
   * workflow step) does often enough - and the only reliable way to see it. */
  const piped = (args) => {
    const cmd = `{ node ${JSON.stringify(CLI)} ${args.map((a) => JSON.stringify(a)).join(' ')}; echo "exit=$?" >&2; } | { sleep 1; cat; }`;
    const r = cp.spawnSync('sh', ['-c', cmd], { encoding: 'utf8', env: ENV, maxBuffer: 64 * 1024 * 1024 });
    return { out: r.stdout ?? '', code: Number(/exit=(\d+)/.exec(r.stderr ?? '')?.[1]) };
  };

  section('a failing report piped into a slow reader arrives whole', () => {
    const dir = tempDir('a2l-pipe-');
    const src = fs.readFileSync(f('structure.clas.abap'), 'utf8');
    for (let i = 0; i < 30; i++) {
      fs.writeFileSync(path.join(dir, `zcl_pipe${i}.clas.abap`), src.replace(/zcl_structure/gi, `zcl_pipe${i}`));
    }
    const r = piped([dir, '--no-render', '--no-config', '--no-progress', '--json']);
    let doc = null;
    try { doc = JSON.parse(r.out); } catch { /* truncated */ }
    assert(r.out.length > 64 * 1024, `the report is larger than a pipe buffer, or this proves nothing (${r.out.length} bytes)`);
    assert(doc !== null, `the --json document parses - nothing was cut off at 64 KiB (${r.out.length} bytes, ends ${JSON.stringify(r.out.slice(-40))})`);
    assert(r.code === 1, `and the exit code still says the run failed (${r.code})`);
    assert(doc?.results?.length === 30, `every file is in it (${doc?.results?.length})`);

    // --explain is a documentation command with an early exit of its own
    const ids = run(['--explain']).out.split('\n').map((l) => /^\s+([a-z0-9-]+)\s/.exec(l)?.[1]).filter(Boolean).slice(0, 80);
    const direct = run(['--explain', ...ids]).out;
    const e = piped(['--explain', ...ids]);
    assert(direct.length > 64 * 1024, `--explain over ${ids.length} ids is larger than a pipe buffer (${direct.length} bytes)`);
    assert(e.out === direct && e.code === 0, `and arrives whole through a slow pipe too (${e.out.length} of ${direct.length} bytes, exit ${e.code})`);
  });

  section('annotations, checkstyle and junit write / paths', () => {
    const result = { file: ['src', '01', 'x.clas.abap'].join('\\'), kind: 'abap', findings: [{ type: 'unknown-control', severity: 'error', message: 'm', line: 1, column: 1 }], renderErrors: [] };
    const sep = path.sep;
    try {
      path.sep = '\\'; // what Windows hands the formatters
      const ann = githubAnnotations([result]).join('\n');
      const cs = formatCheckstyle([result]);
      const ju = formatJunit([result]);
      assert(ann.includes('file=src/01/x.clas.abap') && !ann.includes('\\'), `annotation: ${ann.split('::')[1]}`);
      assert(cs.includes('name="src/01/x.clas.abap"') && ju.includes('src/01/x.clas.abap') && !/src\\/.test(cs + ju), 'checkstyle and junit too');
    } finally {
      path.sep = sep;
    }
  });

  /* ── nothing to check, machine formats and sidecars ───────────────── */

  section('an empty run prints the empty document and writes its sidecars', () => {
    const dir = tempDir('a2l-emptyrun-');
    fs.mkdirSync(path.join(dir, 'src'));
    for (const format of ['checkstyle', 'junit', 'sarif', 'json']) {
      const r = run(['src', '--no-render', '--no-config', '--format', format], dir);
      const doc = r.out.trim();
      const ok = format === 'sarif' || format === 'json'
        ? (() => { try { JSON.parse(doc); return true; } catch { return false; } })()
        : doc.startsWith('<?xml') && doc.endsWith(format === 'junit' ? '</testsuites>' : '</checkstyle>');
      assert(r.code === 0 && ok && (format === 'json' || /no checkable app classes/.test(r.err)),
        `${format}: a parseable document on stdout, the sentence on stderr (${JSON.stringify(doc.slice(0, 50))})`);
    }
    const r = run(['src', '--no-render', '--no-config', '--sarif-out', 'out/x.sarif', '--json-out', 'out/x.json'], dir);
    const sarif = JSON.parse(fs.readFileSync(path.join(dir, 'out', 'x.sarif'), 'utf8'));
    const json = JSON.parse(fs.readFileSync(path.join(dir, 'out', 'x.json'), 'utf8'));
    assert(r.code === 0 && sarif.runs[0].results.length === 0 && json.problems === 0,
      'the SARIF and JSON files an Action step uploads exist for an empty run too');
    assert(/no checkable app classes/.test(r.out), 'stylish: the sentence stays the report');
  });

  /* ── XML formats and control characters ───────────────────────────── */

  /* A message quotes the source, and a control character is no XML 1.0
   * character, raw or as a reference: one in an attribute value made the
   * whole checkstyle/junit report a parse error. */
  section('checkstyle and junit replace what XML cannot carry', () => {
    const dir = tempDir('a2l-xmlctl-');
    const file = path.join(dir, 'zcl_ctl.clas.abap');
    const ctl = `CLASS zcl_ctl DEFINITION PUBLIC.
  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
ENDCLASS.
CLASS zcl_ctl IMPLEMENTATION.
  METHOD z2ui5_if_app~main.
    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).
    view->ele( n = \`View\` ns = \`mvc\`
        )->a( n = \`xmlns\` v = \`sap.m\`
        )->a( n = \`xmlns:mvc\` v = \`sap.ui.core.mvc\`
        )->tag( \`Button\`
            )->a( n = \`type\` v = \`Acc\u0001ept\` ).
    client->view_display( view->stringify( ) ).
  ENDMETHOD.
ENDCLASS.
`;
    fs.writeFileSync(file, ctl);
    for (const format of ['checkstyle', 'junit']) {
      const r = run([file, '--no-render', '--no-config', '--format', format], dir);
      assert(/invalid-property-value/.test(r.out) && !/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/.test(r.out) && r.out.includes('Acc�ept'),
        `${format}: the control character is U+FFFD (${JSON.stringify(/Acc.ept/.exec(r.out)?.[0])})`);
    }
    const result = { file: 'x.clas.abap', kind: 'abap', renderErrors: [], findings: [{ type: 'unknown-control', severity: 'error', message: 'a\nb\t"c"', line: 1, column: 1 }] };
    assert(formatCheckstyle([result]).includes('message="a&#10;b&#9;&quot;c&quot;"') && formatJunit([result]).includes('a&#10;b'),
      'a line break and a tab survive attribute normalization as references');
  });
}
