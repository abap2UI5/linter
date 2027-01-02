import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'nest-view-without-destroy',
  summary: 'a `nest_view_display( )` that leaves the anchor\'s other content in place (opt-in)',
  detail: 'Off until a config asks for it — `"rules": { "nest-view-without-destroy": "hint" }` — because leaving `method_destroy` out is a valid form. The previous nested view is destroyed on every `nest_view_display( )` and `nest2_view_display( )`, with or without it, so repeated calls never stack. What the parameter decides is the anchor\'s OTHER content: with `removeAllContent` the aggregation is emptied first, without it a placeholder such as "select a row" stays beside the nested view. Turn the rule on where every nested view has a container of its own. Do not add `method_destroy` to an anchor that holds controls of the main view: they are gone after the first display. There is no fix for that reason.',
  example: 'client->nest_view_display( val = nest->stringify( ) id = `host` method_insert = `addContent` ).   " a placeholder in host stays',
  remedy: 'client->nest_view_display( val = nest->stringify( ) id = `host` method_insert = `addContent` method_destroy = `removeAllContent` ).',
});
