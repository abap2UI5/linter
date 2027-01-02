import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'nest-view-without-destroy',
  summary: 'a `nest_view_display( )` into a page container that already holds a page, with no `method_destroy`',
  detail: 'The frontend destroys the previous **nested view** on every display, so consecutive calls never stack. `method_destroy` decides what happens to the anchor\'s **other** content: without it, whatever the main view wrote there stays. In a `Page` or a `VBox` that is a choice — both are shown. A `NavContainer`, `App`, `SplitApp`, `Carousel` or `FlexibleColumnLayout` column shows one page at a time and keeps showing the one it has: the nested view is added behind it and never appears, with nothing in the log. Typically the page is a placeholder ("select a row").',
  example: `)->ele( \`NavContainer\` )->a( n = \`id\` v = \`host\` )->tag( \`Page\` )->a( n = \`title\` v = \`Select a row\` )
" …
client->nest_view_display( val = nest->stringify( ) id = \`host\` method_insert = \`addPage\` ).`,
  remedy: `)->ele( \`NavContainer\` )->a( n = \`id\` v = \`host\` )->tag( \`Page\` )->a( n = \`title\` v = \`Select a row\` )
" …
client->nest_view_display( val = nest->stringify( ) id = \`host\` method_insert = \`addPage\` method_destroy = \`removeAllPages\` ).`,
});
