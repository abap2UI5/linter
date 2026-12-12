import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'unknown-event-parameter',
  summary: 'a `${$parameters>/typo}` the event does not declare',
  detail: 'The parameter name is resolved against the event\'s own metadata — a name it does not declare usually arrives **empty** at `get_event_arg( )`, with no error anywhere. Judged only against an event the control declares **itself**, with a parameters block: a subclass can widen an inherited event without redeclaring it (`sap.m.DateRangeSelection` fires `change` with `from`/`to`/`valid` while the declared parameters sit on `InputBase`). A control can fire more than its metadata declares: the parameters its own `fire<Event>({ … })` calls pass count as declared, and an event it fires with an object it does not spell is not judged at all (`ColorPickerPopover` forwards the picker\'s `change` parameters verbatim, `colorString` included, and declares none of that; the snapshot marks such an event `paramsOpen`). A hint, not a warning, because even the rest is not proof. The finding lists the parameters the event does declare.',
  example: `a( n = \`search\` v = client->_event( val   = \`GO\`
                                    t_arg = VALUE #( ( \`\${$parameters>/quer}\` ) ) ) )`,
  remedy: `a( n = \`search\` v = client->_event( val   = \`GO\`
                                    t_arg = VALUE #( ( \`\${$parameters>/query}\` ) ) ) )`,
  fixNote: 'Where exactly one parameter the event declares is the written name up to letter case (`Query` for `query`), the finding names it and `--fix` rewrites the name inside the `${$parameters>/…}` reference.',
});
