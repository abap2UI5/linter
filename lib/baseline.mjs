/*
 * baseline — adopt the linter on a repo that already has findings.
 *
 * Switching a linter on over an existing codebase produces everything at
 * once, and the only escapes so far lost information: `rules: false` switches
 * a rule off wholesale, a directive touches every line. The baseline is the
 * third way, the one abaplint and this ecosystem's own pattern-lint use: a
 * committed file that says "these findings existed when we adopted the
 * linter". Baselined findings are suppressed (counted, never listed), NEW
 * findings fail normally — so the debt is frozen, not ignored.
 *
 * The key is deliberately line-free (`file|rule|control|member|value` with a
 * COUNT per key): moving code around does not invalidate the baseline, only
 * fixing or adding a finding changes it. File paths in the keys are relative
 * to the BASELINE FILE's directory, not to whatever cwd a run happens to
 * have — so the CLI from any directory, the Action and the VS Code extension
 * all compute identical keys. A STALE entry — one no current finding matches
 * — FAILS the run, the same contract every declared skip in this ecosystem
 * has: a suppression can never quietly outlive what it was suppressing.
 * `--update-baseline` rewrites the file from the current state.
 *
 * "Stale" and "current state" are both about the files THIS RUN LINTED. An
 * entry for a file the run never looked at is not stale - its finding was not
 * looked for - and linting one file out of a baselined `src` used to call
 * every other file's entry stale (56 of 57, exit 1, `--advisory` and
 * `--stdin` included). Likewise `--update-baseline` over one file replaces
 * that file's entries and keeps the rest; it used to shrink the baseline to
 * the one file. The exception both ways is an entry whose file is GONE from
 * disk: nothing will ever match it again, so it is stale in any run and an
 * update drops it.
 *
 * "Linted" means LOOKED AT, not collected: a run over `src` walks every file
 * under it, and a class that no longer builds a view (or that `ignore` now
 * keeps out) is not collected any more - it cannot have a finding, so its
 * entries are stale like a deleted file's. Counting only the collected files
 * kept those entries forever, and `--update-baseline` could never drop them:
 * a suppression waiting for the class to come back. The caller passes the
 * paths it walked as `scope`; without one, the collected files are all a
 * run can speak for.
 *
 * Render errors are not baselineable: their message text is unstable and
 * `rules['render-error']` already waives them per file.
 *
 * FALSE POSITIVES. A baseline holds two kinds of entry that look the same:
 * debt (the finding is right, the fix is not done yet) and a finding the
 * LINTER has wrong. The second kind is the only record that a rule misfired,
 * and frozen in a consumer's baseline it never reaches the people who could
 * fix the rule - the linter's issue list stayed empty while its users'
 * baselines filled up. So an entry can say which kind it is:
 *
 *   { "findings":       { "<key>": 9 },
 *     "falsePositives": { "<key>": "why the code is correct" } }
 *
 * The run counts those apart, and `--report-false-positives` prints the
 * issue for each (lib/false-positive.mjs). A marked key has to be an entry;
 * an update keeps the mark as long as the entry lives.
 */
import { canonicalRule } from './rule-aliases.mjs';
import { MOVED_OBJECTS, MOVED_TO } from './released-api.mjs';
import fs from 'fs';
import path from 'path';

/** The stable identity of a finding — no line, so moved code stays matched. */
export function findingKey(relativeFile, f) {
  return [relativeFile, f.type, f.control || '', f.member || '', f.value || ''].join('|');
}

/* Ten rules used to carry a POSITION in a key field - a source offset in
 * `value`, or the line number in `member` - only to keep two occurrences in
 * one class apart. That made their baseline entries line-bound: a line
 * inserted above one turned it into a stale entry AND a new finding, and the
 * run failed twice over. They carry it out of band now (`dedupe`, never part
 * of a finding), and a key written before that is read as the key it would be
 * today: the position dropped, the counts of one shape added up. A key of
 * another rule, or one whose field is not a number, is left as it is. */
