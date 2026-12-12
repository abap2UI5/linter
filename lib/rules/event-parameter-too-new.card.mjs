import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'event-parameter-too-new',
  summary: 'a `${$parameters>/name}` the event only gained later',
  detail: 'An event parameter read back in a `t_arg` that the event did not carry yet at your floor. Resolved per event, not per parameter name, so an identically named parameter on another event does not mask it. One finding per read: the parameters one `_event( )` call hands back that the floor does not have are named together (`params`, the newest `@since` as `since`), keyed on the first of them - a baseline written when each was its own finding still matches.',
  example: `view->tag( \`SearchField\` )->a( n = \`search\` v = client->_event( val   = \`SEARCH\`
    t_arg = VALUE #( ( \`\${$parameters>/searchButtonPressed}\` ) ) ) )   " @since 1.114`,
  remedy: `view->tag( \`SearchField\` )->a( n = \`search\` v = client->_event( val   = \`SEARCH\`
    t_arg = VALUE #( ( \`\${$parameters>/query}\` ) ) ) )`,
});
