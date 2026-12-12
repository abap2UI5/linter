/*
 * The abap2UI5 release a repository needs at least (2026-12). A consumer
 * app called `z2ui5_cl_ui5_view_builder=>component_path( )` (1.151.0); on a
 * system with an older framework the class did not activate (`Method
 * "COMPONENT_PATH" is unknown`). `abap2ui5-api-too-new` reports such a name
 * only with a configured release, which almost nobody sets, and it read the
 * client API alone - not the builder's statics, not a parameter a method
 * gained. Now:
 *
 *   1. every ABAP result carries the dated names it uses (`abap2ui5Uses`,
 *      lib/abap2ui5-usage.mjs): client constants and methods, client
 *      parameters, builder statics, builder parameters (`a( t = )`, dated by
 *      scripts/generate-abap2ui5-since.mjs from the builder's release tags)
 *   2. abap2ui5-api-too-new reads the same list, so a configured release
 *      older than component_path( ) is an error at the call
 *   3. the run summary prints the release the run needs (`abap2UI5` row),
 *      the JSON report carries it (`stats.abap2ui5`, `results[].abap2ui5Uses`),
 *      the markdown summary lists it
 */
import { ABAP2UI5_SINCE } from '../../lib/abap2ui5-since.mjs';
import { readBuilder } from '../../scripts/generate-abap2ui5-since.mjs';
import { runStats, statsRows, summarize, formatJson, formatMarkdown, abap2ui5Row } from '../../lib/report.mjs';

const app = (main) => 'CLASS zcl_min DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\nENDCLASS.\n\n'
  + 'CLASS zcl_min IMPLEMENTATION.\n  METHOD z2ui5_if_app~main.\n' + main + '\n  ENDMETHOD.\nENDCLASS.\n';
const VIEW = '    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).\n'
  + '    view->ele( n = `Page` ns = `sap.m`\n        )->a( n = `title` t = `x`\n        )->end( ).\n'
  + '    client->view_display( view->stringify( ) ).\n';