const LEGACY_POSITION_FIELD = new Map([
  ...['default-key-table', 'abapdoc-html-tag', 'event-arg-default-index', 'display-after-nav-app-call',
    'double-display-in-branch', 'empty-catch-block', 'boolc-instead-of-xsdbool', 'delete-index-in-loop'].map((t) => [t, 4]),
  ...['source-line-too-long', 'trailing-whitespace'].map((t) => [t, 3]),
]);
/* A `non-released-api` finding names the repository a moved object lives in
 * as its `member` (lib/released-api.mjs, MOVED_TO). That repository was
 * abap2UI5/abap2UI5-ext, was renamed abap2UI5-obsolet on 2026-11-17 and back
 * to abap2UI5-ext on 2026-11-25; and until abap2UI5 1.151.0 the rest of the
 * frozen package was reported under its package, `src/99` or `src/99/02`. A
 * key written under any of those is read as the key it would be today - the
 * package names only for an object that did move (one deleted since, such as
 * z2ui5_cl_http_handler, keeps its key and goes stale). Every source maps
 * straight onto MOVED_TO, so there is no chain and no cycle. */
const RENAMED_MOVED_AREA = new Set(['abap2UI5-obsolet']);
/* Until 2026-12 `editable-control-without-binding` named its input family's
 * FIRST property as the `member`, also on a control without it: a
 * MultiComboBox was reported on `selectedKey`, which it does not have. The
 * member is the first family property the control has now, and a key written
 * before is read as that. MultiComboBox is the one control of the snapshot
 * where the two differ (ComboBoxBase itself is abstract). */
const INPUT_MEMBER = new Map([['sap.m.MultiComboBox|selectedKey', 'selectedKeys']]);
const FORMER_MOVED_PACKAGE = new Set(['src/99', 'src/99/01', 'src/99/02']);
export function migrateKey(key) {
  const parts = String(key).split('|');
  // a renamed rule's old id (lib/rule-aliases.mjs)
  if (parts.length > 1 && canonicalRule(parts[1]) !== parts[1]) {
    parts[1] = canonicalRule(parts[1]);
    return migrateKey(parts.join('|'));
  }
  if (parts.length === 5 && parts[1] === 'non-released-api'
    && (RENAMED_MOVED_AREA.has(parts[3])
      || (FORMER_MOVED_PACKAGE.has(parts[3]) && Object.hasOwn(MOVED_OBJECTS, parts[4].toLowerCase())))) {
    parts[3] = MOVED_TO;
    return parts.join('|');
  }
  if (parts.length === 5 && parts[1] === 'editable-control-without-binding' && INPUT_MEMBER.has(`${parts[2]}|${parts[3]}`)) {
    parts[3] = INPUT_MEMBER.get(`${parts[2]}|${parts[3]}`);
    return parts.join('|');
  }
  const field = LEGACY_POSITION_FIELD.get(parts[1]);
  if (field === undefined || parts.length !== 5 || !/^\d+$/.test(parts[field])) return key;
  parts[field] = '';
  return parts.join('|');
}
/* A baseline map with every key migrated (counts of keys that become one
 * added up) - the map itself when nothing changes. */
function migrated(map) {
  if (![...map.keys()].some((k) => migrateKey(k) !== k)) return map;
  const out = new Map();
  for (const [k, n] of map) {
    const key = migrateKey(k);
    out.set(key, (out.get(key) || 0) + n);
  }
  return out;
}

/* Until 2026-12 `event-parameter-too-new` reported every parameter of one
 * event read apart - four modifier keys read in one `t_arg` were four
 * findings at one position, each keyed on its own name. It reports the read
 * once now, keyed on its first parameter, with all of them in `params`. A
 * baseline written before holds one entry per parameter: the first is the
 * finding's own key, and the others are the keys this finding ABSORBS - a
 * matched finding consumes one of each, so they do not go stale. That is not
 * a key-to-key migration (migrateKey cannot know which entries were read
 * together), so it happens where a finding meets the baseline. */
