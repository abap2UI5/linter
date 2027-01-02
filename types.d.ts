/*
 * Hand-written typings for @abap2ui5/linter — the implementation is plain
 * ESM JavaScript (no TypeScript build step, by design), so this file IS the
 * typed contract of the package exports map. One ambient `declare module`
 * block per exports subpath; package.json points every subpath's "types"
 * condition here.
 *
 * The shapes mirror what the real consumers use — the VS Code extension's
 * src/linter.d.ts grew them first — so a change here that breaks a consumer
 * is a change in the published contract, not a doc fix. npm test type-checks
 * this file (tsc --noEmit) and asserts that every exports subpath has its
 * `declare module` block.
 */

declare module "@abap2ui5/linter" {
  import type { PropertyFinding } from "@abap2ui5/linter/properties";
  import type { Severity } from "@abap2ui5/linter/findings";

  /** Class name (lower case) -> what one class declares: the superclass it
   *  names in `INHERITING FROM`, and whether it declares a `cs_event`. */
  export type ClassIndex = Map<string, {
    superclass: string | null;
    csEvent: boolean;
    /** Whether the class itself declares `INTERFACES z2ui5_if_app` - what
     *  makes a subclass an app by inheritance. Optional for a hand-built
     *  index; without it no class inherits an app. */
    app?: boolean;
    /** The builder helpers it offers other classes (builderHelpersOf( )). */
    builderHelpers?: Map<string, import("@abap2ui5/linter/reconstruct").BuilderHelper> | null;
    /** Whether the class displays a popup or popover somewhere. */
    popup?: boolean;
    /** Names (lower case) another class of the run reads as `->name` while
     *  naming this class - what silences unbound-/unused-public-attribute.
     *  Optional for a hand-built index. */
    outsideReads?: ReadonlySet<string>;
    /** The TYPES the class (or interface) declares - what a class that
     *  types an attribute `owner=>type` is resolved against. Optional for a
     *  hand-built index; without it such a type is unknown, and no binding
     *  path below it is judged. */
    types?: {
      name: string;
      kind: "class" | "interface";
      structs: ReadonlyMap<string, ReadonlyArray<{ name: string; type: string }>>;
      tables: ReadonlyMap<string, string>;
      open: ReadonlySet<string>;
    } | null;
    /** An entry for an interface, indexed for its `types` alone. */
    interface?: boolean;
  }>;

  export interface CheckOptions {
    /** The UI5 version of the target system (default "1.71"). */
    minUi5?: string;
    /** The deprecation horizon past `minUi5` (e.g. "1.136"): deprecations
     *  that take effect after the target and up to this version are reported
     *  as `deprecated-after-target`. Unset (the default): no such findings. */
    deprecatedAt?: string | null;
    /** The abap2UI5 release the app runs on (e.g. "1.140.0"): a client API
     *  name newer than it is `abap2ui5-api-too-new`, and a name removed in a
     *  later release is no `removed-api` yet. Unset (the default): nothing
     *  is judged against a release. */
    abap2ui5?: string | null;
    /** A manifest of abap2UI5's closed sets, PARSED - the format of its
     *  `.github/shared/linter-manifest.json` (`schema: 1`). The frontend
     *  actions, formatters, companion controls, released objects and the
     *  other closed sets of the run are read from it instead of the bundled
     *  data/abap2ui5-manifest.json, and they replace it: a name the manifest
     *  lacks is unknown. A manifest of another schema or missing a set throws.
     *  The CLI and the config take a file (`--abap2ui5-manifest`,
     *  `abap2ui5Manifest`); this option takes the object, so `./check` needs
     *  no file system. Unset (the default): the bundled sets. */
    abap2ui5Manifest?: Record<string, unknown> | null;
    /** Which distribution the target serves. Unset (the default) is its own
     *  answer, not a synonym for "sapui5": a SAPUI5-only control is then a
     *  hint rather than an error ("openui5") or nothing at all ("sapui5"). */
    distribution?: "sapui5" | "openui5" | null;
    /** control[.member] names allowed despite the version floor. */
    allow?: string[];
    /** Run the render gate (default true — needs the optional deps). */
    render?: boolean;
    /** Page-pool size for the render gate (default 4). Config form:
     *  `"render": { "pages": N }`; CLI form: `--render-pages`. */
    renderPages?: number;
    /** Worker threads for checkFiles' property gate (default 1 = this
     *  thread). One thread is started per 64 files, at most `jobs`; the
     *  results come back in file order, identical to a sequential run.
     *  CLI form: `--jobs` (whose default is the cores, at most 4). */
    jobs?: number;
    /** Run the property gate (default true). */
    properties?: boolean;
    /** Collect every .clas.abap and judge a class that builds no view by the
     *  source-side rules alone (checkSourceRules). Default false. */
    allClasses?: boolean;
    /** Per-rule off / severity / exclude — the config's `rules` block. */
    rules?: Record<string, unknown>;
    /** The path the source came from — `rules.*.exclude` matches on it. */
    file?: string;
    /** Path override for data/properties.json. */
    snapshot?: string;
    /** The snapshot itself, as loadSnapshot( ) / snapshotFromJson( )
     *  (`@abap2ui5/linter/properties`) return it - for a host that has no
     *  path to hand over. Wins over `snapshot`. */
    data?: unknown;
    /** prepareAbap( ) of EXACTLY the source handed to checkAbapSource( ),
     *  when the caller already has it (an editor memoises it per document
     *  version). checkFiles( ) ignores it. */
    prep?: import("@abap2ui5/linter/reconstruct").PreparedAbap;
    /** The other classes of the run, from classIndexOf( )
     *  (`@abap2ui5/linter/abap-rules`): what tells a `cs_event` a class
     *  inherits from its superclass apart from the client's. checkFiles
     *  builds it over the files it is handed when none is given. */
    classIndex?: ClassIndex | null;
    /** Measure where the check spends its time: the result carries
     *  `timings` (label -> ms; `rule:<id>`, `pass:<name>`, `reconstruct`,
     *  `properties`, `abap-model`, `portable`). Default false. */
    timing?: boolean;
    /** The objects the linted repository defines, lower case - ownObjectsOf( )
     *  of `@abap2ui5/linter/project-index`, read off the abapGit file names.
     *  `non-released-api` is silent on them. checkFiles builds it from the
     *  files it is handed when none is given. */
    ownObjects?: readonly string[] | null;
    /** The portable profile the opt-in `portable-app` rule judges against,
     *  as an object of data/portable-v1.json's shape - for a host that cannot
     *  hand the linter a path. Absent, the vendored copy is read, and only
     *  when the `rules` block switches the rule on. */
    portableProfile?: import("@abap2ui5/linter/portable").PortableProfile;
    /** An ALREADY-OPEN renderer from openRenderer() (`@abap2ui5/linter/render`).
     *  When given, checkFiles uses it and does NOT close it — the caller owns
     *  its lifecycle and can keep one warm browser across many calls. Its pool
     *  size was decided at openRenderer time. */
    renderer?: import("@abap2ui5/linter/render").Renderer;
    /** Called while checkFiles runs — the only thing the library says about a
     *  run in progress. `done === 0` opens a phase. */
    onProgress?: (event: {
      phase: "properties" | "render";
      done: number;
      total: number;
      file?: string;
      pages?: number;
      skipped?: boolean;
    }) => void;
  }

  /** What a result contributed to the corpus — the numbers behind the run
   *  summary, counted while the gate walked the tree. */
  export interface ResultStats {
    documents: number;
    controls: number;
    aggregations: number;
    attributes: number;
    bindings: number;
    icons: number;
    /** Deepest nesting of any of this result's documents. */
    depth: number;
    /** Documents the render gate actually loaded. */
    rendered: number;
    /** Binding paths the property gate asked the derived model about. */
    paths: number;
    /** …and how many of them led into a type the class does not declare
     *  (a DDIC structure, another class's type): not judged. */
    pathsOpaque: number;
    /** Control name -> occurrences, e.g. { "sap.m.Button": 4 }. */
    types: Record<string, number>;
  }

  /** A value or a call the reconstructor could not read, where it stands. */
  export interface UnreadNote {
    /** 1-based line in the checked source. */
    line: number;
    /** 1-based column (a leading byte-order mark is not counted). */
    column: number;
    /** The note, exactly as it stands in `notes`. */
    text: string;
  }

  export interface CheckResult {
    file?: string;
    kind: "abap" | "xml";
    /** ABAP results only: the class builds views with one of the view builders. */
    usesBuilder?: boolean;
    /** ABAP results only: an app class (`INTERFACES z2ui5_if_app`) that builds
     *  no view itself — judged by the source-side and lifecycle rules only. */
    appWithoutView?: boolean;
    /** ABAP results only: an app by inheritance that builds no view itself and
     *  is judged against the view its ancestors build - the ancestors whose
     *  code was replayed, nearest first (prepareAbap's `inherited`). */
    inheritedView?: string[];
    /** ABAP results only: a class include (`.clas.testclasses.abap`, …) or a
     *  class that is no app and builds no view, collected because it
     *  implements an abap2UI5 interface method and judged by `removed-api`
     *  alone. Not counted among the classes of the run summary. */
    interfaceOnly?: boolean;
    /** The reconstructed (or given) XML documents. */
    docs: string[];
    /** The mock model derived from the class's literal seeds. */
    model: Record<string, unknown>;
    /** ABAP results only, index-aligned with `docs`: the model each document
     *  is rendered with - the start-path model for a document the first
     *  display shows, `model` for every other one. */
    docModels?: Array<Record<string, unknown>>;
    notes: string[];
    /** Every unread note of `notes` (a value or a call the reconstructor
     *  could not read: `unresolved …` / `unparsed …`) again, in note order,
     *  with the place it was written - what no rule judged, at a line. Empty
     *  for an XML result. A stable contract (the VS Code extension reads it). */
    unread: UnreadNote[];
    /** ABAP results only: an APP class that opened a builder and handed over
     *  no document - what `--fail-on-unresolved` fails on beside `unread`. */
    emptyView?: boolean;
    helperTokens: number;
    findings: PropertyFinding[];
    /** Render-gate failures — real XMLView.create errors. */
    renderErrors: string[];
    skippedRender: boolean;
    /** Set when rules['render-error'] re-weighs render failures. */
    renderSeverity?: Severity;
    /** The structural profile of what was checked here. */
    stats?: ResultStats;
    /** Rule id -> findings produced for this source BEFORE the rules block,
     *  directives or a baseline suppressed anything. */
    ruleHits?: Record<string, number>;
    /** With `timing`: where this source's check spent its time, label -> ms. */
    timings?: Record<string, number>;
    /** ABAP results only, present when there is one: the dated abap2UI5
     *  names this source uses, newest first - client constants and methods,
     *  a parameter a client method gained, the builder's statics, a parameter
     *  a builder method gained (data/abap2ui5-since.json). */
    abap2ui5Uses?: Abap2ui5Use[];
  }

  /** One dated abap2UI5 name as a person writes it (`component_path( )`,
   *  `cs_event-stop_timer`, `nav_app_leave( keep_messages = )`) and the
   *  release that brought it - `"main"` or `"DEV"` for one in no release yet. */
  export interface Abap2ui5Use {
    name: string;
    since: string;
  }

  /** What a screenshot run is steered by — the theme and viewport a picture
   *  is taken in, which is all that separates one likeness from another. */
  export interface ScreenshotOptions {
    /** UI5 theme to render in (default "sap_horizon"). */
    theme?: string;
    /** Viewport width/height in CSS pixels (default 1280x900). */
    width?: number;
    height?: number;
    /** Several viewports, rendered in ONE browser session - one result per
     *  document per size. Overrides width/height when given. */
    sizes?: Array<{ width: number; height: number }>;
    /** Preview data, merged over the model derived from the class. Without
     *  it, a `<class>.mock.json` next to the source is used when present. */
    model?: Record<string, unknown>;
    /** Photograph the whole document rather than the viewport (default true). */
    fullPage?: boolean;
    /** An ALREADY-OPEN renderer from openRenderer() — reused, never closed
     *  here. The theme was then decided at openRenderer time (pass `theme`
     *  and `css: true` there), so this option's `theme` does not apply. */
    renderer?: import("@abap2ui5/linter/render").Renderer;
    onProgress?: (event: {
      phase: "screenshot";
      done: number;
      total: number;
      file?: string;
    }) => void;
  }

  /** One document's picture. `png` is absent when nothing could be
   *  photographed — `errors` then says why in plain words. */
  export interface ScreenshotResult {
    file: string;
    /** Index of the document within its file (a class can build several). */
    index: number;
    kind?: "view" | "fragment";
    /** The viewport this picture was taken at. */
    size?: { width: number; height: number };
    png?: Buffer;
    errors: string[];
  }

