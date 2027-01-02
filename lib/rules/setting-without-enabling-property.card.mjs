import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'setting-without-enabling-property',
  summary: 'a setting UI5 reads only while another property of the control is on, which is off: `suggestionItems` without `showSuggestion`, `growingThreshold` without `growing`, …',
  detail: 'The view loads, the console is silent and the setting does nothing. Covered: `suggestionItems` and `suggestionRows` of an Input need `showSuggestion`, `valueHelpOnly` needs `showValueHelp`; `growingThreshold` and `growingScrollToLoad` of a list or table need `growing`; `expanded` `false` of a Panel needs `expandable`; `demandPopin` of a Column needs a `minScreenWidth` and `popinDisplay` needs `demandPopin` (both unless the table has `autoPopinMode`); `rowActionTemplate` of a `sap.ui.table.Table` needs a `rowActionCount`. A switch that is bound, or written with a value the reconstructor could not resolve, counts as on, and so does one the control has on by default: a `sap.m.MultiInput` shows its suggestions without being told. A hint, because the view works - it only does less than it says. For an event in the same position see `event-without-enabling-property`.',
  example: `)->ele( \`Input\`
    )->a( n = \`suggestionItems\` v = client->_bind( mt_items )
    )->tag( n = \`Item\` ns = \`core\`
        )->a( n = \`text\` v = \`{NAME}\` )`,
  remedy: `)->ele( \`Input\`
    )->a( n = \`showSuggestion\`  v = \`true\`
    )->a( n = \`suggestionItems\` v = client->_bind( mt_items )
    )->tag( n = \`Item\` ns = \`core\`
        )->a( n = \`text\` v = \`{NAME}\` )`,
});
