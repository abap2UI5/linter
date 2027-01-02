/*
 * presets — the settings a config can start from by name:
 *
 *   { "extends": "abap2ui5:strict" }
 *
 * A preset is the BASE of an `extends` chain like a file is (lib/config.mjs,
 * resolveExtends): the extending config wins per key and the two `rules`
 * blocks merge per rule id. They exist because the same three intentions
 * were spelled out key by key in every consumer's config - samples-controls
 * switches nine rules off in one of its four, abap2UI5 raises the house
 * layout to a warning, the addons adopting the linter on old code fail on
 * errors only - and a hand-written list does not follow a new rule. A
 * fourth is for the repository that runs abaplint beside the linter.
 *
 * Each is written in config keys, validated by the same loader, so a preset
 * cannot carry anything a file could not.
 */
export const PRESETS = Object.freeze({
  /* The defaults, named: failing on warnings, every rule at the severity its
   * card gives it, the opt-in rules off. What `--init` writes starts here. */
  'abap2ui5:recommended': Object.freeze({ failOn: 'warning' }),

  /* For code this project writes itself: hints fail too, and the two opt-in
   * rules that are not about portability are on - the house chain layout
   * the framework and its sample repositories are written in, and the
   * size-limit rule for a list seeded past the JSONModel's 100. */
  'abap2ui5:strict': Object.freeze({
    failOn: 'hint',
    rules: Object.freeze({
      'chain-house-layout': 'warning',
      'bound-aggregation-over-size-limit': 'warning',
    }),
  }),

  /* For a codebase adopting the linter: only what breaks fails the build;
   * warnings and hints are still reported, and a baseline
   * (--update-baseline) takes the rest. */
  'abap2ui5:adopt': Object.freeze({ failOn: 'error' }),

  /* For a repository that runs abaplint beside this linter with the rules
   * named here switched on: the rules about ABAP as a language that abaplint
   * decides too are off, so one defect is one finding. Each is kept in the
   * linter for the consumer whose only gate it is (docs/agents/rule-history.md,
   * 2026-09-19), which this preset says the repository is not.
   *
   *   argument-type-not-compatible      check_syntax (2.120.127)
   *   boolc-instead-of-xsdbool          prefer_xsdbool
   *   class-constructor-visibility      check_syntax (2.120.52)
   *   value-header-default-reassigned   check_syntax (2.120.52)
   *   into-corresponding-inline-decl    check_syntax (2.120.65)
   *   abapdoc-html-tag                  abapdoc_html_tag
   *   delete-index-in-loop              delete_index_in_loop
   *   empty-catch-block                 empty_structure, `catch`
   *   redundant-conv-i                  redundant_conversion (2.120.108)
   *   missing-final-newline             final_newline
   *   trailing-whitespace               whitespace_end
   *
   * Not in it, because abaplint has no rule that decides the same thing:
   * default-key-table (avoid_use sees only the explicit WITH DEFAULT KEY),
   * byte-order-mark and crlf-line-ending (no rule for an .abap file), and
   * source-line-too-long (line_length is a style limit a repository sets,
   * not the 255 characters an import refuses). */
  'abap2ui5:with-abaplint': Object.freeze({
    failOn: 'warning',
    rules: Object.freeze({
      'argument-type-not-compatible': false,
      'boolc-instead-of-xsdbool': false,
      'class-constructor-visibility': false,
      'value-header-default-reassigned': false,
      'into-corresponding-inline-decl': false,
      'abapdoc-html-tag': false,
      'delete-index-in-loop': false,
      'empty-catch-block': false,
      'redundant-conv-i': false,
      'missing-final-newline': false,
      'trailing-whitespace': false,
    }),
  }),
});

export const PRESET_PREFIX = 'abap2ui5:';
