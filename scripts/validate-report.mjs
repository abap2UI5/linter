#!/usr/bin/env node
/*
 * validate-report — a `--format json` document checked against
 * data/report.schema.json, with a validator for exactly the part of JSON
 * Schema (draft-07) that schema is written in.
 *
 * Why a validator of its own: the package has no runtime dependency and no
 * JSON Schema library among its devDependencies, and the schema is written
 * with a dozen keywords. `KEYWORDS` is that list; `schemaKeywords( )` walks a
 * schema and returns what it uses beyond it, so the schema cannot grow a
 * keyword this file would silently skip (`npm test` and the generator both
 * ask). A keyword outside the list is an error, never an assertion passed.
 *
 * `closed`: an object schema that lists `properties` and says nothing about
 * `additionalProperties` is read as CLOSED - a key it does not list is an
 * error. The published schema leaves those objects open on purpose (draft-07's
 * default): `--format json` only ever gains fields within a schemaVersion, so
 * a reader validating a newer document against an older release's schema
 * keeps accepting it. The suite and the generator validate closed, so a field
 * the report writes and the schema does not describe fails here instead of
 * shipping undocumented. An object that is open by design says so with an
 * explicit `additionalProperties` (a finding's rule-specific fields, the maps).
 *
 *   node scripts/validate-report.mjs <report.json>...   exit 1 on the first
 *                                                       document that does not fit
 */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
export const REPORT_SCHEMA = path.join(ROOT, 'data', 'report.schema.json');

/* What the validator reads: the assertions it applies, and the annotations it
 * knows to carry no assertion. Everything else is refused. */
const ASSERTIONS = ['type', 'enum', 'const', 'properties', 'required', 'additionalProperties', 'items', 'minItems', 'minimum', 'pattern', '$ref'];
const ANNOTATIONS = ['$schema', '$id', '$comment', 'title', 'description', 'examples', 'format', 'definitions'];
export const KEYWORDS = new Set([...ASSERTIONS, ...ANNOTATIONS]);

/** Every keyword a schema uses that this validator does not know - empty for
 *  a schema it can judge completely. */
export function schemaKeywords(schema) {
  const unknown = new Set();
  const stack = [schema];
  while (stack.length) {
    const s = stack.pop();
    if (!s || typeof s !== 'object') continue;
    for (const [k, v] of Object.entries(s)) {
      if (!KEYWORDS.has(k)) unknown.add(k);
      if (k === 'properties' || k === 'definitions') stack.push(...Object.values(v));
      else if (k === 'items' || (k === 'additionalProperties' && typeof v === 'object')) stack.push(v);
    }
  }
  return [...unknown];
}

const typeOf = (v) => (v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v);
const fits = (type, v) => (type === 'integer' ? Number.isInteger(v) : type === typeOf(v));

/**
 * The places where `value` does not fit `schema`, as `<json pointer>: <why>`
 * lines - empty when it fits. `$ref` resolves local `#/definitions/<name>`
 * pointers against `root`.
 */
export function validate(schema, value, { closed = false, root = schema } = {}) {
  const errors = [];
  const stack = [[schema, value, '']];
  while (stack.length) {
    const [s, v, at] = stack.pop();
    const where = at || '/';
    if (s === true || s === undefined) continue;
    if (s === false) { errors.push(`${where}: no value is allowed here`); continue; }
    const unknown = Object.keys(s).filter((k) => !KEYWORDS.has(k));
    if (unknown.length) { errors.push(`${where}: the schema uses ${unknown.join(', ')}, which this validator does not implement`); continue; }
    if (s.$ref !== undefined) {
      const m = /^#\/definitions\/([^/]+)$/.exec(s.$ref);
      const target = m && root.definitions?.[m[1]];
      if (!target) { errors.push(`${where}: unresolvable $ref ${s.$ref}`); continue; }
      stack.push([target, v, at]);
    }
    if (s.type !== undefined) {
      const types = [].concat(s.type);
      if (!types.some((t) => fits(t, v))) { errors.push(`${where}: ${JSON.stringify(v)?.slice(0, 80)} is ${typeOf(v)}, not ${types.join(' or ')}`); continue; }
    }
    if (s.const !== undefined && JSON.stringify(s.const) !== JSON.stringify(v)) errors.push(`${where}: must be ${JSON.stringify(s.const)}`);
    if (s.enum && !s.enum.some((e) => JSON.stringify(e) === JSON.stringify(v))) errors.push(`${where}: ${JSON.stringify(v)} is not one of ${s.enum.map((e) => JSON.stringify(e)).join(', ')}`);
    if (typeof v === 'number' && s.minimum !== undefined && v < s.minimum) errors.push(`${where}: ${v} is below ${s.minimum}`);
    if (typeof v === 'string' && s.pattern !== undefined && !new RegExp(s.pattern, 'u').test(v)) errors.push(`${where}: '${v.slice(0, 80)}' does not match ${s.pattern}`);
    if (Array.isArray(v)) {
      if (s.minItems !== undefined && v.length < s.minItems) errors.push(`${where}: fewer than ${s.minItems} items`);
      if (s.items !== undefined) v.forEach((item, i) => stack.push([s.items, item, `${at}/${i}`]));
    }
    if (typeOf(v) === 'object') {
      for (const k of s.required ?? []) if (!Object.hasOwn(v, k)) errors.push(`${where}: '${k}' is required`);
      const props = s.properties ?? {};
      for (const [k, item] of Object.entries(v)) {
        const ptr = `${at}/${k.replace(/~/g, '~0').replace(/\//g, '~1')}`;
        if (Object.hasOwn(props, k)) stack.push([props[k], item, ptr]);
        else if (s.additionalProperties !== undefined) stack.push([s.additionalProperties, item, ptr]);
        else if (closed && s.properties) errors.push(`${ptr}: not described by the schema`);
      }
    }
  }
  return errors;
}

const invokedDirectly = process.argv[1] && fs.realpathSync(process.argv[1]) === fileURLToPath(import.meta.url);
if (invokedDirectly) {
  const files = process.argv.slice(2);
  if (!files.length) {
    console.error('usage: node scripts/validate-report.mjs <report.json>...');
    process.exit(2);
  }
  const schema = JSON.parse(fs.readFileSync(REPORT_SCHEMA, 'utf8'));
  let bad = 0;
  for (const file of files) {
    const errors = validate(schema, JSON.parse(fs.readFileSync(file, 'utf8')), { closed: true });
    if (errors.length) {
      bad++;
      console.error(`${file}: ${errors.length} place(s) the report schema does not describe`);
      for (const e of errors.slice(0, 20)) console.error(`  ${e}`);
    } else {
      console.log(`${file}: fits data/report.schema.json`);
    }
  }
  process.exit(bad ? 1 : 0);
}
