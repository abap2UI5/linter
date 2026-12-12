import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'display-root-mismatch',
  summary: 'a view slot fed a document whose root is not `mvc:View`, or a popup slot fed a `mvc:View`',
  detail: 'The slot decides how the client builds the document: `view_display( )` and the nested variants go through `XMLView.create`, `popup_display( )` and `popover_display( )` through `Fragment.load`. A fragment is not a view, and a view has no `open( )` — so the wrong pairing fails in the browser. A view slot needs `View` of the namespace `sap.ui.core.mvc` as root: XMLView.create takes the root element as the view itself, so a `Page` or `Table` root is never created (1.71 drops it, later releases log "XMLView\'s root node must be \'View\'" and UI5\'s future mode rejects the view). That is the shape code migrated from the frozen `z2ui5_cl_xml_view` builder leaves behind - that builder wrote the `mvc:View` root and its `xmlns` itself, `z2ui5_cl_ui5_view_builder` does not - and then nothing in the document declares a namespace either. UI5 does not fall back to `sap.m` for an element in no namespace (it looks for the class `null.<Name>`), so the controls of such a document are not judged against `sap.m` here: the root is the one finding, and the rest is judged once it is fixed. A popup slot takes a bare control root (Fragment.load wraps it in a FragmentDefinition) - but not one in no namespace at all. Only reported where the document and the consuming call are known together (the stringify( ) inside the display call).',
  example: `DATA(view) = z2ui5_cl_ui5_view_builder=>factory( )->ele( \`Page\` )->a( n = \`title\` v = \`Orders\` ).
client->view_display( view->stringify( ) ).   " XMLView.create needs a mvc:View root`,
  remedy: `DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).
view->ele( n = \`View\` ns = \`mvc\` )->a( n = \`xmlns\` v = \`sap.m\` )->a( n = \`xmlns:mvc\` v = \`sap.ui.core.mvc\`
    )->ele( \`Page\` )->a( n = \`title\` v = \`Orders\` ).
client->view_display( view->stringify( ) ).`,
});
