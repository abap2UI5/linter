import fs from 'node:fs';
import path from 'node:path';
import { blankLiterals, parenRegion, scrub } from '../abap.mjs';
import { handledEventLiterals } from '../abap-helpers.mjs';
import { prepareAbap } from '../reconstruct.mjs';
import { nodesOf } from '../tree.mjs';
import { runRules } from '../rule.mjs';
import { UNIT_RULES, unitRule } from '../rules/index.mjs';
import { RULE_DOCS } from '../rule-docs.mjs';

const text = s => typeof s === 'string' && s.trim().length > 0;
const identifier = s => text(s) && /^\w+$/.test(s);
const list = (value, valid) => Array.isArray(value) && value.every(valid);

// A contract is data. No selectors, JS expressions or filenames are executed.
function validate(c) {
  if (c?.version !== 1 || !list(c.classes, s => text(s) && /^[zy]\w{1,29}$/.test(s)) ||
      !c.classes.length || new Set(c.classes).size !== c.classes.length ||
      !list(c.controls ?? [], x => text(x?.id) && identifier(x.type)) ||
      !list(c.actions ?? [], x => text(x?.trigger) && identifier(x.event)) ||
      !list(c.outputs ?? [], identifier) || !list(c.forbiddenTexts ?? [], text) ||
      ![c.controls, c.actions, c.outputs, c.forbiddenTexts].some(a => a?.length)) {
    throw new Error('Expected contract version 1 with classes and at least one control, action, output or excluded literal');
  }
}

function inspect(source, contract) {
  const src = scrub(source);
  const code = blankLiterals(src);
  const nodes = [];
  const bindings = new Set();
  for (const root of prepareAbap(source).nodes) {
    for (const node of nodesOf(root)) {
      const events = new Set();
      const attrs = new Map(node.attrs);
      for (const [key, value, offset] of node.attrs) {
        const bound = /^\{\/(\w+)\}$/.exec(value);
        if (bound && ['text', 'number', 'title', 'value'].includes(key)) bindings.add(bound[1].toUpperCase());
        if (!Number.isInteger(offset) || !String(value).includes('.eB(')) continue;
        const open = src.indexOf('(', offset);
        if (open < 0) continue;
        const body = parenRegion(src, open)?.body ?? '';
        const name = /->_event\(\s*(?:val\s*=\s*)?[`'|](\w+)[`'|]/i.exec(body);
        if (name) events.add(name[1]);
      }
      nodes.push({ ...node, attrs, events });
    }
  }
  const controls = (contract.controls ?? []).map(c => ({ ...c, matches: nodes.filter(n => n.attrs.get('id') === c.id) }));
  const actions = (contract.actions ?? []).map(a => ({ ...a, targets: nodes.filter(n =>
    n.attrs.get('id') === a.trigger || n.attrs.get('text') === a.trigger) }));
  const writes = new Set();
  for (const statement of code.split('.')) {
    const assignment = /^(?:me->)?(\w+)\s*=(?!=)/i.exec(statement.trimStart());
    if (assignment) writes.add(assignment[1].toLowerCase());
  }
  const templates = [];
  for (const m of src.matchAll(/\bn\s*=\s*[`']text[`']\s+v\s*=\s*\|([^|\n]*)\|/gi)) {
    if (code[m.index].toLowerCase() !== 'n') continue;
    for (const field of m[1].matchAll(/\{\s*(\w+)\s*\}/g)) templates.push({ member: field[1].toLowerCase(), offset: m.index });
  }
  return { nodes, actions, controls, writes, templates, code, handled: new Set(handledEventLiterals(src)),
    bindings, outputs: contract.outputs ?? [], forbidden: new Set(contract.forbiddenTexts ?? []) };
}

export function checkContract(contract, dir) {
  validate(contract);
  const findings = [];
  for (const [index, name] of contract.classes.entries()) {
    const file = name + '.clas.abap';
    const target = path.join(dir, file);
    if (!fs.lstatSync(target, { throwIfNoEntry: false })?.isFile()) throw new Error('Missing class ' + file);
    const source = fs.readFileSync(target, 'utf8');
    const definitions = [...blankLiterals(scrub(source)).matchAll(/\bclass\s+(\w+)\s+definition\s+public\b/gi)];
    if (definitions.length !== 1 || definitions[0][1].toLowerCase() !== name) throw new Error('Expected exactly one matching global class in ' + file);
    const facts = inspect(source, index ? { forbiddenTexts: contract.forbiddenTexts } : contract);
    runRules(UNIT_RULES, 'contract', { ...facts, enabled: () => true, report(f) {
      const rule = unitRule(f.type);
      findings.push({ rule: f.type, severity: rule.severity, file, line: source.slice(0, f.offset ?? 0).split('\n').length,
        problem: rule.message(f), remedy: RULE_DOCS[f.type].remedy });
    } });
  }
  return { files: contract.classes.length, findings, passed: !findings.some(f => f.severity === 'error') };
}
