/*
 * A UI5 margin or padding class with a typo (2027-01).
 * `class = sapUiSmalMargin` renders the control without the margin and logs
 * nothing - CSS has no unknown class. undefined-css-class did not report it
 * either: UI5's class families are known by prefix, and the token starts
 * with `sapUi`. The spacing utilities are the classes a view writes most
 * (some 2,400 uses in samples-controls; the rule reports one, app 085's
 * `sapUiTinyMarginStart`, which no UI5 source contains) and,
 * unlike the families, a closed set: lib/css-classes.mjs lists them and says
 * how the list was derived.
 *
 * Fixture: test/fixtures/spacingclass.clas.abap. See test/review/README.md
 * for the harness.
 */
import fs from 'node:fs';
import path from 'node:path';
import { UI5_SPACING_CLASSES, misspeltSpacingClass } from '../../lib/css-classes.mjs';

const RULE = 'misspelt-spacing-class';

export default async function ({ section, assert, f, FIX, checkAbapSource, checkXmlSource }) {
  const result = checkAbapSource(fs.readFileSync(f('spacingclass.clas.abap'), 'utf8'), { render: false });
  const got = result.findings.filter((x) => x.type === RULE);
  const show = () => got.map((x) => `${x.line}:${x.value}`).join(' | ') || 'none';
  const by = (value) => got.find((x) => x.value === value);

  section('misspelt-spacing-class: a typo, a letter case, a class that was never there', () => {
    const typo = by('sapUiSmalMargin');
    assert(typo?.near === 'sapUiSmallMargin' && typo.severity === 'warning' && typo.control === 'sap.m.Text' && typo.member === 'class',
      `a typo names the closest class (${show()})`);
    assert(/is no UI5 margin or padding class — the control renders without the spacing; typo\? \(closest: sapUiSmallMargin\)/.test(typo?.message ?? ''), `the message (${typo?.message})`);
    assert(by('sapUiContentPading')?.near === 'sapUiContentPadding' && !by('sapUiTinyMarginTop'), `one wrong token of two (${show()})`);
    const cased = by('sapuimediummarginbottom');
    assert(cased?.suggestion === 'sapUiMediumMarginBottom' && /did you mean sapUiMediumMarginBottom\? \(class names are case-sensitive\)/.test(cased.message), `a letter case is a suggestion (${cased?.message})`);
    const side = by('sapUiSmallMarginLeft');
    assert(side && !side.near && !side.suggestion && /UI5 has no class of that name/.test(side.message), `a side UI5 does not have (${side?.message})`);
    assert(got.length === 4, `the utilities themselves and UI5's other classes are not reported (${show()})`);
  });

  section('misspelt-spacing-class: one finding per token, and the document\'s own stylesheet wins', () => {
    const undefinedToo = result.findings.filter((x) => x.type === 'undefined-css-class');
    assert(!undefinedToo.some((x) => x.value === 'sapuimediummarginbottom'), 'undefined-css-class leaves a token this rule names to it');
    const view = (style) => `<mvc:View xmlns="sap.m" xmlns:mvc="sap.ui.core.mvc" xmlns:core="sap.ui.core">\n${style}  <Text text="a" class="sapUiSmalMargin"/>\n</mvc:View>\n`;
    const types = (xml) => checkXmlSource(xml, { render: false, file: 'x.view.xml' }).findings.filter((x) => x.type === RULE).length;
    assert(types(view('')) === 1, 'an XML view is judged the same way');
    assert(types(view('  <core:HTML content="&lt;style&gt;.sapUiSmalMargin { margin: 1rem; }&lt;/style&gt;"/>\n')) === 0,
      'a class the document\'s own <style> block defines is the app\'s, whatever it is called');
  });

  section('misspeltSpacingClass: token by token', () => {
    const want = {
      sapUiSmallMargin: null, 'sapUiResponsivePadding--header': null, sapUiNoMargin: null, sapUiTinyNegativeMarginBeginEnd: null,
      // other UI5 classes, and classes of an app
      sapUiSizeCompact: null, sapUiHideOnPhone: null, sapMTB: null, sapUiExploredNoMarginInfo: null, myMargin: null, smallMargin: null,
      sapUiSmallMarginBottm: { near: 'sapUiSmallMarginBottom' }, sapUiNoMargins: { near: 'sapUiNoMargin' },
      'sapUiResponsivePadding--heeder': { near: 'sapUiResponsivePadding--header' },
      sapUiMediumMarginTopBotom: { near: 'sapUiMediumMarginTopBottom' },
      SapUiTinyMargin: { suggestion: 'sapUiTinyMargin' },
      sapUiLargeMarginRight: {}, sapUiTinyPadding: {},
    };
    const wrong = Object.entries(want).filter(([t, w]) => JSON.stringify(misspeltSpacingClass(t)) !== JSON.stringify(w))
      .map(([t, w]) => `${t} -> ${JSON.stringify(misspeltSpacingClass(t))}, expected ${JSON.stringify(w)}`);
    assert(wrong.length === 0, `each token (${wrong.join(' | ') || 'all'})`);
  });

  section.browser('UI5_SPACING_CLASSES: the list is what the installed OpenUI5 stylesheets select', () => {
    // the harvest css-classes.mjs describes, repeated: every `.sapUi…` selector with Margin or Padding in its name
    const root = path.join(FIX, '..', '..', 'node_modules', '@openui5');
    const selected = new Set();
    const walk = (dir) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) { walk(p); continue; }
        if (!/\.(less|css)$/.test(e.name)) continue;
        for (const m of fs.readFileSync(p, 'utf8').matchAll(/\.(sapUi[A-Za-z0-9_-]*)/g)) if (/(Margin|Padding)/.test(m[1])) selected.add(m[1]);
      }
    };
    walk(root);
    const listed = new Set(UI5_SPACING_CLASSES);
    const missing = [...selected].filter((c) => !listed.has(c));
    assert(selected.size > 40 && missing.length === 0, `every selector of the sources is listed (${missing.join(', ') || `${selected.size} selectors`})`);
    // the listed ones no stylesheet selects are the six a control reads or writes itself
    const extra = [...listed].filter((c) => !selected.has(c)).sort();
    assert(extra.length === 6 && extra.every((c) => /^sapUiResponsivePadding--|ContainerContentPadding$/.test(c)), `what is listed beyond the selectors (${extra.join(', ')})`);
  });
}
