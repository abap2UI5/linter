import { defineRule } from '../rule.mjs';

const MVC = 'sap.ui.core.mvc';

/* The prefix a root element is written with - in `ns` or inside the name
 * (`mvc:View`) - its local name, and the namespace its own xmlns declaration
 * gives that prefix. The root is the outermost element, so its own
 * declarations are the whole scope. `undefined` when the declaration is
 * there but its value is not known (a constant the reconstructor could not
 * follow): nothing is judged then. */
function rootName(el) {
  const name = String(el.name);
  const at = name.indexOf(':');
  const prefix = at > 0 ? name.slice(0, at) : (el.ns || '');
  const local = at > 0 ? name.slice(at + 1) : name;
  const decl = prefix ? `xmlns:${prefix}` : 'xmlns';
  const uri = el.unresolvedAttrs?.has(decl) ? undefined : (el.attrs.find(([a]) => a === decl)?.[1] ?? null);
  return { prefix, local, uri, written: prefix ? `${prefix}:${local}` : local };
}

/* Called by the reconstructor where a document is handed to a display
 * call (`consumer`), once it knows whether that call loads a fragment. */
function check({ root, consumer, wantsFragment, offset, report }) {
  const rootEl = root.children.find((c) => c.name !== null);
  if (!rootEl) return;
  const isFragment = rootEl.name === 'FragmentDefinition' || String(rootEl.name).endsWith(':FragmentDefinition');
  const { prefix, local, uri, written } = rootName(rootEl);
  if (uri === undefined) return;
  // an undeclared prefix is undeclared-namespace's; `mvc` is read as written
  const isView = (local === 'View' || local === 'XMLView') && (uri === MVC || (uri === null && prefix === 'mvc'));
  if (wantsFragment && isView) {
    report({ member: consumer, value: 'mvc:View', offset });
  } else if (!wantsFragment && isFragment) {
    report({ member: consumer, value: 'core:FragmentDefinition', offset });
  } else if (!wantsFragment && !isView) {
    /* XMLView.create takes the root element as the VIEW: 1.71 discards it
     * and parses its children, 1.154 logs "XMLView's root node must be 'View'
     * or 'XMLView' and have the namespace 'sap.ui.core.mvc'" (rejected under
     * UI5's future flag) and hands the root's attributes to the XMLView - so
     * the root control is never created either way. The shape a migration
     * from the frozen builder leaves behind, which wrote the mvc:View root
     * and its xmlns itself; then nothing under it has a namespace either. */
    report({ member: consumer, value: written, root: 'not-view', ...(uri === null && !prefix ? { unqualified: true } : {}), offset: rootEl.offset ?? offset });
  } else if (wantsFragment && !isFragment && uri === null && !prefix) {
    /* Fragment.load wraps a bare control root in a FragmentDefinition - a
     * legitimate fragment - but a root in NO namespace (no prefix, no
     * xmlns) resolves to the class `null.<Name>` and does not load. */
    report({ member: consumer, value: written, root: 'unqualified', unqualified: true, offset: rootEl.offset ?? offset });
  }
}

export default defineRule({
  id: 'display-root-mismatch',
  severity: 'error',
  category: 'structure',
  scope: 'tree',
  message: (f) => {
    if (f.root === 'not-view') {
      return `client->${f.member}( ) loads its XML as a view, but the document root is <${f.value}> — XMLView.create needs <mvc:View xmlns:mvc="sap.ui.core.mvc"> as root and does not create the root control`
        + (f.unqualified ? '; nor does anything in it resolve to a UI5 control without an xmlns, so none of it is judged here: open the chain with ele( n = `View` ns = `mvc` ) and its xmlns declarations' : '');
    }
    if (f.root === 'unqualified') {
      return `client->${f.member}( ) loads its XML as a fragment, but the root <${f.value}> declares no namespace — UI5 looks for the class null.${f.value} and the popup does not load: declare xmlns="sap.m" on it (nothing under it is judged until then)`;
    }
    return f.value === 'mvc:View'
      ? `client->${f.member}( ) loads its XML as a fragment, but the document root is a ${f.value} — a view has no open( )`
      : `client->${f.member}( ) loads its XML as a view, but the document root is a ${f.value} — XMLView.create needs a mvc:View`;
  },
  check,
});
