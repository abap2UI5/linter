/*
 * malformed-xml against the parser it speaks for (2027-01). Every document
 * below is judged twice: by the property gate and, in the browser half, by
 * the render gate. The rule knew the tree (tags without a partner, an
 * attribute twice) and the references; what the browser refuses about the
 * characters in between - an attribute without a value, a `--` in a comment,
 * a blank line in front of `<?xml` - passed --no-render. And a processing
 * instruction holding a `<`, an entity the DOCTYPE declares and a tag name
 * with a hyphen were reported although the browser takes them.
 *
 * See test/review/README.md for the harness.
 */
import { openRenderer } from '../../lib/render.mjs';

const view = (body) => `<mvc:View xmlns="sap.m" xmlns:mvc="sap.ui.core.mvc">\n${body}\n</mvc:View>\n`;
const GOOD = view('<Text text="b"/>');

// what the document is -> [document, member:value@line]
const REFUSED = {
  'an attribute without a value': [view('<Input editable value="b"/>'), 'attribute-without-value:editable@2'],
  'no blank between two attributes': [view('<Text\n text="b"width="10px"/>'), 'attributes-run-together:width@3'],
  'a blank behind <': [view('< Text text="b"/>'), 'blank-in-tag:< Text@2'],
  'a blank behind </': [view('<Page title="a">\n</ Page>'), 'blank-in-tag:</ Page@3'],
  'a blank between / and >': [view('<Text text="b" / >'), 'blank-in-tag:/ >@2'],
  'a quote left open': [view('<Page title="a>\n<Text text="b"/></Page>'), 'unreadable-tag:tag@2'],
  'a quote left open in the last element': [view('<Text text="b/>'), 'unreadable-tag:tag@2'],
  'a < in a text': [view('<Text text="b"/>\n<Text>a <</Text>'), 'unreadable-tag:@3'],
  'a comparison in a text': [view('<Text>a < b</Text>'), 'blank-in-tag:< b@2'],
  'a separator line in a comment': [view('<!-- ---- Header ---- -->\n<Text text="b"/>'), 'comment-hyphens:@2'],
  'a comment ending in --->': [view('<!-- a --->\n<Text text="b"/>'), 'comment-hyphens:@2'],
  'a comment around another one': [view('\n<!-- a <!-- b --> c -->\n<Text text="b"/>'), 'comment-hyphens:@3'],
  'a comment never closed': [view('<Text text="b"/>\n<!-- a'), 'unclosed-comment:@3'],
  'a blank line in front of the declaration': [`\n<?xml version="1.0" encoding="UTF-8"?>\n${GOOD}`, 'late-declaration:@2'],
  'a comment in front of the declaration': [`<!-- x -->\n<?xml version="1.0"?>\n${GOOD}`, 'late-declaration:@2'],
  'text in front of the root': [`foo ${GOOD}`, 'text-outside-root:foo@1'],
  'a dot behind the root': [`${GOOD}.`, 'text-outside-root:.@4'],
};
const TAKEN = {
  'a declaration': `<?xml version="1.0" encoding="UTF-8"?>\n${GOOD}`,
  'a declaration behind a byte order mark': `\uFEFF<?xml version="1.0"?>\n${GOOD}`,
  'a processing instruction holding a tag': view('<?foo <bar a="b"> ?><Text text="b"/>'),
  'a processing instruction holding a quote': view('<?foo <it\'s ?>\n<Text text="b"/>'),
  'a DOCTYPE': `<!DOCTYPE mvc:View>\n${GOOD}`,
  'an entity the DOCTYPE declares': `<!DOCTYPE mvc:View [ <!ENTITY nbsp "&#160;"> ]>\n${view('<Text text="b&nbsp;c"/>')}`,
  'comments of every shape': view('<!----><!-- - -->\n<!-- a - b <Foo x> it\'s & -->\n<!-- = = = -->\n<Text text="b"/>'),
  'blanks where XML allows them': view('<Page title = "a"><Text text\n=\n\'b\' ></Text ></Page\n>'),
  'a > in an attribute value': view('<Text text="a > b"/>'),
};

export default async function ({ section, assert, checkXmlSource }) {
  const malformed = (xml) => checkXmlSource(xml, { render: false, file: 'x.view.xml' }).findings.filter((x) => x.type === 'malformed-xml');
  const show = (xml) => malformed(xml).map((x) => `${x.member}:${x.value}@${x.line}`).join(' | ');

  section('malformed-xml: the characters between the tags, one finding per typo', () => {
    for (const [what, [xml, want]] of Object.entries(REFUSED)) assert(show(xml) === want, `${what}: ${want} (got ${show(xml) || 'nothing'})`);
    const long = Object.values(REFUSED).flatMap(([xml]) => malformed(xml)).filter((x) => x.message.length > 400 || !/the browser's parser refuses/.test(x.message));
    assert(long.length === 0, `each message says what it means, in budget (${long.map((x) => x.message).join(' | ')})`);
  });

  section('malformed-xml: what XML allows is not reported', () => {
    for (const [what, xml] of Object.entries(TAKEN)) assert(show(xml) === '', `${what} (got ${show(xml)})`);
    const tag = checkXmlSource(view('<h:my-tag xmlns:h="http://www.w3.org/1999/xhtml">a</h:my-tag>'), { render: false, file: 'x.view.xml' });
    assert(!tag.findings.some((x) => x.severity === 'error'), `a tag name with a hyphen (${tag.findings.map((x) => x.message).join(' | ')})`);
    const pi = checkXmlSource(TAKEN['a processing instruction holding a tag'], { render: false, file: 'x.view.xml' });
    assert(pi.findings.length === 0, `a tag inside a processing instruction is no element (${pi.findings.map((x) => x.type).join()})`);
  });

  section.browser('malformed-xml: Chromium agrees, document by document', async () => {
    const renderer = await openRenderer();
    try {
      for (const [what, [xml]] of Object.entries(REFUSED)) assert((await renderer.render({ xml, kind: 'view' })).length > 0, `refused: ${what}`);
      for (const [what, xml] of Object.entries(TAKEN)) {
        const errors = await renderer.render({ xml, kind: 'view' });
        assert(errors.length === 0, `taken: ${what} (${errors[0]})`);
      }
    } finally {
      await renderer.close();
    }
  });
}
