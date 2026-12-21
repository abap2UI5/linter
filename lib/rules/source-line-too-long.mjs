import { LINE_LIMIT, defineRule } from '../rule.mjs';

/* A source line ABAP cannot hold. 255 characters is the limit, and over it
 * the class does not fail to lint — it fails to IMPORT: abapGit reports
 * "Literals across more than one line are not allowed" for the object and
 * CARRIES ON, so what stays behind in the system is an empty class stub.
 * The tree looks imported and the app is gone (abap2UI5/samples#669 left
 * two demo classes as stubs exactly this way, and it reached main because
 * every check runs on the files, where the line is merely long).
 *
 * Over the RAW source, not the scrubbed copy: a comment is part of the line
 * the system has to hold. Generated code is where this comes from, so the
 * fix usually belongs in the generator — split statements or break a long literal into && chunks. */
// Cut only between statements or adjacent parenthesised rows. The shared parser
// excludes periods inside literals, comments and templates. Keep trailing
// comments on their statement and decline a partial repair.
function wrap(line, start, statements) {
  const indent = line.match(/^[ \t]*/)[0];
  const parts = [];
  let from = 0;
  for (const end of statements) {
    const pos = end - start;
    const gap = /^[ \t]+/.exec(line.slice(pos));
    if (!gap || pos + gap[0].length === line.length || line[pos + gap[0].length] === '"') continue;
    parts.push(line.slice(from, pos));
    from = pos + gap[0].length;
  }
  parts.push(line.slice(from));
  if (parts.some((part, i) => part.length + (i ? indent.length : 0) > LINE_LIMIT)) return;
  return [{ start, end: start + line.length, text: parts.join('\n' + indent) }];
}

function check({ source, report, model }) {
  let index = 0;
  let lineStart = 0;
  for (const [i, line] of source.split('\n').entries()) {
    // \r is the line separator's other half, not content the system stores
    const length = line.replace(/\r$/, '').length;
    /* Kept apart by line number rather than by length, so twenty over-long
     * lines are twenty findings: each one needs its own split, and the
     * collapse key would otherwise merge two lines that happen to be
     * equally long. */
    if (length > LINE_LIMIT) {
      const ends = [];
      while (index < model.statements.length && model.statements[index].end <= lineStart + length) {
        const { end } = model.statements[index++];
        if (end > lineStart && source[end - 1] === '.') ends.push(end);
      }
      const raw = line.slice(0, length);
      let fixes = wrap(raw, lineStart, ends);
      if (!fixes) {
        // A single VALUE constructor can itself be wider than 255 columns.
        // Match only existing whitespace, never literal content or comments.
        const code = model.code.slice(lineStart, lineStart + length);
        const rows = [...code.matchAll(/\)[ \t]+\(/g)].map(m => lineStart + m.index + 1);
        if (rows.length) fixes = wrap(raw, lineStart, [...ends, ...rows].sort((a, b) => a - b));
      }
      report({ dedupe: String(i + 1), value: length, offset: lineStart + LINE_LIMIT, ...(fixes && { fixes }) });
    }
    lineStart += line.length + 1;
  }
}

export default defineRule({
  id: 'source-line-too-long',
  severity: 'error',
  category: 'structure',
  scope: 'class',
  fixable: true,
  message: (f) => `line is ${f.value} characters — abapGit cannot import a source line over ${LINE_LIMIT} ("Literals across more than one line are not allowed"), and it carries on after the error, leaving an EMPTY class behind; split statements or break a long literal into && chunks`,
  check,
});
