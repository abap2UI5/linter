import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'enum-value-too-new',
  summary: 'an enum VALUE introduced after your target version',
  detail: 'The property predates version tracking, the type is old — but the specific value is not: `sap.m.ButtonType.Critical` is @since 1.73 on a property that existed forever. The member-level `@since` sits on the property, never on the value, so this was invisible to every gate (and a documented manual-check burden downstream). The snapshot now keeps the per-value `@since` from the enum\'s JSDoc; a value without one predates version tracking and stays silent. A property declared `string` whose setter accepts only the values of some enums and throws on any other (`sap.m.ObjectStatus.state`: `ValueState` or `IndicationColor`; `sap.m.ListItemBase.highlight`: `MessageType` or `IndicationColor`) is judged against those enums too, and there the finding is an ERROR: on a release that does not know the value it is in neither enum, the setter throws and the view fails to load, where a declared enum written in a view only logs and keeps the default. Waive a deliberate case with `--allow sap.m.Control.member`, like the other floor rules.',
  example: 'view->tag( `Button` )->a( n = `type` v = `Critical` )   " @since 1.73 on a 1.71 target',
  remedy: 'view->tag( `Button` )->a( n = `type` v = `Reject` )   " in 1.71',
});
