import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'navigation-state-reset',
  summary: "Check whether clearing search or filter state on return is intentional",
  detail: "Navigation back to an existing app typically preserves its search state. Initialise on first entry when that is the intended behavior.",
  example: "IF client->check_on_navigated( ). CLEAR search. ENDIF.",
  remedy: "IF client->check_on_init( ). CLEAR search. ENDIF.",
});