  export function checkAbapSource(source: string, opts?: CheckOptions): CheckResult;
  /** An abapGit metadata document (`<abapGit …>`, the `*.clas.xml` sidecar)
   *  comes back with no document and no findings - it is XML, never a view. */
  export function checkXmlSource(xml: string, opts?: CheckOptions): CheckResult;
  /** Whether `src` is abapGit's own XML serialization rather than a view. */
  export function isAbapGitXml(src: string): boolean;
  /** Whether checkFiles( ) reads a source as a raw XML view rather than an
   *  ABAP class: a `.view.xml` / `.fragment.xml` file name, or text that
   *  opens with `<`. */
  export function isXmlSource(file: string | null | undefined, src: string): boolean;
  export function checkFiles(files: string[], opts?: CheckOptions): Promise<CheckResult[]>;
  /** Render every view the given files build and return the PNGs — the render
   *  gate as a preview. Needs the render runtime. */
  export function screenshotFiles(files: string[], opts?: ScreenshotOptions): Promise<ScreenshotResult[]>;
  /** The preview data belonging to a source file by convention
   *  (`zcl_app.mock.json` next to `zcl_app.clas.abap`), or null. Throws when
   *  the file is there and does not parse. */
  export function mockModelFor(file: string): Record<string, unknown> | null;
  /** The suffix that convention uses. */
  export const MOCK_SUFFIX: string;

  /** Which view SLOTS the class element-binds at runtime
   *  (`cs_event-bind_element`). Every relative path in a bound slot's document
   *  resolves against a row the document never names, so the rules that ask
   *  "is there a context here" have to be told. `all` is the honest half: a
   *  wire whose slot is not a literal could bind any of them, and a wrong
   *  second guess is worse than silence — it suppresses everywhere. */
  export function elementBoundSlots(source: string): {
    slots: Set<string>;
    all: boolean;
  };
  /** Recursively collect checkable files (builder classes + view/fragment XML).
   *
   *  A directory WALK skips `node_modules` and every dot-entry (`.git`,
   *  `.github`, and a dot-named ABAP file too) - deliberately, but silently:
   *  a class parked under a dot-directory is not checked and nothing says so.
   *  `opts.ignore` are regex patterns matched against each walked path; a path
   *  named explicitly still gets checked, because ignoring an argument is the
   *  same silence. Symlink cycles terminate (the walk keys directories by
   *  realpath). `opts.onIgnored` is called once for every checkable file
   *  `ignore` kept out of the walk (the same walk: the ignored trees are
   *  read for it, nothing in them is returned). */
  export function collectFiles(
    paths: string[],
    opts?: { ignore?: (string | RegExp)[]; allClasses?: boolean; interfaces?: boolean; onIgnored?: (file: string) => void }
  ): string[];

  /** Whether a source declares `INTERFACES z2ui5_if_app` (comments and
   *  literals blanked) - what makes a class without a factory call an app
   *  class collectFiles keeps and checkAbapSource judges as `appWithoutView`. */
  export function declaresApp(source: string): boolean;
}

/**
 * The property gate over ONE source with nothing that needs a browser, a
 * thread or a socket - checkAbapSource( ) and checkXmlSource( ) exactly as
 * the entry point exports them, plus the decisions they are made of. The
 * entry point also carries checkFiles( ), and with it the renderer (`http`,
 * `os`, `module`) and the worker pool, which a browser bundle cannot
 * resolve; this subpath loads neither (npm test asserts it).
 */
declare module "@abap2ui5/linter/check" {
  import type { CheckOptions, CheckResult } from "@abap2ui5/linter";
  import type { PreparedAbap } from "@abap2ui5/linter/reconstruct";

  export function checkAbapSource(source: string, opts?: CheckOptions): CheckResult;
  export function checkXmlSource(xml: string, opts?: CheckOptions): CheckResult;
  /** Whether a source declares `INTERFACES z2ui5_if_app` (comments and
   *  literals blanked) - an app class, judged as `appWithoutView` when it
   *  builds no view itself. */
  export function declaresApp(source: string): boolean;
  /** An app class, own or inherited: declaresApp( ), or a superclass chain
   *  that reaches a class of `classIndex` declaring z2ui5_if_app. A chain
   *  that leaves the index is not an app. */
  export function isAppClass(source: string, classIndex?: import("@abap2ui5/linter").ClassIndex | null): boolean;
  /** The rule ids an app class WITHOUT a view is judged by on top of
   *  checkSourceRules( ): checkAbapSource keeps the findings of
   *  checkAbapRules( ) whose type this matches. */
  export const VIEWLESS_APP_RULE: RegExp;
  /** The same for an app class on the FROZEN builder (`frozenBuilderOf( )`):
   *  the rules that read a `client->` call, the attributes or the shape of
   *  `main( )` - and none that reads the chain, which is written in an API
   *  no rule models. Narrower than VIEWLESS_APP_RULE. */
  export const FROZEN_APP_RULE: RegExp;
  /** A class include abapGit writes beside the class (`.clas.testclasses.abap`,
   *  `.clas.locals_imp.abap`, `.clas.locals_def.abap`, `.clas.macros.abap`) -
   *  collected only when it implements an abap2UI5 interface. */
  export const CLASS_INCLUDE: RegExp;
  /** Whether a file name is a CLASS_INCLUDE. */
  export function isClassInclude(file: string | null | undefined): boolean;
  /** Whether a source implements a method of an abap2UI5 interface
   *  (`METHOD z2ui5_if_…~x` or `ALIASES … FOR z2ui5_if_…~x`, comments and
   *  literals blanked). */
  export function implementsFrameworkInterface(source: string): boolean;
  /** The rule ids a source that is neither an app nor builds a view is
   *  judged by when it implements an abap2UI5 interface - a test double, an
   *  exit, a class include (`interfaceOnly` on the result). */
  export const INTERFACE_ONLY_RULE: RegExp;
  /** Whether the class raises a model's size limit anywhere (the
   *  `cs_event-set_size_limit` constant outside a literal, or the action
   *  name as one) - checkNodes( )'s `sizeLimitRaised`. */
  export function sizeLimitRaised(source: string): boolean;
  /** The id of the opt-in rule that reads seededRowCounts( ). */
  export const SIZE_LIMIT_RULE: 'bound-aggregation-over-size-limit';
  /** The rows each bound table is seen to hold at least - the one literal
   *  seed's rows, or the APPENDs of literal DO loops - keyed by the model's
   *  upper-case root name; only the tables whose count the source decides.
   *  `model` is prepareAbap( )'s render model. checkNodes( )'s
   *  `seededRows`, for bound-aggregation-over-size-limit. */
  export function seededRowCounts(source: string, model: Record<string, unknown> | null | undefined): Map<string, number>;
  /** The stand-down of `unused-namespace-declaration` where the
   *  reconstruction is incomplete (`unplacedTokens`) or a prefix is written
   *  in more builder literals than the documents carry. Returns the
   *  surviving findings (the input is not mutated) and the rules that stood
   *  down - for applyDirectives( )'s `stoodDown`. */
  export function standDownUnusedNamespaces<F extends { type: string; member?: unknown }>(
    findings: F[],
    source: string,
    prep: Pick<PreparedAbap, "unplacedTokens" | "nodes">
  ): { findings: F[]; stoodDown: string[] };
  /** The retired builder a source builds its view with
   *  (`z2ui5_cl_xml_view`, `z2ui5_cl_xml_view_cc`), or null - a class
   *  checkAbapSource reports `frozen-view-builder` for. */
  export function frozenBuilderOf(content: string): string | null;
  /** The retired builders, by class name. */
  export const FROZEN_BUILDERS: readonly string[];
  /** Whether checkFiles( ) reads a source as a raw XML view rather than an
   *  ABAP class: a `.view.xml` / `.fragment.xml` name, or text opening `<`. */
  export function isXmlSource(file: string | null | undefined, src: string): boolean;
  /** Whether `src` is abapGit's own XML serialization rather than a view. */
  export function isAbapGitXml(src: string): boolean;
  /** How a raw XML file is loaded by its name: "fragment" for a
   *  `.fragment.xml`, "view" for a `.view.xml`, undefined otherwise. */
  export function xmlFileKind(file: string | null | undefined): "view" | "fragment" | undefined;
  /** The closed sets of abap2UI5 a run judges against: the bundled mirrors
   *  for null/undefined, the sets of a parsed abap2UI5 manifest otherwise
   *  (derived once per object; one of another schema or missing a set
   *  throws). What checkAbapSource does with its `abap2ui5Manifest` option -
   *  hand the result to checkNodes( ) / checkAbapRules( ) as `sets`. */
  export function closedSetsOf(manifest: Record<string, unknown> | null | undefined): Record<string, unknown>;
}

declare module "@abap2ui5/linter/reconstruct" {
  import type { PropertyFinding } from "@abap2ui5/linter/properties";

  export interface ViewNode {
    name: string | null;
    ns: string | null;
    /** The third element is the character offset of the `a( )` call that
     *  wrote the attribute - absent on nodes parseXml( ) produced. */
    attrs: Array<[string, string] | [string, string, number]>;
    children: ViewNode[];
    /** Character offset of the `open( )` / `leaf( )` call - reconstruction
     *  offsets are valid offsets into the original source (scrub( ) is
     *  offset-preserving). Absent on parseXml( ) nodes. */
    offset?: number;
    /** Which view SLOT this document is displayed into, when its statement
     *  named a consumer (`view_display`, `popup_display`, …). Absent when no
     *  consumer was in the same statement - a caller comparing it against
     *  `elementBoundSlots` treats that as "any slot". Set on the ROOT node. */
    displaySlot?: string;
    /** Set where an attribute was written whose NAME the reconstructor could
     *  not resolve - it may be any one, a namespace declaration included. */
    unresolvedAttrName?: boolean;
  }

  export interface PreparedAbap {
    usesBuilder: boolean;
    /** Set when the class builds no view itself and its documents are
     *  replayed from its ancestors (lib/inherited-view.mjs): `chain` the
     *  ancestors appended, nearest first; `content` the composed text the
     *  node offsets point into; a position at or past `ownLength` is in
     *  inherited code, not in the class's own source. */
    inherited?: { chain: string[]; ownLength: number; content: string };
    nodes: ViewNode[];
    docs: string[];
    /** What a literal seed actually sets - the model the renderer gets. */
    model: Record<string, unknown>;
    /** Every declared field of every declared structure - what the property
     *  gate judges binding paths against. */
    modelShape: Record<string, unknown>;
    /** The model of the FIRST display: scalars seeded only from the start
     *  path (main( )'s check_on_init( ) branch, the constructor and what they
     *  call), so an attribute only an event handler fills is initial. `null`
     *  when main( ) has no check_on_init( ) branch. */
    initModel: Record<string, unknown> | null;
    /** The same restriction over `modelShape`. */
    initModelShape: Record<string, unknown> | null;
    /** Root fields (uppercased) nothing on the start path gives a value -
     *  no literal seed, no declared VALUE, no other write. */
    initialFields: Set<string>;
    /** Root fields (uppercased) the start path seeds with a literal only in
     *  some arms of a branch - an IF without ELSE, a CASE without WHEN
     *  OTHERS, a LOOP/DO (enum-bound-to-conditional-field). */
    conditionalFields: Set<string>;
    /** Index-aligned with `nodes` / `docs`: whether the document is built on
     *  the start path, and so judged against `initModel`. */
    nodeOnInit: boolean[];
    docOnInit: boolean[];
    /** Every attribute name the class declares (uppercased) - what the
     *  relative-binding-without-context rule judges against. */
    rootFields: Set<string>;
    /** What the CLASS ITSELF writes into those fields - the second author of
     *  every two-way-bound string, which the model cannot stand in for. */
    rootWrites: Map<string, { any: boolean; allPlainText: boolean }>;
    /** The full paths bound with `json = abap_true`, for
     *  json-bind-on-scalar-property. */
    jsonPaths: Set<string>;
    /** Index-aligned with `docs`: how each document is LOADED, taken from the
     *  consuming call rather than sniffed from its root tag. `undefined` where
     *  no consumer was in the same statement - the renderer sniffs then. */
    docKinds: Array<"view" | "fragment" | undefined>;
    notes: string[];
    /** Every unread note of `notes` (`unresolved …` / `unparsed …`: a value
     *  or a call the reconstructor could not read) again, in note order, with
     *  the 1-based line and column it was written at in the source handed
     *  in - the same list checkAbapSource( ) puts on its result as `unread`.
     *  A stable contract (the VS Code extension reads it here). */
    unread: import("@abap2ui5/linter").UnreadNote[];
    helperTokens: number;
    /** The builder calls among helperTokens that BUILD something the
     *  reconstruction could not place (a second stringify( ) of a finished
     *  view does not count) - > 0 means the documents are known incomplete. */
    unplacedTokens: number;
    /** Structural defects of the builder chain itself (excess-shut,
     *  duplicate-property, …) — consumed as findings by checkAbapSource. */
    structure: PropertyFinding[];
  }

