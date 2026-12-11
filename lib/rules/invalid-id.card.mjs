import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'invalid-id',
  summary: 'a literal `id` with a character UI5 refuses - `id = `my text`` - or an empty one',
  detail: 'UI5 creates no control whose id holds a character outside `[-A-Za-z0-9_.:]` (`sap.ui.core.ID`): `XMLView.create` throws `"__xmlview0--my text" is not a valid ID.` and the app shows nothing. A blank is enough. Without this rule only the render gate found it - as a `render-error` without a position, and only where the render runtime is installed. Inside a view every id is prefixed with the id of the view, so a leading digit, `-`, `.` or `:` is valid there and not reported. Not judged: a bound id, one the reconstructor could not resolve or had to guess (a loop index), and an association target such as `labelFor`.',
  example: ')->tag( `Text` )->a( n = `id` v = `my text` )',
  remedy: ')->tag( `Text` )->a( n = `id` v = `myText` )',
});
