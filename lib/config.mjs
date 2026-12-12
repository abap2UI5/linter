/*
 * config — the abap2ui5lint.jsonc config file.
 *
 * The same idea as abaplint.jsonc next door: a repo pins its lint settings in
 * a committed file instead of every caller repeating CLI flags. Discovery is
 * eslint-style: an explicit --config wins, otherwise the file is searched
 * upward from the current directory and from each given path. Precedence per
 * option: explicit CLI flag > config file > built-in default.
 *
 * Recognized keys (all optional):
 *   $schema      string - JSON-schema URL, for editor completion only
 *   extends      string - a preset ("abap2ui5:recommended", "abap2ui5:strict",
 *                         "abap2ui5:adopt", "abap2ui5:with-abaplint" -
 *                         lib/presets.mjs), or a
 *                         path to another abap2ui5lint.jsonc/.json whose
 *                         settings are the base; this file wins per key, the
 *                         two `rules` blocks merge per rule id. Resolved
 *                         against this file; chains follow, cycles refuse
 *   paths        array  - files/directories to check (used only when the CLI
 *                         got no positional paths)
 *   ignore       array  - regex patterns; a path a directory WALK reaches and
 *                         one of these matches is not collected at all -
 *                         tried against every spelling of the path (as
 *                         reached, absolute, cwd-relative, `/`-separated),
 *                         like a rule's `exclude`. The
 *                         repo-level counterpart of `rules[id].exclude`, which
 *                         is per rule: generated or vendored ABAP under src/
 *                         is not a rule to waive, it is a tree not to read.
 *                         A path named explicitly on the command line is still
 *                         checked - `ignore` filters a scan, not an argument.
 *   ui5          string - UI5 floor for the property gate (alias: minUi5)
 *   deprecatedAt string - deprecation horizon past the floor: deprecations
 *                         that take effect after `ui5` and up to this
 *                         version are reported as `deprecated-after-target`
 *                         (= --deprecated-at). Must not be below `ui5`
 *   abap2ui5     string - the abap2UI5 release the app runs on ("1.140.0"):
 *                         a name of the client API newer than it is reported
 *                         (abap2ui5-api-too-new, data/abap2ui5-since.json),
 *                         and a name removed in a later release is not
 *                         (removed-api, data/deprecations.json).
 *                         Absent: every name of abap2UI5's main is fine
 *                         (= --abap2ui5)
 *   abap2ui5Manifest string - a manifest of abap2UI5's closed sets (the
 *                         format of its .github/shared/linter-manifest.json),
 *                         relative to this config: the frontend actions,
 *                         formatters, companion controls, released objects …
 *                         of the run are read from it instead of the bundled
 *                         data/abap2ui5-manifest.json (lib/closed-sets.mjs).
 *                         A file of another schema or missing a set fails the
 *                         run (= --abap2ui5-manifest)
 *   distribution string - "sapui5" | "openui5". Absent is its own answer,
 *                         not a synonym for "sapui5": a SAPUI5-only control
 *                         is then a hint instead of an error or nothing
 *   allow        array  - allowed control[.member] names despite the floor
 *   render       bool or { pages } - false skips the render gate (= --no-render);
 *                         { "pages": N } asks for the gate AND sizes its page
 *                         pool (default 4, = --render-pages)
 *   properties   bool   - false skips the property gate
 *   allClasses   bool   - true collects every .clas.abap; a class that builds no
 *                         view is judged by the source-side rules alone
 *                         (= --all-classes)
 *   cache        bool   - true stores each file's result across runs and
 *                         replays it while nothing relevant changed (= --cache;
 *                         the file location is --cache-location, per invocation)
 *   failOn       string - "error" | "warning" | "hint" | "never"
 *   maxWarnings  number - more warnings than this fail the run, whatever
 *                         failOn says - except never, which promises exit 0
 *                         (= --max-warnings, ui5lint's flag)
 *   failOnUnresolved bool - true fails the run when a view was read in part
 *                         (a value or call the reconstructor could not read)
 *                         or an app class opened a builder and produced no
 *                         view - except under failOn never
 *                         (= --fail-on-unresolved)
 *   rules        object - per rule id: false to switch it off, a severity
 *                         string, or { severity, exclude } (see findings.mjs)
 *   baseline     string - the baseline file (= --baseline), relative to this
 *                         config and inside its directory; --update-baseline
 *                         writes it there. Without it (and without the flag)
 *                         an abap2ui5lint-baseline.json next to this config
 *                         is read when it exists
 *   badge        string, { kind, file, label, logo, labelColor }, or a list
 *                         of those - where to write the shields.io endpoint
 *                         JSON for the run, one file per badge kind
 *
 * An unknown key - or an unknown rule id - fails loudly: a typo in a config
 * that silently changes nothing is worse than an error.
 */
