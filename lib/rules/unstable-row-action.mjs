import { defineRule } from '../rule.mjs';

function check({ code, report }) {
  for (const match of code.matchAll(/\bclient\s*->\s*_event\(\s*[^().]*?\barg\s*=\s*sy-tabix\b/gi)) report({ offset: match.index, dedupe: String(match.index) });
}

export default defineRule({
  id: 'unstable-row-action',
  severity: 'hint',
  category: 'structure',
  scope: 'app',
  optIn: true,
  message: () => "Check whether this event still addresses the same row after filtering or sorting",
  check,
});
