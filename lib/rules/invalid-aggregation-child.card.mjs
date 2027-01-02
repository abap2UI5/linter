import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'invalid-aggregation-child',
  summary: `a control the aggregation's type does not accept`,
  detail: 'The aggregation declares a type, and the control put inside it does not inherit from it. UI5 refuses to add the child, so the part of the view below it silently disappears. An owner whose `addAggregation( )` override decides for itself what it accepts (the snapshot\'s `widensAggregation`, e.g. `sap.uxap.ObjectPageSubSection`, which unwraps an `ObjectPageLazyLoader`) is not judged by its declared type; one whose override only passes the call on (`sap.m.Select`, `sap.ui.table.Table`) is.',
  example: 'view->ele( `Table` )->ele( `columns` )->tag( `Button` )',
  remedy: 'view->ele( `Table` )->ele( `columns` )->tag( `Column` )',
});
