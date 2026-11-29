/*
 * collectFiles( ): what the walk collects and what `ignore` kept out, in one
 * walk with no file read twice. From the second read of the 2026-10-08
 * plumbing audit (2026-10-08b). See test/review/README.md for the harness.
 */
import fs from 'node:fs';
import path from 'node:path';
import { collectFiles } from '../../lib/index.mjs';

export default function ({ section, assert, tempDir }) {
  /* ── one walk for the `ignore` count ──────────────────────────────── */

  section('collectFiles counts what ignore kept out in the same walk', () => {
    const dir = tempDir('a2l-ignorewalk-');
    const app = (name) => `CLASS ${name} DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\nENDCLASS.\nCLASS ${name} IMPLEMENTATION.\n  METHOD z2ui5_if_app~main.\n  ENDMETHOD.\nENDCLASS.\n`;
    fs.mkdirSync(path.join(dir, 'src', 'gen'), { recursive: true });
    fs.writeFileSync(path.join(dir, 'src', 'zcl_a.clas.abap'), app('zcl_a'));
    fs.writeFileSync(path.join(dir, 'src', 'gen', 'zcl_b.clas.abap'), app('zcl_b'));
    fs.writeFileSync(path.join(dir, 'src', 'gen', 'zcl_c.clas.abap'), 'CLASS zcl_c DEFINITION PUBLIC.\nENDCLASS.\n');
    const src = path.join(dir, 'src');
    const reads = new Map();
    const read = fs.readFileSync;
    fs.readFileSync = function (p, ...rest) {
      reads.set(String(p), (reads.get(String(p)) ?? 0) + 1);
      return read.call(this, p, ...rest);
    };
    let files;
    const ignored = [];
    try {
      files = collectFiles([src], { ignore: ['/gen/'], onIgnored: (p) => ignored.push(p) });
    } finally {
      fs.readFileSync = read;
    }
    assert(files.length === 1 && files[0].endsWith('zcl_a.clas.abap'), `the ignored tree is not collected (${files.map((x) => path.basename(x))})`);
    assert(ignored.length === 1 && ignored[0].endsWith('zcl_b.clas.abap'), `the one checkable file in it is counted (${ignored.map((x) => path.basename(x))})`);
    assert([...reads.values()].every((n) => n === 1), `no file is read twice (${JSON.stringify([...reads].map(([p, n]) => [path.basename(p), n]))})`);
    assert(JSON.stringify(collectFiles([src], { ignore: ['/gen/'] })) === JSON.stringify(files), 'without the callback the same files');
    // a file under an ignored tree that is also NAMED is collected, and not counted
    const both = [];
    const named = collectFiles([src, path.join(src, 'gen', 'zcl_b.clas.abap')], { ignore: ['/gen/'], onIgnored: (p) => both.push(p) });
    assert(named.length === 2 && !both.length, `named explicitly, it is checked (${named.length} files, ${both.length} counted)`);
  });
}
