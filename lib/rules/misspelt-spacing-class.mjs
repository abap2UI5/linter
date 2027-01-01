import { defineRule } from '../rule.mjs';
import { documentFacts } from '../view-document.mjs';
import { misspeltSpacingClass } from '../css-classes.mjs';

function check({ root, prefixOf, resolve, localName, report }) {
  const { classes, styles } = documentFacts(root, prefixOf);
  /* A class token one typo or one letter case away from a UI5 margin or
   * padding class. UI5's class families are known by prefix, so
   * `sapUiSmalMargin` passed as UI5's own - and CSS has no such thing as an
   * unknown class: the control renders, without the margin. The spacing
   * utilities are a closed set (css-classes.mjs says how it was derived), so
   * the token is either one of them or it is not. A class the document's own
   * <style> block defines is the app's, whatever it is called. */
  for (const { node, token, offset } of classes) {
    if (styles?.has(token)) continue;
    const hit = misspeltSpacingClass(token);
    if (!hit) continue;
    const control = resolve(node) || localName(node);
    report({ control, member: 'class', value: token, ...hit, offset });
  }
}

export default defineRule({
  id: 'misspelt-spacing-class',
  severity: 'warning',
  category: 'data',
  scope: 'document',
  message: (f) => `${f.control} class="…${f.value}…" is no UI5 margin or padding class — the control renders without the spacing; ${f.suggestion ? `did you mean ${f.suggestion}? (class names are case-sensitive)` : f.near ? `typo? (closest: ${f.near})` : 'UI5 has no class of that name (the sizes are Tiny, Small, Medium, Large; the sides Top, Bottom, Begin, End, BeginEnd, TopBottom)'}`,
  check,
});