import fs from 'fs';
import path from 'path';
import { RULES, SEVERITIES, RENDER_RULE } from './findings.mjs';
import { RULES_PAGE } from './rule.mjs';
import { caseMatch } from './suggest.mjs';
import { canonicalRule } from './rule-aliases.mjs';
import { PRESETS, PRESET_PREFIX } from './presets.mjs';

/** The badges a config's `badge` can ask for (lib/report.mjs writes them and
 *  re-exports this). Here, not there, so that reading a config reaches no
 *  report and no rule card (#188). */
export const BADGE_KINDS = Object.freeze(['corpus', 'checks']);

/* The files a config names to WRITE - the baseline (`--update-baseline`) and
 * the badges (every run) - stay inside the config's own directory. A config
 * is repository content, and a cloned repository's `"badge": "../../.bashrc"`
 * had every run overwrite that file with JSON whose label the config chose.
 * The command line still names any file (`--baseline`, `--badge`): that is
 * the user's own choice, not the repository's. */
function ownTree(file, key, value, flag) {
  const norm = path.normalize(value);
  if (path.isAbsolute(value) || norm === '..' || norm.startsWith(`..${path.sep}`)) {
    throw new Error(`${file}: '${key}' names ${value}, which is outside this config's directory - `
      + `a config writes only into its own tree (name a file elsewhere with ${flag} on the command line)`);
  }
}

/** Both spellings are discovered, jsonc first - the same courtesy
 *  abaplint.json / abaplint.jsonc extend next door. */
export const CONFIG_NAMES = ['abap2ui5lint.jsonc', 'abap2ui5lint.json'];
export const CONFIG_NAME = CONFIG_NAMES[0];

/** JSONC -> JSON: strips // and block comments (string-aware) + trailing commas. */
export function stripJsonc(text) {
  let out = '';
  let inStr = false;
  let inLine = false;
  let inBlock = false;
  /* Where the STRUCTURAL commas landed in `out`. Trailing-comma removal has to
   * know which commas are punctuation and which are text: a regex over the
   * finished output cannot tell them apart, and an exclude pattern like
   * `app[,]x` would come out as `app[]x` - a character class matching nothing,
   * so the suppression silently stops suppressing. */
  const commas = [];
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    const n = text[i + 1];
    if (inLine) {
      if (c === '\n') {
        inLine = false;
        out += c;
      }
    } else if (inBlock) {
      if (c === '*' && n === '/') {
        inBlock = false;
        i++;
      }
    } else if (inStr) {
      out += c;
      if (c === '\\') {
        out += n;
        i++;
      } else if (c === '"') {
        inStr = false;
      }
    } else if (c === '"') {
      inStr = true;
      out += c;
    } else if (c === '/' && n === '/') {
      inLine = true;
    } else if (c === '/' && n === '*') {
      inBlock = true;
      i++;
    } else {
      if (c === ',') commas.push(out.length);
      out += c;
    }
  }
  // comments are gone from `out` by now, so "trailing" is decided by the next
  // non-whitespace character alone
  const drop = new Set();
  for (const at of commas) {
    let j = at + 1;
    while (j < out.length && /\s/.test(out[j])) j++;
    if (out[j] === '}' || out[j] === ']') drop.add(at);
  }
  if (!drop.size) return out;
  /* Rebuild by CODE UNIT, not by code point. The offsets in `drop` were
   * recorded as `out.length`, which counts UTF-16 code units - so the spread
   * form (`[...out]`, which iterates code POINTS) shifts every index after the
   * first astral character and deletes the wrong one. A config carrying an
   * emoji in a path came back with a space removed and the trailing comma
   * still there, then failed to parse. */
  let kept = '';
  for (let i = 0; i < out.length; i++) if (!drop.has(i)) kept += out[i];
  return kept;
}

