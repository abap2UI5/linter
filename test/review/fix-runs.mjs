/*
 * --fix as a run: it repeats its pass to the fixed point repeated runs
 * reached, and it keeps a CRLF file CRLF. The CRLF section is from the
 * 2026-10-08 plumbing audit, the fixed point from its second read
 * (2026-10-08b). See test/review/README.md for the harness.
 */
import cp from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { applyFixes, MAX_FIX_PASSES } from '../../lib/fix.mjs';

export default function ({ section, assert, f, FIX, tempDir, checkAbapSource }) {
  const opts = { render: false };
  const CLI = path.join(FIX, '..', '..', 'cli.mjs');
  const ENV = { ...process.env, NO_COLOR: '1', GITHUB_ACTIONS: '' };
  const run = (args, cwd) => {
    const r = cp.spawnSync('node', [CLI, ...args], { cwd, encoding: 'utf8', env: ENV });
    return { out: r.stdout ?? '', err: r.stderr ?? '', code: r.status };
  };

  /* ── --fix to a fixed point ───────────────────────────────────────── */

  /* One pass applies every fix whose span overlaps none applied before it;
   * an overlapping one was "deferred to the next run", and a fix that left a
   * shape another rule fixes (a deleted trailing t_arg row leaves the one-row
   * table event-arg-single-row-table rewrites) needed a second --fix that
   * nothing announced. The CLI now repeats the pass in memory, re-checking
   * what changed, and writes the result once: the text the old --fix reached
   * when it was run until it changed nothing. */
  section('--fix runs to the fixed point repeated runs reached', () => {
    const rules = { 'chain-house-layout': 'warning' };
    const names = ['abaprules.clas.abap', 'nested.clas.abap', 'obsolete.clas.abap', 'chainlayout.clas.abap', 'guiderules.clas.abap'];
    const dir = tempDir('a2l-fixpoint-');
    fs.writeFileSync(path.join(dir, 'abap2ui5lint.json'), JSON.stringify({ rules }));
    const expected = {};
    let multi = 0;
    for (const name of names) {
      let src = fs.readFileSync(f(name), 'utf8');
      fs.writeFileSync(path.join(dir, name), src);
      // what the old --fix did per invocation, until an invocation changed nothing
      let passes = 0;
      for (; passes < 20; passes++) {
        const out = applyFixes(src, checkAbapSource(src, { ...opts, rules, file: name }).findings).output;
        if (out === src) break;
        src = out;
      }
      if (passes > 1) multi++;
      expected[name] = src;
    }
    assert(multi > 0, `at least one fixture needs more than one pass (${multi})`);
    const first = run(['.', '--no-render', '--no-progress', '--fix'], dir);
    for (const name of names) {
      assert(fs.readFileSync(path.join(dir, name), 'utf8') === expected[name], `${name}: one --fix writes what repeated runs reached`);
    }
    assert(/fixed \d+ problem\(s\) in \d+ file\(s\) in [2-9] passes\n/.test(first.out) && !/deferred/.test(first.out),
      `the summary names the passes and defers nothing (${/fixed .*/.exec(first.out)?.[0]})`);
    const second = run(['.', '--no-render', '--no-progress', '--fix'], dir);
    assert(!/fixed \d+ problem/.test(second.out), 'a second --fix has nothing left to do');
    assert(MAX_FIX_PASSES === 10, `bounded like ESLint's (${MAX_FIX_PASSES})`);

    // a dry run walks the same passes and writes nothing
    const dry = tempDir('a2l-fixpoint-dry-');
    fs.copyFileSync(f('abaprules.clas.abap'), path.join(dry, 'abaprules.clas.abap'));
    const r = run(['abaprules.clas.abap', '--no-render', '--no-config', '--no-progress', '--fix-dry-run'], dry);
    assert(/would fix \d+ problem\(s\) in 1 file\(s\) in 2 passes/.test(r.out) && / \(pass 2\)$/m.test(r.out)
      && fs.readFileSync(path.join(dry, 'abaprules.clas.abap'), 'utf8') === fs.readFileSync(f('abaprules.clas.abap'), 'utf8'),
    `the dry run lists the second pass's fix and leaves the file alone (${/would fix .*/.exec(r.out)?.[0]})`);
  });

  /* Every byte that is no UTF-8 is read as U+FFFD; --fix wrote that text back
   * and with it destroyed each umlaut of a class saved in Latin-1. */
  section('--fix leaves a file that is not UTF-8 alone, and says so', () => {
    const dir = tempDir('a2l-latin1-');
    const src = fs.readFileSync(f('obsolete.clas.abap'), 'utf8').replace(/[^\x00-\x7f]/g, '-').replace(/\n/, '\n" \u00dcbergr\u00f6\u00dfe\n');
    fs.writeFileSync(path.join(dir, 'latin.clas.abap'), Buffer.from(src, 'latin1'));
    fs.writeFileSync(path.join(dir, 'utf.clas.abap'), src);
    const r = run(['.', '--no-render', '--no-config', '--no-progress', '--fix'], dir);
    assert(fs.readFileSync(path.join(dir, 'latin.clas.abap')).equals(Buffer.from(src, 'latin1')), 'the Latin-1 file is byte for byte what it was');
    const utf = fs.readFileSync(path.join(dir, 'utf.clas.abap'), 'utf8');
    assert(utf !== src && utf.includes('\u00dcbergr\u00f6\u00dfe'), 'the same class in UTF-8 is fixed, its umlauts kept');
    assert(/1 file\(s\) not fixed - not UTF-8/.test(r.err) && /latin\.clas\.abap/.test(r.err), `stderr names the file (${r.err.slice(0, 200)})`);
    assert(/in 1 file\(s\)/.test(r.out) && r.code === 1, `only the other file is counted, the findings still fail the run (${r.code})`);
  });

  section('--fix keeps a CRLF file CRLF', () => {
    const lf = fs.readFileSync(f('nested.clas.abap'), 'utf8');
    const crlf = lf.replace(/\n/g, '\r\n');
    const fix = (src, r) => {
      const found = checkAbapSource(src, { ...opts, rules: r }).findings;
      return applyFixes(src, found).output;
    };
    const off = { 'chain-house-layout': 'warning', 'crlf-line-ending': false };
    const fixedLf = fix(lf, off);
    assert(fixedLf !== lf, 'the chain is rewritten');
    const fixedCrlf = fix(crlf, off);
    assert(!/[^\r]\n/.test(fixedCrlf) && fixedCrlf.replace(/\r\n/g, '\n') === fixedLf,
      'crlf-line-ending off: the same rewrite, every line break CRLF');
    assert(!checkAbapSource(fixedCrlf, { ...opts, rules: off }).findings.some((x) => x.type === 'chain-house-layout'),
      'and a CRLF chain in the house layout is not reported again');
    const both = fix(crlf, { 'chain-house-layout': 'warning' });
    assert(!both.includes('\r'), 'crlf-line-ending on: every fix writes LF, as its own fix does');
  });
}
