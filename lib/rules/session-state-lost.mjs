import { defineRule } from '../rule.mjs';
import { branchArms, ownCallSites } from '../lifecycle-rules.mjs';

/* State an app parks in the ABAP SESSION in one roundtrip and expects back in
 * a later one: a CLASS-DATA attribute filled in the init branch (or by one
 * event) and read by another event, and an ENQUEUE lock one branch takes and
 * an event releases. abap2UI5 runs stateless: every roundtrip is a session of
 * its own, and the draft carries the app INSTANCE - a static attribute is
 * initial again, a lock is gone (docs: cookbook/expert_more/statefulness,
 * .../lock). The report this app was moved from kept both until the user left
 * the screen, and the transpiled backend is one process that keeps a static
 * attribute too, so no unit test and no local run shows it.
 *
 * Every mention of the name is placed in the roundtrip it runs in - init,
 * navigated, or the events of the dispatch arm around it (branchArms( )),
 * followed from a helper method to the places that call it. Reported is a
 * read that runs in events only, when everything that could fill the name is
 * placed too and none of it runs in one of them. One filler this reader can
 * not place (code before the dispatch, a constructor, a public method) and
 * the name is not judged. So the lazily filled buffer (`IF
 * gt_buffer IS INITIAL. SELECT …`), a value class_constructor sets and a
 * lock taken and released by one save stay silent.
 *
 * Only an event is judged as the reader: init and navigated also run behind
 * the event of the app that called or left, within ONE request - a static
 * handed from one to the other there arrives.
 *
 * Silent for a class that names set_session_stateful( ) (then the session is
 * kept) or inherits (its ancestor may). Not seen: a stateful session another
 * app opened. */
const IO = new Set(['IMPORTING', 'CHANGING', 'RECEIVING', 'TABLES']);
const CONDITION = new Set(['IF', 'ELSEIF', 'CHECK', 'CASE', 'WHEN', 'WHILE', 'ASSERT']);
/* statements that walk or search an internal table: none puts a row into it */
const WALKS = new Set(['LOOP', 'READ']);
/* …that write something else FROM it: `UPDATE ztab FROM gs_row` */
const WRITES = new Set(['UPDATE', 'MODIFY', 'INSERT', 'DELETE']);
const COMPARES = new Set(['=', '<>', '<', '>', '<=', '>=', 'EQ', 'NE', 'LT', 'GT', 'LE', 'GE', 'IN', 'LIKE', 'AND', 'OR', 'NOT', 'WHEN', 'WHERE', 'BETWEEN']);

const is = (t, text) => t?.kind === 'op' && t.text === text;
const up = (t) => (t?.kind === 'word' ? t.upper : t?.text ?? '');

const OPEN = /^(?:IF|CASE|LOOP|DO|WHILE|TRY)$/;
const CLOSE = /^(?:ENDIF|ENDCASE|ENDLOOP|ENDDO|ENDWHILE|ENDTRY)$/;

/* The roundtrips a statement runs in: a Map from `init`, `navigated`, an
 * event name or `*` (an event the source does not name). null when one of
 * the ways to it is not a known roundtrip. */
function roundtripsOf(model, method, statement, seen = new Set()) {
  const arms = branchArms(method, model.src).find((x) => x.statement === statement)?.arms ?? headArms(model, method, statement);
  const lifecycle = arms.find((a) => a.kind === 'init' || a.kind === 'navigated' || a.kind === 'event');
  if (lifecycle) {
    if (lifecycle.kind !== 'event') return new Set([lifecycle.kind]);
    const named = arms.filter((a) => a.kind === 'event' && a.names).at(-1);
    return new Set(named ? named.names.map((n) => `event ${n}`) : ['*']);
  }
  if (seen.has(method)) return new Set();
  const sig = model.signature(method.name);
  // an interface method (main( ) itself), a public one: others call it too
  if (!sig || sig.visibility === 'public' || /^(?:class_)?constructor$/.test(method.name)) return null;
  const sites = ownCallSites(model, method.name);
  // called as `cls=>name( )` or an event handler too: a way not read here
  const others = new RegExp(`=>\\s*${method.name}\\s*\\(|\\bSET\\s+HANDLER\\b[^.]*\\b${method.name}\\b`, 'i');
  if (!sites.length || others.test(model.code)) return null;
  const out = new Set();
  const next = new Set(seen).add(method);
  for (const { method: caller, offset } of sites) {
    const at = caller.statements.find((s) => s.start <= offset && offset < s.end);
    const via = roundtripsOf(model, caller, at, next);
    if (!via) return null;
    for (const r of via) out.add(r);
  }
  return out;
}

