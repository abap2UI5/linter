/*
 * input-controls - the questions the rules about user input ask of a control:
 * is it switched off, is its value bound, does an event of it reach the
 * backend. Shared by editable-control-without-binding (no binding at all) and
 * one-way-binding-on-input (a binding that cannot carry the value back), so
 * that the two cannot disagree on what an input is.
 */
import { isA, isBinding, memberOf } from './ui5-meta.mjs';

/** A literal `false` on editable or enabled, or `true` on displayOnly
 *  (CheckBox, RatingIndicator): the control is no input. */
export const switchedOff = (node) => node.attrs.some(([a, v]) => ((a === 'editable' || a === 'enabled') && String(v).trim() === 'false')
  || (a === 'displayOnly' && String(v).trim() === 'true'));

/** One of the properties carries a binding, or a value the reconstructor
 *  could not resolve - the reconstructor's blind spot is not the author's. */
export const boundOn = (node, props) => props.some((p) => node.unresolvedAttrs?.has(p)
  || node.attrs.some(([a, v]) => a === p && isBinding(v)));

/** An event of the control is wired to the backend. */
export const wiredOn = (data, full, node) => node.attrs.some(([a, v]) => String(v).trim().startsWith('.eB(') && memberOf(data, full, a, ['events']));

/** A RadioButton in a RadioButtonGroup is one option of the GROUP's value:
 *  the group carries the choice back through its `selectedIndex` or its
 *  `select` event, and binding each button's `selected` beside it is the
 *  redundant form (samples-controls: 45 of the 62 grouped buttons reported
 *  until 2026-12). So the group answers for its buttons - a group bound,
 *  wired or switched off is not reported on them; one with a literal index
 *  and no event still is, on every button. */
export function answeredByGroup(data, full, ownerControl) {
  const group = ownerControl?.node;
  return Boolean(group && isA(data, full, 'sap.m.RadioButton') && isA(data, ownerControl.control, 'sap.m.RadioButtonGroup')
    && (switchedOff(group) || boundOn(group, ['selectedIndex']) || wiredOn(data, ownerControl.control, group)));
}
