import { defineRule } from '../rule.mjs';

function check({ code, report }) {
  for (const match of code.matchAll(/\bDELETE\s+\w+\s+WHERE\s+(?:name|title|text|description)\s*=\s*[\w-]+\s*\./gi)) report({ offset: match.index, dedupe: String(match.index) });
}

export default defineRule({
  id: 'ambiguous-row-delete',
  severity: 'hint',
  category: 'structure',
  scope: 'app',
  optIn: true,
  message: () => "Check that deleting by a display field cannot remove several rows",
  check,
});
