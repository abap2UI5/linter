import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'unreachable-lifecycle-branch',
  summary: 'a `check_on_init( )` or `check_on_nav_back( )` branch behind `check_on_navigated( )`',
  detail: '`check_on_navigated( )` is the general question: it is true on the first start, on the way into an app, on the way back and on a restored bookmark. `check_on_init( )` and `check_on_nav_back( )` each ask for one of those, so whenever one of them is true, `check_on_navigated( )` is true too. In an `IF`/`ELSEIF` chain the first matching branch wins — behind `check_on_navigated( )` the narrower branch never runs. Nothing reports it: the screen comes up, only the initial `SELECT`, the defaults or the result of the called app are missing. The same holds in the `ELSE` of such a chain and behind an `IF client->check_on_navigated( ). … RETURN. ENDIF.` block. Put the narrower question first. No fix is offered: on the first start the init branch then runs INSTEAD of the navigated one, so it has to display the view itself, and that is a decision.',
  example: `IF client->check_on_navigated( ).
  view_display( ).
ELSEIF client->check_on_init( ).   " never reached: navigated is true on the first start, too
  read_orders( ).
ENDIF.`,
  remedy: `IF client->check_on_init( ).
  read_orders( ).
  view_display( ).
ELSEIF client->check_on_navigated( ).
  view_display( ).
ENDIF.`,
});
