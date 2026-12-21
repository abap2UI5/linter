import { defineRule } from '../rule.mjs';

function check({ src, code, report }) {
  if (!/\bpending_(?:id|key)\s*=/i.test(code)) return;
  for (const m of src.matchAll(/\bWHEN\s+[`']CANCEL[`']\s*\.\s*client->popup_destroy\(\s*\)\s*\.\s*(?=WHEN\b|ENDCASE\b)/gi)) {
    if (code.slice(m.index, m.index + 4).toUpperCase() === 'WHEN') report({ offset: m.index });
  }
}

export default defineRule({
  id: 'popup-state-not-cleared',
  severity: 'hint',
  category: 'structure',
  scope: 'app',
  optIn: true,
  message: () => "Check pending selection state when cancelling this popup",
  check,
});
