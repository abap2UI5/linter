import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'missing-builder-argument',
  summary: "Supply the mandatory name parameter n on this builder call",
  detail: "An empty argument list or a list of named values without n leaves the builder without an element or attribute name. A positional name is valid.",
  example: "view->tag( ns = `core` ).",
  remedy: "view->tag( n = `Icon` ns = `core` ).",
});
