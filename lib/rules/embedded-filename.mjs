import { defineRule } from '../rule.mjs';

function check({ model: { code }, report }) {
  for (const match of code.matchAll(/^[ \t]*[\w/#]+\.clas\.abap[ \t]*\r?$/gim)) report({ offset: match.index, dedupe: String(match.index) });
}

export default defineRule({
  id: 'embedded-filename',
  severity: 'error',
  category: 'structure',
  scope: 'class',
  optIn: true,
  message: () => "Remove the pasted .clas.abap filename and separate the class sources",
  check,
});
