import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'missing-action-trigger',
  summary: "Wire this event to the required control",
  detail: "The trigger matches the visible text or local ID. Bind its event to the expected handler.",
  example: "page->tag( `Button` ).",
  remedy: "page->tag( `Button` )->a( n = `press` v = client->_event( `SAVE` ) ).",
});
