import { defineRule } from '../rule.mjs';

function check({ code, report }) {
  for (const match of code.matchAll(/\b(?:ELSE)?IF\s+client->check_on_navigated\(\s*\)\s*\.\s*CLEAR\s+(?:me->)?(?:search|filter|query|search_text|filter_text)\s*\./gi)) report({ offset: match.index, dedupe: String(match.index) });
}

export default defineRule({
  id: 'navigation-state-reset',
  severity: 'hint',
  category: 'structure',
  scope: 'app',
  optIn: true,
  message: () => "Check whether clearing search or filter state on return is intentional",
  check,
});
