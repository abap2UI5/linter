import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'server-action-wired-in-view',
  summary: 'a backend-only `cs_event` constant wired into a view',
  detail: '`cs_event-hash_set`, `hash_replace`, `hash_attach_changed`, `hash_routing` and `app_state_set_active` are consumed by the SERVER: `client->follow_up_action( )` reads them as options of the response it is building, and they never enter the frontend\'s dispatch table. That works only as a statement in a handler. Written where the browser dispatches on a press — `client->_event_client( … )`, or a `follow_up_action( )` whose result becomes a view attribute — the name arrives as an action nobody knows: the frontend logs it and the control does nothing. Of the hash family only `cs_event-hash_back` is a frontend action and can be wired. Reported for the constant and for its value written as a literal (`SET_NAV_ROUTING`, `SET_PUSH_STATE`, `SET_APP_STATE_ACTIVE`).',
  example: `view->tag( \`Button\`
    )->a( n = \`press\` v = client->_event_client( val   = z2ui5_if_client=>cs_event-hash_set
                                                 t_arg = VALUE #( ( \`/Detail\` ) ) ) ).`,
  remedy: `view->tag( \`Button\`
    )->a( n = \`press\` v = client->_event( \`DETAIL\` ) ).
" …and in the handler:
IF client->check_on_event( \`DETAIL\` ).
  client->hash_set( \`/Detail\` ).
ENDIF.`,
});