const absorbedKeys = (rel, f) => (f.type === 'event-parameter-too-new' && f.params?.length > 1
  ? f.params.slice(1).map((p) => findingKey(rel, { ...f, member: p.name }))
  : []);

const relOf = (baseDir, file) => path.relative(baseDir, file || '').split(path.sep).join('/');

/** The directory keys are computed against: where the baseline file lives. */
export const baselineBase = (file) => path.dirname(path.resolve(file));

/** The file part of a baseline key - the segment before the first `|`. */
export const keyFile = (key) => String(key).split('|')[0];

/* Whether an entry's file is one this run can speak for: linted in it,
 * under a path it walked (`scope`: the files and directories it was given),
 * or no longer there at all. */
const decidable = (baseDir, linted, scope = []) => {
  const walked = scope.map((p) => relOf(baseDir, path.resolve(String(p))));
  const inScope = (file) => walked.some((w) => w === '' || file === w || file.startsWith(`${w}/`));
  return (key) => {
    const file = keyFile(key);
    return linted.has(file) || inScope(file) || !fs.existsSync(path.resolve(baseDir, file));
  };
};

/** Parse a baseline file into key -> count. Throws with a precise message. */
export function loadBaseline(file) {
  let raw;
  try {
    // a byte-order mark (Notepad, PowerShell's Out-File) is an encoding
    // marker, not JSON: it failed as "Unexpected token" on a file that
    // looks fine in every editor
    raw = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  } catch (e) {
    throw new Error(`${file}: not a valid baseline file - ${e.message}`);
  }
  /* `null`, a number or an array is valid JSON and no baseline: read
   * through, `raw.findings` threw a TypeError ("Cannot read properties of
   * null") that named neither the file nor what it should hold. */
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new Error(`${file}: not a valid baseline file - expected a JSON object { "findings": { "<finding-key>": <count> } }, got ${raw === null ? 'null' : Array.isArray(raw) ? 'an array' : typeof raw}`);
  }
  if (typeof raw.findings !== 'object' || raw.findings === null || Array.isArray(raw.findings)) {
    throw new Error(`${file}: 'findings' must be an object of finding-key -> count`);
  }
  const map = new Map();
  for (const [k, n] of Object.entries(raw.findings)) {
    if (!Number.isInteger(n) || n < 1) throw new Error(`${file}: findings['${k}'] must be a positive integer count`);
    map.set(k, n);
  }
  falsePositivesOf(file, raw, map);
  return migrated(map);
}

/* The `falsePositives` block of a parsed baseline, validated against its
 * entries: key -> reason. A mark on a key that is no entry suppresses
 * nothing and would be reported forever, so it is refused. */
function falsePositivesOf(file, raw, map) {
  const out = new Map();
  if (raw.falsePositives === undefined) return out;
  const block = raw.falsePositives;
  if (typeof block !== 'object' || block === null || Array.isArray(block)) {
    throw new Error(`${file}: 'falsePositives' must be an object of finding-key -> the reason the code is correct`);
  }
  for (const [k, reason] of Object.entries(block)) {
    if (typeof reason !== 'string' || !reason.trim()) {
      throw new Error(`${file}: falsePositives['${k}'] must be a non-empty string - why the reported code is correct`);
    }
    if (!map.has(k)) {
      throw new Error(`${file}: falsePositives['${k}'] marks a key that is not in 'findings' - a mark without an entry suppresses nothing`);
    }
    out.set(migrateKey(k), reason.trim());
  }
  return out;
}

/** The entries of a baseline file that are marked as false positives:
 *  finding-key -> the reason the code is correct. Empty for a file without
 *  the block. Throws like loadBaseline( ). */
export function loadFalsePositives(file) {
  let raw;
  try {
    raw = JSON.parse(fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, ''));
  } catch (e) {
    throw new Error(`${file}: not a valid baseline file - ${e.message}`);
  }
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)
      || typeof raw.findings !== 'object' || raw.findings === null) return new Map();
  return falsePositivesOf(file, raw, new Map(Object.entries(raw.findings)));
}

