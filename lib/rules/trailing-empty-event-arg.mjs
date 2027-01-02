import { defineRule } from '../rule.mjs';
import { backendEventCalls } from '../abap-helpers.mjs';
import { literalElements } from '../abap-source.mjs';

function check({ source, src, report }) {
  for (const { tm, body, argBase, argSupplied } of backendEventCalls(src).calls) {
    // `arg` is appended BEHIND the t_arg rows, so no row is the last argument
    if (!tm || argSupplied) continue;
    /* A TRAILING empty argument never arrives. get_t_arg buffers an empty
     * entry and only flushes it when a later non-empty one follows - the
     * comment in z2ui5_cl_ui5_srv_event says so - so an empty entry between
     * filled ones keeps its slot and a trailing one simply disappears. The
     * handler's `get_event_arg( <n> )` for that position then reads initial
     * and the author never learns why.
     *
     * The framework pads a missing trailing argument only for a NULLABLE
     * declared kind on a control method (control-method-null-arg), which is a
     * CONTROL_BY_ID concern - a backend `_event` has no declared kinds, so
     * nothing pads it here. Only the LAST entry is judged; an empty one in
     * the middle is correct and deliberate. */
    /* Every row counts, a variable or an expression too: in `( `A` ) ( `` )
     * ( lv_id )` the empty row is the one in the middle, and deleting it
     * would hand lv_id to the slot in front of it. */
    const rows = literalElements(body, argBase);
    const last = rows[rows.length - 1];
    if (rows.length > 1 && last.value !== null) {
      if (last.value.trim() === '') {
        /* Mechanically fixable: the row never arrives, so deleting it changes
         * nothing the handler can observe. The span is measured on the
         * ORIGINAL source (the same statementSpan doctrine): a row with its
         * line to itself takes the whole line, an inline row also eats the
         * spaces in front of it, and the walk back stops at anything that is
         * not plain whitespace THERE - so a comment scrub( ) blanked to
         * spaces is never deleted along with the row. */
        const rowStart = last.offset;
        const rowEnd = src.indexOf(')', last.litEnd) + 1;
        let span;
        if (source) {
          const lineStart = source.lastIndexOf('\n', rowStart - 1) + 1;
          const nl = source.indexOf('\n', rowEnd);
          const lineEnd = nl === -1 ? source.length : nl + 1;
          if (!source.slice(lineStart, rowStart).trim() && !source.slice(rowEnd, nl === -1 ? source.length : nl).trim()) {
            span = { start: lineStart, end: lineEnd };
          } else {
            /* An inline row eats the spaces in front of it - unless those
             * spaces are the line's indentation (the row opens the line and
             * something follows it): eating them would pull `) )` to column
             * one. */
            let s = rowStart;
            while (s > lineStart && (source[s - 1] === ' ' || source[s - 1] === '\t')) s--;
            if (s === lineStart) s = rowStart;
            span = { start: s, end: rowEnd };
          }
        }
        report({
          value: String(rows.length),
          offset: last.offset,
          ...(span ? { fixes: [{ ...span, text: '' }] } : {}),
        });
      }
    }
  }
}

export default defineRule({
  id: 'trailing-empty-event-arg',
  severity: 'warning',
  category: 'frontend-wires',
  scope: 'app',
  fixable: true,
  message: (f) => `the LAST of ${f.value} t_arg entries is empty — get_t_arg drops a trailing empty argument, so it never arrives and get_event_arg( ${f.value} ) reads initial; fill it, drop it, or move it before a filled one`,
  check,
});
