import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'non-interactive-click-target',
  summary: "Use a clickable target for the required action",
  detail: "A Text does not emit press. Use a Link or a Button.",
  example: "cells->tag( `Text` ).",
  remedy: "cells->tag( `Link` ).",
});
