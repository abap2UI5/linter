# Check an agent's first submission

Keep a copy of the first submission. Check one app and its collaborating
classes together so that navigation and references resolve within the project.
The CLI reads the standard project configuration. Explicit rule settings,
including exclusions, take precedence over the agent profile.

```sh
npm install --save-dev @abap2ui5/linter @abaplint/core@^2.120.149
npx abap2ui5lint src --profile agent --format agent --max-findings 10 --no-render
npx abap2ui5lint --explain-json embedded-filename invalid-inline-declaration
npx abap2ui5lint src --profile agent --fix-safe --fix-dry-run --no-render
npx abap2ui5lint src --profile agent --fix-safe --format agent --no-render
```

The first command that reports findings may return 1. Keep that report.
Use `--explain-json` without IDs to read all cards. The ordinary JSON schema
and the default profile remain unchanged. The agent format is a separate
compact view for a model, with the following fields.

- `summary` counts all diagnostics before grouping or truncation. `emptyViews`
  and `unresolved` retain coverage information. The exit code still reflects
  the entire run. Use `--fail-on-unresolved` to include incomplete views.
- `findings` lists errors first, then warnings and hints. Each issue includes
  its file, first location, rule, severity, problem, count and up to five line
  numbers. An embedded filename immediately followed by another public class
  carries the second finding in `related`. Identical repeated problems share
  an entry. Long lines share the first example of the problem.
- `autoFixable` means this occurrence has edits. `safe` means the edits are
  eligible for the conservative pass. `confidence` is a label, not a measured
  probability. Hints ask for review. A static finding can still require
  domain knowledge.
- `examples[rule]` shows one incorrect/correct pair for each displayed rule.
  These are illustrations. Never paste the example over a user's source.
  `omittedGroups` tells the caller how much the positive integer budget hid.
  Request `--json-out full.json` alongside this format for the full details.

## What the profile adds

The ten checks are opt-in. The [rule map](rule-map.md) and
`--explain-json` describe each one. The profile assumes one global ABAP
class per source file. Use `--all-classes` when checking helper classes that
do not build views.

- Errors cover pasted filenames, multiple global class definitions, Markdown
  fences, emitted JavaScript constructors, an explicit TYPE after inline DATA
  and a missing name on a known builder call.
- Hints identify mixed-case transpiler handles, event arguments using
  `sy-tabix`, deletes by display field, clearing a filter immediately on
  navigation and a cancel handler that only closes the popup despite a
  pending key. A deliberate bulk delete or reset can be correct.

## Verified edits

`--fix-safe` enables verification and restricts edits to line wrapping,
trailing whitespace, the final newline, obsolete binders and model updates,
unresolved event arguments and a parenthesised name before explicit TYPE.
The declaration check needs the agent profile or an explicit rule request.
The general `--fix --verify` applies verification to all enabled fixes.

Both paths stage edits in memory and require convergence. The final check
rebuilds the cross-class view, rejects new findings, checks that changed
files have fewer findings and no remaining selected edits, and parses changed
ABAP with the optional `@abaplint/core` parser. A rejected batch exits 2
before any source file is written. Keep related classes together and process
unrelated apps separately. A concurrent file edit also aborts verification.
The writes themselves use the normal CLI filesystem operations.

The parser checks syntax, without DDIC, backend activation or semantic
type checking. The render gate runs after writing. Use the paired workflow
in [experimental/evals](../../experimental/evals/README.md) to keep input
files untouched while testing actual app workflows on separate copies.

## Compare with an application contract

Run `node cli.mjs --contract app.json src` separately. This read-only command
always prints JSON for a valid contract. It exits 1 on contract errors and
2 on invalid input. No render package or optional parser is needed.

```json
{
  "version": 1,
  "classes": ["zcl_area"],
  "controls": [{"id": "width", "type": "Input"}],
  "actions": [{"trigger": "Apply", "event": "APPLY"}],
  "outputs": ["caption"],
  "forbiddenTexts": ["Demo"]
}
```

Supply at least one static requirement. Use lowercase global class names and
one `.clas.abap` file per class. The first class owns the required local IDs,
backend handlers, literal triggers (ID or text) and output bindings. Use
local sap.m control names. The remaining classes participate in file checks
and advice about demo literals, repeated cells and formatted displays.
Use one contract per entry point for multi-app flows.

The contract scope is enabled only by this command. It uses reconstructed
builder nodes and literal ABAP events. Dynamic control generation, custom
namespaces, helper methods and indirect event names may need manual review.
The stale-display and undo checks are hints. They cannot establish runtime
control flow. Missing elements have no source location and point to line 1.
The framework's `agent:verify` can run the optional `steps` in a real browser.
Keep these checks separate from the verified source fixes. No business
logic is automatically rewritten.