/* branchArms( ) gives a structural statement (IF, WHEN, LOOP) no arms of its
 * own. What it reads is read where the block stands, so it takes the arms of
 * the plain statement next to it on the same level - and an ELSEIF or a WHEN,
 * which has none, is not placed. */
function headArms(model, method, statement) {
  if (!statement || !OPEN.test(statement.keyword)) return [];
  const list = branchArms(method, model.src);
  const inside = list.find((x) => x.statement.start > statement.start);
  // an empty block: the next plain statement stands outside it
  if (!inside || method.statements.some((s) => s.start > statement.start && s.start < inside.statement.start && CLOSE.test(s.keyword))) return [];
  // the block's own arm is the innermost one its first statement adds
  const depth = openBlocks(method, statement);
  return inside.arms.slice(0, depth);
}

function openBlocks(method, statement) {
  let depth = 0;
  for (const s of method.statements) {
    if (s === statement) break;
    if (OPEN.test(s.keyword)) depth++;
    else if (CLOSE.test(s.keyword)) depth = Math.max(0, depth - 1);
  }
  return depth;
}

/* What the mention at token `i` of a statement does with the name: 'read',
 * 'self' (the statement computes the name from itself - a counter: it needs
 * the old value and does not replace it), null (neither), or 'fill' for
 * everything that could give it a value, known or not. */