/** Walk from dir upward to the filesystem root, return the first config found. */
export function findConfigFrom(dir) {
  let cur = path.resolve(dir);
  for (;;) {
    for (const name of CONFIG_NAMES) {
      const candidate = path.join(cur, name);
      if (fs.existsSync(candidate)) return candidate;
    }
    const parent = path.dirname(cur);
    if (parent === cur) return null;
    cur = parent;
  }
}

/** Discovery order: cwd upward, then each given path's directory upward. */
export function findConfig(cwd, paths = []) {
  const found = findConfigFrom(cwd);
  if (found) return found;
  for (const p of paths) {
    const abs = path.resolve(cwd, p);
    const dir = fs.existsSync(abs) && fs.statSync(abs).isDirectory() ? abs : path.dirname(abs);
    const hit = findConfigFrom(dir);
    if (hit) return hit;
  }
  return null;
}

/** Every key `abap2ui5lint.jsonc` recognizes. Exported so the schema gate can
 *  compare it against what the editor is offered - a key the loader accepts
 *  and the schema does not is a red squiggle over a working config. */
export const KNOWN = new Set(['$schema', 'extends', 'paths', 'ignore', 'ui5', 'minUi5', 'deprecatedAt', 'abap2ui5', 'abap2ui5Manifest', 'distribution', 'allow', 'render', 'properties', 'allClasses', 'cache', 'failOn', 'maxWarnings', 'failOnUnresolved', 'rules', 'baseline', 'badge']);

const BADGE_KEYS = ['kind', 'file', 'label', 'logo', 'labelColor'];

/** One badge: which of the two it is, where it goes, and how it should look. */
function loadOneBadge(file, raw) {
  const badge = typeof raw === 'string' ? { file: raw } : raw;
  if (typeof badge !== 'object' || badge === null || Array.isArray(badge)) {
    throw new Error(`${file}: 'badge' must be a file path, { ${BADGE_KEYS.join(', ')} }, or an array of those`);
  }
  for (const k of Object.keys(badge)) {
    if (!BADGE_KEYS.includes(k)) throw new Error(`${file}: badge has unknown key '${k}' (known: ${BADGE_KEYS.join(', ')})`);
  }
  if (typeof badge.file !== 'string' || !badge.file) {
    throw new Error(`${file}: badge needs a 'file' - where to write the endpoint JSON (relative to this config)`);
  }
  ownTree(file, 'badge', badge.file, '--badge / --badge-corpus');
  // kind: the verdict badge is what a single `badge` entry has always meant,
  // so it stays the default and an old config keeps writing the same file
  if (badge.kind !== undefined && !BADGE_KINDS.includes(badge.kind)) {
    throw new Error(`${file}: badge 'kind' must be ${BADGE_KINDS.join(' or ')} (got '${badge.kind}')`);
  }
  for (const k of ['label', 'labelColor']) {
    if (badge[k] !== undefined && typeof badge[k] !== 'string') throw new Error(`${file}: badge '${k}' must be a string`);
  }
  // logo: a simple-icons name, or null for a badge without one
  if (badge.logo !== undefined && badge.logo !== null && typeof badge.logo !== 'string') {
    throw new Error(`${file}: badge 'logo' must be a simple-icons name or null`);
  }
  return { kind: 'checks', ...badge };
}

/** `badge` is a path, that path plus how the badge should look, or a list of
 *  both - a repo that wants the corpus badge next to the verdict one names
 *  two files. Every spelling normalizes to the array the CLI writes from. */
function loadBadge(file, raw) {
  const badges = (Array.isArray(raw) ? raw : [raw]).map((b) => loadOneBadge(file, b));
  if (!badges.length) throw new Error(`${file}: 'badge' is an empty list - drop the key instead, or name a file`);
  // two entries of the same kind would be the same badge written twice: real
  // as a copy-paste, never as an intention
  const kinds = badges.map((b) => b.kind);
  const twice = kinds.find((k, i) => kinds.indexOf(k) !== i);
  if (twice) throw new Error(`${file}: badge lists kind '${twice}' twice - one file per kind (${BADGE_KINDS.join(', ')})`);
  return badges;
}

