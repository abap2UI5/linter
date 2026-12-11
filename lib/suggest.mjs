/*
 * suggest — the one name a misspelling can only have meant, and the one it
 * most likely meant.
 *
 * A closed set (the controls of a library, the members of a control, an
 * enum, the icon font, the ids a class declares) and a name that is not in
 * it. Two questions, answered apart:
 *
 *   caseMatch( )  where exactly ONE member of the set is the written name up
 *                 to letter case and the `-`/`_` separators, the finding names
 *                 it as its `suggestion` and carries a fix that writes it.
 *                 Nothing fuzzier there: an edit distance would offer
 *                 `Button` for `Buttom` and `Text` for `Test` alike, and the
 *                 second is a guess - a fix that has to guess is worse than a
 *                 finding that stays (AGENTS.md rule 6).
 *   nearMatch( )  where caseMatch found nothing, the one member an edit or
 *                 two away (`value` for `valeu`), as `near`: for the MESSAGE
 *                 only ("typo? (closest: value)"). No fix carries it and
 *                 `--fix` never writes it; the reader decides. The message
 *                 already guessed when it said "typo?" - this only stops it
 *                 from leaving the reader to find the name alone.
 *
 * Two candidates folding to the same key, or equally near, are no candidate.
 */
const fold = (s) => String(s).toLowerCase().replace(/[-_]/g, '');

/** The unique member of `candidates` that differs from `written` only by
 *  case or separators, or null. */
export function caseMatch(written, candidates) {
  const key = fold(written);
  let hit = null;
  for (const c of candidates) {
    if (c === written || fold(c) !== key) continue;
    if (hit !== null && hit !== c) return null;
    hit = c;
  }
  return hit;
}

/* The Damerau (optimal string alignment) distance of two strings: insert,
 * delete, substitute, and a transposition of two neighbours, one step each.
 * Rows are kept three at a time - the strings are names, never long. */
function distance(a, b) {
  let prev2 = null;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      let d = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (prev2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) d = Math.min(d, prev2[j - 2] + 1);
      cur.push(d);
    }
    prev2 = prev;
    prev = cur;
  }
  return prev[b.length];
}

/** The unique member of `candidates` nearest to `written` by edit distance
 *  (case and separators folded away first), within one edit - two for a
 *  written name of eight characters or more - or null: when none is that
 *  close, when two are equally close, for a name shorter than three, and
 *  when caseMatch( ) answers (that one is the suggestion, with its fix).
 *  `accept( name )` can drop a candidate the rule knows is wrong anyway (a
 *  member newer than the floor). For the message only - never a fix. */
export function nearMatch(written, candidates, accept = null) {
  const key = fold(written);
  if (key.length < 3) return null;
  const list = [...candidates];
  if (caseMatch(written, list)) return null;
  const limit = key.length >= 8 ? 2 : 1;
  let best = limit + 1;
  let hit = null;
  let tie = false;
  const seen = new Set();
  for (const c of list) {
    if (c === written || seen.has(c)) continue;
    seen.add(c);
    const ck = fold(c);
    if (Math.abs(ck.length - key.length) > limit) continue;
    const d = distance(key, ck);
    if (d === 0 || d > best) continue;
    if (accept && !accept(c)) continue;
    if (d < best) { best = d; hit = c; tie = false; } else if (c !== hit) tie = true;
  }
  return hit !== null && !tie ? hit : null;
}

/** The message tail a `near` finding ends its "typo?" with. */
export const nearNote = (f) => (f.near ? ` (closest: ${f.near})` : '');
