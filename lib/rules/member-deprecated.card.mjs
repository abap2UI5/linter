import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'member-deprecated',
  summary: 'property or event already deprecated at your target version',
  detail: 'As `control-deprecated`, per member - and per VALUE of an enum-typed property: `sap.m.Input` `type="Date"` (`sap.m.InputType.Date`, deprecated since 1.9.1; `sap.m.DatePicker` is the control for a date) is reported here with the value in the message, and a value deprecated after the target is `deprecated-after-target`. A bound or unresolved value, and one branch of a `COND`, is not judged. The replacement is usually named in the deprecation text the finding quotes.',
  example: 'view->tag( `Bar` )->a( n = `translucent` v = `true` )   " deprecated since 1.18.6',
  remedy: 'view->tag( `Bar` )   " the property has no effect any more - drop it',
});