function useOf(s, i, same) {
  const t = s.tokens;
  let depth = 0;
  let call = false;
  for (let k = 0; k < i; k++) {
    if (is(t[k], '(')) depth++;
    else if (is(t[k], ')')) depth--;
    else if (t[k].kind === 'word' && IO.has(t[k].upper)) call = true;
  }
  const host = is(t[i - 1], '@') ? 1 : 0;
  const before = up(t[i - 1 - host]);
  if (before === 'LIKE' || (before === 'OF' && s.keyword === 'DATA')) return null; // its type
  if (s.keyword === 'CLEAR' || s.keyword === 'FREE') return 'clear';
  if (/^_bind/i.test(t[i - 2]?.text ?? '') && before === '(') return null; // binding-to-static's
  if (depth > 0 && is(t[i + 1], '=') && !COMPARES.has(before) && !CONDITION.has(s.keyword)) return null; // a component or parameter of that name
  if (s.keyword === 'CALL' && depth === 0 && is(t[i + 1], '=')) return null; // the formal parameter
  if (call || s.chained || t.some((x) => x.upper === 'REF')) return 'fill';
  if (is(t[i + 1], '->')) return 'read'; // a method or attribute of the object it refers to
  if (CONDITION.has(s.keyword) || WALKS.has(s.keyword)) return ['INTO', 'ASSIGNING'].includes(before) ? 'fill' : 'read';
  const assign = topLevelAssign(t);
  if (assign > 0) {
    if (i > assign) return 'read';
    return t[assign].text !== '=' || t.slice(assign + 1).some(same) ? 'self' : 'fill';
  }
  // `client->message_toast_display( gv_text ).`, `save( gs_order ).`
  if (depth > 0 && /^(?:->|=>|\()$/.test(t[1]?.text ?? '')) return 'read';
  // a value a WHERE compares with, a row or table another target is given
  if (COMPARES.has(before)) return 'read';
  if (WRITES.has(s.keyword) && (before === 'FROM' || (before === 'TABLE' && up(t[i - 2 - host]) === 'FROM'))) return 'read';
  if ((s.keyword === 'APPEND' || s.keyword === 'INSERT') && (i === 1 || before === 'OF')) return 'read';
  return 'fill';
}

function topLevelAssign(t) {
  let depth = 0;
  for (let k = 0; k < t.length; k++) {
    if (is(t[k], '(')) depth++;
    else if (is(t[k], ')')) depth--;
    else if (depth === 0 && t[k].kind === 'op' && /^(?:=|\?=|\+=|-=|\*=|\/=|&&=)$/.test(t[k].text)) return k;
  }
  return -1;
}

/* `CLASS-DATA gv_lang TYPE string VALUE `EN``: every session starts with it,
 * so a roundtrip that reads it finds a value. */
const hasDefault = (model, attribute) => /^[^,.`'|]*\sVALUE\s/i.test(model.src.slice(attribute.start));

const isEvent = (r) => r === '*' || r.startsWith('event ');

/* Whether a value from `fill` can be there in `read`, both roundtrips. */
const reaches = (fill, read) => fill === read || (isEvent(fill) && isEvent(read) && (fill === '*' || read === '*'));

/* The first use that runs in events only, and in none any source runs in. */
function lostUse(uses, sources, clears = []) {
  if (!sources.length || sources.some((x) => !x.in || !x.in.size)) return null;
  /* cleared first, in the same roundtrip: what it is then used for starts
   * from empty - a counter, a buffer built again - and expects nothing */
  const startsOver = (u) => clears.some((c) => (c.method !== u.method || c.offset < u.offset)
    && (!c.in || [...u.in].every((r) => [...c.in].some((w) => reaches(w, r)))));
  return uses.find((u) => u.in?.size && !startsOver(u) && [...u.in].every((r) => isEvent(r)
    && !sources.some((x) => [...x.in].some((w) => reaches(w, r))))) ?? null;
}

const where = (set) => {
  const r = [...set][0];
  if (r === 'init') return 'check_on_init( )';
  if (r === 'navigated') return 'check_on_navigated( )';
  return r === '*' ? 'another event' : `the event ${r.slice(6)}`;
};

function check({ model, src, isApp, report }) {
  if (!isApp || /\bset_session_stateful\b/i.test(src)) return;
  const definition = model.classes.find((c) => c.part === 'definition');
  if (!definition || definition.statement?.tokens.some((t) => t.upper === 'INHERITING')) return;
  const statics = new Map(definition.attributes.filter((a) => a.kind === 'class-data' && !a.readOnly && !hasDefault(model, a))
    .map((a) => [a.name.toUpperCase(), { name: a.name, uses: [], sources: [], clears: [] }]));
  const locks = new Map();
  for (const method of model.methods) {
    for (const s of method.statements) {
      const t = s.tokens;
      if (s.keyword === 'CALL' && t[1]?.upper === 'FUNCTION' && t[2]?.kind === 'literal') {
        const m = /^(ENQUEUE|DEQUEUE)_(\w+)$/i.exec(t[2].text.slice(1, -1).trim());
        if (m) {
          const key = m[2].toUpperCase();
          if (!locks.has(key)) locks.set(key, { ENQUEUE: [], DEQUEUE: [] });
          locks.get(key)[m[1].toUpperCase()].push({ in: roundtripsOf(model, method, s), offset: s.start });
        }
      }
      if (!statics.size) continue;
      const rootOf = (k) => (t[k]?.kind === 'word' ? t[k].upper.split('-')[0] : '');
      const mention = (k) => {
        const stat = statics.get(rootOf(k));
        if (!stat) return null;
        const arrow = is(t[k - 1], '->') || is(t[k - 1], '=>');
        if (arrow) return up(t[k - 2]) === 'ME' || up(t[k - 2]) === definition.name.toUpperCase() ? stat : null;
        return model.resolve(stat.name, t[k].start)?.kind === 'class-data' ? stat : null;
      };
      for (let i = 0; i < t.length; i++) {
        const stat = mention(i);
        if (!stat) continue;
        // `me->x` and `cls=>x` are read at the name in front
        const head = is(t[i - 1], '->') || is(t[i - 1], '=>') ? i - 2 : i;
        const flat = head === i ? s : { ...s, tokens: [...t.slice(0, head), ...t.slice(i)] };
        const use = useOf(flat, head, (x) => x.kind === 'word' && x.upper.split('-')[0] === stat.name.toUpperCase());
        if (!use) continue;
        const entry = { in: roundtripsOf(model, method, s), method, offset: t[i].start };
        ({ fill: stat.sources, clear: stat.clears }[use] ?? stat.uses).push(entry);
      }
    }
  }
  for (const { name, uses, sources, clears } of statics.values()) {
    const hit = lostUse(uses, sources, clears);
    if (hit) report({ member: name, value: 'static', from: where(sources[0].in), offset: hit.offset });
  }
  for (const [name, { ENQUEUE, DEQUEUE }] of locks) {
    // every release in a later event: the lock was meant to last until then
    if (!DEQUEUE.length || DEQUEUE.some((d) => lostUse([d], ENQUEUE) === null)) continue;
    report({ member: `ENQUEUE_${name}`, value: 'lock', from: where(DEQUEUE[0].in), offset: ENQUEUE[0].offset });
  }
}

export default defineRule({
  id: 'session-state-lost',
  severity: 'warning',
  category: 'lifecycle',
  scope: 'app',
  message: (f) => (f.value === 'lock'
    ? `the lock of ${f.member} is meant to last until ${f.from} releases it, but every roundtrip of a stateless app is a session of its own — it is gone when this one ends; lock, check for a change and save in one event, or keep the session with client->set_session_stateful( )`
    : `${f.member} is a CLASS-DATA attribute filled in ${f.from} and read here in another roundtrip — each roundtrip is a new ABAP session and only the app instance is kept, so that value is gone here; declare it with DATA in the PUBLIC SECTION`),
  check,
});
