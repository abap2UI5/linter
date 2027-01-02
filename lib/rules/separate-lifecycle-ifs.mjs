import { defineRule } from '../rule.mjs';
import { ifBlockEnd, ifBranchEnd } from '../abap-source.mjs';
import { dispatchFacts, hasOwnElse } from '../lifecycle-rules.mjs';

/* The edit that turns `ENDIF. … IF` into `ELSEIF`, for the span
 * `start..end` (the ENDIF to behind the IF). `src` is the source with its
 * comments blanked, which is what made the two blocks adjacent - so a comment
 * between them (`" the events of the page` above the second IF, a remark
 * behind the ENDIF) was inside the replaced span and `--fix` deleted it. Where
 * there is one, the ENDIF's line goes and the comment lines stay, above the
 * ELSEIF. An ENDIF sharing its line with other code gets no fix then. */
const foldEdit = (source, src, start, end) => {
  const plain = { start, end, text: 'ELSEIF' };
  if (!source || source.slice(start, end) === src.slice(start, end)) return plain;
  const from = source.lastIndexOf('\n', start - 1) + 1;
  const indent = source.slice(from, start);
  if (indent.trim()) return null;
  const between = source.slice(start, end - 'IF'.length).replace(/\r\n/g, '\n').replace(/^ENDIF\s*?\./i, '');
  const [behind, ...lines] = between.split('\n');
  const kept = lines.slice(0, -1);
  if (behind.trim()) kept.unshift(indent + behind.trim());
  while (kept.length && !kept[0].trim()) kept.shift();
  return { start: from, end, text: [...kept, `${lines.at(-1)}ELSEIF`].join('\n') };
};

function check({ source = null, code: src, report }) {
  const { redisplays } = dispatchFacts(src);
  /* Lifecycle checks split into separate IF blocks instead of one IF/ELSEIF
   * chain. The lifecycle flags are not all mutually exclusive, so separate
   * blocks can execute more than one branch on a single roundtrip — the
   * classic symptom is work done twice after a navigation. An ELSEIF chain
   * makes the branches exclusive by construction (the spelling has no word
   * boundary before its IF, so it never counts here). The one other
   * exclusive form is the GUARD idiom — an IF block that leaves the method
   * (`IF client->check_on_event( \`GO\` ). … RETURN. ENDIF.`): control never
   * flows from it into the next block, so it does not count either. */

  for (const mm of src.matchAll(/\bMETHOD\b[\s\S]*?\bENDMETHOD\b/gi)) {
    const open = [];
    for (const c of mm[0].matchAll(/\bIF\s+(?:me->)?\w*client\s*->(check_on_\w+)\s*\(/gi)) {
      const end = ifBranchEnd(mm[0], c.index + c[0].length);
      if (!/\bRETURN\b|\bLEAVE\b/i.test(mm[0].slice(c.index, end))) open.push(c);
    }
    if (open.length >= 2) {
      /* The fix folds ADJACENT blocks: `ENDIF.` followed by nothing but
       * whitespace and the next lifecycle `IF` becomes one `ELSEIF`. Only
       * where the first block carries no ELSE at its own level (an ELSEIF
       * after an ELSE does not compile) - a block with statements between
       * the two, or one nested in the other, is reported without a fix. */
      const fixes = [];
      for (let i = 0; i + 1 < open.length; i++) {
        const condEnd = open[i].index + open[i][0].length;
        const blockEnd = ifBlockEnd(mm[0], condEnd);
        const gap = mm[0].slice(blockEnd, open[i + 1].index);
        if (!/^\s*\.\s*$/.test(gap) || hasOwnElse(mm[0], condEnd)) continue;
        /* One pair the fold breaks rather than repairs: an init block that
         * seeds and displays NOTHING, followed by a navigated block that
         * displays. `check_on_init( )` implies `check_on_navigated( )`, so
         * today both blocks run on the first roundtrip and the app comes up
         * with its view; folded, the ELSEIF is never reached on that
         * roundtrip and the first screen stays empty. The guide's shape
         * repeats the display in the init arm - a decision, not a mechanical
         * edit - so the finding stays and carries no fix for this pair. */
        if (/^check_on_init$/i.test(open[i][1]) && /^check_on_navigated$/i.test(open[i + 1][1])) {
          const nextCondEnd = open[i + 1].index + open[i + 1][0].length;
          const initBlock = mm[0].slice(condEnd, blockEnd);
          const navigatedBlock = mm[0].slice(nextCondEnd, ifBlockEnd(mm[0], nextCondEnd));
          if (!redisplays(initBlock) && redisplays(navigatedBlock)) continue;
        }
        const edit = foldEdit(source, src, mm.index + blockEnd - 'ENDIF'.length, mm.index + open[i + 1].index + 'IF'.length);
        if (edit) fixes.push(edit);
      }
      report({
        member: open[1][1],
        count: open.length, offset: mm.index + open[1].index,
        ...(fixes.length ? { fixes } : {}),
      });
    }
  }
}

export default defineRule({
  id: 'separate-lifecycle-ifs',
  severity: 'warning',
  category: 'lifecycle',
  scope: 'app',
  fixable: true,
  message: (f) => `a second IF client->${f.member}( ) in the same method — lifecycle checks belong in one IF/ELSEIF chain; separate IF blocks can run more than one branch per roundtrip`,
  check,
});