export default function ({ section, assert, checkAbapSource }) {
  const run = (src, extra = {}) => checkAbapSource(src, { render: false, ...extra });
  const names = (r) => (r.abap2ui5Uses ?? []).map((u) => `${u.name}@${u.since}`).join(', ');

  section('abap2ui5 minimum: the generator dates the builder parameters, a( t = ) is 1.144.1', () => {
    assert(ABAP2UI5_SINCE.builderParameters?.['a-t'] === '1.144.1', `a( t = ) came with 1.144.1 (${ABAP2UI5_SINCE.builderParameters?.['a-t']})`);
    const cls = 'CLASS z2ui5_cl_ui5_view_builder DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    CLASS-METHODS factory\n      RETURNING VALUE(result) TYPE REF TO z2ui5_cl_ui5_view_builder.\n'
      + '    METHODS a\n      IMPORTING\n        n TYPE string\n        t TYPE string OPTIONAL\n      RETURNING\n        VALUE(result) TYPE REF TO z2ui5_cl_ui5_view_builder.\n'
      + '  PRIVATE SECTION.\n    METHODS hidden IMPORTING x TYPE string.\nENDCLASS.\n';
    const { methods, parameters } = readBuilder(cls);
    assert([...methods].join() === 'factory,a' && [...parameters].join() === 'a-n,a-t',
      `instance and static methods of the public section, their IMPORTING parameters (${[...methods]} / ${[...parameters]})`);
  });

  section('abap2ui5 minimum: each result names the dated names it uses', () => {
    const r = run(app(VIEW
      + '    DATA(p) = z2ui5_cl_ui5_view_builder=>component_path( `/ns/col` ).\n'
      + '    client->nav_app_leave( keep_messages = abap_true ).\n'
      + '    DATA(t) = `client->timer_set( ) and z2ui5_cl_ui5_view_builder=>escape_literal( )`.\n'
      + '    " client->get_start_param( )'));
    assert(names(r) === 'component_path( )@1.151.0, nav_app_leave( keep_messages = )@1.151.0, a( t = )@1.144.1, factory( )@1.143.0',
      `builder static, client parameter, builder parameter, newest first; nothing quoted or commented (${names(r)})`);
    const other = run(app('    DATA(o) = NEW zcl_other( ).\n    o->a( n = `x` t = `y` ).'));
    assert(!other.abap2ui5Uses, `a( t = ) on an object of a class that uses no builder is not the builder's (${names(other)})`);
    const none = run(app('    client->message_toast_display( `hi` ).'));
    assert(!none.abap2ui5Uses, `a name at or before the first dated release is not listed (${names(none)})`);
  });

  section('abap2ui5 minimum: abap2ui5-api-too-new reads the same list', () => {
    const src = app(VIEW + '    DATA(p) = z2ui5_cl_ui5_view_builder=>component_path( `/ns/col` ).\n'
      + '    client->nav_app_leave( keep_messages = abap_true ).');
    const too = (rel) => run(src, { abap2ui5: rel }).findings.filter((f) => f.type === 'abap2ui5-api-too-new');
    const on150 = too('1.150.0');
    assert(on150.map((f) => `${f.member}:${f.value}`).join() === 'builder-static:component_path,parameter:nav_app_leave-keep_messages',
      `on 1.150.0: component_path( ) and keep_messages, not a( t = ) (${on150.map((f) => `${f.member}:${f.value}`)})`);
    const cp = on150[0];
    assert(cp && /z2ui5_cl_ui5_view_builder=>component_path\( \) came with abap2UI5 1\.151\.0/.test(cp.message)
      && src.split('\n')[cp.line - 1].slice(cp.column - 1).startsWith('component_path'),
      `the finding names the call and points at it (${cp?.line}:${cp?.column} ${cp?.message})`);
    assert(too('1.144.0').some((f) => f.member === 'builder-parameter' && /parameter t of the builder's a\( \)/.test(f.message)),
      'on 1.144.0 a( t = ) is reported as well');
    assert(too('1.151.0').length === 0, 'on 1.151.0 everything exists');
    assert(run(src).findings.every((f) => f.type !== 'abap2ui5-api-too-new'), 'without a release nothing is judged');
  });

  section('abap2ui5 minimum: the run summary, the JSON report and the markdown say it', () => {
    const a = run(app(VIEW + '    DATA(p) = z2ui5_cl_ui5_view_builder=>component_path( `/ns/col` ).'));
    const b = run(app(VIEW + '    client->timer_set( interval_ms = 100 ).\n    client->check_nav_pending( ).\n    client->get_nav_tag( ).'));
    a.file = 'zcl_a.clas.abap'; b.file = 'zcl_b.clas.abap';
    const results = [a, b];
    const stats = runStats(results);
    assert(stats.abap2ui5?.minimum === '1.151.0', `the run needs the newest release among its names (${stats.abap2ui5?.minimum})`);
    const row = statsRows(stats, summarize(results)).find(([label]) => label === 'abap2UI5');
    assert(row?.[1] === '1.151.0 or later - check_nav_pending( ), component_path( ) and 2 more',
      `the row names two of the names that need exactly it, and how many more (${row?.[1]})`);
    const json = JSON.parse(formatJson(results, summarize(results), {}));
    assert(json.stats.abap2ui5.minimum === '1.151.0' && json.stats.abap2ui5.uses.at(-1).name === 'factory( )'
      && json.results[0].abap2ui5Uses?.[0]?.name === 'component_path( )',
      'the JSON report: stats.abap2ui5 { minimum, uses } and each result\'s abap2ui5Uses');
    const md = formatMarkdown(results, summarize(results), { stats });
    assert(md.includes('- **abap2UI5** — 1.151.0 or later - check_nav_pending( ), component_path( ) and 2 more'), 'the markdown summary lists it');
    const empty = runStats([run(app('    client->message_toast_display( `hi` ).'))]);
    assert(empty.abap2ui5 === null && !statsRows(empty, summarize([])).some(([l]) => l === 'abap2UI5'),
      'no dated name: no row, stats.abap2ui5 null');
  });

  section('abap2ui5 minimum: main, DEV and a configured release', () => {
    const info = (uses) => ({ minimum: uses[0].since, uses });
    assert(abap2ui5Row(info([{ name: 'cs_event-set_content_density', since: 'main' }, { name: 'factory( )', since: '1.143.0' }]))
      === "abap2UI5's main - in no release yet - cs_event-set_content_density", 'a name only main has is in no release');
    assert(/^abap2UI5's DEV - in no release yet/.test(abap2ui5Row(info([{ name: 'x( )', since: 'DEV' }]))), 'nor one only DEV has');
    const one = info([{ name: 'component_path( )', since: '1.151.0' }]);
    assert(abap2ui5Row(one, '1.150.0') === '1.151.0 or later - component_path( ); the configured 1.150.0 is older - abap2ui5-api-too-new reports each name',
      'a configured older release: the row says so and leaves the findings to the rule');
    assert(abap2ui5Row(one, '1.152.0') === '1.151.0 or later - component_path( ); the configured 1.152.0 has them all', 'a configured newer one is enough');
    assert(abap2ui5Row(null) === '', 'nothing used: nothing said');
  });
}
