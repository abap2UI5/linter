/*
 * render — headless render gate: load a view with a real XMLView.create in
 * Chromium against the OpenUI5 runtime served locally from the @openui5/*
 * npm source packages. No network needed at run time.
 *
 * Extracted from abap2UI5/samples-controls scripts/render-smoke.mjs. What it
 * catches: invalid XML, unknown controls/aggregations/properties, strict
 * property-type violations, broken expression-binding syntax, renderer
 * crashes — with UI5 'future' mode active around view creation so silent
 * "unknown setting" warnings become reported errors. What it cannot catch:
 * event round-trips, visual/UX fidelity.
 *
 * The harness provides what the abap2UI5 runtime provides on every view slot:
 * a stub controller with the eB/eF event entry points, the device> model, an
 * empty message> model, the z2ui5/model/formatter module (mirror of the
 * framework's curated formatter contract) and metadata-only mirrors of the
 * bundled custom controls used declaratively in views.
 */
import fs from 'fs';
import http from 'http';
import os from 'os';
import path from 'path';
import { createRequire } from 'module';
import { pathToFileURL } from 'url';
import { ccMirrorScript } from './cc-controls.mjs';
import { privateCacheDir } from './private-dir.mjs';

const require = createRequire(import.meta.url);

/*
 * The runtime package that carries everything below. It is an OPTIONAL PEER
 * dependency, not an optionalDependency: npm installs optional dependencies
 * by DEFAULT, so shipping the ~118 MB of @openui5 that way turned the
 * advertised `npx @abap2ui5/linter src` into a ~123 MB download before it
 * linted anything - and `--omit=optional`, the documented way out, is not a
 * flag npx accepts. An optional peer is the one kind npm does not install on
 * its own.
 */
export const RENDER_RUNTIME = '@abap2ui5/linter-render';

/*
 * The name the runtime was published under up to 0.7.0. A project that
 * installed it then keeps a working render gate after upgrading the linter:
 * it is still looked up, after the current name, and still declared as an
 * optional peer - with its range frozen at the lines that exist, because
 * nothing is published under it any more.
 */
export const LEGACY_RENDER_RUNTIME = '@abap2ui5/render-runtime';

/*
 * Resolution goes THROUGH the runtime package when it is installed, rather
 * than trusting npm to hoist @openui5 next to this one. A flat npm tree does
 * hoist them, which is why the bare lookup below still works as a fallback;
 * pnpm and other nested layouts do not, and there the render gate would call
 * a complete install missing.
 *
 * The runtime is looked for in two places, in this order: next to the linter
 * (a devDependency pair, the documented install), then in the PROJECT the run
 * starts in - process.cwd( ). The second is what makes
 * `npx --yes @abap2ui5/linter src` and a globally installed linter work in a
 * repository that has @abap2ui5/linter-render as its own devDependency: the
 * linter then lives in npx's cache or the global prefix, nowhere near the
 * project's node_modules, and a run that looked only beside itself reported
 * "12 of 12 packages missing" for an install that was complete (or, with
 * --render, exited 2). The current name beats the legacy one wherever each
 * is found - the legacy lines pin an older UI5.
 */
function runtimeRequire() {
  const from = [require];
  try {
    from.push(createRequire(path.join(process.cwd(), 'abap2ui5lint-project.js')));
  } catch { /* no usable cwd - only the linter's own tree */ }
  for (const name of [RENDER_RUNTIME, LEGACY_RENDER_RUNTIME]) {
    for (const req of from) {
      try {
        return createRequire(req.resolve(`${name}/package.json`));
      } catch {
        // not installed under this name, or not there - try the next place
      }
    }
  }
  return require;
}

/*
 * Everything the render gate needs beyond the property gate. All of it ships
 * in RENDER_RUNTIME; a property-only consumer (--no-render, or a library user
 * who never calls openRenderer) installs none of it.
 */
export const RENDER_DEPS = Object.freeze([
  'playwright',
  '@openui5/sap.f',
  '@openui5/sap.m',
  '@openui5/sap.tnt',
  '@openui5/sap.ui.codeeditor',
  '@openui5/sap.ui.core',
  '@openui5/sap.ui.integration',
  '@openui5/sap.ui.layout',
  '@openui5/sap.ui.table',
  '@openui5/sap.ui.unified',
  '@openui5/sap.uxap',
  '@openui5/themelib_sap_horizon',
]);

/*
 * What only the PICTURE needs, on top of the gate's runtime: the theme
 * compiler. It ships in the same runtime package (so one install still gets
 * everything) but is deliberately NOT part of RENDER_DEPS - the gate decides
 * whether a view survives creation, which no stylesheet takes part in, and a
 * missing compiler must never be a reason for the gate to refuse to run.
 */
export const SCREENSHOT_DEPS = Object.freeze(['less-openui5']);

/** The render deps this install is missing ([] = render gate available).
 *  `resolve` is injectable so the not-installed path stays testable on a
 *  machine that has everything. */
export function missingRenderDeps(resolve = runtimeRequire().resolve) {
  const missing = [];
  for (const dep of RENDER_DEPS) {
    try {
      // the @openui5 source packages have no main, so resolve the package
      // manifest first; fall back to the bare id for packages whose exports
      // map hides ./package.json
      resolve(`${dep}/package.json`);
    } catch {
      try {
        resolve(dep);
      } catch {
        missing.push(dep);
      }
    }
  }
  return missing;
}

/** The actionable refusal openRenderer throws — names what is missing and
 *  both ways out (install the optional deps, or skip the render gate). */
export function renderDepsError(missing) {
  const e = new Error(
    'the render gate needs the UI5 runtime, and this install is missing: '
    + `${missing.join(', ')}. They ship in ${RENDER_RUNTIME}, an optional peer `
    + `of @abap2ui5/linter that npm does not install on its own — add it: `
    + `npm install -D ${RENDER_RUNTIME} && npx playwright install chromium. `
    + 'Property-gate-only runs need none of this: pass --no-render (CLI/Action) '
    + 'or render: false (library).',
  );
  e.code = 'ERR_RENDER_DEPS_MISSING';
  return e;
}

