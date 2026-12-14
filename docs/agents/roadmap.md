# Roadmap — open candidates, and the rules of the trade

What is not built yet, and what a new rule has to clear before it ships. Short
on purpose: where a rule CAME from, what it was measured on and why it is
shaped the way it is lives in `docs/agents/rule-history.md`, round by round.
When a candidate ships, delete it here and write its paragraph there.

## Open candidates

Each with what it needs and what it must not report. A candidate without a
case that happened is a wish; it goes into abap2UI5's `backlog/` first.

- **A sub-app that builds into its host's handle** (samples 105/112:
  `view_parent->tag( … )` on a handle the host hands over; render skipped
  today). `nav-target-never-displays` showed the class index can carry facts
  about other classes; this one needs it to carry each class's builder entry
  points AND the host's slot the sub-app fills - which the host decides at
  runtime, BY NAME, in sample 338. Report nothing until a corpus case shows
  a defect the reconstruction would find.
- **A seed in a method the start path calls conditionally** - the branch
  analysis behind `enum-bound-to-conditional-field` reads branches inside
  each span; a method called from one arm of an IF counts as running.
- **Fixes for the frequent fixless findings** - `npm run fix-coverage` over
  the corpora (2026-11-12): `member-too-new`, `control-too-new`,
  `aggregation-too-new` (a version decision), `editable-control-without-binding`
  and `missing-accessibility` (a text only the author has) lead; none is
  mechanical, which is why they have none. Rerun it before writing a fix.

- **The reconstructor's own regex readers, onto `lib/abap-model.mjs`, then
  the split of `lib/reconstruct.mjs`** (abap2UI5 backlog
  `linter-reconstructor-onto-abap-model`). The text readers keep producing
  defects at boundaries the model already knows - the overrun behind
  `chain-unbalanced-parens`, the `me->` a class in that style seeded nothing
  through, a dispatch leaking across an `ENDMETHOD`. One reader per step and
  per pull request, each with the corpus snapshots byte-identical
  (`scripts/corpus-snapshot.mjs`, "Rules of the trade"); a step that changes
  a document is a finding about the old reader and gets its own change. The
  order: the branch reader (`ARMS`), then the seeds of `deriveModel( )`
  (`unconditionalSeeds( )` still calls `splitStatements( )`). Done:
  (`unconditionalSeeds( )` still calls `splitStatements( )`), and the
  routing count of captured handles in `reconstructClass( )` (`captured`,
  `reuse`), which still spells the head with INLINE/OWN. Done:
  `declarationElements( )`, the resolver's signatures and locals, the
  assignment reader of `parseRootWrites( )` (which read `ME->` in upper case
  as no write - rule 2), the statement boundaries of the resolver, the
  replay and the helper readers, which read `statementSpans( )` of the model
  (a `)` too many no longer runs the rest of the class into one statement),
  and the assignment targets and handles: `assignmentHead( )` in the
  resolver and the replay, `attributeHandles( )` and `handleEscapes( )` on
  the model (a chained `DATA:` of two handles held only the first), and
  the routing count of `reconstructClass( )` (`handleCounts( )`, which
  counted a named argument as a capture). Once the readers
  the model (a chained `DATA:` of two handles held only the first). Once the readers
  are gone, the module splits along the exports it has: the value resolver
  (`makeResolver( )`, `bindingOf( )`), the replay (`extractDocs( )`,
  `extractDocsWithHelpers( )`, `builderHelpersOf( )`), the model derivation
  (`declaredTypesOf( )`, `deriveModel( )`) and the serializer (`toXml( )`);
  `prepareAbap( )` stays the one entry point. Not a second reconstructor
  (rule 14), no builder vocabulary outside `lib/builders.mjs` (rule 3), no
  recursion over a tree (rule 9).

## Rules of the trade

**A corpus run also measures the RECONSTRUCTOR, not only the rule.** The
`relative-binding-without-context` round found two model defects that had
been invisible because they cancel each other out: a `DATA t_x TYPE
ty_t_x.` (a **named** table type, not the inline `STANDARD TABLE OF`
form) was modelled as a **scalar**, so the render gate silently rendered
an empty aggregation and never instantiated the template — and fixing
that surfaced the second one, an **unseeded** table being given an
invented all-empty row, which the render gate then rejects on the first
enum or date property (`"" is of type string, expected sap.m.AvatarShape`).
Now: unseeded tables are empty for the renderer and a declared row in the
shape, the same split the scalars already had.

**A change to the reconstructor or the shared model that is meant to change
nothing is held to that.** `node scripts/corpus-snapshot.mjs <corpus> <file>`
writes every reconstructed document and every finding of a corpus to one
file; taken from `main` (`--linter <worktree>`) and from the change, the two
must be byte-identical. That is how `declarationElements( )`, the resolver's
signatures and its locals moved onto `lib/abap-model.mjs` - and it is the
measurement for the rest of the reconstructor's own regex readers.

**Measure a new rule against the samples-controls corpus before shipping it.**
`node cli.mjs /path/to/samples-controls/src --no-render --json` over its ports
(the count lives in that repo's generated `STATUS.md`, never here), diffed per
finding type against `main`, is what caught three separate
false-positive shapes: an event raised by a `message_box_display( onclose = )`
callback rather than `client->_event( )`, dispatch leaking across an
`ENDMETHOD`, and a `<style>` check scoped to the ABAP *statement* — which on
a builder chain is the entire view. A rule that lights up the corpus is
usually wrong before the corpus is.

**And check the rule can see anything at all.** Zero findings on the corpus
proves nothing on its own: `unused-public-attribute` was verified by
injecting a dead attribute into a real port (caught) and by counting what it
judges in silence (120 PUBLIC declarations across 37 of 60 sampled ports, all
correctly referenced). A rule that parses nothing is also a rule that reports
nothing.