  /** `classIndex` resolves a type the class names in another class or
   *  interface of the run (`TYPE zcl_x=>ty_s_row`). */
  export function prepareAbap(source: string, opts?: { classIndex?: import("@abap2ui5/linter").ClassIndex | null }): PreparedAbap;
  /** A builder helper another class may call statically: `factory` returns
   *  a handle built as `result = <builder>=>factory( )->chain` with a
   *  literal-only chain; `stringify` takes one handle and returns its
   *  stringify( ) (`rewrites` when it edits the string after). */
  export type BuilderHelper = ({ kind: "factory"; chain: string } | { kind: "stringify"; rewrites: boolean } | { kind: "replay" }) & {
    /** A body the caller's replay runs (one level deep): a handle helper
     *  (`void`, `ret`, `chain`) or a `root` that returns a handle it opens. */
    def?: { kind: "void" | "ret" | "chain" | "root"; [key: string]: unknown };
  };
  /** The builder helpers a class offers, by method name (lower case), or
   *  null - what the class index carries as `builderHelpers` and
   *  prepareAbap( ) replays in a class that calls them. */
  export function builderHelpersOf(source: string): Map<string, BuilderHelper> | null;

  /** The elements of every `keyword` declaration in `content` - the single
   *  form and the chained `DATA: a TYPE i, b TYPE string.` form alike, each
   *  element as its text (`a TYPE i`); a `BEGIN OF … END OF` block counts as
   *  its one opening element. `keyword` is a RegExp over the statement's
   *  first word, e.g. /^(?:CLASS-)?DATA$/i. */
  export function declarationElements(content: string, keyword: RegExp): string[];

  /** The TYPES a class or interface declares in its DEFINITION part, as the
   *  class index holds them (`types`), or null when it declares none. */
  export function declaredTypesOf(source: string): {
    name: string;
    kind: "class" | "interface";
    structs: Map<string, { name: string; type: string }[]>;
    tables: Map<string, string>;
    open: Set<string>;
    /** a type that names a built-in (`TYPES ty_title TYPE string.`) -> that built-in */
    scalars: Map<string, string>;
  } | null;

  /** Serialize a reconstructed node tree back to XML ('' for an empty tree). */
  export function toXml(node: ViewNode): string;

  /** What a resolver returns for an expression it could not compute
   *  statically. Distinct from `null` and from '': a piece that contributed
   *  the empty string would make `|{ col }_{ i }|` collapse to "_" for every
   *  row, so rules that judge the VALUE must not fire on it. */
  export const SKIP: unique symbol;

  /** What `a( t = … )` does to its value before the XML escaping - the
   *  builder's own `escape_literal( )`: the backslash first, then the
   *  braces. Mirrored so a `t` attribute reconstructs to what the running
   *  view carries. */
  export function escapeLiteral(value: unknown): string;

  /** The client-side binding a `client->_bind( … )` / `_bind_edit( … )` call
   *  produces, or null when the expression is not a lone bind call (or passes
   *  a shape-CHANGING named argument, which stays unresolved on purpose). */
  export function bindingOf(expr: string): {
    root: string;
    /** The client path, e.g. `/MS_VIEW/TITLE`. */
    path: string;
    /** `path = abap_true` asked for the bare path, not a `{binding}`. */
    bare: boolean;
    /** `json = abap_true` splices a JSON node (outbound only). */
    json: boolean;
    omit: { initial: boolean; paths: Set<string> };
  } | null;

  /** Build the expression resolver the extractors run every builder argument
   *  through: literals, `&&` chains, `|…{ }…|` templates, bind calls and event
   *  stubs come back as strings, anything not statically computable as SKIP. */
  export function makeResolver(
    content: string,
    boundVars: Set<string>,
    notes: string[],
    bindMeta?: unknown
  ): (expr: string) => string | typeof SKIP;

  /** The `client->*_display( … )` call a document is handed to (the method
   *  name, e.g. "popup_display"), or null. The consumer has to sit in the SAME
   *  statement as the `stringify( )`. */
  export function consumerIn(statement: string): string | null;

  /** Walk the builder calls of a source and return the reconstructed roots.
   *  `structure` collects the chain's own structural defects as it goes. */
  export function extractDocs(
    content: string,
    resolveExpr: (expr: string) => string | typeof SKIP,
    notes: string[],
    structure: PropertyFinding[],
    dialect?: unknown
  ): { docs: ViewNode[]; helperTokens: number; unplacedTokens: number };

  /** extractDocs plus the handle-taking helper methods replayed into the
   *  chain that calls them. `helperTokens > 0` means the reconstruction is
   *  incomplete and the render gate must skip the file. */
  export function extractDocsWithHelpers(
    content: string,
    resolveExpr: (expr: string) => string | typeof SKIP,
    notes: string[],
    structure: PropertyFinding[],
    dialect?: unknown
  ): { docs: ViewNode[]; helperTokens: number };

  /** The two pictures of the class's data, from one parse: what a literal
   *  seed actually sets (`model`, what the renderer gets) and every declared
   *  field of every declared structure (`modelShape`, what the property gate
   *  judges binding paths against). */
  export function deriveModel(
    content: string,
    boundVars: Set<string>,
    notes: string[]
  ): { model: Record<string, unknown>; modelShape: Record<string, unknown> };
}

declare module "@abap2ui5/linter/properties" {
  import type { ViewNode } from "@abap2ui5/linter/reconstruct";
  import type { Severity } from "@abap2ui5/linter/findings";

  export interface PropertyFinding {
    type: string;
    /** The rule's card on the rules page — set by annotate( ) on every finding. */
    url?: string;
    control?: string;
    member?: string;
    since?: string;
    /** abap2ui5-api-too-new: the abap2UI5 release the run was told the app runs on. */
    installed?: string;
    minUi5?: string;
    deprecated?: string | boolean | { since?: string | null; text?: string };
    /** invalid-property-value, unknown-binding-path, duplicate-id,
     *  event-without-handler, unconverted-abap-boolean */
    value?: string;
    allowed?: string[];
    memberType?: string;
    /** invalid-property-value: the written value is the enum's runtime VALUE
     *  where its KEY differs from it, which is the spelling an XML view
     *  cannot use (`suggestion` carries the key). */
    enumValueForm?: boolean;
    /** invalid-aggregation-child */
    parentControl?: string;
    parentAggregation?: string;
    /** invalid-css-value, invalid-property-value (a literal with a format of
     *  its own, `span`, `minScreenWidth`): what to write instead */
    expected?: string;
    /** too-many-children, event-arg-out-of-range */
    count?: number;
    /** sapui5-only-control */
    library?: string;
    /** sapui5-only-control: the configured distribution, absent when none was */
    distribution?: string;
    /** unknown-binding-path: the aggregation binding the row context came from */
    context?: string;
    /** non-released-api: which package the object lives in (or the repository
     *  it moved to), what that package is, and whether it is the frozen one —
     *  `member` carries the path. Always false since abap2UI5 1.151.0 removed
     *  the frozen package src/99; kept because the --json shape only grows. */
    what?: string;
    frozen?: boolean;
    /** non-released-api: the object (or project) that took its place, if any.
     *  deprecated-after-target: the replacement the deprecation names, when
     *  the snapshot knows it. */
    replacement?: string;
    /** deprecated-after-target: the replacement's own release, and whether
     *  the target (`minUi5`) already has it. */
    replacementSince?: string | null;
    replacementAvailable?: boolean;
    /** deprecated-after-target: what is deprecated - 'control', 'member' or
     *  'native-markup' - and the horizon it was judged against. */
    kind?: string | null;
    deprecatedAt?: string;
    /** native-html-in-view, deprecated-after-target (native-markup): 'XHTML'
     *  or 'SVG'. */
    namespace?: string | null;
    /** chain-indentation: which way the layout contradicts the tree
     *  ('siblings' | 'attributes' | 'outdented'). */
    shape?: string;
    /** unconverted-abap-boolean: the correction that belongs to the builder
     *  this call is on — the two have different ones. */
    fixHint?: string;
    /** event-parameter-too-new, unknown-event-parameter: the event whose
     *  parameter is read (`member` is the parameter). */
    event?: string;
    /** event-parameter-too-new: every parameter of the one read the floor
     *  does not have, in read order, with its @since - `member` is the first,
     *  `since` the newest. */
    params?: Array<{ name: string; since: string }>;
    /** client-handle-capture: the exclusive IF / CASE arms the captured name
     *  is written in, on the multi-arm form only (reported as a hint). */
    arms?: number;
    /** Character offset into the checked file - set by every gate that can
     *  place its finding; absent for view parts inlined from helper
     *  methods, which map back to no position at all. */
    offset?: number;
    /** Filled in by annotate( ) from the findings subpath. */
    severity?: Severity;
    message?: string;
    line?: number;
    column?: number;
    /** Character spans in the checked source that correct the finding
     *  mechanically. Only the rules whose correction needs no decision carry
     *  them - a fix that has to guess is deliberately absent. */
    fixes?: Array<{ start: number; end: number; text: string }>;
  }

  export function loadSnapshot(file?: string): unknown;

  /** The snapshot as checkNodes( ) reads it, from data/properties.json's
   *  CONTENT (its text, or the parsed object) instead of a path - for a host
   *  with no file system. What loadSnapshot( ) returns, minus the read and
   *  the cache; handing the result back in returns it unchanged. Throws a
   *  TypeError for anything without a `controls` object. */
  export function snapshotFromJson(json: string | object): unknown;

  /** The ui5Version of the committed metadata snapshot ('' if unreadable). */
  export function snapshotVersion(file?: string): string;

  /** The lenient tree of a raw view, plus `malformed`: what an XML parser
   *  would refuse about its tag structure, which checkNodes( ) reports as
   *  `malformed-xml` (empty for a well-formed document). */
  export function parseXml(xml: string): ViewNode & {
    malformed: Array<{
      kind: "duplicate-attribute" | "mismatched-tag" | "unclosed-tag" | "stray-close";
      name: string;
      other?: string;
      offset: number;
    }>;
  };

  /** id -> resolved control name for every literal id of a view tree - the
   *  ABAP-side rules judge CONTROL_BY_ID wires against it. */
  export function collectControlIds(root: ViewNode): Record<string, string>;
  /** control id -> the literal ids of the controls directly inside it (its
   *  pages), from one view tree - what navigation-lost-on-rebuild reads. */
  export function collectContainerPages(root: ViewNode): Record<string, string[]>;
  /** control id -> its control and the aggregations the view fills, one entry
   *  per view that declares the id - what a nested view is put into. Added to
   *  `into` where it is given. */
  export function collectAnchors(root: ViewNode, data: unknown, into?: Record<string, Array<{ control: string; filled: Set<string> }>>): Record<string, Array<{ control: string; filled: Set<string> }>>;

  /** Per bound TABLE path, the fields a view binds to an enum-typed property.
   *  What `enum-field-unset-on-insert` needs: a row appended without setting
   *  one of them reaches UI5 as '' and fails strict validation. */
  export function collectEnumBoundFields(
    root: ViewNode,
    data: unknown,
    select?: (decl: unknown, enums: Record<string, string[]>) => boolean
  ): Map<string, Set<string>>;

  /** The same bindings with the properties they feed, root fields under the
   *  key `''`. What `enum-field-invalid-value` judges a written literal by. */
  export function collectEnumBindings(
    root: ViewNode,
    data: unknown
  ): Map<string, Map<string, Array<{ control: string; member: string; decl: unknown }>>>;

  /** The default predicate: a property whose type is one of the snapshot's
   *  enums. An unseeded ABAP field ships `""`, which is a member of none. */
  export const ENUM_TYPED: (decl: unknown, enums: Record<string, string[]>) => boolean;

  /** The boolean counterpart: a property whose own default is `true`, where an
   *  unseeded field's real `false` silently overrides it. */
  export const DEFAULT_TRUE_BOOLEAN: (decl: unknown) => boolean;

  /** The rule ids only the property walk (checkNodes) emits - the ones that
   *  do not run when the property gate is switched off. */
  export const WALK_ONLY_RULES: ReadonlySet<string>;

