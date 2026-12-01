import { defineRule } from '../rule.mjs';

/* Five cs_event constants are options of the BACKEND's response: the server
 * consumes them in follow_up_action( ) and they never reach the frontend's
 * dispatch table (SERVER_EVENTS, lib/frontend-actions.mjs). That only works
 * for the STATEMENT `client->follow_up_action( … ).` in a handler. Wired -
 * `client->_event_client( … )`, or a follow_up_action( ) whose result is
 * written into a view attribute - the name travels to the browser as an
 * action to dispatch on press, where nothing knows it: the frontend logs an
 * unknown action and writes nothing. Of the hash family only `hash_back` is
 * a frontend action and can be wired.
 *
 * `action` is the cs_event component or the literal, lower-cased; `wired`
 * says the call's result is consumed. */
const SERVER_ONLY = new Map([
  ['hash_set', 'hash_set'], ['set_push_state', 'hash_set'],
  ['hash_replace', 'hash_replace'],
  ['hash_attach_changed', 'hash_attach_changed'],
  ['hash_routing', 'hash_routing'], ['set_nav_routing', 'hash_routing'],
  ['app_state_set_active', 'app_state_set_active'], ['set_app_state_active', 'app_state_set_active'],
]);

function check({ action, wired, offset, report }) {
  const name = SERVER_ONLY.get(action);
  if (!name || !wired) return false;
  report({ value: name, offset });
  return true;
}

export default defineRule({
  id: 'server-action-wired-in-view',
  severity: 'error',
  category: 'frontend-wires',
  scope: 'wire',
  message: (f) => `cs_event-${f.value} is an option of the backend's response, not a frontend action — wired into a view the frontend logs an unknown action and does nothing; call client->follow_up_action( ) with it as a statement in the handler`,
  check,
});
