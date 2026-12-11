import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'event-without-enabling-property',
  summary: 'an event whose switch on the same control is left at its default: `navButtonPress` without `showNavButton`, `itemPress` over Inactive items, …',
  detail: 'Several UI5 events only fire once a property of the same control says so, and each default is the off position: `navButtonPress` of a Page needs `showNavButton`, `valueHelpRequest` of an Input `showValueHelp`, `suggest` and `suggestionItemSelected` `showSuggestion`, `press` of a list item and `itemPress` of a list an item `type` of Active, Navigation or DetailAndActive, `selectionChange` a `mode` other than None, `delete` the mode Delete. Wired without it, the handler is dead code - the view loads and logs nothing. A hint, because a port may demonstrate the off state on purpose. The property bound or written with a value the reconstructor could not resolve counts as on; a control that switches it on itself is left out (`sap.m.MultiInput` shows the value help, the NotificationListItem family is Active); `itemPress` is judged only over items this document holds.',
  example: `)->ele( \`Page\`
    )->a( n = \`navButtonPress\` v = client->_event( \`BACK\` ) )`,
  remedy: `)->ele( \`Page\`
    )->a( n = \`showNavButton\` v = \`true\`
    )->a( n = \`navButtonPress\` v = client->_event( \`BACK\` ) )`,
});
