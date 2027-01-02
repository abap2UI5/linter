import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'event-without-enabling-property',
  summary: 'an event whose switch on the same control is left at its default: `navButtonPress` without `showNavButton`, `itemPress` over Inactive items, …',
  detail: 'Many UI5 events only fire once a property of the same control says so, and the default is the off position: `navButtonPress` of a Page needs `showNavButton`, `valueHelpRequest` of an Input `showValueHelp`, `suggest` and `suggestionItemSelected` `showSuggestion`, `suggest` of a SearchField `enableSuggestions`, `press` of an ObjectStatus, ObjectNumber or Toolbar `active`, `titlePress`, `introPress` and `iconPress` of an ObjectHeader (and `titlePress` of an ObjectIdentifier) `titleActive`, `introActive`, `iconActive`, `close` of a MessageStrip `showCloseButton`, `expand` of a Panel `expandable`, `addNewButtonPress` of a TabContainer `showAddNewButton`, `press` of a list item and `itemPress` of a list an item `type` of Active, Navigation or DetailAndActive, `detailPress` a `type` of Detail or DetailAndActive, `selectionChange` a `mode` other than None, `delete` the mode Delete, the appointment events of a planning calendar their `enableAppointments…`, `typeMissmatch`, `fileSizeExceed` and `filenameLengthExceed` of a FileUploader the limit they report, and four events of an object page the button they belong to. Wired without it, the handler is dead code - the view loads and logs nothing. One case is the other way round: in a list with `mode` SingleSelectMaster, or a selection mode with `includeItemInSelection`, a click on a row selects it instead of pressing it, so `press` of an Active item never fires - `selectionChange` and `itemPress` of the list do. A hint, because a port may demonstrate the off state on purpose. The property bound or written with a value the reconstructor could not resolve counts as on, and so does one the control has on by default or switches on itself (`sap.m.MultiInput` shows suggestions and the value help, an ActionListItem is Active); `itemPress` is judged only over items this document holds.',
  example: `)->ele( \`Page\`
    )->a( n = \`navButtonPress\` v = client->_event( \`BACK\` ) )`,
  remedy: `)->ele( \`Page\`
    )->a( n = \`showNavButton\` v = \`true\`
    )->a( n = \`navButtonPress\` v = client->_event( \`BACK\` ) )`,
});
