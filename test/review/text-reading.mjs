/*
 * The comment and literal readers every rule stands on (scrub,
 * blankLiterals, splitStatements, parseNamedArgs, chain-house-layout's
 * classify( )): a template's embedded expression over two lines, a `|` in a
 * literal inside one, a literal that does not end, a byte-order mark, a
 * pragma behind an argument value. From the 2026-10-08 plumbing audit - each
 * left a `'` in comment text opening a literal that ran to the end of the
 * file, and most ABAP rules went silent behind it - and its second read
 * (2026-10-08b: chain-house-layout reading literals with the shared
 * literalEnd( )). See test/review/README.md for the harness.
 */
import fs from 'node:fs';
import { scrub, blankLiterals, splitStatements, parseNamedArgs } from '../../lib/abap.mjs';
import { applyFixes } from '../../lib/fix.mjs';

export default function ({ section, assert, f, checkAbapSource }) {
  const opts = { render: false };
  const shape = (findings) => findings.map((x) => `${x.line}:${x.column} ${x.type} ${x.member ?? ''} ${x.value ?? ''}`).sort();
  const rules = fs.readFileSync(f('abaprules.clas.abap'), 'utf8');
  const insertAt = (src, line, text) => { const ls = src.split('\n'); ls.splice(line, 0, text); return ls.join('\n'); };

  section('a template expression over two lines, then a comment with a quote in it', () => {
    const base = shape(checkAbapSource(insertAt(rules, 8, '    DATA(lv_tmp) = |Hello { to_upper( `world` ) }|. " don\'t care\n'), opts).findings);
    assert(base.length > 5, `the fixture reports enough to notice a silence (${base.length})`);
    const split = insertAt(rules, 8, '    DATA(lv_tmp) = |Hello { to_upper(\n        `world` ) }|. " don\'t care');
    const got = shape(checkAbapSource(split, opts).findings);
    assert(JSON.stringify(got) === JSON.stringify(base),
      `the same findings whether the expression is on one line or two (${got.length} vs ${base.length})`);
    const s = scrub(split);
    assert(!s.includes("don't") && s.includes('`world` ) }|.'), 'scrub blanks the comment behind the closing template, keeps the code');
    assert(!blankLiterals(s).includes('scratch'), 'blankLiterals still blanks the literals behind it');
  });

  section('a `|` in a backtick literal inside an embedded expression', () => {
    const base = shape(checkAbapSource(insertAt(rules, 8, '    DATA(lv_x) = |{ concat_lines_of( table = lt_t sep = `,` ) }|.\n'), opts).findings);
    const pipe = insertAt(rules, 8, '    DATA(lv_x) = |{ concat_lines_of( table = lt_t sep = `|` ) }|.\n');
    const got = shape(checkAbapSource(pipe, opts).findings);
    assert(JSON.stringify(got) === JSON.stringify(base), `a | inside the expression's literal is text (${got.length} vs ${base.length})`);
    const stmts = splitStatements('x = |{ f( sep = `|` ) }|. " it\'s\ny = 1.');
    assert(stmts.length === 2 && stmts[1].text.trim().endsWith('y = 1'), `the statement splitter ends the template where it ends (${stmts.length})`);
    const open = 'x = |a { f( " it\'s | {\n b ) } c|.\ny = 1.';
    assert(scrub(open) === open.replace(/" it's \| \{/, (c) => ' '.repeat(c.length)),
      `a " inside an open expression starts a comment, and the expression goes on on the next line (${JSON.stringify(scrub(open))})`);
  });

  section('a literal ends at its line - a desync costs one line, never the file', () => {
    const src = "x = 'unterminated\ny = `a`.\nz = |b|.";
    assert(blankLiterals(src) === "x = '            \ny = ` `.\nz = | |.", `the next lines keep their literals (${JSON.stringify(blankLiterals(src))})`);
    assert(splitStatements(src).length === 2, 'and the splitter still finds both statements behind it');
  });

  section('a BOM in front of a * comment line', () => {
    const head = "* Generated - don't edit by hand\n";
    const plain = checkAbapSource(head + rules, opts).findings;
    const bom = checkAbapSource(`\uFEFF${head}${rules}`, opts).findings;
    const extra = bom.filter((x) => !plain.some((p) => p.type === x.type && p.line === x.line && p.column === x.column));
    assert(plain.length > 5 && bom.length === plain.length + 1 && extra.length === 1 && extra[0].type === 'byte-order-mark',
      `the BOM adds its own finding and changes nothing else (${plain.length} vs ${bom.length}: ${extra.map((x) => x.type).join()})`);
    assert(scrub(`\uFEFF${head}`) === `${' '.repeat(head.length)}\n`, 'scrub blanks the mark and the comment line behind it');
  });

  section('a BOM is not a column', () => {
    const src = 'CLASS zcl_x DEFINITION PUBLIC.  \nENDCLASS.\nCLASS zcl_x IMPLEMENTATION.\nENDCLASS.\n';
    const col = (s) => checkAbapSource(s, { ...opts, allClasses: true }).findings.find((x) => x.type === 'trailing-whitespace');
    const plain = col(src);
    const bom = col(`\uFEFF${src}`);
    assert(plain && bom && bom.line === 1 && bom.column === plain.column,
      `line 1 counts its columns after the mark (${bom?.column} vs ${plain?.column})`);
    const mark = checkAbapSource(`\uFEFF${src}`, { ...opts, allClasses: true }).findings.find((x) => x.type === 'byte-order-mark');
    assert(mark?.line === 1 && mark.column === 1, 'the mark itself stays at 1:1');
  });

  section('a pragma behind an argument value is no part of it', () => {
    assert(parseNamedArgs('n = `type` v = `Bogus` ##NO_TEXT').v === '`Bogus`', 'parseNamedArgs drops the pragma');
    assert(parseNamedArgs('v = `a ##b`').v === '`a ##b`', 'a ## inside the literal is text');
    const app = (v) => 'CLASS zcl_p DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\nENDCLASS.\n\nCLASS zcl_p IMPLEMENTATION.\n  METHOD z2ui5_if_app~main.\n'
      + '    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).\n'
      + '    view->ele( n = `View` ns = `mvc` )->a( n = `xmlns` v = `sap.m` )->a( n = `xmlns:mvc` v = `sap.ui.core.mvc`\n'
      + '        )->ele( `Page` )->tag( `Button` )->a( n = `text` v = `Go` )\n'
      + `            ->a( n = \`type\` v = ${v}\n`
      + '        )->end( ).\n    client->view_display( view->stringify( ) ).\n  ENDMETHOD.\nENDCLASS.\n';
    const types = (v) => checkAbapSource(app(v), opts).findings.map((x) => `${x.type}:${x.value ?? ''}`).filter((t) => /invalid-property-value|unresolved-attribute-value/.test(t));
    assert(JSON.stringify(types('`Bogus` ##NO_TEXT')) === JSON.stringify(types('`Bogus`')) && types('`Bogus`').includes('invalid-property-value:Bogus'),
      `judged like the value without the pragma (${types('`Bogus` ##NO_TEXT').join()})`);
    assert(JSON.stringify(types("'Bogus' ##NO_TEXT")) === JSON.stringify(types("'Bogus'")), 'a quoted literal as well');
  });

  /* ── chain-house-layout and a template's embedded expression ──────── */

  /* classify( ) read a template up to its first `|`: in
   * `|{ concat_lines_of( table = mt sep = `|` ) }|` that is the one in the
   * backtick, the backtick behind it opened a literal that ran to the line
   * end, and the `)` closing the a( ) went with it - the crammed Button
   * behind it was reported and its fix never re-laid it, on any pass. */
  section('chain-house-layout reads a | inside an embedded expression as text', () => {
    const mk = (sep) => `CLASS zcl_t DEFINITION PUBLIC.
  PUBLIC SECTION.
    INTERFACES z2ui5_if_app.
    DATA mt TYPE string_table.
ENDCLASS.
CLASS zcl_t IMPLEMENTATION.
  METHOD z2ui5_if_app~main.
    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).
    view->ele( n = \`View\` ns = \`mvc\`
        )->a( n = \`xmlns\` v = \`sap.m\`
        )->a( n = \`xmlns:mvc\` v = \`sap.ui.core.mvc\`
        )->ele( \`Page\`
            )->tag( \`Text\` )->a( n = \`text\` v = |{ concat_lines_of( table = mt sep = \`${sep}\` ) }| )->tag( \`Button\` ).
    client->view_display( view->stringify( ) ).
  ENDMETHOD.
ENDCLASS.
`;
    const fixed = (src) => applyFixes(src, checkAbapSource(src, { ...opts, rules: { 'chain-house-layout': 'warning' } })
      .findings.filter((x) => x.type.startsWith('chain'))).output;
    const comma = fixed(mk(','));
    const pipe = fixed(mk('|'));
    assert(/\n {12}\)->tag\( `Button` \)\./.test(comma), 'the comma separator: the Button gets its own line');
    assert(pipe === comma.replace('sep = `,`', 'sep = `|`'), `a | separator is re-laid the same way (${pipe.split('\n')[13]?.trim()})`);
  });
}