  /** Is `since` within the configured floor? The ABAP-side rules carry a
   *  `minUi5` STRING rather than the parsed floor the tree walk uses, and two
   *  implementations of this question are how two gates come to disagree. */
  export function withinUi5Floor(since: string | null | undefined, minUi5?: string): boolean;

  /** A structural profile of one view tree: what the run looked at. No
   *  metadata is consulted, so it costs one walk and cannot fail. */
  export function profileTree(root: ViewNode): {
    controls: number;
    aggregations: number;
    attributes: number;
    bindings: number;
    icons: number;
    depth: number;
    /** Control name -> occurrences. */
    types: Record<string, number>;
  };

  /** The metadata entry of one property of one control (or undefined). */
  export function propertyDecl(data: unknown, control: string, member: string): unknown;

  /** Which metadata section (property/aggregation/event/association) a
   *  member of a control lives in, or null. */
  export function memberSection(data: unknown, control: string, member: string): string | null;

  export function checkNodes(
    root: ViewNode,
    opts: {
      data: unknown;
      minUi5?: string;
      /** The deprecation horizon - see CheckOptions.deprecatedAt. */
      deprecatedAt?: string | null;
      allow?: string[];
      distribution?: string;
      /** Without these two the binding-path rules cannot run at all. */
      model?: Record<string, unknown> | null;
      shape?: Record<string, unknown> | null;
      /** Without this the relative-binding-without-context rule stays silent. */
      rootFields?: Set<string> | null;
      /** What the class writes into its own fields (prepareAbap) — without it
       *  picker-value-without-format cannot run. */
      rootWrites?: Map<string, { any: boolean; allPlainText: boolean }> | null;
      /** The `name>` prefixes the class registers (namedModels) — null when
       *  the class widens its models non-literally, silencing unknown-model. */
      models?: Set<string> | null;
      /** The paths bound as JSON (prepareAbap) — without it
       *  json-bind-on-scalar-property never fires. */
      jsonPaths?: Set<string> | null;
      /** Root fields still initial on the first display (prepareAbap's
       *  initialFields), for a document the first display shows — without it
       *  enum-bound-to-initial-field never fires. */
      initialFields?: Set<string> | null;
      /** Root fields the start path seeds only in some branches
       *  (prepareAbap's conditionalFields) — without it
       *  enum-bound-to-conditional-field never fires. */
      conditionalFields?: Set<string> | null;
      /** Whether the class raises a model's size limit (cs_event-set_size_limit)
       *  — `false` lets rows-hidden-by-visible judge, `null` (a raw view, no
       *  class to ask) leaves it silent. */
      sizeLimitRaised?: boolean | null;
      /** The rows each bound table is seen to hold at least
       *  (seededRowCounts( )) - set only when the opt-in
       *  bound-aggregation-over-size-limit is asked for; null leaves it
       *  silent. */
      seededRows?: Map<string, number> | null;
      /** The source was ABAP, not raw XML. Both halves of
       *  raw-javascript-to-frontend judge a value as authored only when this
       *  says so. */
      fromAbap?: boolean;
      /** The ABAP class the document was built from - read by the two rules
       *  that judge a binding the reconstructor could only guess at
       *  (namespaced-row-binding, enum-binding-no-fallback). Null for raw
       *  XML. */
      source?: string | null;
      /** The class element-binds the slot this document is displayed into, so
       *  a relative binding path HAS a context at runtime that no static walk
       *  can see. */
      boundElement?: boolean;
      /** The abap2UI5 release the app runs on ("1.151.0", the `abap2ui5`
       *  option) - namespaced-row-binding offers its component_path( ) fix
       *  only from the release that has the method. Null judges against
       *  abap2UI5's main. */
      abap2ui5?: string | null;
      /** Filled in when given: `rule:<id>` -> ms for the rules of scope
       *  'node' the walk runs (lib/timing.mjs). */
      timings?: Map<string, number> | null;
      /** Counted into, when given: `paths` - the binding paths asked about -
       *  and `pathsOpaque` - those that led into a type the class does not
       *  declare and were therefore not judged. */
      tally?: { paths?: number; pathsOpaque?: number } | null;
      /** The closed sets of abap2UI5 the rules judge against, as
       *  lib/closed-sets.mjs's closedSetsOf( manifest ) returns them - pass
       *  that to judge against another abap2UI5 manifest. Absent: the
       *  bundled mirrors. */
      sets?: Record<string, unknown>;
    }
  ): PropertyFinding[];
}

declare module "@abap2ui5/linter/render" {
  /** Everything the render gate needs beyond the property gate — the
   *  package's optionalDependencies (playwright + @openui5/*). */
  export const RENDER_DEPS: readonly string[];

  /** The package name every render dep ships in: an OPTIONAL PEER, so npm
   *  never installs its ~118 MB on its own. */
  export const RENDER_RUNTIME: string;

  /** The name the runtime was published under up to 0.7.0 — still looked up
   *  after RENDER_RUNTIME, so an install under it keeps the render gate. */
  export const LEGACY_RENDER_RUNTIME: string;

  /** What only the PICTURE needs on top of the gate's runtime (the theme
   *  compiler). Deliberately not part of RENDER_DEPS — a missing compiler
   *  must never be a reason for the GATE to refuse to run. */
  export const SCREENSHOT_DEPS: readonly string[];

  /** The theme the gate loads: the cheapest one that still resolves every
   *  library's theme parameters. */
  export const GATE_THEME: string;

  /** Whether a default-on render gate should step aside for the property gate,
   *  and the sentence to say when it does — null when the gate runs. An
   *  ASKED-for gate (`--render`, `"render": true`) keeps the hard refusal:
   *  quietly not running a configured gate is how a green CI stops meaning
   *  anything. Needs no I/O, so it is testable without uninstalling anything. */
  export function renderFallback(input: {
    render: boolean;
    asked: boolean;
    missing: string[];
  }): string | null;

  /** The render deps this install is missing ([] = render gate available).
   *  `resolve` is injectable for testing the not-installed path. */
  export function missingRenderDeps(resolve?: (id: string) => unknown): string[];

  /** The actionable refusal openRenderer throws: names the missing packages,
   *  how to install them, and the --no-render / render: false way out. */
  export function renderDepsError(missing: string[]): Error & { code: "ERR_RENDER_DEPS_MISSING" };

  /** The refusal openRenderer throws when the runtime is installed but
   *  Chromium will not start (typically `npx playwright install chromium` was
   *  skipped): one actionable sentence instead of Playwright's banner. The
   *  CLI treats it like a missing runtime. */
  export function browserLaunchError(cause: unknown): Error & { code: "ERR_RENDER_BROWSER_MISSING"; cause: unknown };

  /** The @openui5 source roots the render gate serves - every package of
   *  RENDER_DEPS resolved on its own (a pnpm store keeps each in a directory
   *  of its own), plus anything hoisted beside them. `req` is injectable. */
  export function libRoots(req?: { resolve(id: string): string }): string[];

  /** The OpenUI5 release the render runtime serves, or null without one. */
  export function renderRuntimeUi5Version(req?: { resolve(id: string): string }): string | null;

  /** The warning to print when the runtime serves a different UI5 minor than
   *  the metadata snapshot (its render errors are then the version gap, not
   *  the view) - null when they agree or either is unknown. */
  export function runtimeSnapshotMismatch(snapshot: string, runtime?: string | null): string | null;

  /** openRenderer's default bounds (ms) on UI5 booting in a page and on one
   *  document rendering. */
  export const RENDER_BOOT_TIMEOUT_MS: number;
  export const RENDER_TIMEOUT_MS: number;
  /** openRenderer's default bound (ms) on the requests a document leaves in
   *  flight: what they report until then is that document's render error,
   *  and a page still waiting after it is reloaded before the next one. */
  export const RENDER_SETTLE_TIMEOUT_MS: number;

  export interface Renderer {
    /** Render one document; resolves to the filtered error list ([] = clean). */
    render(input: { xml: string; model?: Record<string, unknown>; kind?: "view" | "fragment" }): Promise<string[]>;
    /** Photograph one document instead of judging it — the PNG a Buffer, the
     *  errors alongside it (a view with one broken binding still renders). */
    screenshot(input: {
      xml: string;
      model?: Record<string, unknown>;
      kind?: "view" | "fragment";
      width?: number;
      height?: number;
      fullPage?: boolean;
    }): Promise<{ png: Uint8Array; errors: string[] }>;
    close(): Promise<void>;
  }

  /** Start a browser session over multiple render calls. `pages` opens a
   *  pool of harness pages so concurrent callers run in parallel; `theme` is
   *  what the pages boot with (the gate's default is the cheapest theme);
   *  `css` compiles the theme LESS, which only a screenshot needs. Throws
   *  ERR_RENDER_DEPS_MISSING when the optional deps are not installed.
   *  The result can be passed as `renderer` to checkFiles/screenshotFiles to
   *  reuse one warm browser across many calls — the caller closes it. */
  export function openRenderer(opts?: {
    pages?: number;
    theme?: string;
    css?: boolean;
    /** Playwright's option of the same name (default true): Ctrl+C closes the
     *  browser AND exits the process with 130. A caller that owns the
     *  process's signals and closes the renderer itself passes false. */
    handleSIGINT?: boolean;
    /** The companion-control mirrors the harness boots with, shaped like
     *  lib/cc-controls.mjs's CC_CONTROLS (the default). checkFiles passes
     *  the ones of the abap2UI5 manifest it was handed (`abap2ui5Manifest`). */
    ccControls?: Record<string, unknown>;
    /** Bound (ms) on UI5 booting in a page; past it openRenderer throws
     *  ERR_RENDER_RUNTIME_BROKEN instead of waiting forever. */
    bootTimeout?: number;
    /** Bound (ms) on one document rendering; past it that document gets a
     *  `HARNESS:` render error and its page is reloaded. */
    renderTimeout?: number;
    /** Bound (ms) on the fetch/XHR requests a document leaves in flight
     *  (default RENDER_SETTLE_TIMEOUT_MS): their errors are charged to that
     *  document, and a page still waiting past it is reloaded, so a late
     *  answer is never charged to the next document on the page. */
    settleTimeout?: number;
  }): Promise<Renderer>;
}

declare module "@abap2ui5/linter/abap-rules" {
  /** The source-side rules alone - what a class that builds no view is judged
   *  by under `allClasses`: the abapGit round-trip family, the activation and
   *  hygiene rules, the released-API check, and the frozen builder's
   *  obsolete companion-control helpers. */
  export function checkSourceRules(source: string, opts?: { rules?: Record<string, unknown> | null; ownObjects?: readonly string[] | null; abap2ui5?: string | null; timings?: Map<string, number> | null; sets?: Record<string, unknown> }): PropertyFinding[];
  /** The rule ids checkSourceRules( ) can emit. */
  export const SOURCE_RULES: ReadonlySet<string>;

  /** The frozen-builder half of `obsolete-custom-control` on its own:
   *  `_z2ui5( )->timer( )` and the seven other `z2ui5_cl_xml_view_cc`
   *  helpers that write a companion control abap2UI5 marks OBSOLETE, also
   *  through a handle assigned from `_z2ui5( )`. What a class on
   *  `z2ui5_cl_xml_view` is judged by beside `frozen-view-builder`, since it
   *  reconstructs no view for the property walk. */
  export function obsoleteCcHelperFindings(source: string): PropertyFinding[];

  import type { PropertyFinding } from "@abap2ui5/linter/properties";

  /** The `name>` model prefixes the class itself registers (SET_ODATA_MODEL).
   *  Returns null when a registration is non-literal — then nothing may be
   *  judged about model names at all. */
  export function namedModels(source: string): Set<string> | null;

  /**
   * Which view SLOTS the class element-binds at runtime
   * (`cs_event-bind_element`), so a relative path in a document displayed
   * into one of them HAS a context no static walk can see.
   *
   * `all` is the honest half: a wire whose slot is not a literal could bind
   * any of them, and a wrong second guess is worse than silence.
   *
   * Re-exported here as well as from the package entry point: this is the
   * subpath a consumer assembling the pipeline can import without pulling the
   * renderer - and `http`/`os`/`module` with it - into a browser bundle.
   */
  export function elementBoundSlots(source: string): {
    slots: Set<string>;
    all: boolean;
  };

  /** The class index checkAbapRules/checkAbapSource take as `classIndex`,
   *  read from raw ABAP sources - checkFiles builds the same over its files. */
  export function classIndexOf(sources: Iterable<string>): import("@abap2ui5/linter").ClassIndex;

  /** Whether another class of the run reads one of this class's PUBLIC
   *  attributes (`outsideReads` in the class index) - the reads that stand
   *  `unused-public-attribute` and `unbound-public-attribute` down. Where it
   *  is true, a waiver of either rule in the class is unjudged (pass both
   *  ids as `stoodDown` to applyDirectives) rather than `unused-directive`:
   *  the same class linted alone still needs it. */
  export function publicReadFromOutside(source: string, classIndex?: import("@abap2ui5/linter").ClassIndex | null): boolean;

