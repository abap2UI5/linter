import { defineRule } from '../rule.mjs';

/* A lifecycle branch that can never run, because `check_on_navigated( )` was
 * asked first.
 *
 * Two of the framework's checks IMPLY `check_on_navigated( )`, and the
 * interface documents both: `check_on_init( )` (every path to an instance's
 * first `main( )` raises the navigated flag as well) and `check_on_nav_back( )`
 * (the way back is one of the two directions of a hop). The narrower question
 * therefore has to come first. Behind the general one it is always false: the
 * class compiles, the screen comes up, and the setup in the init branch - the
 * SELECT, the defaults - or the code that takes over the result of the called
 * app never runs.
 *
 * "Asked first" means the code is only reached with navigated = false: a later
 * arm of the same IF, its ELSE, or anything behind a block that ends in
 * RETURN. Separate IF blocks are not meant - there both run, which is
 * separate-lifecycle-ifs. Only what is spelled out counts: a condition in
 * parentheses, one behind NOT or an unknown call answers nothing. */
const IMPLIES_NAVIGATED = new Set(['CHECK_ON_INIT', 'CHECK_ON_NAV_BACK']);

/* Cut a condition at the word `AND` / `OR`, outside every parenthesis. */
function cut(tokens, word) {
  const out = [[]];
  let depth = 0;
  for (const t of tokens) {
    if (t.text === '(') depth++;
    else if (t.text === ')') depth--;
    if (depth === 0 && t.kind === 'word' && t.upper === word) out.push([]);
    else out[out.length - 1].push(t);
  }
  return out;
}

/* The lifecycle check a term asks to be TRUE: `[me->]client->check_on_x( )`,
 * bare, `= abap_true` or `IS NOT INITIAL`. Anything else is null. */
function checkOf(term) {
  const t = term[0]?.upper === 'ME' && term[1]?.text === '->' ? term.slice(2) : term;
  if (!/CLIENT$/.test(t[0]?.upper ?? '') || t[1]?.text !== '->' || t[3]?.text !== '(' || t[4]?.text !== ')') return null;
  const tail = t.slice(5).map((x) => x.upper ?? x.text).join(' ');
  return /^(?:|(?:=|EQ) ABAP_TRUE|IS NOT INITIAL)$/.test(tail) ? t[2] : null;
}

function check({ model, report }) {
  for (const method of model.methods) {
    /* One entry per open block. `taken`: here navigated is known to be false -
     * `base` is what the next arm of the block starts from. `covers`: the
     * current arm runs on EVERY navigated roundtrip that reaches the block.
     * `leaves`: such an arm ended in RETURN, so the code behind the block is
     * not reached on a navigated roundtrip either. */
    const stack = [{ type: 'METHOD', base: false, taken: false }];
    const top = () => stack[stack.length - 1];
    const ask = (s, block) => {
      const terms = cut(s.tokens.slice(1).filter((t) => t.kind !== 'pragma'), 'OR').map((x) => cut(x, 'AND').map(checkOf));
      if (block.taken) {
        for (const name of terms.flat().filter((x) => x && IMPLIES_NAVIGATED.has(x.upper))) {
          report({ member: name.text.toLowerCase(), offset: name.start, dedupe: String(name.start) });
        }
      }
      block.covers = terms.some((x) => x.length === 1 && x[0]?.upper === 'CHECK_ON_NAVIGATED');
    };
    const endArm = (block) => {
      if (block.covers) {
        block.base = true;
        if (block.last === 'RETURN') block.leaves = true;
      }
      block.taken = block.base;
      block.covers = false;
      block.last = null;
    };
    for (const s of method.statements) {
      const k = s.keyword;
      if (/^(?:IF|CASE|LOOP|DO|WHILE|TRY)$/.test(k)) {
        top().last = k;
        const block = { type: k, base: top().taken, taken: top().taken };
        if (k === 'IF') ask(s, block);
        stack.push(block);
      } else if (/^END(?:IF|CASE|LOOP|DO|WHILE|TRY)$/.test(k)) {
        const at = stack.map((b) => b.type).lastIndexOf(k.slice(3));
        if (at < 1) continue;
        if (k === 'ENDIF') endArm(stack[at]);
        const { leaves } = stack[at];
        stack.length = at;
        if (leaves) top().taken = true;
      } else if ((k === 'ELSEIF' || k === 'ELSE') && top().type === 'IF') {
        endArm(top());
        if (k === 'ELSEIF') ask(s, top());
      } else if (/^(?:WHEN|CATCH|CLEANUP)$/.test(k)) endArm(top());
      else top().last = k;
    }
  }
}

export default defineRule({
  id: 'unreachable-lifecycle-branch',
  severity: 'warning',
  category: 'lifecycle',
  scope: 'app',
  message: (f) => `${f.member}( ) is asked where check_on_navigated( ) has already taken the roundtrip — ${f.member}( ) implies check_on_navigated( ), so here it is never true, and what waits for it never runs; ask ${f.member}( ) first`,
  check,
});
