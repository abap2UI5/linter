import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'ambiguous-row-delete',
  summary: "Check that deleting by a display field cannot remove several rows",
  detail: "A WHERE condition on a name or title deletes all matches. If the action targets one row, compare a unique identifier.",
  example: "DELETE catalog WHERE name = selected-name.",
  remedy: "DELETE catalog WHERE id = selected-id.",
});