  export function checkAbapRules(
    source: string,
    opts?: {
      /** The closed sets of abap2UI5 the rules judge against, as
       *  lib/closed-sets.mjs's closedSetsOf( manifest ) returns them - pass
       *  that to judge against another abap2UI5 manifest. Absent: the
       *  bundled mirrors. */
      sets?: Record<string, unknown>;
      /** The other linted classes (classIndexOf) - a superclass's
       *  `cs_event` is resolved in it. */
      classIndex?: import("@abap2ui5/linter").ClassIndex | null;
      /** The repository's own objects (ownObjectsOf) - never reported by
       *  `non-released-api`. */
      ownObjects?: readonly string[] | null;
      /** Filled in when given: `rule:<id>` and `pass:<name>` -> ms
       *  (lib/timing.mjs). */
      timings?: Map<string, number> | null;
      /** The metadata snapshot - without it the rules that need UI5
       *  knowledge stay silent. */
      data?: unknown;
      /** id -> control name from the class's own views (collectControlIds). */
      controlIds?: Record<string, string> | null;
      /** container id -> its page ids from the class's own views
       *  (collectContainerPages); without it navigation-lost-on-rebuild
       *  judges only the field the call itself names. */
      containerPages?: Record<string, string[]> | null;
      /** control id -> what each view of the class puts there
       *  (collectAnchors); without it nest-view-target judges the id only,
       *  and nest-view-without-destroy never fires. */
      anchors?: Record<string, Array<{ control: string; filled: Set<string> }>> | null;
      /** The config's `rules` block. Only opt-in rules read it here (they are
       *  not emitted at all unless it asks); every other rule is filtered
       *  later by applyRules. */
      rules?: Record<string, unknown> | null;
      /** Enum-typed fields the view exposes through a bound aggregation, by
       *  table (collectEnumBoundFields) — without it the enum-row rule never
       *  fires. */
      enumFields?: Map<string, Set<string>> | null;
      /** The same map for fields bound to a BOOLEAN property whose own default
       *  is `true` — without it absent-boolean-overrides-default never fires. */
      boolFields?: Map<string, Set<string>> | null;
      /** The enum-typed properties each bound field feeds (collectEnumBindings)
       *  — without it enum-field-invalid-value never fires. */
      enumBindings?: Map<string, Map<string, Array<{ control: string; member: string; decl: unknown }>>> | null;
      /** The target release. The ABAP-side icon scan judges against it;
       *  without it every repository is judged against the 1.71 default,
       *  whatever floor it configured. */
      minUi5?: string;
      /** The abap2UI5 release the app runs on - abap2ui5-api-too-new judges
       *  against it; without it that rule is silent. */
      abap2ui5?: string | null;
    }
  ): PropertyFinding[];
}

declare module "@abap2ui5/linter/chain-write" {
  /** One attribute of a node handed to the chain writer. A `[name, value]`
   *  pair - the shape `parseXml( )` and the reconstructor produce - is a
   *  literal written through `v`. */
  export type ChainAttribute =
    | [name: string, value: string]
    | {
        name: string;
        /** A literal: written in backticks, cut into `&&` pieces when its
         *  line would pass `maxLine`. */
        value?: string;
        /** ABAP, written as it stands. A value over several lines keeps its
         *  shape and is re-anchored one level in from its call. */
        raw?: string;
        /** ABAP operands joined with `&&`, one per line under the first. */
        pieces?: string[];
        /** The parameter of `a( )` (default `v`). */
        key?: "v" | "b" | "t";
        /** `b` when no `key` is given. */
        boolean?: boolean;
      };

  /** One element of the view. Further fields ride along and come back
   *  through `owners`. A node whose `name` is null is a document node and
   *  stands for its one child. */
  export interface ChainNode {
    name: string | null;
    ns?: string | null;
    attrs?: readonly ChainAttribute[];
    children?: readonly ChainNode[];
  }

  export interface WriteChainOptions {
    /** The column the statement starts in (0). */
    indent?: number;
    /** The view variable (`view`). */
    variable?: string;
    /** The text in front of the factory call (`DATA(<variable>) = `). */
    assignment?: string;
    /** `attached`: one statement hanging off `factory(` (the default).
     *  `detached`: `factory( ).` on its own, the chain off the variable.
     *  `none`: the chain alone, for the inside of an existing chain. */
    factory?: "attached" | "detached" | "none";
    /** Write the `end( )`s that close the tree (false). */
    keepTrailingEnds?: boolean;
    /** The line ending of the file the chain goes into (`\n`). */
    eol?: string;
    /** The width a literal is split for (255). */
    maxLine?: number;
  }

  /** Four spaces a level - the step `chain-house-layout` checks. */
  export const STEP: number;
  /** ABAP's line limit, 255. */
  export const MAX_LINE: number;

  /** A value as an ABAP backtick literal. */
  export function abapLiteral(value: unknown): string;

  /** `value` as one or more literals, the first at most `first` characters
   *  as written, every further one at most `rest`. */
  export function literalPieces(value: unknown, first: number, rest?: number): string[];

  /** What the writer cannot write (a line break in a literal or a name), as
   *  a sentence - or undefined. */
  export function unwritable(tree: ChainNode): string | undefined;

  /** The attribute block of one control at `column`, one entry per
   *  attribute, the parameter column aligned. `verbatim` answers the text
   *  right of an attribute's name to keep as it is. */
  export function attributeLines<A extends ChainAttribute>(
    node: { attrs?: readonly A[] },
    column: number,
    options?: { verbatim?: (attr: A) => string | undefined; maxLine?: number; reserve?: number }
  ): string[];

  /** The statement that builds `tree`, in the house layout: its text, its
   *  lines, and per line the node it belongs to (null for a blank line and
   *  the factory line). Throws on a tree `unwritable( )` refuses. */
  export function writeChain<N extends ChainNode>(
    tree: N,
    options?: WriteChainOptions
  ): { text: string; lines: string[]; owners: Array<N | null> };
}

declare module "@abap2ui5/linter/fix" {
  import type { PropertyFinding } from "@abap2ui5/linter/properties";

  /** Rule ids whose findings can carry `fixes`. */
  export const FIXABLE: readonly string[];

  export function isFixable(finding: PropertyFinding | null | undefined): boolean;

  /** The most passes the CLI's `--fix` makes before it stops and says so
   *  (10, ESLint's bound): it re-checks what a pass changed and applies again
   *  until nothing changes. */
  export const MAX_FIX_PASSES: number;

  /** Rewrites every `\n` in the findings' fix texts to `\r\n` when `source`
   *  breaks its lines mostly with CRLF - and every `\r\n` to `\n` when a
   *  `crlf-line-ending` finding is among them (its fix turns the file into
   *  LF). The entry points apply it
   *  to what survives the rules block and the directives; a consumer
   *  assembling the pipeline itself applies it the same way. Mutates and
   *  returns `findings`. */
  export function matchLineEndings<T extends { type: string; fixes?: Array<{ start: number; end: number; text: string }> }>(
    findings: T[],
    source: string
  ): T[];

  /** Rewrite `source` with every fix the findings carry. Overlapping spans are
   *  deferred to the next pass rather than resolved by guesswork (the CLI's
   *  `--fix` repeats the pass until nothing changes). */
  export function applyFixes(
    source: string,
    findings: PropertyFinding[]
  ): {
    output: string;
    applied: number;
    /** Overlapping spans, left for the next `--fix` pass - not counting an
     *  edit inside text this pass deleted, which is gone with it. */
    deferred: number;
    /** The findings those deferred spans belong to (additive) - the count a
     *  report gives, since one finding can carry many spans. */
    deferredFindings: PropertyFinding[];
    /** Spans that do not address this source at all - a rule computing offsets
     *  against different text. A DEFECT in the linter, surfaced rather than
     *  swallowed; `ABAP2UI5LINT_STRICT_FIXES=true` makes it throw. */
    dropped: number;
    /** The findings whose fixes were applied (additive) - what a dry run lists. */
    findings: PropertyFinding[];
  };
}

declare module "@abap2ui5/linter/findings" {
  import type { PropertyFinding } from "@abap2ui5/linter/properties";

  /** error - the app breaks; warning - it will not survive the target
   *  system; hint - worth knowing, never wrong by itself. */
  export type Severity = "hint" | "warning" | "error";

  export const SEVERITIES: Severity[];

  /** Position on the severity ladder (0 = hint) for threshold comparisons. */
  export function severityRank(severity: string): number;

  /** Every rule id the linter can report - the registry a `rules` block and
   *  the extension's own rule-documentation links are validated against. */
  export const RULES: readonly string[];

  /** The pseudo-rule id render-gate failures are reported under. */
  export const RENDER_RULE: string;

  /** The severity a rule carries before any `rules` override. An id nothing
   *  classified answers "error" — a new rule is loud until it is deliberately
   *  quietened, never silently ignored. */
  export function defaultSeverityOf(type: string): Severity;

  /** The rule ids that are NOT emitted unless a `rules` entry asks for them.
   *  A house style handed to every consumer as a default is precisely what
   *  such a rule's own documentation argues against, and its fixes span a
   *  whole chain, so it would defer every other rule's fix inside one. */
  export const OPT_IN: ReadonlySet<string>;

  /** Whether a `rules` block switches an opt-in rule on. */
  export function isOptInEnabled(
    rules: Record<string, unknown> | null | undefined,
    type: string
  ): boolean;

  /** The parsed `rules` entry for the render gate's pseudo-rule, or null.
   *  Render errors are strings rather than findings, so applyRules never sees
   *  them and the caller applies this to a result's `renderErrors` instead. */
  export function renderRuleConfig(rules: Record<string, unknown> | null | undefined): {
    off?: boolean;
    severity?: string;
    exclude?: RegExp[];
  } | null;

  /** 1-based line/column of a character offset, or null when the offset is
   *  not a position in the source. */
  export function positionAt(
    source: string,
    offset: number
  ): { line: number; column: number } | null;

  /** ABAP's hard limit on a source line, and therefore abapGit's. Not a style
   *  setting and not configurable: over it the object does not import. */
  export const LINE_LIMIT: number;

  /** The conventional namespace-prefix -> library pairs an
   *  undeclared-namespace fix may assume. Closed by convention: anything else
   *  could mean any library, and a fix that has to guess is worse than the
   *  finding. */
  export const KNOWN_NS: Readonly<Record<string, string>>;

  export function severityOf(finding: { type: string; severity?: Severity }): Severity;

  export function describe(finding: PropertyFinding): string;

  /** Adds severity, message and (where the gate recorded an offset)
   *  line/column, in place. */
  export function annotate<T extends PropertyFinding>(
    findings: T[],
    source: string
  ): T[];

  /** Drops the findings a `rules` entry switched off (or excluded for this
   *  file) and applies its severity overrides. */
  export function applyRules<T extends PropertyFinding>(
    findings: T[],
    rules: Record<string, unknown> | undefined,
    file?: string
  ): T[];

  /** The `abap2ui5lint-disable…` directives of a source, or null when it
   *  holds none. `suppresses` remembers which directive answered, so that
   *  `findings()` afterwards names the ones nothing asked (`unused-directive`)
   *  and the ids no rule has (`unknown-directive-rule`). */
  export function parseDirectives(
    source: string,
    /** `ran(id)`: whether the rule ran on this source - an id that did not
     *  is never reported as an unused directive. Default: every rule ran.
     *  `gatesRan`: false when the run left a whole gate out (the property
     *  walk) - a BARE directive is then unjudged too. Default: true. */
    opts?: { ran?: (id: string) => boolean; gatesRan?: boolean }
  ): {
    suppresses(line: number, rule: string, own?: unknown): boolean;
    findings(): PropertyFinding[];
    stillUnused(directive: unknown): boolean;
  } | null;

  /** Drops the findings an `abap2ui5lint-disable…` directive in the source
   *  suppresses, and adds the findings about the directives themselves
   *  (`unknown-directive-rule`, `unused-directive`) - those go through the
   *  `rules` block and the directives too. Returns the input array unchanged
   *  when the source holds no directive. */
  export function applyDirectives<T extends PropertyFinding>(
    findings: T[],
    source: string,
    /** `ran(id)`: whether the caller ran the rule (a gate it switched off
     *  did not); a rule the `rules` block turns off never counts as run. A
     *  directive naming a rule that did not run is not `unused-directive`.
     *  `stoodDown`: rules that ran and withdrew their verdict on this source
     *  (unused-namespace-declaration over a view it could not fully see) - a
     *  directive naming one is unjudged as well. */
    opts?: { rules?: Record<string, unknown>; file?: string; ran?: (id: string) => boolean; stoodDown?: string[] }
  ): (T | PropertyFinding)[];

