import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'hash-write-without-listener',
  summary: 'the URL hash is written by an app that does not own it',
  detail: '`client->hash_set( )` and `client->hash_replace( )` (and the `cs_event-hash_set` / `cs_event-hash_replace` constants in `follow_up_action( )`) write the WHOLE app hash, and only for an app that owns it: one that registered a listener with `cs_event-hash_attach_changed`. Without a listener — and under `hash_routing`, where the hash belongs to the router — the frontend writes nothing and says so in its log. Nothing fails: the URL simply stays as it was, and the browser Back button has no step to take. Reported once per class, at its first write. Not judged: a class that inherits (the base class may register the listener) and one that hands its `client` to another object.',
  example: `METHOD z2ui5_if_app~main.
  IF client->check_on_event( \`DETAIL\` ).
    client->hash_set( \`/Detail\` ).   " nothing is written: no listener
  ENDIF.
ENDMETHOD.`,
  remedy: `METHOD z2ui5_if_app~main.
  IF client->check_on_init( ).
    client->follow_up_action( val   = z2ui5_if_client=>cs_event-hash_attach_changed
                              t_arg = VALUE #( ( \`HASH_CHANGED\` ) ) ).
  ENDIF.
  IF client->check_on_event( \`DETAIL\` ).
    client->hash_set( \`/Detail\` ).
  ENDIF.
ENDMETHOD.`,
});
