import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'stale-calculated-display',
  summary: "Bind the formatted result or rebuild the view",
  detail: "A template evaluated when the view is created can retain the original value after an event. Review explicit refresh paths.",
  example: "page->a( n = `text` v = |Area { area }| ).",
  remedy: "page->a( n = `text` v = client->_bind( caption ) ).",
});
