import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'contract-missing-output',
  summary: "Expose the required output binding",
  detail: "Declare a public display field and bind the visible property to it.",
  example: "page->a( n = `text` v = `Area` ).",
  remedy: "page->a( n = `text` v = client->_bind( caption ) ).",
});
