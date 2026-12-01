import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'hash-mode-conflict',
  summary: 'two of the three ways to claim the app hash in one class',
  detail: 'abap2UI5 knows three uses of the app\'s URL hash, and each claims the WHOLE of it: `cs_event-hash_routing` (the router keeps the running app in the hash, for Back/Forward and bookmarks), `cs_event-hash_attach_changed` (the app owns the hash and writes it with `hash_set( )` / `hash_replace( )`), and `app_state_set_active( )` (the hash carries the id of the current app state). They are mutually exclusive — the router derives one outcome from all of them together. A class that switches on two is reported once, at the first use of the second. `app_state_set_active( abap_false )` switches the tracking off and is not a claim. A warning: where the two sit in different branches, which one runs is a runtime matter.',
  example: `IF client->check_on_init( ).
  client->follow_up_action( z2ui5_if_client=>cs_event-hash_routing ).
  client->app_state_set_active( ).   " both claim the whole hash
ENDIF.`,
  remedy: `IF client->check_on_init( ).
  client->app_state_set_active( ).
ENDIF.`,
});
