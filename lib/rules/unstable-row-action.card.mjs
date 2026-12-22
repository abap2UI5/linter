import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'unstable-row-action',
  summary: "Check whether this event still addresses the same row after filtering or sorting",
  detail: "An index taken from the loop can change before the event is handled. Pass an immutable row key when the collection can change.",
  example: "client->_event( val = `OPEN` arg = sy-tabix ).",
  remedy: "client->_event( val = `OPEN` arg = row-id ).",
});
