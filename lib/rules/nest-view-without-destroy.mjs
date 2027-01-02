import { defineRule } from '../rule.mjs';
import { isA } from '../ui5-meta.mjs';
import { aggregationOfMutator, nestedDisplays } from '../nested-view.mjs';

/* The controls that show ONE page of an aggregation at a time. */
const PAGED = ['sap.m.NavContainer', 'sap.m.SplitContainer', 'sap.f.FlexibleColumnLayout', 'sap.m.Carousel'];

function check({ src, code, anchors, data, report }) {

  /* A nested display behind a page that stays. The previous NESTED view is
   * destroyed by the frontend on every display, with or without
   * method_destroy, so consecutive calls never stack (the rule said they did
   * until it was measured). What method_destroy decides is the anchor's OTHER
   * content: in a Page or a VBox that simply stays beside the nested view,
   * which is a choice. In a container that shows one page at a time it is a
   * dead display: the nested view is added BEHIND the page the main view
   * wrote there, the container keeps showing that page, and nothing can
   * navigate to a nested view - its id is generated. Run in UI5 1.154 for
   * NavContainer, App, SplitApp, FlexibleColumnLayout and Carousel. */
  if (!data) return;
  for (const call of nestedDisplays({ src, code })) {
    const { id, method_insert: insert } = call.args;
    if (!id || !insert || call.given.has('method_destroy')) continue;
    const held = (anchors?.[id.text] ?? []).map((a) => {
      const agg = PAGED.some((type) => isA(data, a.control, type)) && aggregationOfMutator(data, a.control, insert.text);
      return agg && /pages$/i.test(agg.name) && a.filled.has(agg.name) ? { control: a.control, clear: agg.by.removeall } : null;
    });
    if (!held.length || !held.every(Boolean)) continue;
    report({ control: held[0].control, member: call.method, value: insert.text, allowed: held[0].clear, offset: call.offset });
  }
}

export default defineRule({
  id: 'nest-view-without-destroy',
  severity: 'warning',
  category: 'lifecycle',
  scope: 'app',
  message: (f) => `client->${f.member}( ) adds the nested view behind the page ${f.control} already holds, and the container keeps showing that page — pass method_destroy = \`${f.allowed}\`, or leave the aggregation empty in the main view`,
  check,
});
