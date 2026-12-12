import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'aggregation-as-attribute',
  summary: '`Column header="Name"` — an aggregation written as an attribute, which XML drops',
  detail: 'The name exists - as an AGGREGATION, a slot for child controls - so `unknown-property` accepts it, but XMLTemplateProcessor only fills an aggregation from an attribute in two cases: a 0..n aggregation from a binding (`items="{/rows}"`, a bound aggregation), and a 0..1 aggregation that declares scalar `altTypes` (`tooltip="…"`, a Form\'s `title="…"`, a ui5.table.Column\'s `label="…"`). Everything else is dropped while the view is built: a 0..1 aggregation without `altTypes` hits the "encountered unknown setting" assertion whatever its value (a binding included), a 0..n one with a plain value logs "aggregations with cardinality 0..n only allow binding paths". The view still loads in today\'s UI5 - with the slot empty, a table without column headers - and UI5\'s future mode rejects it. Which control the text belongs in (a `Text`, a `Label`, a `Title`) is the author\'s call, so there is no fix.',
  example: 'view->ele( `Column` )->a( n = `header` v = `Name` )->end( )',
  remedy: 'view->ele( `Column` )->ele( `header` )->tag( `Text` )->a( n = `text` v = `Name` )->end( )->end( )',
});