  /** Whether the `rules` block lets `id` report on `file` at all - not off,
   *  not excluded for the file, and asked for when it is an opt-in rule. */
  export function ruleRuns(rules: Record<string, unknown> | undefined, id: string, file?: string): boolean;

  /** Whether one of `patterns` matches `file` in any of its spellings - as
   *  given, absolute, relative to the cwd, with `/` separators. The reading
   *  every path pattern of a config gets: `rules[id].exclude`, `ignore` and
   *  `rules['render-error'].exclude`. */
  export function pathMatches(patterns: RegExp[] | null | undefined, file?: string): boolean;

  /** Attaches the undeclared-namespace fix for conventional prefixes - the
   *  same fixes the CLI attaches, for gates that replicate the pipeline. */
  export function attachNamespaceFixes<T extends PropertyFinding>(
    findings: T[],
    source: string
  ): T[];

  /** Attaches the unused-namespace-declaration fix - the declaring `a( )`
   *  call deleted with its line, only where the call has the line to itself. */
  export function attachUnusedNamespaceFixes<T extends PropertyFinding>(
    findings: T[],
    source: string
  ): T[];

  /** Attaches the json-bind-on-scalar-property fix - the `json = abap_true`
   *  argument deleted from the reported attribute's `_bind( )`. Judged on the
   *  reconstructed view, so the source span is found here. */
  export function attachJsonBindFixes<T extends PropertyFinding>(
    findings: T[],
    source: string
  ): T[];

  /** Attach the external-link-without-target fix: a `target` call written behind the href's own `a( )` call. */
  export function attachTargetFixes<T extends PropertyFinding>(
    findings: T[],
    source: string
  ): T[];

  /** Attach the duplicate-property fix where the second attribute write
   *  repeats the first (same call text, blanks aside): the second call is
   *  deleted. Reads the `firstOffset` the reconstructor records. */
  export function attachDuplicatePropertyFixes<T extends PropertyFinding>(
    findings: T[],
    source: string
  ): T[];

  /** Attach the excess-shut fix: the `->end( )` call the finding sits on is deleted. */
  export function attachExcessShutFixes<T extends PropertyFinding>(
    findings: T[],
    source: string
  ): T[];

  /** Attaches the did-you-mean fix a finding carries as `written`/
   *  `suggestion` but no span for (the view-side rules): the written name is
   *  found from the finding's offset on and rewritten. `xml: true` searches
   *  the raw text instead of the comment-scrubbed ABAP. */
  export function attachSuggestionFixes<T extends PropertyFinding>(
    findings: T[],
    source: string,
    options?: { xml?: boolean }
  ): T[];

  /** Every fix the pipeline attaches after the rules ran, in one call - what
   *  a gate replicating the pipeline should call. */
  export function attachSourceFixes<T extends PropertyFinding>(
    findings: T[],
    source: string
  ): T[];
}

declare module "@abap2ui5/linter/rule-docs" {
  /** The prose behind a rule id: what the defect is and what the fix looks
   *  like. The one-line `message` on a finding has to stand on its own in a
   *  terminal; this is the paragraph that does not fit there. */
  export interface RuleDoc {
    /** Which group the rule appears under on the rules page. */
    category: string;
    /** One line - the README table cell. */
    summary: string;
    /** The paragraph: why the defect matters and how to fix it. */
    detail: string;
    /** Optional: the shortest source that triggers the rule. */
    example?: string;
    /** Optional: the same source, fixed - the other half of `example`. */
    remedy?: string;
    /** Optional: what `--fix` does to it, for a rule listed in FIXABLE. */
    fixNote?: string;
  }

  /** Keyed by rule id - every id in the `RULES` registry has an entry, plus
   *  the render gate's pseudo-rule. Read from the rules' card modules, which
   *  only this entry imports: `./check` and the other judging entries carry
   *  no card text, so a browser bundle that shows a card imports it here. */
  export const RULE_DOCS: Record<string, RuleDoc>;

  export const CATEGORIES: { id: string; title: string; blurb: string }[];

  /** The published rule reference the two helpers below address. */
  export const RULES_PAGE: string;

  /** The card for one rule: what it means, how severe it is, how to waive it. */
  export function ruleUrl(id: string): string;

  /** The before/after pair inside that card - what a report deep-links at. */
  export function ruleExampleUrl(id: string): string;
}

declare module "@abap2ui5/linter/config" {
  /** The badge kinds a config's `badge` can name (also on
   *  "@abap2ui5/linter/report"). */
  export const BADGE_KINDS: readonly ["corpus", "checks"];
  /** File names discovered, in order - jsonc first. */
  export const CONFIG_NAMES: string[];
  export const CONFIG_NAME: string;

  /** Every key the config file recognizes. A key outside this set fails
   *  loudly — a typo that silently changes nothing is worse than an error. */
  export const KNOWN: ReadonlySet<string>;

  /** JSONC -> JSON: strips comments and trailing commas, string-safe. */
  export function stripJsonc(text: string): string;

  /** Walks from `dir` upward, returns the first config file or null. */
  export function findConfigFrom(dir: string): string | null;

  /** Discovery for a CLI run: from cwd and from each given path. */
  export function findConfig(cwd: string, paths?: string[]): string | null;

  export interface LintConfig {
    paths?: string[];
    /** Repo-level regex patterns: a path a directory walk reaches and one of
     *  these matches is not collected. The counterpart of `rules[id].exclude`,
     *  which is per rule. */
    ignore?: string[];
    minUi5?: string;
    deprecatedAt?: string;
    abap2ui5?: string;
    distribution?: string;
    allow?: string[];
    render?: boolean;
    properties?: boolean;
    /** Collect every .clas.abap and judge a class that builds no view by the
     *  source-side rules alone (checkSourceRules). Default false. */
    allClasses?: boolean;
    failOn?: string;
    rules?: Record<string, unknown>;
    /** Path of the adoption baseline, relative to the config file. */
    baseline?: string;
  }

  /** Parses and validates a config file. Throws with a precise message on
   *  bad input - an unknown key or rule id fails loudly by design. */
  export function loadConfig(file: string): LintConfig;

  /** The same parse and the same validation, from TEXT rather than from a
   *  file - for a consumer that fetched `abap2ui5lint.jsonc` over an API and
   *  still has to reach the verdict the CLI would. `name` only appears in the
   *  error messages. */
  export function parseConfig(name: string, text: string): LintConfig;

  /** Fills `opt` from the config, never overriding a key in `seen` (the
   *  options the CLI set explicitly). allow lists merge. */
  export function applyConfig<T extends Record<string, unknown>>(
    opt: T,
    seen: Set<string>,
    cfg: LintConfig
  ): T;
}

declare module "@abap2ui5/linter/baseline" {
  import type { PropertyFinding } from "@abap2ui5/linter/properties";

  /** The stable identity of a finding - line-free, so moved code stays
   *  matched. `relativeFile` is relative to the baseline file's directory. */
  export function findingKey(relativeFile: string, f: PropertyFinding): string;

  /** A key as findingKey( ) writes it today: a key written before ten
   *  position-carrying rules moved the offset/line number out of `value` /
   *  `member` has it dropped; any other key is returned unchanged.
   *  loadBaseline, applyBaseline and updateBaseline apply it themselves. */
  export function migrateKey(key: string): string;

  /** The directory keys are computed against: where the baseline file lives. */
  export function baselineBase(file: string): string;

  /** Parses a baseline file into key -> count. Throws on bad input. */
  export function loadBaseline(file: string): Map<string, number>;

  /** Drops the findings the baseline covers (mutates each result's
   *  findings). Stale entries are the caller's to fail on - only entries of a
   *  file in `results`, of a file under a path in `scope` (the files and
   *  directories the run walked), or of a file gone from disk can be stale:
   *  an entry of a file the run did not look at was not looked for. */
  export function applyBaseline(
    results: Array<{ file?: string; findings: PropertyFinding[] }>,
    baseline: Map<string, number>,
    baseDir?: string,
    options?: { scope?: string[]; falsePositives?: Map<string, string> | null }
  ): {
    suppressed: number;
    byRule: Record<string, number>;
    stale: Array<{ key: string; count: number }>;
    /** The suppressed findings of the entries `falsePositives` marks. */
    falsePositives: Array<{ key: string; reason: string; file?: string; finding: PropertyFinding }>;
  };

  /** The entries a baseline file marks as false positives
   *  (`"falsePositives": { "<key>": "<why the code is correct>" }`):
   *  finding-key -> reason. Empty without the block; throws like
   *  loadBaseline( ) on a mark that is no entry. */
  export function loadFalsePositives(file: string): Map<string, string>;

  /** The file part of a baseline key. */
  export function keyFile(key: string): string;

  /** `--update-baseline` over an existing map: the entries of the linted
   *  files, and of every file under a path in `scope`, are replaced by
   *  `results`; every other file's are kept (unless the file is gone from
   *  disk). */
  export function updateBaseline(
    previous: Map<string, number> | null | undefined,
    results: Array<{ file?: string; findings: PropertyFinding[] }>,
    baseDir?: string,
    options?: { scope?: string[] }
  ): Map<string, number>;

  /** Freeze the current findings as accepted debt (key -> count). */
  export function buildBaseline(
    results: Array<{ file?: string; findings: PropertyFinding[] }>,
    baseDir?: string
  ): Map<string, number>;

  export function writeBaseline(file: string, map: Map<string, number>, options?: { falsePositives?: Map<string, string> | null }): void;
}

declare module "@abap2ui5/linter/report" {
  import type { CheckResult } from "@abap2ui5/linter";
  import type { Severity } from "@abap2ui5/linter/findings";

  export const FORMATS: readonly string[];

  /** NO_COLOR / FORCE_COLOR are honoured before the TTY check. */
  export function colorEnabled(stream?: { isTTY?: boolean }): boolean;

  /** Source-quoted text made safe for a terminal: a tab or line break
   *  becomes a blank, every other C0/C1 control, DEL and the bidi
   *  override/isolate characters a visible `\xNN` / `\uNNNN`. What the
   *  stylish report and the annotations print a message through. */
  export function terminalSafe(text: unknown): string;

  /** The distinct rules a run reported, in the order a reader first meets
   *  them - what every format's reference block is built from. */
  export function rulesReported(
    results: CheckResult[],
    quiet?: boolean,
  ): { rule: string; severity: Severity }[];

  export interface Problem {
    line?: number;
    column?: number;
    severity: Severity;
    message: string;
    rule: string;
  }

  /** One flat, source-ordered list of a result's findings + render errors. */
  export function problemsOf(result: CheckResult): Problem[];

  export interface Summary {
    files: number;
    skipped: number;
    totals: { error: number; warning: number; hint: number };
    problems: number;
    /** Filled in by the caller once the fail threshold is applied. */
    failing?: number;
  }

  export function summarize(results: CheckResult[]): Summary;

  /** `6 problems (3 errors, 2 warnings, 1 hint)` — null when clean. */
  export function countLine(totals: Summary["totals"]): string | null;

  export function contextLine(
    opt: { distribution?: string; minUi5?: string; failOn?: string },
    summary: Summary,
    snapshot?: string
  ): string;

  export interface FormatOptions {
    quiet?: boolean;
    color?: boolean;
    verbose?: boolean;
    context?: string;
    [key: string]: unknown;
  }

  export function formatStylish(results: CheckResult[], summary: Summary, opt?: FormatOptions): string;
  /** The `schemaVersion` --format json writes: raised only when a field is
   *  removed or retyped. */
  export const JSON_SCHEMA_VERSION: number;
  /** Where the published schema of --format json lives inside the package:
   *  `data/report.schema.json` (also the `./report-schema` subpath). */
  export const REPORT_SCHEMA_FILE: string;
  /** The URL of a release's report schema - the schema's `$id` and the
   *  document's `$schema`; the installed version without an argument. Null
   *  when no version is known. */
  export function reportSchemaUrl(version?: string | null): string | null;
  /** The frozen --json contract: may grow keys, never lose or rename them. */
  export function formatJson(results: CheckResult[], summary: Summary, opt?: FormatOptions): string;
  export function formatMarkdown(results: CheckResult[], summary: Summary, opt?: FormatOptions): string;
  /** SARIF 2.1.0. */
  export function formatSarif(results: CheckResult[]): string;
  /** checkstyle XML — one <file> per result, one <error> per problem. */
  export function formatCheckstyle(results: CheckResult[]): string;
  /** JUnit XML — one <testsuite> per file, one failing <testcase> per problem. */
  export function formatJunit(results: CheckResult[]): string;

