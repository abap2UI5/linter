import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'nest-view-target',
  summary: 'a `nest_view_display( )` whose anchor does not exist or cannot take the nested view',
  detail: 'A nested view goes into a control of the main view: the frontend looks up `id`, calls `method_destroy` on that control and then hands the view to `method_insert`. All three are plain strings, so the class compiles whatever they say — and every miss is caught, logged in the browser console and answered by **discarding the nested view**. The roundtrip succeeds and the screen does not change. Reported: an `id` no view of the class declares; a mutator the anchor does not have (`addContent` on a `VBox`, whose aggregation is `items`; `addItems` for `addItem`); an insert whose aggregation refuses a view (`addItem` on a `List` takes only list items). The id is judged only where every `id` of the class is a literal and the class displays the main view itself: a sub-app nesting into the view of its host names an id of another class.',
  example: `)->ele( \`VBox\` )->a( n = \`id\` v = \`host\` )
" …
client->nest_view_display( val = nest->stringify( ) id = \`host\` method_insert = \`addContent\` method_destroy = \`removeAllContent\` ).`,
  remedy: `)->ele( \`VBox\` )->a( n = \`id\` v = \`host\` )
" …
client->nest_view_display( val = nest->stringify( ) id = \`host\` method_insert = \`addItem\` method_destroy = \`removeAllItems\` ).`,
  fixNote: 'An id that matches one declared id up to letter case is rewritten to it. A method is rewritten where the anchor has the same aggregation under the right spelling, or where its default aggregation takes any control. A refused insert has no fix: the nested view needs another container.',
});
