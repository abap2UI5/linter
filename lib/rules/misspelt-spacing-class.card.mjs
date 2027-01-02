import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'misspelt-spacing-class',
  summary: 'a UI5 margin or padding class with a typo',
  detail: 'A `class` token that is not one of UI5\'s margin and padding utilities but is one of them up to letter case or a typo: `sapUiSmalMargin`, `sapUiContentPading`, `sapuitinymargin` - or is named the way they are and does not exist (`sapUiSmallMarginLeft`: the sides are `Begin` and `End`). CSS has no unknown class - the control renders, just without the spacing, and nothing is logged. UI5\'s other class families are known by prefix only, which is why the token passed as UI5\'s own; the spacing utilities are a closed set (52 selectors in the OpenUI5 stylesheets plus the `sapUiResponsivePadding--<area>` tokens), so a near miss can be told. A class that is neither a spacing class nor close to one is not judged here (`undefined-css-class` asks whether anything defines it), and neither is one the document\'s own `<style>` block defines.',
  example: 'view->ele( `VBox` )->a( n = `class` v = `sapUiSmalMargin` )',
  remedy: 'view->ele( `VBox` )->a( n = `class` v = `sapUiSmallMargin` )',
});
