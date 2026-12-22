#!/usr/bin/env node
/*
 * parallel — the suite (test/run.mjs) split over one process per core.
 *
 *   node test/parallel.mjs [node --test options]      what `npm test` runs
 *   ABAP2UI5LINT_TEST_JOBS=1 node test/parallel.mjs   one shard (a profile,
 *                                                     a timing question)
 *
 * The sections are independent by construction (each one is a node:test
 * test with its own assertion bucket and temp dirs), and most of the suite's
 * time is a long tail of CLI and corpus sections of one or two seconds each -
 * so the one lever that shortens it is running them side by side. Each shard
 * runs `node --test test/run.mjs` with ABAP2UI5LINT_TEST_SHARD=i/n and
 * registers every n-th section; its output is printed whole once it ends,
 * shard by shard, so a failure reads as it always did.
 *
 * The two gates that need EVERY section's findings - every rule fires
 * somewhere, every message is within its budget (suiteGateFailures( ) in
 * test/observe.mjs) - cannot run inside a shard. Each shard writes what its
 * checks produced to a file; they run here, over the union.
 *
 * Arguments are passed to every shard (`-- --test-name-pattern=fix`). With a
 * name pattern the gates are skipped: a filtered run proves nothing about
 * coverage.
 */
import cp from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { suiteGateFailures } from './observe.mjs';
import { RULES } from '../lib/findings.mjs';

const suite = path.join(path.dirname(fileURLToPath(import.meta.url)), 'run.mjs');
const args = process.argv.slice(2);
const jobs = Math.max(1, Number(process.env.ABAP2UI5LINT_TEST_JOBS) || Math.min(os.availableParallelism?.() ?? os.cpus().length, 8));
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'abap2ui5lint-shards-'));
const started = Date.now();

const runShard = (i) => new Promise((resolve) => {
  const observed = path.join(dir, `observed-${i}.json`);
  const child = cp.spawn(process.execPath, ['--test', '--test-reporter=tap', ...args, suite], {
    env: { ...process.env, ABAP2UI5LINT_TEST_SHARD: `${i}/${jobs}`, ABAP2UI5LINT_TEST_OBSERVED: observed },
    stdio: ['ignore', 'pipe', 'pipe'],
  });
  const out = [];
  child.stdout.on('data', (d) => out.push(d));
  child.stderr.on('data', (d) => out.push(d));
  child.on('close', (code) => resolve({ i, code, text: Buffer.concat(out).toString('utf8'), observed }));
});

const shards = await Promise.all(Array.from({ length: jobs }, (_, i) => runShard(i)));

const total = { tests: 0, pass: 0, fail: 0, skipped: 0 };
for (const shard of shards) {
  process.stdout.write(`# ── shard ${shard.i + 1}/${jobs} ${'─'.repeat(50)}\n${shard.text}`);
  for (const key of Object.keys(total)) {
    const m = shard.text.match(new RegExp(`^# ${key} (\\d+)$`, 'm'));
    if (m) total[key] += Number(m[1]);
  }
}

const failures = [];
const crashed = shards.filter((s) => s.code !== 0 && !/^# fail [1-9]/m.test(s.text));
for (const s of crashed) failures.push(`shard ${s.i + 1} exited ${s.code} without a failing test - it crashed`);

const filtered = args.some((a) => a.startsWith('--test-name-pattern') || a.startsWith('--test-skip-pattern') || a === '--test-only');
if (!filtered) {
  const produced = new Set();
  const longest = new Map();
  for (const s of shards) {
    if (!fs.existsSync(s.observed)) { failures.push(`shard ${s.i + 1} left no record of what it produced`); continue; }
    const record = JSON.parse(fs.readFileSync(s.observed, 'utf8'));
    for (const id of record.produced) produced.add(id);
    for (const [id, message] of record.longestMessage) {
      if (message.length > (longest.get(id)?.length ?? -1)) longest.set(id, message);
    }
  }
  if (!failures.length) failures.push(...suiteGateFailures(RULES, produced, longest));
}
fs.rmSync(dir, { recursive: true, force: true });

const seconds = ((Date.now() - started) / 1000).toFixed(0);
console.log(`\n# ── all ${jobs} shards ${'─'.repeat(50)}`);
for (const f of failures) console.log(`not ok - ${f}`);
console.log(`# tests ${total.tests}\n# pass ${total.pass}\n# fail ${total.fail + failures.length}\n# skipped ${total.skipped}\n# wall ${seconds}s on ${jobs} shards${filtered ? ' (filtered: suite-wide gates skipped)' : ''}`);
// CI reads a pipe. Drain the buffered shard output, including late failures,
// before Node exits. An immediate exit can truncate the log mid-assertion.
process.exitCode = total.fail || failures.length || shards.some((s) => s.code !== 0) ? 1 : 0;
