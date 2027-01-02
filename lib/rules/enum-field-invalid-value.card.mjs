import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'enum-field-invalid-value',
  summary: 'a literal written into a field the view binds to an enum-typed property is not one of its values — the setter throws',
  detail: 'The usual case is an ABAP message type: a row with `type = \'E\'`, as BAPIRET2 has it, bound to the `type` of a `sap.m.MessageItem`, which knows `Error`. Written as an attribute in the view `invalid-property-value` reports it; here the view says `{TYPE}` and the value stands in the ABAP. A bound value goes to the setter as it is, `validateProperty` throws (`"E" is of type string, expected sap.ui.core.message.MessageType`), and the view is not created - or, when an event handler writes it, the next view or model update throws. Nothing maps an enum key to its value on that way either: a bound `intervalType` needs `One Month`, where the view spells `OneMonth`. Judged are literals, and the literal branches of a `COND`/`SWITCH`: rows of a `VALUE #( )` seed, an `INSERT`/`APPEND`, `t[ 1 ]-type = …` and the same through a field symbol or reference, an assignment to a bound attribute, and the start value of an attribute nothing else writes. Not judged is a field the class also READS (`CASE <row>-type`, `WHERE type = …`): it may be mapped before it is shown. The same goes for a table something else can change (`CHANGING`, a SELECT, another table copied into it), a binding with a formatter, a type or an expression, and the properties whose setter does not throw (`sap.m.Select`). A value the target release does not have yet is not reported either.',
  example: `TYPES: BEGIN OF ty_message, type TYPE string, title TYPE string, END OF ty_message.
DATA t_messages TYPE STANDARD TABLE OF ty_message WITH EMPTY KEY.
t_messages = VALUE #( ( type = \`E\` title = \`Order not saved\` ) ).   " no MessageType -> throws
view->ele( \`MessageView\` )->a( n = \`items\` v = client->_bind( t_messages )
    )->tag( \`MessageItem\`
        )->a( n = \`type\`  v = \`{TYPE}\`
        )->a( n = \`title\` v = \`{TITLE}\` )`,
  remedy: `TYPES: BEGIN OF ty_message, type TYPE string, title TYPE string, END OF ty_message.
DATA t_messages TYPE STANDARD TABLE OF ty_message WITH EMPTY KEY.
t_messages = VALUE #( ( type = \`Error\` title = \`Order not saved\` ) ).
view->ele( \`MessageView\` )->a( n = \`items\` v = client->_bind( t_messages )
    )->tag( \`MessageItem\`
        )->a( n = \`type\`  v = \`{TYPE}\`
        )->a( n = \`title\` v = \`{TITLE}\` )`,
});
