import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'duplicate-cell-binding',
  summary: "Check repeated table cells",
  detail: "Two text cells use the same path. Verify that both columns are intentional.",
  example: "Text {NAME}, Text {NAME}",
  remedy: "Text {ID}, Text {NAME}",
});