  /** GitHub workflow-command lines that annotate findings onto the diff. */
  export function githubAnnotations(results: CheckResult[], opt?: FormatOptions): string[];

  /** Every id the rules page has a card for (the registry plus `render-error`),
   *  in the page's order: category by category, alphabetical within one. */
  export function ruleIndex(): { id: string; title: string; blurb: string; ids: string[] }[];

  /** `--explain <id>…`: summary, detail, fix note, before/after pair and card
   *  URL per id, wrapped for a terminal. Every id must be one ruleIndex lists. */
  export function formatExplain(ids: string[], opt?: { color?: boolean; width?: number }): string;

  /** `--explain` with no id: every rule id with its summary, one per line,
   *  under the page's category headings. */
  export function formatRuleIndex(opt?: { color?: boolean }): string;

  /** The stderr line after a report with findings that names
   *  `abap2ui5lint --explain <id>…` for the first ids reported — null unless a
   *  terminal is reading (`tty`), or in --quiet, or beside a machine format. */
  export function explainFooter(
    results: CheckResult[],
    opt?: { quiet?: boolean; format?: string; tty?: boolean; limit?: number },
  ): string | null;

  /** What the run looked at, aggregated from the per-result profiles. */
  export interface RunStats {
    abap: number;
    xml: number;
    /** ABAP files that actually build a view. */
    builder: number;
    /** Builder classes whose reconstruction produced no document at all. */
    emptyViews: number;
    /** App classes whose view is built in another class - no view judged. */
    appsWithoutView: number;
    /** Of emptyViews, the APP classes (`CheckResult.emptyView`) - what
     *  `--fail-on-unresolved` counts. */
    emptyApps: number;
    /** Class includes and classes that are no app and build no view, read
     *  only for the abap2UI5 interface methods they implement (removed-api). */
    interfaceOnly: number;
    documents: number;
    controls: number;
    aggregations: number;
    attributes: number;
    bindings: number;
    icons: number;
    depth: number;
    /** Binding paths asked about, and those left unjudged (see ResultStats). */
    paths: number;
    pathsOpaque: number;
    /** Sources whose view was read in part, and the values and calls the
     *  reconstructor left out of it (its `unresolved` / `unparsed` notes). */
    readInPart: number;
    unread: number;
    rendered: number;
    renderSkipped: number;
    /** Control name -> occurrences. */
    types: Map<string, number>;
    /** Rule id -> reported problems. */
    rules: Map<string, number>;
    /** Rule id -> findings the gate PRODUCED, counted before the rules
     *  block, directives and baseline suppressed anything — a fully
     *  baselined corpus still says which rules fired on it. */
    ruleHits: Map<string, number>;
    /** The results' `timings`, added up (empty without `timing`). */
    timings: Map<string, number>;
    /** The abap2UI5 release the sources need at least - the newest `since`
     *  among the dated names they use - and those names over all results,
     *  newest first; null when no source uses one. The run summary's
     *  `abap2UI5` row, and `stats.abap2ui5` of `--format json`. */
    abap2ui5: { minimum: string; uses: import("@abap2ui5/linter").Abap2ui5Use[] } | null;
  }

  export function runStats(results: CheckResult[]): RunStats;
  /** The run summary's `abap2UI5` row for `RunStats.abap2ui5`: `1.151.0 or
   *  later - component_path( ) and 2 more`, with whether a configured
   *  release is enough; "" without a dated name. */
  export function abap2ui5Row(info: RunStats["abap2ui5"], configured?: string | null): string;
  /** The `slowest` line of --timing: the top entries with their share. */
  export function slowest(timings: Map<string, number>, top?: number): string;

  /** `a 12, b 7, +3 more` — the head of a count map, longest first. */
  export function topOf(map: Map<string, number>, limit?: number): string;

  /** The run summary as [label, value] rows. */
  /** After "N classes produced none": which of them --fail-on-unresolved
   *  fails on (the app classes) - '' when none is an app class. */
  export function emptyAppsHint(stats: RunStats): string;
  /** What --fail-on-unresolved fails on, or null when nothing. */
  export function unresolvedVerdict(stats: RunStats): {
    readInPart: number; unread: number; emptyViews: number; line: string;
  } | null;
  export function statsRows(stats: RunStats, summary: Summary, opt?: FormatOptions): [string, string][];
  /** The same rows, dim and aligned, for the terminal. */
  export function formatStats(stats: RunStats, summary: Summary, opt?: FormatOptions): string[];

  export interface Progress {
    /** Milliseconds per phase, filled whether or not anything was printed. */
    times: Record<string, number>;
    update(event: { phase: string; done: number; total: number; file?: string; pages?: number; skipped?: boolean }): void;
    finish(): void;
  }

  /** Live gate progress on stderr — a rewriting line, or one collapsed log
   *  group per gate inside GitHub Actions. */
  export function createProgress(opt?: {
    enabled?: boolean;
    stream?: { write(text: string): unknown; isTTY?: boolean };
    github?: boolean;
  }): Progress;

  /** The two badges a run can write: what the corpus IS, and what the gate
   *  said about it. */
  export const BADGE_KINDS: readonly ["corpus", "checks"];

  /** A shields.io endpoint object for the run — nothing but the keys that
   *  schema defines, or shields renders the badge as "invalid". */
  export function badgeEndpoint(
    summary: Summary,
    stats: RunStats,
    opt?: {
      kind?: "corpus" | "checks";
      label?: string;
      logo?: string | null;
      labelColor?: string;
      /** the run's `rules` config — what it switched off is not counted as passed */
      rules?: Record<string, unknown>;
    }
  ): Record<string, unknown>;
}

declare module "@abap2ui5/linter/formatters" {
  /** The named module the curated formatters live in (core:require target). */
  export const FORMATTER_MODULE: string;

  /** The curated formatter export surface — mirrored by the render harness,
   *  judged by the uncurated-formatter rule. */
  export const CURATED_FORMATTERS: readonly string[];

  /** The named module the synchronous control callbacks live in
   *  (z2ui5/model/clipboard - CopyProvider.extractData). */
  export const CLIPBOARD_MODULE: string;

  /** The clipboard module's export surface — mirrored by the render harness. */
  export const CLIPBOARD_CALLBACKS: readonly string[];
}

declare module "@abap2ui5/linter/icons" {
  import type { PropertyFinding } from "@abap2ui5/linter/properties";

  /** The icon registry as `loadIcons` returns it: the release each name
   *  arrived in, the ones that left again, and the oldest release the data
   *  covers. */
  export interface IconData {
    /** Oldest release the registry was built from - nothing before it can be
     *  judged. */
    floor: string;
    /** The UI5 version the data was generated from. */
    ui5Version: string;
    /** lower-cased icon name -> the release it appeared in. */
    since: Map<string, string>;
    /** lower-cased icon name -> the release it was removed in. */
    removed: Map<string, string>;
  }

  /** The registry, parsed once per path. A file that cannot be read yields an
   *  EMPTY registry rather than throwing: the icon rules are one gate among
   *  many and a partial install must not take the property gate down with it.
   *  An empty registry reports nothing, which is the same "no guessing" the
   *  rest of the linter follows - so a caller that needs to KNOW the data
   *  arrived checks `since.size` itself. */
  export function loadIcons(file?: string): IconData;

  /**
   * Every `sap-icon://` in a piece of source - ABAP with comments already
   * scrubbed, or raw view XML - judged against the target release.
   *
   * A text scan rather than a view-tree walk, on purpose: an icon name
   * travels as data (a bound column, a constant, a status-to-icon mapping) at
   * least as often as it travels as an attribute, and those never reach the
   * tree the property gate walks.
   *
   * Both entry points call it - `checkAbapRules` for classes, `checkXmlSource`
   * for raw XML - and it is exported for the callers that assemble the
   * pipeline themselves rather than through `checkAbapSource`, which is what
   * a consumer feeding the metadata snapshot in by hand has to do (the VS Code
   * extension's in-process gate: its host may have no filesystem, so it cannot
   * hand the linter a path).
   *
   * `iconData` overrides the registry, for a caller that loaded it from
   * somewhere other than a file. `xml: true` says the text is view XML, whose
   * `<!-- … -->` comments are blanked before the scan (offsets kept) - the
   * ABAP entry point hands its source over with the comments already scrubbed.
   */
  export function checkIcons(
    text: string,
    opts?: { minUi5?: string; iconData?: IconData; xml?: boolean; timings?: Map<string, number> | null }
  ): PropertyFinding[];
}

declare module "@abap2ui5/linter/portable" {
  import type { PropertyFinding } from "@abap2ui5/linter/properties";
  import type { ViewNode } from "@abap2ui5/linter/reconstruct";

  /**
   * The abap2UI5 protocol's portable view profile as JSON
   * (abap2UI5/protocol profiles/portable-v1.json, vendored verbatim as
   * data/portable-v1.json). Only the keys the rule reads are typed; the
   * file carries more (usage counts, the Web Components mapping).
   */
  export interface PortableProfile {
    version?: number;
    documentRoots?: string[];
    namespaces?: string[];
    excludedNamespaces?: string[];
    universalAttributes?: string[];
    controls?: Record<string, {
      properties?: Array<string | { name: string }>;
      aggregations?: Array<string | { name: string }>;
      events?: Array<string | { name: string }>;
      defaultAggregation?: string;
      tolerated?: boolean;
      [key: string]: unknown;
    }>;
    bindingForms?: Record<string, unknown>;
    eventParameters?: Record<string, Record<string, string[]>>;
    /** Before the protocol's decision Q10 `allowed` is one list; after it
     *  the client-API names and the wire actions are separate - both shapes
     *  are read (clientApiActionsOf, wireActionsOf). */
    frontendActions?: Record<string, unknown>;
    clientApi?: { allowed?: string[]; excluded?: string[]; [key: string]: unknown };
    [key: string]: unknown;
  }

  /** The profile turned into the sets the rule asks - internal shape. */
  export interface NormalizedPortableProfile {
    version: number | null;
    documentRoots: Set<string>;
    namespaces: Set<string>;
    excludedNamespaces: string[];
    universal: Set<string>;
    controls: Map<string, { properties: Set<string>; aggregations: Set<string>; events: Set<string>; tolerated: boolean }>;
    objectKeys: Set<string>;
    types: Set<string>;
    formatters: Set<string>;
    devicePaths: Set<string>;
    formatOptions: Set<string>;
    constraints: Set<string>;
    grammar: { operators: Set<string>; members: Set<string>; functions: Set<string>; literals: Set<string> };
    eventParameters: Record<string, Record<string, string[]>>;
    clientActions: Set<string>;
    wireActions: Set<string>;
    globals: Record<string, Set<string>>;
    excludedCalls: Array<{ method: string; param: string | null; entry: string }>;
  }

  export type PortableReason =
    | "control" | "custom-control" | "member" | "binding" | "expression"
    | "event-wire" | "event-argument" | "frontend-action" | "nested-view" | "client-api";

  export interface PortableFinding extends PropertyFinding {
    type: "portable-app";
    /** Which part of the profile the finding misses. */
    reason: PortableReason;
    /** member: property | aggregation | event | association | attribute
     *  (from the snapshot, when one was handed in). */
    kind?: string | null;
    /** control: the namespace outside the profile, when that is why. */
    namespace?: string | null;
  }

  export const PORTABLE_RULE: "portable-app";
  export const PORTABLE_REASONS: readonly PortableReason[];
  /** file: URL of the vendored profile (data/portable-v1.json). */
  export const PORTABLE_PROFILE_URL: URL;

  /** The client-API action names a profile allows (what an app hands to
   *  follow_up_action( ) / _event_client( )), from either shape of
   *  `frontendActions`. */
  export function clientApiActionsOf(profile: PortableProfile): string[];
  /** The action names a frontend receives on the wire (a raw view's
   *  `.eF('…')`). */
  export function wireActionsOf(profile: PortableProfile): string[];
  export function normalizeProfile(profile: PortableProfile): NormalizedPortableProfile;
  /** The top-level `{…}` segments of an attribute value (`\{` is text). */
  export function bindingSegments(value: string): string[];
  /** The constructs of an expression binding's body outside the grammar. */
  export function expressionViolations(body: string, profile: NormalizedPortableProfile): string[];
  /** Every construct of one attribute value outside the binding forms. */
  export function bindingViolations(value: string, profile: NormalizedPortableProfile): Array<{ reason: "binding" | "expression"; value: string }>;
  /** What is outside the profile in one event-argument descriptor. */
  export function argumentViolations(arg: string, profile: NormalizedPortableProfile, control?: string | null, event?: string | null): string[];

