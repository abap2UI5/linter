import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'invalid-expression-binding',
  summary: 'an expression binding `{= … }` that UI5 cannot parse',
  detail: 'The expression binding cannot be parsed, and the view fails to load: the binding parser throws on an operator without its operand (`{= ${/N} === }`), a `?` without its `:`, `==` or `!=` (the expression binding knows `===` and `!==` only), a string or a parenthesis that is never closed. Judged by the grammar UI5 itself uses (`ExpressionParser`), on properties and aggregations; the finding carries the parser\'s reason. Syntax only — a name the expression may not use or a path nobody set is not judged here. A brace too many behind the expression (`{= … }}`), which UI5 reads as text, is reported as unbalanced. The render gate reports the same defect as a `render-error`; this rule needs no browser.',
  example: 'view->tag( `Text` )->a( n = `text` v = `{= ${/N} > 1 ? \'many\' : \'one\' }}` )   " one } too many',
  remedy: 'view->tag( `Text` )->a( n = `text` v = `{= ${/N} > 1 ? \'many\' : \'one\' }` )',
});