/**
 * Drop the findings the baseline covers (mutates each result's findings).
 * Returns { suppressed, byRule, stale } — stale entries are the caller's to
 * fail on. `byRule` is what the accepted debt is MADE of: a suppressed count
 * alone says how much was swallowed, never what, and the shape of the debt is
 * what tells a reader which rule to work off next. `scope` is the paths the
 * run walked (see the header): an entry of a file under one of them that the
 * run did not collect is stale too. With `falsePositives` (loadFalsePositives)
 * the suppressed findings of a marked entry are also returned, each with its
 * file, key and reason - what `--report-false-positives` writes issues from.
 */
export function applyBaseline(results, baseline, baseDir = process.cwd(), { scope = [], falsePositives = null } = {}) {
  const remaining = new Map(migrated(baseline));
  const byRule = {};
  const marked = [];
  let suppressed = 0;
  const linted = new Set();
  for (const r of results) {
    const rel = relOf(baseDir, r.file);
    linted.add(rel);
    r.findings = r.findings.filter((f) => {
      const key = findingKey(rel, f);
      const n = remaining.get(key) || 0;
      if (n > 0) {
        remaining.set(key, n - 1);
        for (const k of absorbedKeys(rel, f)) if (remaining.get(k) > 0) remaining.set(k, remaining.get(k) - 1);
        suppressed++;
        byRule[f.type] = (byRule[f.type] || 0) + 1;
        if (falsePositives?.has(key)) marked.push({ key, reason: falsePositives.get(key), file: r.file, finding: f });
        return false;
      }
      return true;
    });
  }
  const inRun = decidable(baseDir, linted, scope);
  const stale = [...remaining.entries()]
    .filter(([key, n]) => n > 0 && inRun(key))
    .map(([key, count]) => ({ key, count }));
  return { suppressed, byRule, stale, falsePositives: marked };
}

/** The current findings as a baseline map (post-settle, pre-baseline). */
export function buildBaseline(results, baseDir = process.cwd()) {
  const map = new Map();
  for (const r of results) {
    const rel = relOf(baseDir, r.file);
    for (const f of r.findings) {
      const key = findingKey(rel, f);
      map.set(key, (map.get(key) || 0) + 1);
    }
  }
  return map;
}

/**
 * `--update-baseline` over an existing file: the entries of every file this
 * run linted - or walked past (`scope`, as in applyBaseline) - are replaced
 * by what the run found, the entries of every other file are kept, except
 * where that file is gone from disk. Without a previous map this is
 * buildBaseline( ).
 */
export function updateBaseline(previous, results, baseDir = process.cwd(), { scope = [] } = {}) {
  const fresh = buildBaseline(results, baseDir);
  if (!previous?.size) return fresh;
  previous = migrated(previous);
  const linted = new Set(results.map((r) => relOf(baseDir, r.file)));
  const replaced = decidable(baseDir, linted, scope);
  const map = new Map();
  for (const [key, n] of previous) if (!replaced(key)) map.set(key, n);
  for (const [key, n] of fresh) map.set(key, n);
  return map;
}

/** Write a baseline map, keys sorted so the diff of an update stays readable.
 *  `falsePositives` (key -> reason) is written for the keys that are still
 *  entries: a mark lives exactly as long as what it marks. */
export function writeBaseline(file, map, { falsePositives = null } = {}) {
  const findings = {};
  for (const key of [...map.keys()].sort()) findings[key] = map.get(key);
  const marks = {};
  for (const key of [...(falsePositives?.keys() ?? [])].sort()) if (map.has(key)) marks[key] = falsePositives.get(key);
  /* --baseline may name a file in a directory that does not exist yet */
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify({
    note: 'abap2ui5-linter baseline: findings that existed when the linter was adopted. Suppressed on every run; NEW findings still fail, a STALE entry fails too. Regenerate with --update-baseline.',
    findings,
    ...(Object.keys(marks).length ? { falsePositives: marks } : {}),
  }, null, 2)}\n`);
}
