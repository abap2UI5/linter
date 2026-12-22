/*
 * observe — the check entry points, wrapped so the suite knows which rules it
 * actually made fire.
 *
 * Why: `npm test` asserted 83 of the 84 rules and nobody could tell. The one
 * that had no test (`escaped-brace-in-backtick`) was not skipped or disabled —
 * it was simply never written, and nothing in the repository was in a position
 * to say so. A linter's promise is that its rules fire; a rule that quietly
 * stopped firing would pass this suite, ship, and report nothing for as long
 * as it took someone to notice by hand.
 *
 * So the suite records every finding type it produces, and asserts at the end
 * that every id in the registry occurred at least once (test/run.mjs, "rule
 * coverage"). That is weaker than "every rule has a test asserting its exact
 * shape" — an incidental finding counts — but it is checkable rather than
 * regex-guessed from the test source, and it fails in the safe direction: a
 * new rule cannot reach main without a source somewhere that triggers it.
 *
 * Import these instead of `../lib/index.mjs` / `../lib/abap-rules.mjs` in
 * tests. Everything else those modules export is re-exported untouched.
 */
import fs from 'node:fs';
import { checkContract as compareContract } from '../lib/cli/contract.mjs';
import * as index from '../lib/index.mjs';
import * as abapRules from '../lib/abap-rules.mjs';

/** Every rule id the suite has produced so far. */
export const produced = new Set();

/** Rule id -> the longest message it produced (suiteGateFailures( ) below). */
export const longestMessage = new Map();

/* Under test/parallel.mjs a shard hands what it observed to the parent: one
 * file, written synchronously as the process exits - after every section. */
if (process.env.ABAP2UI5LINT_TEST_OBSERVED) {
  process.on('exit', () => fs.writeFileSync(process.env.ABAP2UI5LINT_TEST_OBSERVED, JSON.stringify({
    produced: [...produced], longestMessage: [...longestMessage],
  })));
}

const note = (findings) => {
  for (const finding of findings ?? []) {
    if (!finding?.type) continue;
    produced.add(finding.type);
    const message = finding.message ?? '';
    if (message.length > (longestMessage.get(finding.type)?.length ?? -1)) longestMessage.set(finding.type, message);
  }
};

export const checkContract = (...args) => {
  const result = compareContract(...args);
  note(result.findings.map(f => ({ type: f.rule, message: f.problem })));
  return result;
};

export const checkAbapRules = (...args) => {
  const findings = abapRules.checkAbapRules(...args);
  note(findings);
  return findings;
};

export const checkAbapSource = (...args) => {
  const result = index.checkAbapSource(...args);
  note(result?.findings);
  return result;
};

export const checkXmlSource = (...args) => {
  const result = index.checkXmlSource(...args);
  note(result?.findings);
  return result;
};

/* In the static half (test/run.mjs, `section.browser`) a call that does not
 * ASK for the render gate runs without it: the default is "on", and the
 * fixtures the suite loads before its first section would otherwise start a
 * browser the static half refuses. A call that says `render: true` keeps
 * saying it, and fails there unless its section is marked. */
const STATIC = process.env.ABAP2UI5LINT_TEST_STATIC === '1';

export const checkFiles = async (...args) => {
  if (STATIC && args[1]?.render === undefined) args[1] = { ...args[1], render: false };
  const results = await index.checkFiles(...args);
  for (const result of results ?? []) note(result?.findings);
  return results;
};

/** The source-side entry a class that builds no view is judged by. */
export const checkSourceRules = (...args) => {
  const findings = abapRules.checkSourceRules(...args);
  note(findings);
  return findings;
};

export const { namedModels } = abapRules;
export const { collectFiles } = index;

/* ── the suite-wide gates ─────────────────────────────────────────────────
 * Both read what EVERY section produced, so they run once over the whole
 * suite: at the end of test/run.mjs when it runs alone, and in
 * test/parallel.mjs over the union of the shards when it is split. */

/** id -> why this rule cannot be produced by the fixture suite. Keep it
 *  empty if you can: an exemption is a rule nothing proves. */
export const COVERAGE_EXEMPT = {};

/* A message is what a log line shows: what is wrong, why in a clause, what
 * to do. The full reasoning is the card's (`--explain`, the rule page), and
 * a message that grows past this budget is one that started copying it.
 * Raise it only for a value the message has to quote (a successor's name, a
 * URL), never for prose. */
export const MESSAGE_BUDGET = 400;

/** The failures of the two gates over what was observed: each an assertion
 *  message, empty when both hold. */
export function suiteGateFailures(rules, seen = produced, longest = longestMessage) {
  const failures = [];
  const uncovered = rules.filter((id) => !seen.has(id) && !(id in COVERAGE_EXEMPT));
  if (uncovered.length) failures.push(`rule coverage: every rule fires somewhere in the suite (never fired: ${uncovered.join(', ')})`);
  const stale = Object.keys(COVERAGE_EXEMPT).filter((id) => seen.has(id) || !rules.includes(id));
  if (stale.length) failures.push(`rule coverage: no stale exemption - a rule that fires needs none (${stale.join(', ')})`);
  const over = [...longest].filter(([, m]) => m.length > MESSAGE_BUDGET).map(([id, m]) => `${id} (${m.length})`);
  if (over.length) failures.push(`message budget: no finding message is longer than ${MESSAGE_BUDGET} characters (over: ${over.join(', ')})`);
  return failures;
}