/** Validate the `rules` block against the rule registry. Returns it as given -
 *  findings.mjs is what interprets it, this only refuses nonsense early. */
function loadRules(file, raw) {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new Error(`${file}: 'rules' must be an object keyed by rule id`);
  }
  const bad = (id, what) => new Error(`${file}: rules['${id}'] ${what}`);
  /* a renamed rule's old id is the new one (lib/rule-aliases.mjs) - unless
   * the block names both, which is two settings for one rule */
  if (Object.keys(raw).some((id) => canonicalRule(id) !== id)) {
    const out = {};
    for (const [id, value] of Object.entries(raw)) {
      const now = canonicalRule(id);
      if (now !== id && Object.hasOwn(raw, now)) throw bad(id, `is the old name of '${now}', which the block names too - keep '${now}'`);
      out[now] = value;
    }
    raw = out;
  }
  for (const [id, value] of Object.entries(raw)) {
    // render-error is the render gate's pseudo-rule: not in RULES (no emit
    // site classifies it), but a repo may waive or downgrade the gate per
    // file here instead of switching it off wholesale with `render: false`
    if (!RULES.includes(id) && id !== RENDER_RULE) {
      // the one did-you-mean the linter makes (lib/suggest.mjs): the id this
      // can only be up to letter case and -/_; anything fuzzier is a guess
      const meant = caseMatch(id, [...RULES, RENDER_RULE]);
      throw new Error(`${file}: unknown rule '${id}' in 'rules'${meant ? ` - did you mean '${meant}'?` : ''}`
        + ` (abap2ui5lint --explain lists every id, and so does ${RULES_PAGE})`);
    }
    if (typeof value === 'boolean') continue;
    if (typeof value === 'string') {
      if (!SEVERITIES.includes(value.toLowerCase())) throw bad(id, `must be a severity (${SEVERITIES.join(', ')}), false, or an object`);
      continue;
    }
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      throw bad(id, `must be false, a severity string, or an object`);
    }
    for (const k of Object.keys(value)) {
      if (!['severity', 'exclude'].includes(k)) throw bad(id, `has unknown key '${k}' (known: severity, exclude)`);
    }
    if (value.severity !== undefined && !SEVERITIES.includes(String(value.severity).toLowerCase())) {
      throw bad(id, `severity must be one of ${SEVERITIES.join(', ')}`);
    }
    if (value.exclude !== undefined) {
      if (!Array.isArray(value.exclude) || value.exclude.some((p) => typeof p !== 'string')) {
        throw bad(id, `exclude must be an array of file regex patterns`);
      }
      for (const p of value.exclude) {
        try { new RegExp(p); } catch (e) { throw bad(id, `exclude pattern '${p}' is not a valid regex - ${e.message}`); }
      }
    }
  }
  return raw;
}

/** Parse + validate config TEXT. Split out of loadConfig because not every
 *  consumer has a file: the GitHub App prototype fetches `abap2ui5lint.jsonc`
 *  over the API and has to reach the same verdict the CLI would. It used to
 *  run `JSON.parse(stripJsonc(raw))` by itself, which skipped every check
 *  below - so an unknown key that fails loudly in the CLI was silently ignored
 *  by the App, contradicting its one promise: to agree with the CLI.
 *  `name` only ever appears in the error messages. */
export function parseConfig(name, text) {
  let raw;
  try {
    /* A byte-order mark is not JSON, and Notepad and PowerShell's
     * `Out-File -Encoding utf8` write one: the file looked fine in every
     * editor and failed as "Unexpected token". It is an encoding marker,
     * not content, so it goes. */
    raw = JSON.parse(stripJsonc(String(text).replace(/^\uFEFF/, '')));
  } catch (e) {
    throw new Error(`${name}: not valid JSONC - ${e.message}`);
  }
  return validate(name, raw);
}

/** Follow a config's `extends` chain: the named file is the BASE, the
 *  extending file wins per key, and the two `rules` blocks merge per rule id.
 *  The base's own path-carrying keys (paths, baseline, badge files) are
 *  resolved against the BASE file first — a consumer later resolves relative
 *  paths against the file it DISCOVERED, which is the extending one. */