/*
 * The refusal above is right for a run that ASKED for the render gate, and
 * wrong for one that merely did not switch it off. The gate is on by default
 * and its runtime is deliberately not installed by default, so the advertised
 * `npx @abap2ui5/linter src` - "no install, one run" - refused to lint
 * anything at all on a fresh install: exit 2, not one finding, for the first
 * command the README gives a new user.
 *
 * So a DEFAULT-on render gate without its runtime falls back to the property
 * gate and says so on stderr. An ASKED-for one - `--render`, or `render: true`
 * in abap2ui5lint.jsonc - still gets the hard refusal: quietly not running a
 * gate that someone configured is how a green CI stops meaning anything, and
 * naming the gate in the config is the way to promise it ran.
 *
 * The decision needs no I/O, so it is testable without uninstalling anything.
 */
export function renderFallback({ render, asked, missing }) {
  if (!render || asked || !missing.length) return null;
  return `the render gate is OFF for this run - its UI5 runtime is not installed `
    + `(${missing.length} of ${RENDER_DEPS.length} packages missing, e.g. ${missing.slice(0, 2).join(', ')}). `
    + `Every property-gate rule ran in full. To run the render gate too: `
    + `npm install -D ${RENDER_RUNTIME} && npx playwright install chromium. `
    + `To say you meant property-only and silence this: --no-render, or "render": false `
    + `in abap2ui5lint.jsonc. To make a missing runtime an ERROR instead: --render.`;
}

// UI5 log messages that are environment noise, not view defects
const BENIGN = [
  /library-preload/i,
  /messagebundle/i,
  /themes?\/|library(\.css|-parameters)/i,
  /theming\.Parameters/i,
  /failed to load JavaScript resource/i,
  /Core\.applyTheme|sap\.ui\.getCore/i,
  /clone operation.*template|templateShareable/i,
  /* the browser's own network error (`fetch` rejecting): a host the machine
   * running the gate cannot reach - a Card's manifest on sdk.openui5.org from
   * a sandbox or an offline runner. Whether a remote URL answers is not a
   * property of the view, and the failure arrives whenever the network says
   * so: after the document's window it was charged to whichever document the
   * page rendered next (samples-controls apps 118 and 168, reported on 180-185) */
  /^LOG: (?:TypeError: )?Failed to fetch\.?$/,
];

/*
 * ---------------------------------------------------------------------------
 * Theme CSS
 * ---------------------------------------------------------------------------
 *
 * The @openui5 SOURCE packages carry themes as `.less`, never as the
 * `library.css` a browser asks for - compiling them is a build step of the
 * UI5 toolchain, and the distribution that ships the result is not what an
 * npm install of the sources gives you.
 *
 * For the GATE that is a non-issue and stays one: it asks whether a view
 * survives creation, which is decided long before a stylesheet arrives, and
 * every request for one 404s today (the BENIGN list above waives exactly
 * those). A PICTURE is the other case entirely - unstyled UI5 is a stack of
 * browser-default form controls, a likeness of nothing.
 *
 * So a screenshot session compiles the LESS the way the UI5 build does, with
 * `less-openui5`, on demand and cached on disk: only the libraries a view
 * actually loads are ever built, the first `sap.m` build costs a few seconds,
 * and every run afterwards reads the cache. The cache key carries the runtime
 * version and the theme, so an upgraded runtime does not serve last version's
 * stylesheet.
 *
 * `less-openui5` is a dependency of the render runtime like playwright is.
 * Without it a screenshot still comes out - unstyled, with one note saying
 * why - because a structural picture beats no picture, and refusing here
 * would make the preview depend on a package the gate never needed.
 */
/* The compiled-theme cache, per user and private.
 *
 * `/tmp/abap2ui5-theme-css` was one path shared by every account on the
 * machine. The first one to create it owns it, every other one then READS
 * whatever is in it, and anything that can write there decides what a
 * rendered preview looks like - on a shared build machine that is somebody
 * else's CSS in your screenshot. The uid in the name and 0700 below make the
 * cache the running user's own, and the sticky bit on /tmp keeps another
 * account from replacing a directory that already exists.
 *
 * The cost is one theme recompile the first time a version of the linter
 * runs under a new name; the cache is a speed cache and rebuilds itself. */
const cacheOwner = () => {
  try {
    const { uid, username } = os.userInfo();
    return uid >= 0 ? String(uid) : username;
  } catch { return 'shared'; }
};
const THEME_CACHE = path.join(os.tmpdir(), `abap2ui5-theme-css-${cacheOwner()}`);

/* ...but a name in the shared tmpdir can be taken before the first run:
 * `privateCacheDir( )` (lib/private-dir.mjs) checks the directory after it is
 * made, before anything is read from it or written to it, and the cache is
 * skipped for the run - said once on stderr - unless it is this user's own. */
let themeCacheOk;
const themeCacheUsable = () => (themeCacheOk ??= privateCacheDir(THEME_CACHE));

/** The resource path of a library theme's stylesheet: `sap/m` + `sap_horizon`
 *  -> the request the bootstrap makes for it. */
const LIBRARY_CSS_RE = /^(.+)\/themes\/([^/]+)\/library(?:-RTL)?\.css$/;
const LIBRARY_PARAMS_RE = /^(.+)\/themes\/([^/]+)\/library-parameters\.json$/;

/** The runtime's version, so a cache entry belongs to one runtime only. */
const runtimeVersion = () => renderRuntimeUi5Version() ?? 'unknown';

/**
 * Compile (or read back) one library's theme. Returns `{ css, parameters }`,
 * or null when `less-openui5` is not installed or the theme does not exist
 * for this library - both of which leave the request to 404 exactly as it
 * does today.
 */
