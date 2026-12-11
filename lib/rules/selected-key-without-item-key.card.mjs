import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'selected-key-without-item-key',
  summary: 'a bound `selectedKey` over items written without `key`',
  detail: 'A Select, ComboBox, SegmentedButton or IconTabBar (and `selectedKeys` of a MultiComboBox) whose `selectedKey` is bound, while the items in this document - the template of a bound aggregation, or every literal item - carry no `key`. The key of every item is then the default, nothing, so the bound attribute cannot tell them apart: the dropdown shows the texts, and whatever the user picks, the backend reads an initial value. A key the reconstructor could not resolve counts as a key; an item type without a key property (IconTabSeparator) is left out, as are items built elsewhere, a literal `selectedKey`, and `selectedItem` / `selectedIndex`.',
  example: `)->ele( \`Select\` )->a( n = \`selectedKey\` v = client->_bind( mv_country ) )->a( n = \`items\` v = client->_bind( mt_countries )
    )->tag( n = \`Item\` ns = \`core\` )->a( n = \`text\` v = \`{NAME}\` )`,
  remedy: `)->ele( \`Select\` )->a( n = \`selectedKey\` v = client->_bind( mv_country ) )->a( n = \`items\` v = client->_bind( mt_countries )
    )->tag( n = \`Item\` ns = \`core\` )->a( n = \`key\` v = \`{CODE}\` )->a( n = \`text\` v = \`{NAME}\` )`,
});