function resolveExtends(file, cfg, seen) {
  if (!cfg.extends) return cfg;
  /* a named preset (lib/presets.mjs) is a base like a file, with nothing to
   * rebase: it carries no path */
  if (cfg.extends.startsWith(PRESET_PREFIX)) {
    const preset = PRESETS[cfg.extends];
    if (!preset) {
      throw new Error(`${file}: 'extends' names ${cfg.extends}, which is no preset (known: ${Object.keys(PRESETS).join(', ')})`);
    }
    const base = validate(`preset ${cfg.extends}`, structuredClone(preset));
    const merged = { ...base, ...cfg };
    delete merged.extends;
    if (base.rules || cfg.rules) merged.rules = { ...(base.rules ?? {}), ...(cfg.rules ?? {}) };
    return merged;
  }
  const self = path.resolve(file);
  seen.add(self);
  const target = path.resolve(path.dirname(self), cfg.extends);
  if (seen.has(target)) {
    throw new Error(`${file}: 'extends' cycle — ${cfg.extends} is already part of this chain`);
  }
  /* The base is named by the CONFIG, not by --config: loadConfig's own
   * not-found message ("check the --config path") pointed a reader who never
   * passed that flag at the wrong line. */
  let stat = null;
  try { stat = fs.statSync(target); } catch { /* missing - said below */ }
  if (!stat) throw new Error(`${file}: 'extends' names ${cfg.extends}, which does not exist (looked for ${target}) — fix the path in 'extends'`);
  if (stat.isDirectory()) throw new Error(`${file}: 'extends' names ${cfg.extends}, which is a directory, not a config file — name the file itself`);
  const base = loadConfig(target, seen);
  const baseDir = path.dirname(target);
  const rebased = { ...base };
  if (base.paths) rebased.paths = base.paths.map((p) => (path.isAbsolute(p) ? p : path.join(baseDir, p)));
  /* `baselineRoot` / a badge's `root`: the tree the file must stay in when
   * it is written (outsideTree) - the base's, where its path was checked */
  if (base.baseline && !path.isAbsolute(base.baseline)) {
    rebased.baseline = path.resolve(baseDir, base.baseline);
    rebased.baselineRoot = base.baselineRoot ?? baseDir;
  }
  if (base.badge) {
    rebased.badge = base.badge.map((b) => ({
      ...b, file: path.isAbsolute(b.file) ? b.file : path.resolve(baseDir, b.file), root: b.root ?? baseDir,
    }));
  }
  const merged = { ...rebased, ...cfg };
  delete merged.extends;
  /* a baseline the extending file names itself is checked against ITS tree
   * (cli.mjs falls back to the discovered config's directory) - the base's
   * root, kept beside the child's path, refused every write as "outside" */
  if (cfg.baseline) delete merged.baselineRoot;
  if (rebased.rules || cfg.rules) merged.rules = { ...(rebased.rules ?? {}), ...(cfg.rules ?? {}) };
  return merged;
}

/** Parse + validate a config file. Throws with a precise message on bad input.
 *  `_seen` carries the resolved files of an `extends` chain, for the cycle
 *  refusal — callers never pass it. */
export function loadConfig(file, _seen = new Set()) {
  let text;
  try {
    text = fs.readFileSync(file, 'utf8');
  } catch (e) {
    /* Every other message this file produces is written for the person who has
     * to act on it; this one used to be node's, verbatim:
     *
     *   abap2ui5lint: ENOENT: no such file or directory, open '/nope/x.jsonc'
     *
     * which spells an errno and a syscall at somebody who mistyped a path. And
     * it can only BE a mistyped path: `findConfig` returns a file it has
     * already seen, so a config that is not there was named by hand on the
     * command line. The message may as well say which flag to look at. */
    if (e.code === 'ENOENT') throw new Error(`${file}: no such file — check the --config path`);
    if (e.code === 'EISDIR') throw new Error(`${file}: is a directory, not a config file — check the --config path`);
    throw new Error(`${file}: cannot be read - ${e.message}`);
  }
  const cfg = resolveExtends(file, parseConfig(file, text), _seen);
  /* the abap2UI5 manifest is READ, from wherever the config says - resolved
   * against the file that names it here, so a base's path stays its own and
   * a caller of loadConfig( ) gets a path it can open */
  if (cfg.abap2ui5Manifest && !path.isAbsolute(cfg.abap2ui5Manifest)) cfg.abap2ui5Manifest = path.resolve(path.dirname(file), cfg.abap2ui5Manifest);
  return cfg;
}

