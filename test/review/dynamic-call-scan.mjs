/*
 * DYNAMIC_CALL (lib/lifecycle-rules.mjs), the "a call whose target this
 * source does not name" scan that guide-rules.mjs and the lifecycle rules
 * run over every class: `->(` before a long run of blanks - a blanked
 * comment or literal - cost the square of the run's length (80,000 blanks:
 * 3.7 s), because `\s*` and `[^()]*` both matched them. CodeQL's
 * js/polynomial-redos, 2026-12-16. See test/review/README.md.
 */
import { DYNAMIC_CALL } from '../../lib/lifecycle-rules.mjs';
import { scalesLinearly } from '../timing.mjs';

export default async function ({ section, assert }) {
  section('DYNAMIC_CALL: the calls it names', () => {
    for (const [code, want] of [
      ['CALL METHOD lo->(lv_name).', true],
      ['CALL METHOD (lv_name).', true],
      ['CALL METHOD zcl_x=>(lv_name).', true],
      ['lo->( lv_name )( ).', true],
      ['lo->(\n  lv_name\n)( ).', true],
      ["CREATE OBJECT lo TYPE ('ZCL_X').", true],
      ['lo->run( lv_name ).', false],
      ['CALL METHOD lo->run.', false],
    ]) assert(DYNAMIC_CALL.test(code) === want, `${JSON.stringify(code)}: ${want}`);
  });

  section('DYNAMIC_CALL: `->(` before a long run of blanks scans linearly', () => {
    const r = scalesLinearly((n) => `lo->(${' '.repeat(n)}`, (s) => DYNAMIC_CALL.test(s), 20000);
    assert(r.ok, `20,000 blanks ${r.small} ms, 80,000 blanks ${r.big} ms`);
  });
}
