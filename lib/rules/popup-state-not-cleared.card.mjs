import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'popup-state-not-cleared',
  summary: "Check pending selection state when cancelling this popup",
  detail: "A cancel branch that only destroys the popup can leave its pending key available to a later action. Clear the key if no other code resets it.",
  example: "pending_id = id. CASE event. WHEN `CANCEL`. client->popup_destroy( ). ENDCASE.",
  remedy: "pending_id = id. CASE event. WHEN `CANCEL`. CLEAR pending_id. client->popup_destroy( ). ENDCASE.",
});
