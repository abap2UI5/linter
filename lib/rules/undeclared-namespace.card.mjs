import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'undeclared-namespace',
  summary: '`ns = \'form\'` or an attribute `core:require` without the `xmlns:form` / `xmlns:core`',
  detail: 'The prefix is used but never declared on the view root, so the parser cannot resolve the control at all. The prefix of an attribute counts like that of a tag: `core:require` on an Input needs an `xmlns:core` even where no `core:` control is in the view, and without it the browser refuses the whole document. A declaration the linter cannot read counts as made: an `xmlns:x` whose value does not resolve (`v = get_namespace( )`) declares `x`, and an attribute whose name does not resolve (`n = |xmlns:{ prefix }|`) may declare any prefix on its element and below.',
  example: `view->ele( n = \`View\` ns = \`mvc\`
    )->a( n = \`xmlns\`     v = \`sap.m\`
    )->a( n = \`xmlns:mvc\` v = \`sap.ui.core.mvc\`
    )->ele( n = \`SimpleForm\` ns = \`form\` )   " no xmlns:form on the root`,
  remedy: `view->ele( n = \`View\` ns = \`mvc\`
    )->a( n = \`xmlns\`      v = \`sap.m\`
    )->a( n = \`xmlns:mvc\`  v = \`sap.ui.core.mvc\`
    )->a( n = \`xmlns:form\` v = \`sap.ui.layout.form\`
    )->ele( n = \`SimpleForm\` ns = \`form\` )`,
  fixNote: 'Only a single unambiguous default namespace anchor qualifies. Multiple builder factories are left for review. For the conventional prefixes (`core`, `mvc`, `l`/`layout`, `form`, `f`, `table`, `u`/`unified`, `uxap`, `tnt`, `html`, `cc`) the missing declaration is inserted next to the root\'s first `xmlns` write; an unconventional prefix could mean any library and is left alone.',
});