async function themeArtefacts(libPath, theme, roots) {
  const source = `${libPath}/themes/${theme}/library.source.less`;
  if (!roots.some((r) => fs.existsSync(path.join(r, source)))) return null;
  const dir = path.join(THEME_CACHE, `${runtimeVersion()}-${theme}`);
  const stem = path.join(dir, libPath.replace(/\//g, '.'));
  const cached = themeCacheUsable();
  if (cached) {
    try {
      return {
        css: fs.readFileSync(`${stem}.css`),
        parameters: fs.readFileSync(`${stem}.json`, 'utf8'),
      };
    } catch { /* not built yet */ }
  }
  let Builder;
  try {
    ({ Builder } = await import(pathToFileURL(runtimeRequire().resolve(SCREENSHOT_DEPS[0])).href));
  } catch {
    return null;
  }
  const built = await new Builder().build({
    lessInputPath: source,
    rootPaths: roots,
    library: { name: libPath.replace(/\//g, '.') },
  });
  const out = {
    css: Buffer.from(built.css, 'utf8'),
    parameters: JSON.stringify(built.variables ?? {}),
  };
  if (!cached) return out;
  try {
    fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
    fs.writeFileSync(`${stem}.css`, out.css);
    fs.writeFileSync(`${stem}.json`, out.parameters);
  } catch { /* a read-only tmp costs speed, not correctness */ }
  return out;
}

/*
 * The source roots the resource server serves: every @openui5 package of
 * RENDER_DEPS, each resolved ON ITS OWN through the runtime, plus whatever
 * other @openui5 package sits beside them.
 *
 * It used to be only the second half - the folder sap.ui.core was found in,
 * read as "the" @openui5 folder. In a flat npm tree that is the same thing.
 * Under pnpm it is not: every package lives in a store directory of its own
 * (`.pnpm/@openui5+sap.m@1.152.0/node_modules/@openui5/sap.m`), so the folder
 * next to sap.ui.core holds sap.ui.core and nothing else. The server then had
 * no sap.m to serve, the bootstrap waited for a library that never came, and
 * the render gate hung - forever, since nothing bounded the wait (see the
 * timeouts in openRenderer).
 *
 * `req` is injectable so a pnpm-shaped tree is testable on a machine with a
 * flat one.
 */
export function libRoots(req = runtimeRequire()) {
  const roots = [];
  const add = (dir) => {
    const src = path.join(dir, 'src');
    if (!roots.includes(src) && fs.existsSync(src)) roots.push(src);
  };
  const bases = new Set();
  for (const dep of RENDER_DEPS.filter((d) => d.startsWith('@openui5/'))) {
    try {
      const dir = path.dirname(req.resolve(`${dep}/package.json`));
      add(dir);
      bases.add(path.dirname(dir));
    } catch {
      /* not installed - missingRenderDeps names it */
    }
  }
  // anything else a flat tree hoisted beside them (a library RENDER_DEPS
  // does not list yet is still served where it is there to serve)
  for (const base of bases) {
    let entries = [];
    try { entries = fs.readdirSync(base); } catch { /* unreadable - skip */ }
    for (const p of entries) add(path.join(base, p));
  }
  return roots;
}

/** The OpenUI5 release the render runtime serves (sap.ui.core's version), or
 *  null when there is no runtime to ask. */
export function renderRuntimeUi5Version(req = runtimeRequire()) {
  try {
    return JSON.parse(fs.readFileSync(req.resolve('@openui5/sap.ui.core/package.json'), 'utf8')).version || null;
  } catch {
    return null;
  }
}

/*
 * The runtime and the metadata snapshot are two releases of UI5, and the
 * gates only agree while they are the same one. The property gate knows
 * every member up to the snapshot; the render gate knows every member up to
 * the runtime. A runtime OLDER than the snapshot - @abap2ui5/render-runtime
 * 0.1 to 0.6 pinned 1.151 against today's 1.152 - fails view creation on a
 * member the property gate calls fine, as "unknown setting", and a reader
 * takes that for a defect in the view. Returns the sentence to say, or null
 * when the two agree (on major.minor - a patch release adds no API) or
 * either is unknown.
 */
export function runtimeSnapshotMismatch(snapshot, runtime = renderRuntimeUi5Version()) {
  const minor = (v) => /^(\d+\.\d+)/.exec(String(v ?? ''))?.[1] ?? null;
  if (!minor(snapshot) || !minor(runtime) || minor(snapshot) === minor(runtime)) return null;
  return `the render gate serves OpenUI5 ${runtime}, but this linter's metadata snapshot is ${snapshot} - `
    + 'a control or member the two releases disagree on fails the render gate as an "unknown setting" '
    + 'the property gate does not report (or the other way round), and that render error is the version gap, '
    + `not your view. Install the runtime released with this linter: npm install -D ${RENDER_RUNTIME}@latest `
    + `(and remove ${LEGACY_RENDER_RUNTIME} if it is still installed).`;
}

const MIME = {
  '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.xml': 'application/xml', '.properties': 'text/plain', '.html': 'text/html',
  '.png': 'image/png', '.gif': 'image/gif', '.svg': 'image/svg+xml', '.ttf': 'font/ttf',
  '.woff': 'font/woff', '.woff2': 'font/woff2',
};

/*
 * The theme the harness boots with. `sap_hcb` for the gate: it is the one
 * theme every supported release ships, and the gate photographs nothing - it
 * only needs the CSS to exist. A screenshot session asks for a real one
 * (see openRenderer's `theme`), which is why this is a parameter at all.
 */
export const GATE_THEME = 'sap_hcb';

/** Themes are file-system paths inside the resource server and go into an
 *  HTML attribute - so a name is a plain identifier or it is not a name. */
const THEME_RE = /^[a-z][a-z0-9_]*$/i;

const HARNESS = (theme = GATE_THEME, ccControls = undefined) => `<!DOCTYPE html>
<html><head><meta charset="utf-8"><title>view-check</title>
<style>
  /* A sap.m.Page positions its content ABSOLUTELY between header and footer,
   * so in a container of no height it renders its header and nothing else -
   * the view is there, correct, and invisible. Costs the gate nothing and is
   * the difference between a picture and an empty one. */
  html, body, #content { height: 100%; margin: 0; padding: 0; }
</style>
<script>
  window.uiErrors = [];
  window.addEventListener('error', function (e) { window.uiErrors.push('PAGEERROR: ' + e.message); });
  /* The requests the page has in flight - fetch and XMLHttpRequest, counted
   * before UI5 loads so every one of its own is seen. A document is not done
   * when its view is destroyed: a control that fetched something (a Card's
   * manifest) reports what came back whenever it comes back, and the page
   * renders the NEXT document meanwhile. _settle( ) below waits for the
   * count to drop, so that report lands in the window of the document that
   * caused it. The fetch reaction is registered before the caller's, so the
   * count drops first and the caller's handlers run before the next turn. */
  window._inflight = 0;
  (function () {
    var nativeFetch = window.fetch;
    if (nativeFetch) {
      window.fetch = function () {
        var p = nativeFetch.apply(this, arguments);
        window._inflight++;
        var done = function () { window._inflight--; };
        p.then(done, done);
        return p;
      };
    }
    var send = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.send = function () {
      var open = true;
      var done = function () { if (open) { open = false; window._inflight--; } };
      window._inflight++;
      this.addEventListener('loadend', done);
      try { return send.apply(this, arguments); } catch (e) { done(); throw e; }
    };
  })();
  /* Turns of the event loop while requests are in flight, up to ms, and one
   * more once none is - for what a handler of the last one queued. Returns
   * what is still in flight. */
  window._settle = async function (ms) {
    var until = Date.now() + ms;
    var turn = function (delay) { return new Promise(function (r) { setTimeout(r, delay); }); };
    while (window._inflight > 0 && Date.now() < until) await turn(10);
    await turn(0);
    return Math.max(0, window._inflight);
  };
  // Mirror of the abap2UI5 curated formatter module (model/formatter.js) - a
  // fixed public contract, provided like the device model. Registered as the
  // named module z2ui5/model/formatter in boot() (for core:require) and
  // published as the z2ui5.Formatter global. The export surface mirrors
  // lib/formatters.mjs (a test keeps the two in step); the demo-kit pack
  // (round2DP, stockStatus*, dimensions, deliveryStatusState) was REMOVED
  // upstream, so mirroring it here would render views green that break live.
  window.z2ui5 = window.z2ui5 || {};
  (function () {
    function parseYmd(d) {
      return [Number(d.slice(0, 4)), Number(d.slice(4, 6)) - 1, Number(d.slice(6, 8))];
    }
    // the initial DATS value "00000000" (or any non-8-digit input) carries no
    // date - upstream yields null there, and an Invalid Date must never leak
    // (it is truthy and blows up much later inside a calendar control)
    function isNoAbapDate(d) {
      var s = String(d);
      if (!/^[0-9]{8}$/.test(s)) return true;
      return Number(s.slice(0, 4)) === 0 || Number(s.slice(4, 6)) === 0 || Number(s.slice(6, 8)) === 0;
    }
    window.z2ui5.Formatter = {
      DateCreateObject: function (s) {
        if (!s) return null;
        return new Date(s);
      },
      DateAbapDateToDateObject: function (d) {
        if (isNoAbapDate(d)) return null;
        var p = parseYmd(d); return new Date(p[0], p[1], p[2]);
      },
      DateAbapDateTimeToDateObject: function (d, t) {
        t = t || '000000';
        if (isNoAbapDate(d)) return null;
        var p = parseYmd(d);
        return new Date(p[0], p[1], p[2], Number(t.slice(0, 2)), Number(t.slice(2, 4)), Number(t.slice(4, 6)));
      },
      expandInlineIcons: function (text) {
        if (!text) return '';
        var IconPool = sap.ui.require('sap/ui/core/IconPool');
        var re = new RegExp('%%icon:(sap-icon://[^%]+)%%', 'g');
        return String(text).replace(re, function (m, uri) {
          var info = IconPool && IconPool.getIconInfo(uri);
          if (!info) return '';
          return '<span class="sapMMsgStripInlineIcon" style="font-family:' + info.fontFamily + '">' + info.content + '</span>';
        });
      },
    };
    // Mirror of the abap2UI5 clipboard module (model/clipboard.js) - the
    // synchronous control callbacks, registered as z2ui5/model/clipboard in
    // boot(). A view creates only when the function-typed property it names
    // (CopyProvider.extractData="Clipboard.extractData") resolves, so the
    // harness needs the module; the export surface mirrors
    // lib/formatters.mjs CLIPBOARD_CALLBACKS (a test keeps the two in step).
    window.z2ui5.Clipboard = {
      extractData: function (oContextOrRow, oColumn, bIncludeHtmlMimeType) {
        var sBindings = oColumn && oColumn.data ? oColumn.data('bindings') : null;
        if (!sBindings) return undefined;
        var oCtx = oContextOrRow && oContextOrRow.getProperty ? oContextOrRow
          : (oContextOrRow && oContextOrRow.getBindingContext ? oContextOrRow.getBindingContext() : null);
        var aData = String(sBindings).split(',').map(function (s) { return s.trim(); }).filter(Boolean)
          .map(function (s) { var v = oCtx ? oCtx.getProperty(s) : undefined; return v === undefined || v === null ? '' : v; });
        if (!bIncludeHtmlMimeType) return aData;
        // no backslash in here: this is a template literal, which eats it
        var re = new RegExp('[{]([0-9]+)[}]', 'g');
        return { text: aData, html: (oColumn.data('template') || '{0}').replace(re, function (m, i) { return String(aData[Number(i)]); }) };
      },
    };
  })();
</script>
<script id="sap-ui-bootstrap" src="/resources/sap-ui-core.js"
  data-sap-ui-libs="sap.m,sap.ui.layout,sap.f,sap.ui.table,sap.uxap,sap.tnt"
  data-sap-ui-theme="${theme}"
  data-sap-ui-async="true"
  data-sap-ui-compatversion="edge"></script>
<script>
  window.uiReady = new Promise(function (resolve) {
    function boot() {
      sap.ui.define('z2ui5/model/formatter', [], function () { return window.z2ui5.Formatter; });
      sap.ui.define('z2ui5/model/clipboard', [], function () { return window.z2ui5.Clipboard; });
      // Metadata-only mirrors of the bundled abap2UI5 custom controls used
      // declaratively in views - the harness only validates view creation.
      // Generated from lib/cc-controls.mjs, which check-upstream compares
      // against app/webapp/cc/*.js so the mirror cannot rot unnoticed.
${ccMirrorScript(undefined, ccControls)}
      // Animations make a picture a matter of timing: a Dialog photographed
      // 400ms in is caught mid-fade, half transparent and slightly too small.
      // The gate never cared either way, so switching them off costs it
      // nothing and makes every screenshot deterministic.
      sap.ui.require(['sap/ui/core/ControlBehavior'], function (ControlBehavior) {
        if (ControlBehavior && ControlBehavior.setAnimationMode) ControlBehavior.setAnimationMode('none');
      }, function () { /* older runtime without the module - animations stay on */ });
      sap.ui.require(['sap/ui/core/Core', 'sap/base/Log'], function (Core, Log) {
        Log.addLogListener({ onLogEntry: function (e) {
          if (e.level <= Log.Level.ERROR) window.uiErrors.push('LOG: ' + e.message);
        } });
        Core.ready(resolve);
      });
    }
    if (window.sap && sap.ui) boot(); else window.addEventListener('load', boot);
  });
  // Everything on the page that showDoc put there, so clearDoc can take it
  // off again: a screenshot page is REUSED, and a leftover view would end up
  // in the next photograph.
  window._shown = [];
  /*
   * The document creation the gate and the preview share. "keep" is the whole
   * difference: the gate destroys what it created (it only wants the errors),
   * the preview leaves it standing to be photographed. A fragment whose root
   * can open itself - a Dialog, a Popover - is OPENED rather than placed,
   * because that is the only state in which it renders at all.
   */
  window._createDoc = async function (input, keep) {
    await window.uiReady;
    var from = window.uiErrors.length;
    var errs = [];
    try {
      var mods = await new Promise(function (res, rej) {
        sap.ui.require(['sap/ui/core/mvc/XMLView', 'sap/ui/core/Fragment',
          'sap/ui/model/json/JSONModel', 'sap/ui/Device',
          'sap/ui/core/mvc/Controller', 'sap/base/future'], function () { res(arguments); }, rej);
      });
      var XMLView = mods[0], Fragment = mods[1], JSONModel = mods[2], Device = mods[3];
      var Controller = mods[4], future = mods[5];
      // stub controller with the abap2UI5 event entry points, so declarative
      // handlers resolve and UI5 'future' mode can be active around creation
      window._smokeCtl = window._smokeCtl ||
        Controller.extend('z2ui5.smoke.StubController', {
          eB: function () {}, eF: function () {},
          // eBP is the veto form of eB (s_ctrl-check_prevent_default /
          // prevent_default_expr); it must resolve or the whole handler
          // expression fails to parse at view creation
          eBP: function () {},
        });
      var model = new JSONModel(input.model);
      var device = new JSONModel(Device); device.setDefaultBindingMode('OneWay');
      // the framework publishes the current media range onto the model
      // (Device.media has no bindable property), so {device>/media/range}
      // must exist here too or a live breakpoint binding renders empty
      try {
        Device.media.initRangeSet('Std');
        var r = Device.media.getCurrentRange('Std');
        device.setProperty('/media/range', r ? r.name : '');
      } catch (e) { device.setProperty('/media/range', ''); }
      var prevFuture = future.active;
      future.active = true;
      try {
        if (input.kind === 'fragment') {
          var res = await Fragment.load({ definition: input.xml, controller: new window._smokeCtl() });
          var controls = Array.isArray(res) ? res : [res];
          controls.forEach(function (c) {
            if (c.setModel) {
              c.setModel(model); c.setModel(device, 'device');
              c.setModel(new JSONModel([]), 'message');
            }
            if (!keep) { c.destroy(); return; }
            if (typeof c.open === 'function') c.open(); else if (c.placeAt) c.placeAt('content');
            window._shown.push(c);
          });
        } else {
          var view = await XMLView.create({ definition: input.xml, controller: new window._smokeCtl() });
          view.setModel(model); view.setModel(device, 'device');
          view.setModel(new JSONModel([]), 'message');
          // A view has no height of its own, and a sap.m.Page inside one lays
          // its content out ABSOLUTELY against that height: left at "auto" the
          // page is 0 high, the content section is clipped to nothing, and the
          // picture comes back as a header over an empty area - with the whole
          // view present in the DOM and every check passing. The runtime this
          // stands in for gives the view a full-height container; so does this.
          if (keep && view.setHeight) view.setHeight('100%');
          view.placeAt('content');
          // the gate needs the render to have HAPPENED; the preview needs it
          // to have settled - late-loading fonts and icons, a table's first
          // row batch, the theme's transitions
          await new Promise(function (r) { setTimeout(r, keep ? 400 : 120); });
          if (keep) window._shown.push(view); else view.destroy();
        }
      } finally {
        future.active = prevFuture;
      }
    } catch (e) {
      errs.push('CREATE: ' + (e && e.message ? e.message : String(e)));
    }
    // what the document set going reports into its own window (see _settle);
    // what is still in flight after input.settle ms is left for the caller,
    // which reloads the page rather than let it report into the next one
    window._leftPending = await window._settle(input.settle || 0);
    return errs.concat(window.uiErrors.slice(from));
  };
  window.renderDoc = function (input) { return window._createDoc(input, false); };
  window.showDoc = function (input) { return window._createDoc(input, true); };
  window.clearDoc = function () {
    window._shown.forEach(function (c) {
      try { if (typeof c.close === 'function') c.close(); } catch (e) { /* never opened */ }
      c.destroy();
    });
    window._shown = [];
    // a Dialog leaves its block layer behind when it is destroyed mid-animation
    var content = document.getElementById('content');
    if (content) content.innerHTML = '';
  };
</script>
<!-- the body abap2UI5 itself serves: z2ui5_cl_ui5_http_handler writes
     class="sapUiBody sapUiSizeCompact", and content density is not a detail -
     it decides the height of every row, field and button in the picture -->
</head><body class="sapUiBody sapUiSizeCompact"><div id="content"></div></body></html>`;

function startServer(roots, { css = false, ccControls = undefined } = {}) {
  const server = http.createServer(async (req, res) => {
    const u = new URL(req.url, 'http://x');
    if (u.pathname === '/harness.html') {
      const theme = u.searchParams.get('theme');
      res.writeHead(200, { 'content-type': 'text/html' });
      res.end(HARNESS(theme && THEME_RE.test(theme) ? theme : GATE_THEME, ccControls));
      return;
    }
    /* Compiled on the way out, and only where a caller asked for pictures -
     * the gate serves no stylesheet and pays nothing for this branch. */
    if (css && u.pathname.startsWith('/resources/')) {
      const rel = u.pathname.slice('/resources/'.length);
      const hit = LIBRARY_CSS_RE.exec(rel) ?? LIBRARY_PARAMS_RE.exec(rel);
      if (hit && THEME_RE.test(hit[2])) {
        let built = null;
        try {
          built = await themeArtefacts(hit[1], hit[2], roots);
        } catch { /* a theme that will not compile is a 404, not a crash */ }
        if (built) {
          const json = LIBRARY_PARAMS_RE.test(rel);
          res.writeHead(200, { 'content-type': json ? 'application/json' : 'text/css' });
          res.end(json ? built.parameters : built.css);
          return;
        }
      }
    }
    if (u.pathname.startsWith('/resources/')) {
      const rel = u.pathname.slice('/resources/'.length);
      for (const root of roots) {
        const full = path.join(root, rel);
        if (full.startsWith(root) && fs.existsSync(full) && fs.statSync(full).isFile()) {
          res.writeHead(200, { 'content-type': MIME[path.extname(full)] || 'application/octet-stream' });
          res.end(fs.readFileSync(full));
          return;
        }
      }
    }
    res.writeHead(404);
    res.end();
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

/*
 * A browser that will not start is an ENVIRONMENT problem, the same kind as a
 * missing runtime package, and it gets the same treatment: one sentence that
 * says what to do, under its own code, instead of Playwright's multi-line
 * `browserType.launch: Executable doesn't exist at …` banner and a stack
 * trace. That uncaught error used to end the run with exit 1 - the code that
 * means "your views have findings" - for a machine that had
 * @abap2ui5/linter-render installed and had skipped
 * `npx playwright install chromium`. The CLI maps the code to its tool-error
 * exit (2) where the gate was asked for, and to the property-gate fallback
 * where it was merely left on - exactly what a missing runtime gets.
 */
export function browserLaunchError(cause) {
  const reason = String(cause?.message ?? cause ?? 'unknown error')
    .split('\n').map((l) => l.trim()).find((l) => l && !/^[═╔╚║=]+/.test(l)) ?? 'unknown error';
  const e = new Error(
    `the render gate could not start Chromium (${reason}). The UI5 runtime is installed, `
    + 'the browser playwright drives is not - install it: npx playwright install chromium '
    + '(or point CHROMIUM_BIN at a Chromium/Chrome executable). '
    + 'Property-gate-only runs need no browser: pass --no-render (CLI/Action) or render: false (library).',
  );
  e.code = 'ERR_RENDER_BROWSER_MISSING';
  e.cause = cause;
  return e;
}

async function launchBrowser(launchOpts = {}) {
  /* ABAP2UI5LINT_NO_BROWSER=1: behave as on a machine with no Chromium, also
   * where one is installed. What the static half of the suite runs under
   * (test/static.mjs): a section that reaches for the browser there fails
   * instead of quietly starting one, which is the only way "this test needs
   * no browser" stays a checked statement. Inherited by a spawned CLI. */
  if (process.env.ABAP2UI5LINT_NO_BROWSER === '1') {
    throw browserLaunchError(new Error('ABAP2UI5LINT_NO_BROWSER=1 is set'));
  }
  // resolved through the render runtime, then imported by URL: a bare
  // `import('playwright')` resolves relative to THIS file, which finds a
  // hoisted install but not a pnpm-style one where playwright sits only
  // under @abap2ui5/linter-render
  // importing a FILE bypasses the package's exports map, and Node's named-export
  // detection for CommonJS does not see playwright's re-exports through it - so
  // take the namespace and fall back to the default (the module.exports object)
  const pw = await import(pathToFileURL(runtimeRequire().resolve('playwright')).href);
  const chromium = pw.chromium ?? pw.default?.chromium;
  if (!chromium) throw renderDepsError(['playwright']);
  try {
    return await chromium.launch(launchOpts);
  } catch (e) {
    for (const exe of [process.env.CHROMIUM_BIN, '/opt/pw-browsers/chromium', '/usr/bin/chromium', '/usr/bin/chromium-browser']) {
      if (!exe || !fs.existsSync(exe)) continue;
      try {
        return await chromium.launch({ ...launchOpts, executablePath: exe });
      } catch { /* this one will not start either - try the next */ }
    }
    throw browserLaunchError(e);
  }
}

/* The fallback for a caller that cannot say how a document is loaded: a
 * FragmentDefinition root - under any prefix, the default namespace too,
 * behind an XML declaration, a comment or a BOM - is a fragment, anything
 * else a view. `^<core:FragmentDefinition` read every other spelling of a
 * fragment as a view, which fails as "XMLView's root node must be 'View'". */
const PROLOG_PARTS = [['<?', '?>'], ['<!--', '-->'], ['<!DOCTYPE', '>']];
const sniffKind = (xml) => {
  const text = String(xml);
  /* A scan, not a regex: the repeated alternation of lazy `<\?[\s\S]*?\?>`
   * and `<!--[\s\S]*?-->` it replaces is one CodeQL reports as polynomial
   * on untrusted input (V8 ran it linearly - it is anchored and run once -
   * but the scan needs no such argument). Each part is skipped to its
   * closing marker; an unterminated one ends the prolog, as it did. */
  let at = 0;
  for (;;) {
    if (text.charCodeAt(at) === 0xFEFF || /\s/.test(text.charAt(at))) { at++; continue; }
    const part = PROLOG_PARTS.find(([open]) => text.startsWith(open, at));
    const end = part ? text.indexOf(part[1], at + part[0].length) : -1;
    if (end < 0) break;
    at = end + part[1].length;
  }
  return /^<(?:[\w.-]+:)?FragmentDefinition[\s/>]/.test(text.slice(at)) ? 'fragment' : 'view';
};

/* The text the page parses: a file that opens with a byte order mark loses
 * it, as it does when the runtime loads that file over HTTP (the decoder
 * consumes the BOM; the parser never sees it). Handed to DOMParser inside a
 * string, U+FEFF is a character before the XML declaration: the Chromium
 * 1194 build skipped it, the 1243 build (Chrome 153) CI installs does not and
 * returns a <parsererror> document - the one UI5 reports as "Using native
 * HTML content in XMLViews is deprecated", exactly as for any other
 * character written ahead of `<?xml`. A BOM is an encoding signature, not
 * content. */
const asLoaded = (xml) => String(xml).replace(/^\uFEFF/, '');

/* A promise that settles within `ms`, or rejects with `message` - Playwright's
 * evaluate( ) has no timeout of its own, and a page whose UI5 never boots
 * never answers. The timer is unref'd: it must not keep a finished process
 * alive. */
function within(promise, ms, message) {
  if (!(ms > 0) || ms === Infinity) return promise;
  let timer;
  const deadline = new Promise((_, reject) => {
    timer = setTimeout(() => reject(Object.assign(new Error(message), { code: 'ERR_RENDER_TIMEOUT' })), ms);
    timer.unref?.();
  });
  return Promise.race([promise, deadline]).finally(() => clearTimeout(timer));
}

/* The bounds on the two waits the render gate has. Generous on purpose - four
 * pages booting UI5 at once on a loaded CI runner take seconds, and a real
 * view renders in well under one - because they exist to turn a HANG into an
 * error, not to judge speed. */
export const RENDER_BOOT_TIMEOUT_MS = 90_000;
const duration = (ms) => (ms >= 1000 ? `${Math.round(ms / 1000)} s` : `${ms} ms`);
export const RENDER_TIMEOUT_MS = 60_000;
/* How long a document's requests may stay in flight after it was created
 * and destroyed: what they report until then is the document's own render
 * error; a page still waiting after it is reloaded before the next document,
 * so a late answer can never be charged to a document that did not ask. */
export const RENDER_SETTLE_TIMEOUT_MS = 2_000;

/*
 * Session over multiple render calls: start once, render many docs, close.
 *   const r = await openRenderer();          // { pages: N } for a page pool
 *   const errs = await r.render({ xml, model });   // filtered, [] = clean
 *   await r.close();
 * Throws when the @openui5 packages are not installed.
 *
 * `pages` opens a POOL of harness pages in one browser: render() borrows a
 * free page and concurrent callers run truly in parallel — on a corpus of
 * hundreds of views the render gate's wall clock divides by roughly the pool
 * size. One page (the default) behaves exactly as before; each page carries
 * its own UI5 boot, so a pool only pays off across many documents.
 *
 * `theme` is what the pages boot with. The gate keeps `sap_hcb`; a caller
 * after a PICTURE — `screenshot( )`, the systemless preview — passes the
 * theme the system it is written for actually serves, because that is the
 * whole difference between a rendering and a likeness.
 *
 * `bootTimeout` / `renderTimeout` (ms) bound the two waits: UI5 booting on a
 * page, and one document rendering. Neither had a bound, and a runtime that
 * cannot serve a library it boots with (a pnpm tree, before libRoots resolved
 * every package on its own) hung the gate forever. A boot that does not come
 * up throws ERR_RENDER_RUNTIME_BROKEN, naming what the page logged; a render
 * that does not finish is that document's render error and its page is
 * reloaded for the next one.
 *
 * `handleSIGINT` is Playwright's own option under the same name: by default
 * Ctrl+C is the browser's to answer - Playwright closes it and then EXITS
 * THE PROCESS with 130, whatever else the process meant to do. A caller that
 * owns the process's signal handling and keeps the renderer open across
 * calls (the CLI's --watch loop, which promises exit 0 on Ctrl+C) passes
 * false and closes the renderer itself.
 *
 * `ccControls` are the companion-control mirrors the harness boots with -
 * lib/cc-controls.mjs's unless the run was handed another abap2UI5 manifest
 * (`closedSetsOf( manifest ).ccControls`, lib/closed-sets.mjs): a control or
 * an event only that manifest knows would otherwise fail view CREATION with
 * "unknown setting". Decided at open time, like the pool size.
 */
export async function openRenderer({ pages = 1, theme = GATE_THEME, css = false, handleSIGINT = true, ccControls = undefined,
  bootTimeout = RENDER_BOOT_TIMEOUT_MS, renderTimeout = RENDER_TIMEOUT_MS, settleTimeout = RENDER_SETTLE_TIMEOUT_MS } = {}) {
  const missing = missingRenderDeps();
  if (missing.length) throw renderDepsError(missing);
  const roots = libRoots();
  if (!roots.length) {
    throw new Error('no @openui5/* source packages found — install the package dependencies (npm ci) to enable the render gate');
  }
  const server = await startServer(roots, { css, ccControls });
  const stopServer = () => {
    server.closeAllConnections?.();
    server.close();
  };
  const url = `http://127.0.0.1:${server.address().port}/harness.html`;
  const pageUrl = theme === GATE_THEME ? url : `${url}?theme=${encodeURIComponent(theme)}`;
  /* Load the harness and wait for UI5 to be READY - bounded. A library the
   * server cannot serve leaves Core.ready( ) unresolved for good, and every
   * render after it waited on that promise: the gate hung with no output.
   * What the page logged on the way is the most useful thing to say. */
  const boot = async (page) => {
    try {
      await within(page.goto(pageUrl).then(() => page.evaluate(() => window.uiReady.then(() => true))),
        bootTimeout, `the UI5 runtime did not boot within ${duration(bootTimeout)}`);
    } catch (e) {
      const logged = await within(page.evaluate(() => (window.uiErrors || []).slice(0, 3)), 2000, '').catch(() => []);
      const err = new Error(`the render gate's UI5 runtime did not start: ${e.message}`
        + `${logged.length ? ` (the page said: ${logged.join(' | ')})` : ''} - served from ${roots.length} source root(s). `
        + `Reinstall ${RENDER_RUNTIME}, or skip the render gate with --no-render.`);
      err.code = 'ERR_RENDER_RUNTIME_BROKEN';
      throw err;
    }
    return page;
  };
  let browser;
  try {
    browser = await launchBrowser({ handleSIGINT });
  } catch (e) {
    // the server was already listening - closed here, or it keeps the
    // process alive after the error has been reported
    stopServer();
    throw e;
  }
  let pool;
  try {
    pool = await Promise.all(Array.from({ length: Math.max(1, pages) }, async () => boot(await browser.newPage())));
  } catch (e) {
    await browser.close().catch(() => {});
    stopServer();
    throw e;
  }
  const idle = [...pool];
  const waiters = [];
  const acquire = () => (idle.length
    ? Promise.resolve(idle.pop())
    : new Promise((resolve) => waiters.push(resolve)));
  const release = (page) => {
    const next = waiters.shift();
    if (next) next(page); else idle.push(page);
  };
  return {
    /* `kind` says how the document is loaded: 'view' through XMLView.create,
     * 'fragment' through Fragment.load. The CALLER knows it - the consuming
     * call decides (view_display and the nested variants are views,
     * popup_display / popover_display are fragments) - and reconstruct
     * already works that out for display-root-mismatch. Sniffing the root tag
     * is only the fallback for a caller that has no consumer to hand, and it
     * is wrong for the case the rule itself calls legitimate: a fragment whose
     * root is a bare control rather than core:FragmentDefinition. Loaded as a
     * view, that document fails with "XMLView's root node must be 'View'" -
     * a render error reported against correct code. */
    async render({ xml, model = {}, kind = sniffKind(xml) }) {
      const page = await acquire();
      let raw;
      let wedged = false;
      try {
        raw = await within(page.evaluate((input) => window.renderDoc(input), { xml: asLoaded(xml), model, kind, settle: settleTimeout }),
          renderTimeout, `the document did not finish rendering within ${duration(renderTimeout)}`);
        // requests the document left in flight past the settle bound
        wedged = (await page.evaluate(() => window._leftPending || 0).catch(() => 0)) > 0;
      } catch (e) {
        raw = [`HARNESS: ${e.message}`];
        wedged = e.code === 'ERR_RENDER_TIMEOUT';
      }
      /* A page that did not answer is still busy with that document, so it
       * is reloaded before anyone else gets it; one that will not come back
       * is an error for the whole run rather than a page nobody can use. So
       * is a page whose document still has requests in flight: whatever they
       * report would land in the next document's window. */
      if (wedged) {
        try {
          await boot(page);
        } catch (e) {
          release(page);
          throw e;
        }
      }
      release(page);
      return raw.filter((e) => !BENIGN.some((re) => re.test(e)));
    },
    /*
     * The same document, photographed instead of judged: `{ png, errors }`,
     * the PNG a Buffer ready to be written or shown.
     *
     * This is the render gate answering a different question. The gate asks
     * whether a view SURVIVES creation, and destroys it the moment it knows;
     * here it stays on the page long enough to be seen, in a theme a system
     * actually serves, at a viewport a person actually has. Everything that
     * makes the gate trustworthy still holds - the local OpenUI5 runtime, the
     * derived model, the stub controller - so the picture is of the same view
     * the gate cleared, which is what makes it worth looking at.
     *
     * Errors come back ALONGSIDE the picture rather than instead of it: a
     * view with one broken binding still renders, and the half of it that
     * came up is exactly what the author needs to see.
     */
    async screenshot({ xml, model = {}, kind = sniffKind(xml),
      width = 1280, height = 900, fullPage = true } = {}) {
      const page = await acquire();
      let errors = [];
      let png;
      let pending = false;
      try {
        await page.setViewportSize({ width, height });
        try {
          errors = await within(page.evaluate((input) => window.showDoc(input), { xml: asLoaded(xml), model, kind, settle: settleTimeout }),
            renderTimeout, `the document did not finish rendering within ${duration(renderTimeout)}`);
          pending = (await page.evaluate(() => window._leftPending || 0).catch(() => 0)) > 0;
        } catch (e) {
          errors = [`HARNESS: ${e.message}`];
        }
        // web fonts carry the icon glyphs: photographed too early, every icon
        // in the view is a box
        await page.evaluate(() => document.fonts && document.fonts.ready).catch(() => {});
        png = await page.screenshot({ fullPage });
      } finally {
        await page.evaluate(() => window.clearDoc()).catch(() => {});
        // the render gate's rule: requests still in flight would report into
        // the next document, so the page starts over (see render( ))
        if (pending) await boot(page).catch(() => {});
        release(page);
      }
      return { png, errors: errors.filter((e) => !BENIGN.some((re) => re.test(e))) };
    },
    async close() {
      try {
        await browser.close();
      } finally {
        stopServer();
      }
    },
  };
}