  /**
   * Judge one source against the portable profile: the documents (`nodes` -
   * prepareAbap( ).nodes, or [parseXml( xml )]) and, for an ABAP class
   * (`abap: true`), its client calls. `data` (the metadata snapshot) only
   * names the kind of an unlisted member. Raw findings - annotate( ) them.
   * `checkAbapSource`/`checkXmlSource` call it when the `rules` block switches
   * `portable-app` on.
   */
  export function checkPortable(opts: {
    nodes?: ViewNode[];
    source?: string;
    abap?: boolean;
    data?: unknown;
    profile: PortableProfile;
  }): PortableFinding[];
}

declare module "@abap2ui5/linter/schema" {
  /**
   * data/abap2ui5lint.schema.json — the JSON Schema of abap2ui5lint.jsonc
   * (generated by scripts/generate-schema.mjs, gated by npm test). What an
   * editor completes against; the exports map serves it as `./schema`.
   */
  const schema: Record<string, unknown>;
  export default schema;
}

declare module "@abap2ui5/linter/report-schema" {
  /**
   * data/report.schema.json — the JSON Schema (draft-07) of the document
   * `abap2ui5lint --format json` prints and `--json-out` writes (generated
   * by scripts/generate-report-schema.mjs, gated by npm test). The document
   * names it in `$schema`; the exports map serves it as `./report-schema`.
   */
  const schema: Record<string, unknown>;
  export default schema;
}

declare module "@abap2ui5/linter/compat" {
  /**
   * data/compat.json — the ecosystem compatibility record (generated by
   * scripts/generate-compat.mjs, gated by npm test). Which abap2UI5 framework
   * releases this linter line understands, and the UI5 range its snapshot
   * covers; read by app-template's pin checks and the VS Code extension.
   */
  export interface Compat {
    /** What the file is, who reads it and how it is regenerated. */
    note: string;
    /** This package's version (package.json). */
    linter: string;
    framework: {
      /** The oldest abap2UI5 release whose released client API the rules assume. */
      minimum: string;
      /** The abap2UI5 release the hand-maintained mirrors in lib/ were last synced against. */
      mirrored: string;
    };
    ui5: {
      /** The default UI5 version the gate judges against (`--ui5`). */
      floor: string;
      /** The `ui5Version` of data/properties.json — the gate knows nothing newer. */
      snapshot: string;
    };
  }
  const compat: Compat;
  export default compat;
}

declare module "@abap2ui5/linter/project-index" {
  /** The object an abapGit file belongs to, lower case
   *  (`src/z2ui5_t_26.tabl.xml` -> `z2ui5_t_26`), or null for a file that is
   *  no object's. */
  export function objectNameOf(file: string): string | null;
  /** Every object defined under `paths` (files or directories), lower case,
   *  sorted and unique - the `ownObjects` option. Reads file names only. */
  export function ownObjectsOf(paths: readonly string[]): string[];
}

declare module "@abap2ui5/linter/false-positive" {
  import type { PropertyFinding } from "@abap2ui5/linter/properties";
  /** Where a false positive is reported. */
  export const ISSUES_URL: string;
  /** The lines around `line` (1-based) of `source`, '' when unknown. */
  export function sourceExcerpt(source: string | null, line: number, context?: number): string;
  /** The issue for one finding marked as a false positive: the sections of
   *  the repository's false-positive template, filled in, and the link that
   *  opens GitHub's form with them. Sends nothing. */
  export function falsePositiveIssue(input: {
    finding: PropertyFinding;
    file?: string | null;
    reason: string;
    source?: string | null;
    version?: string | null;
    ui5?: string | null;
    distribution?: string | null;
  }): { title: string; body: string; url: string };
}

declare module "@abap2ui5/linter/abap-model" {
  /** One token of a class, with its offsets into the source. A literal's
   *  `text` is the literal as written; `upper` is the text folded to upper
   *  case ('' for a literal). */
  export interface AbapToken {
    kind: "word" | "literal" | "op" | "pragma";
    text: string;
    upper: string;
    start: number;
    end: number;
  }
  /** The tokens up to a period. `keyword` is the first word in upper case
   *  ('' when the statement starts with something else), `chained` says
   *  `KEYWORD: a, b.`, `end` is the offset after the period. */
  export interface AbapStatement {
    index: number;
    tokens: AbapToken[];
    keyword: string;
    chained: boolean;
    pragmas: string[];
    start: number;
    end: number;
  }
  export interface AbapDeclaration {
    name: string;
    kind: "data" | "class-data" | "constant" | "static" | "inline" | "field-symbol";
    structure: boolean;
    /** The type as written, lower case ('' for a structure or an inline declaration). */
    type: string;
    readOnly: boolean;
    start: number;
  }
  export interface AbapAttribute extends AbapDeclaration {
    visibility: "public" | "protected" | "private" | null;
    class: string;
  }
  export interface AbapParameter {
    name: string;
    direction: "importing" | "exporting" | "changing" | "returning";
    byValue: boolean;
    type: string;
    start: number;
  }
  export interface AbapSignature {
    name: string;
    static: boolean;
    params: AbapParameter[];
    visibility: "public" | "protected" | "private" | null;
    class: string;
    start: number;
  }
  export interface AbapClassPart {
    name: string;
    part: "definition" | "implementation";
    start: number;
    end: number;
    sections: Array<{ visibility: "public" | "protected" | "private"; start: number; end: number }>;
    attributes: AbapAttribute[];
    signatures: AbapSignature[];
  }
  export interface AbapMethod {
    /** The name without an interface prefix (`main`). */
    name: string;
    /** The name as written (`z2ui5_if_app~main`), lower case. */
    fullName: string;
    class: string;
    start: number;
    bodyStart: number;
    end: number;
    statements: AbapStatement[];
    locals: AbapDeclaration[];
  }
  /** One reading of a class, shared by every rule that asks. */
  export interface AbapModel {
    readonly source: string;
    /** Comments blanked. */
    readonly src: string;
    /** Comments and literal contents blanked. */
    readonly code: string;
    readonly tokens: AbapToken[];
    readonly statements: AbapStatement[];
    readonly classes: AbapClassPart[];
    readonly methods: AbapMethod[];
    readonly attributes: AbapAttribute[];
    statementsOf(...keywords: string[]): AbapStatement[];
    next(statement: AbapStatement): AbapStatement | null;
    previous(statement: AbapStatement): AbapStatement | null;
    methodAt(offset: number): AbapMethod | null;
    classAt(offset: number): AbapClassPart | null;
    sectionAt(offset: number): "public" | "protected" | "private" | null;
    attribute(name: string): AbapAttribute | null;
    /** The declared signature of a method (with or without an interface
     *  prefix), null for one this source does not declare. */
    signature(name: string): AbapSignature | null;
    /** What `name` is at `offset`: a local of the method there, one of its
     *  parameters, an attribute - in ABAP's order - or null. */
    resolve(name: string, offset: number): (AbapDeclaration | AbapAttribute | (AbapParameter & { kind: "parameter" })) & { origin: "local" | "parameter" | "attribute" | "snippet" } | null;
    text(span: { start: number; end: number }): string;
  }
  /** The model of `source` - read once, kept for the last few sources. */
  export function abapModel(source: string): AbapModel;
  /** One token list per element of a chained statement; the tokens behind
   *  the keyword as the single element of any other. */
  export function elementsOf(statement: AbapStatement): AbapToken[][];
  /** The index of the first token, for every place the WORDS `words`
   *  (upper case) stand one after another. */
  export function findWords(tokens: AbapToken[], words: readonly string[]): Generator<number>;
  /** The statements of a source as `{ text, offset }` - the shape of
   *  `splitStatements( )` - and their `tokens` (offsets into the source),
   *  with the boundaries of the model, which end a statement with a
   *  parenthesis too many or too few at its period instead of running into
   *  the statements behind it. Frozen. */
  export function statementSpans(source: string): readonly { readonly text: string; readonly offset: number; readonly tokens: readonly AbapToken[] }[];
}

declare module "@abap2ui5/linter/rule" {
  import type { AbapModel } from "@abap2ui5/linter/abap-model";
  export const SEVERITIES: readonly ["error", "warning", "hint"];
  export type Scope = "class" | "app" | "document" | "node" | "tree" | "wire" | "icon" | "file" | "directive";
  export const SCOPES: readonly ["class", "app", "document", "node", "tree", "wire", "icon", "file", "directive"];
  /** The scopes whose rules are run from the registry by runRules( ), not
   *  by a visitor: class, app, document. */
  export const DISPATCHED_SCOPES: readonly ["class", "app", "document"];
  /** What a rule's check is handed. */
  export interface RuleContext {
    model: AbapModel;
    source: string;
    report(finding: Record<string, unknown>): void;
    options?: Record<string, unknown>;
    enabled?(id: string): boolean;
  }
  /** One rule, written in one place: registry entry, sentence, check. Its
   *  card - the prose a reader is shown - is a file of its own beside it
   *  (`lib/rules/<id>.card.mjs`, `defineCard( )`), so what only judges a
   *  view bundles none of it; `defineRule( )` refuses a card field. */
  export interface RuleDefinition {
    id: string;
    severity: "error" | "warning" | "hint";
    category: string;
    /** Dispatched from the registry: 'class' for every class, 'app' once
     *  per app class over its facts, 'document' once per view document after
     *  the walk. Visited, at the place a reader calls it: 'node' per view
     *  node in the property walk, 'tree' by the reconstructor, 'wire' per
     *  frontend wire, 'icon' per icon name, 'file' once per checked file,
     *  'directive' per abap2ui5lint- directive. */
    scope: Scope;
    /** True for a rule whose findings can carry a fix; its card then has a
     *  `fixNote`. Default false. */
    fixable?: boolean;
    optIn?: boolean;
    /** False for a rule whose findings are never merged with an equal one
     *  (one per chain). Default true. */
    collapse?: boolean;
    message(finding: Record<string, any>): string;
    check(context: RuleContext): void;
  }
  export type Rule = Readonly<RuleDefinition & { optIn: boolean; fixable: boolean; collapse: boolean }>;
  /** Validate and freeze a definition; throws with the rule's id. */
  export function defineRule(definition: RuleDefinition): Rule;
  /** A rule's card: what `--explain`, the rule page and `RULE_DOCS` show. */
  export interface CardDefinition {
    /** The id of the rule it belongs to. */
    id: string;
    summary: string;
    detail: string;
    /** The shortest source that triggers the rule. */
    example: string;
    /** The same source, fixed. */
    remedy: string;
    /** What `--fix` rewrites - given exactly when the rule is fixable. */
    fixNote?: string;
  }
  export type Card = Readonly<CardDefinition>;
  /** The fields of a card: summary, detail, example, remedy, fixNote. */
  export const CARD_FIELDS: readonly string[];
  /** Validate and freeze a card; throws with the rule's id. */
  export function defineCard(card: CardDefinition): Card;
  /** A rule and its card, in RULE_DOCS' shape. Throws when the card is
   *  missing or another rule's, or its fixNote disagrees with `fixable`. */
  export function docOf(rule: Rule, card: Card): { category: string; summary: string; detail: string; example: string; remedy: string; fixNote?: string };
  /** The published rule reference (also on "@abap2ui5/linter/rule-docs"). */
  export const RULES_PAGE: string;
  /** The card of one rule on the reference page. */
  export function ruleUrl(id: string): string;
  /** The before/after pair inside that card. */
  export function ruleExampleUrl(id: string): string;
  /** Run ONE rule over a context: findings get its id as `type`, its time
   *  goes under `rule:<id>`, and what its check returns is returned. */
  export function runRule(rule: Rule, context: RuleContext & Record<string, unknown>, options?: { timings?: Map<string, number> | null }): unknown;
  /** The longest source line abapGit imports (255). */
  export const LINE_LIMIT: number;
  /** The id render-gate failures are reported under (re-exported by
   *  "@abap2ui5/linter/findings"); not a rule a directive can name. */
  export const RENDER_RULE: "render-error";
  /** The first `n` characters of a value as text (default 80). */
  export function short(value: unknown, n?: number): string;
  /** Run the rules of one scope; `timings` adds up the wall time per rule id. */
  export function runRules(rules: readonly Rule[], scope: Scope, context: RuleContext & { reportRaw?(finding: Record<string, unknown>): void }, options?: { timings?: Map<string, number> | null }): void;
  /** An object whose properties are computed on first read and then kept;
   *  each compute function is handed the object itself. */
  export function lazyFacts<T extends Record<string, (facts: any) => unknown>>(defs: T): { [K in keyof T]: ReturnType<T[K]> };
}

