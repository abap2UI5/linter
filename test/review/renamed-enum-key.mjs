/*
 * An enum value with more than one key - a renamed key beside its deprecated
 * old spelling. Added 2026-12-12.
 *
 * The occasion: sap.ui.unified.FileUploaderHttpRequestMethod has `Post:
 * "POST"` and, later, `POST: "POST"`, with Post deprecated "use POST
 * instead". The snapshot named one key per value (`enumKeys`: POST -> Post),
 * so at a target past the rename `httpRequestMethod="POST"` was refused as
 * the enum VALUE ("Write the key: Post") while `"Post"` was reported
 * deprecated ("use POST instead") - no spelling was clean. The generator now
 * lists every key of such a value with the release it came (`enumAliases`),
 * a view may write each from then on, and a suggestion never names a key the
 * same run reports deprecated.
 */
import fs from 'fs';
import path from 'path';
import { execFileSync } from 'child_process';
import { fileURLToPath } from 'url';
import { snapshotFromJson } from '../../lib/properties.mjs';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const GENERATOR = path.join(ROOT, 'scripts', 'generate-metadata.mjs');

const app = (chain) => 'CLASS zcl_rk DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\nENDCLASS.\n\nCLASS zcl_rk IMPLEMENTATION.\n  METHOD z2ui5_if_app~main.\n'
  + '    DATA(view) = z2ui5_cl_ui5_view_builder=>factory( ).\n'
  + '    view->ele( n = `View` ns = `mvc` )->a( n = `xmlns` v = `sap.m` )->a( n = `xmlns:mvc` v = `sap.ui.core.mvc` )->a( n = `xmlns:u` v = `sap.ui.unified` )->ele( `Page`\n'
  + chain + ' ).\n'
  + '    client->view_display( view->stringify( ) ).\n  ENDMETHOD.\nENDCLASS.\n';

export default async function ({ section, assert, FIX, checkAbapSource, checkXmlSource }) {
  const uploader = (method) => app(`        )->tag( n = \`FileUploader\` ns = \`u\` )->a( n = \`httpRequestMethod\` v = \`${method}\``);
  const run = (src, minUi5) => checkAbapSource(src, { render: false, minUi5 }).findings
    .filter((x) => x.member === 'httpRequestMethod' && x.type !== 'member-too-new');
  const show = (fs) => fs.map((x) => `${x.type}${x.suggestion ? `>${x.suggestion}` : ''}`).join() || 'none';

  section('renamed enum key: the generator lists every key of a value with several, and when each came', () => {
    const out = JSON.parse(execFileSync(process.execPath,
      [GENERATOR, '--parse', path.join(FIX, 'metadata', 'renamed-key-enum.js'), '--base', 'my/lib'], { encoding: 'utf8' }));
    const a = out.enumAliases?.['my.lib.Method'];
    assert(a?.POST?.value === 'POST' && a.POST.since === '1.145.0', `POST: the release of the deprecation that points to it (${JSON.stringify(a?.POST)})`);
    assert(a?.Post?.value === 'POST' && !('since' in a.Post), `Post: as old as the enum (${JSON.stringify(a?.Post)})`);
    assert(a?.LATE?.since === '1.130' && a?.Late && !('since' in a.Late), `a key's own @since wins, a sibling that is not deprecated dates nothing (${JSON.stringify(a)})`);
    assert(!('Plain' in a), 'a value with one key is not listed');
    assert(out.enumKeys?.['my.lib.Method']?.POST === 'Post', 'enumKeys keeps its shape - the consumers read it as one key per value');
  });

  section('renamed enum key: FileUploader httpRequestMethod - one clean spelling at every target', () => {
    // past the rename: the current key is accepted, the old one deprecated in favour of it
    assert(show(run(uploader('POST'), '1.150')) === 'none', `1.150: POST is the current key (${show(run(uploader('POST'), '1.150'))})`);
    assert(show(run(uploader('PUT'), '1.150')) === 'none', '1.150: PUT too');
    const old = run(uploader('Post'), '1.150');
    assert(show(old) === 'member-deprecated' && /use \{@link [\w.]+\.POST\} instead/.test(old[0].message), `1.150: Post is deprecated, and what it points to is clean (${show(old)})`);
    assert(show(run(uploader('POST'), '1.145')) === 'none', '1.145: the release the deprecation names');
    // before it: Post is right, POST is the value form it always was
    assert(show(run(uploader('Post'), '1.144')) === 'none', '1.144: Post is the key');
    const value = run(uploader('POST'), '1.144');
    assert(show(value) === 'invalid-property-value>Post' && value[0].enumValueForm === true, `1.144: POST parses to undefined there, the key is Post (${show(value)})`);
    assert(/Write the key: Post \(allowed: Post, Put\); "POST" is a key only from UI5 1\.145\.0 on$/.test(value[0].message), value[0].message);
    // a case slip is named as the current spelling, never the deprecated one
    const slip = run(uploader('post'), '1.150');
    assert(show(slip) === 'invalid-property-value>POST' && !/Post\b/.test(slip[0].message), `1.150: post is POST, not Post (${slip[0]?.message})`);
    assert(show(run(uploader('post'), '1.120')) === 'invalid-property-value>Post', '1.120: post is Post');
  });

  section('renamed enum key: generic - a suggestion never names a key the run reports deprecated', () => {
    /* A synthetic rename on an enum whose key already differs from its value:
     * CalendarIntervalType.OneMonth = "One Month" gains ONE_MONTH (1.100) and
     * OneMonth is deprecated then. */
    const json = JSON.parse(fs.readFileSync(path.join(ROOT, 'data', 'properties.json'), 'utf8'));
    const T = 'sap.ui.unified.CalendarIntervalType';
    json.enumAliases = { ...json.enumAliases, [T]: { OneMonth: { value: 'One Month' }, ONE_MONTH: { value: 'One Month', since: '1.100' } } };
    json.enumDeprecated = { ...json.enumDeprecated, [T]: { OneMonth: { since: '1.100', text: 'use ONE_MONTH instead' } } };
    const data = snapshotFromJson(json);
    const xml = (v) => `<mvc:View xmlns:mvc="sap.ui.core.mvc" xmlns:u="sap.ui.unified"><u:CalendarRow intervalType="${v}"/></mvc:View>`;
    const of = (v, minUi5) => checkXmlSource(xml(v), { render: false, data, minUi5 }).findings.filter((x) => x.member === 'intervalType');
    assert(show(of('One Month', '1.120')) === 'invalid-property-value>ONE_MONTH', `past the rename the value form is named as the new key (${show(of('One Month', '1.120'))})`);
    assert(!of('One Month', '1.120')[0].allowed.includes('OneMonth'), 'and the deprecated key is not offered in the allowed list');
    assert(show(of('ONE_MONTH', '1.120')) === 'none' && show(of('OneMonth', '1.120')) === 'member-deprecated', 'the new key is clean, the old one deprecated');
    assert(show(of('One Month', '1.90')) === 'invalid-property-value>OneMonth', `before it, the old key (${show(of('One Month', '1.90'))})`);
    assert(of('ONE_MONTH', '1.90')[0]?.type === 'invalid-property-value', 'and the new key does not exist yet');
  });
}
