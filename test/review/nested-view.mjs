/*
 * The nested displays of z2ui5_if_client (lib/nested-view.mjs):
 * nest-view-target - the anchor is not there, or cannot take the view - and
 * nest-view-without-destroy, which used to claim that every call without
 * method_destroy "adds one more fragment". The frontend destroys the previous
 * nested view itself; what is left of the rule is the page container that
 * keeps showing its own page. See test/review/README.md for the harness.
 */
const NEST_RULES = ['nest-view-target', 'nest-view-without-destroy'];

/* An app whose page holds `host`, and which nests with `args` on an event. */
const app = (host, args, { method = 'nest_view_display', show = 'client->view_display( view->stringify( ) ).' } = {}) => `CLASS zcl_review_nest DEFINITION PUBLIC.
  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
  PROTECTED SECTION.
  PRIVATE SECTION.
ENDCLASS.

CLASS zcl_review_nest IMPLEMENTATION.

  METHOD z2ui5_if_app~main.

    IF client->check_on_event( \`NEST\` ).
      DATA(nest) = z2ui5_cl_ui5_view_builder=>factory( ).
      nest->ele( n = \`View\` ns = \`mvc\`
          )->a( n = \`xmlns\`     v = \`sap.m\`
          )->a( n = \`xmlns:mvc\` v = \`sap.ui.core.mvc\`
          )->tag( \`Text\`
              )->a( n = \`text\` v = \`nested\` ).
      client->${method}( val = nest->stringify( ) ${args} ).
      RETURN.
    ENDIF.

    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).
    view->ele( n = \`View\` ns = \`mvc\`
        )->a( n = \`xmlns\`     v = \`sap.m\`
        )->a( n = \`xmlns:f\`   v = \`sap.f\`
        )->a( n = \`xmlns:mvc\` v = \`sap.ui.core.mvc\`
        )->ele( \`Page\`
            )->tag( \`Button\`
                )->a( n = \`text\`  v = \`Show\`
                )->a( n = \`press\` v = client->_event( \`NEST\` )
            ${host} ).
    ${show}

  ENDMETHOD.

ENDCLASS.
`;
const tag = (control, ns = '') => `)->tag( n = \`${control}\`${ns ? ` ns = \`${ns}\`` : ''}\n                )->a( n = \`id\` v = \`host\``;
const holding = (control, child, ns = '') => `)->ele( n = \`${control}\`${ns ? ` ns = \`${ns}\`` : ''}\n                )->a( n = \`id\` v = \`host\`\n                ${child}\n`;
const PAGE = ')->tag( `Page`\n                    )->a( n = `title` v = `own`';
const call = (insert, destroy, id = 'host') => `id = \`${id}\` method_insert = \`${insert}\`${destroy ? ` method_destroy = \`${destroy}\`` : ''}`;

export default async function ({ section, assert, checkAbapSource }) {
  const judge = (src) => checkAbapSource(src, { render: false, properties: true, minUi5: '1.120' }).findings;
  const nest = (...a) => judge(app(...a)).filter((x) => NEST_RULES.includes(x.type));

  section('nest-view-without-destroy: only behind a page that stays', () => {
    for (const [host, insert, clear] of [
      [holding('NavContainer', PAGE), 'addPage', 'removeAllPages'],
      [holding('App', PAGE), 'addPage', 'removeAllPages'],
      [holding('Carousel', PAGE), 'addPage', 'removeAllPages'],
      [holding('SplitApp', `)->ele( \`detailPages\`\n                ${PAGE}`), 'addDetailPage', 'removeAllDetailPages'],
      [holding('FlexibleColumnLayout', `)->ele( n = \`midColumnPages\` ns = \`f\`\n                ${PAGE}`, 'f'), 'addMidColumnPage', 'removeAllMidColumnPages'],
    ]) {
      const found = nest(host, call(insert));
      assert(found.length === 1 && found[0].type === 'nest-view-without-destroy' && found[0].allowed === clear && !found[0].fixes, `reported, naming ${clear} (${found.map((x) => x.type).join() || 'none'})`);
      assert(!nest(host, call(insert, clear)).length, `silent with ${clear}`);
    }
    // the previous nested view is destroyed by the frontend, so none of these stacks
    for (const [host, insert] of [
      [tag('NavContainer'), 'addPage'], [tag('VBox'), 'addItem'], [holding('VBox', PAGE), 'addItem'], [holding('Page', PAGE), 'addContent'],
      [holding('FlexibleColumnLayout', `)->ele( n = \`beginColumnPages\` ns = \`f\`\n                ${PAGE}`, 'f'), 'addMidColumnPage'],
    ]) assert(!nest(host, call(insert)).length, `silent: ${insert} where no page is in the way`);
  });
}