function validate(file, raw) {
  if (typeof raw !== 'object' || raw === null || Array.isArray(raw)) {
    throw new Error(`${file}: the config must be a JSON object`);
  }
  for (const k of Object.keys(raw)) {
    if (!KNOWN.has(k)) throw new Error(`${file}: unknown key '${k}' (known: ${[...KNOWN].join(', ')})`);
  }
  const cfg = {};
  if (raw.paths !== undefined) {
    if (!Array.isArray(raw.paths) || raw.paths.some((p) => typeof p !== 'string')) {
      throw new Error(`${file}: 'paths' must be an array of strings`);
    }
    cfg.paths = raw.paths;
  }
  if (raw.ignore !== undefined) {
    if (!Array.isArray(raw.ignore) || raw.ignore.some((p) => typeof p !== 'string')) {
      throw new Error(`${file}: 'ignore' must be an array of file regex patterns`);
    }
    // the same courtesy `rules[id].exclude` gets: a pattern that cannot
    // compile is a suppression that silently suppresses nothing
    for (const p of raw.ignore) {
      try { new RegExp(p); } catch (e) { throw new Error(`${file}: ignore pattern '${p}' is not a valid regex - ${e.message}`); }
    }
    cfg.ignore = raw.ignore;
  }
  const ui5 = raw.ui5 ?? raw.minUi5;
  if (ui5 !== undefined) {
    const key = raw.ui5 !== undefined ? 'ui5' : 'minUi5';
    /* A STRING, quoted: JSON reads `1.120` as the number 1.12, which is a
     * different release - the floor silently moved eight minors down. */
    if (typeof ui5 !== 'string') {
      throw new Error(`${file}: '${key}' must be a version string like "1.71" - quoted: the number ${JSON.stringify(ui5)} cannot say 1.120 (JSON reads it as 1.12)`);
    }
    if (!/^\d+\.\d+(\.\d+)?$/.test(ui5)) throw new Error(`${file}: '${key}' must be a version like "1.71"`);
    cfg.minUi5 = String(ui5);
  }
  if (raw.deprecatedAt !== undefined) {
    // quoted for the same reason as `ui5`: 1.120 unquoted is the number 1.12
    if (typeof raw.deprecatedAt !== 'string' || !/^\d+\.\d+(\.\d+)?$/.test(raw.deprecatedAt)) {
      throw new Error(`${file}: 'deprecatedAt' must be a quoted version string like "1.136"`);
    }
    cfg.deprecatedAt = raw.deprecatedAt;
  }
  if (raw.abap2ui5 !== undefined) {
    if (typeof raw.abap2ui5 !== 'string' || !/^\d+\.\d+\.\d+$/.test(raw.abap2ui5)) {
      throw new Error(`${file}: 'abap2ui5' must be a quoted release like "1.140.0" - the version constant of z2ui5_if_app on that system`);
    }
    cfg.abap2ui5 = raw.abap2ui5;
  }
  if (raw.abap2ui5Manifest !== undefined) {
    if (typeof raw.abap2ui5Manifest !== 'string' || !raw.abap2ui5Manifest) {
      throw new Error(`${file}: 'abap2ui5Manifest' must be the path of an abap2UI5 manifest file (relative to this config), like ".github/shared/linter-manifest.json"`);
    }
    cfg.abap2ui5Manifest = raw.abap2ui5Manifest;
  }
  if (raw.distribution !== undefined) {
    const d = String(raw.distribution).toLowerCase();
    if (!['sapui5', 'openui5'].includes(d)) throw new Error(`${file}: 'distribution' must be "sapui5" or "openui5"`);
    cfg.distribution = d;
  }
  if (raw.allow !== undefined) {
    if (!Array.isArray(raw.allow) || raw.allow.some((p) => typeof p !== 'string')) {
      throw new Error(`${file}: 'allow' must be an array of control[.member] strings`);
    }
    cfg.allow = raw.allow;
  }
  if (raw.render !== undefined) {
    /* `render` grew an object form: { "pages": N } both asks for the gate and
     * sizes its page pool. Normalized here so every consumer keeps reading a
     * boolean `render` - the pool size travels as its own key. */
    if (typeof raw.render === 'boolean') {
      cfg.render = raw.render;
    } else if (typeof raw.render === 'object' && raw.render !== null && !Array.isArray(raw.render)) {
      for (const k of Object.keys(raw.render)) {
        if (k !== 'pages') throw new Error(`${file}: render has unknown key '${k}' (known: pages)`);
      }
      if (!Number.isInteger(raw.render.pages) || raw.render.pages < 1) {
        throw new Error(`${file}: render 'pages' must be a positive integer (got '${raw.render.pages}')`);
      }
      cfg.render = true;
      cfg.renderPages = raw.render.pages;
    } else {
      throw new Error(`${file}: 'render' must be true, false, or { "pages": <n> }`);
    }
  }
  if (raw.properties !== undefined) {
    if (typeof raw.properties !== 'boolean') throw new Error(`${file}: 'properties' must be true or false`);
    cfg.properties = raw.properties;
  }
  if (raw.cache !== undefined) {
    if (typeof raw.cache !== 'boolean') throw new Error(`${file}: 'cache' must be true or false`);
    cfg.cache = raw.cache;
  }
  if (raw.allClasses !== undefined) {
    if (typeof raw.allClasses !== 'boolean') throw new Error(`${file}: 'allClasses' must be true or false`);
    cfg.allClasses = raw.allClasses;
  }
  if (raw.failOn !== undefined) {
    const level = String(raw.failOn).toLowerCase();
    if (![...SEVERITIES, 'never'].includes(level)) {
      throw new Error(`${file}: 'failOn' must be ${SEVERITIES.join(', ')} or never`);
    }
    cfg.failOn = level;
  }
  if (raw.maxWarnings !== undefined) {
    if (!Number.isInteger(raw.maxWarnings) || raw.maxWarnings < 0) {
      throw new Error(`${file}: 'maxWarnings' must be a non-negative integer`);
    }
    cfg.maxWarnings = raw.maxWarnings;
  }
  if (raw.failOnUnresolved !== undefined) {
    if (typeof raw.failOnUnresolved !== 'boolean') throw new Error(`${file}: 'failOnUnresolved' must be true or false`);
    cfg.failOnUnresolved = raw.failOnUnresolved;
  }
  if (raw.extends !== undefined) {
    if (typeof raw.extends !== 'string' || !raw.extends) {
      throw new Error(`${file}: 'extends' must be a path to another config file (relative to this one) or a preset (abap2ui5:recommended, abap2ui5:strict, abap2ui5:adopt, abap2ui5:with-abaplint)`);
    }
    cfg.extends = raw.extends;
  }
  if (raw.rules !== undefined) cfg.rules = loadRules(file, raw.rules);
  if (raw.baseline !== undefined) {
    if (typeof raw.baseline !== 'string' || !raw.baseline) {
      throw new Error(`${file}: 'baseline' must be a file path (relative to this config)`);
    }
    ownTree(file, 'baseline', raw.baseline, '--baseline');
    cfg.baseline = raw.baseline;
  }
  if (raw.badge !== undefined) cfg.badge = loadBadge(file, raw.badge);
  return cfg;
}

/** config under explicit CLI choices: only fills options the CLI did not set. */
export function applyConfig(opt, seen, cfg) {
  for (const [k, v] of Object.entries(cfg)) {
    if (k === 'paths') continue; // handled by the caller (positional args win)
    /* a PATH, where the option of that name is the parsed manifest
     * (lib/closed-sets.mjs): it goes under its own key, and whoever can read
     * a file reads it (the CLI does, in resolveRun). A string in
     * `abap2ui5Manifest` would fail every check. */
    if (k === 'abap2ui5Manifest') {
      if (!seen.has(k)) opt.abap2ui5ManifestFile = v;
      continue;
    }
    if (k === 'allow') {
      // allow lists merge - a config allowance and a CLI allowance are both meant
      opt.allow = [...new Set([...(cfg.allow || []), ...opt.allow])];
      continue;
    }
    if (!seen.has(k)) opt[k] = v;
  }
  return opt;
}
