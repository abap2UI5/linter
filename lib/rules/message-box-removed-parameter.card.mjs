import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'message-box-removed-parameter',
  summary: 'a parameter `message_box_display( )` / `message_toast_display( )` no longer has',
  detail: 'abap2UI5#2748 (2026-09-13) took the pure UI5 options off both signatures: `textdirection`, `closeonnavigation`, `dependenton` and `contentwidth` on the box, `width`, `my`, `at`, `of`, `offset`, `collision`, `autoclose`, `animationtimingfunction`, `animationduration`, `closeonbrowsernavigation` and `class` on the toast. The box\'s `icon` went with them and is a parameter again since 1.151.0, so it is reported only when `abap2ui5` configures a release from 1.144.1 to 1.150.0; a configured release older than 1.144.1 still has every one of them, and nothing is reported. What the method carries now is what an ABAP app decides — the data, the kind of box, the buttons, the closing event — and a plain UI5 option is set on the CONTROL through the whitelisted global call, whose last argument is the option object 1:1. A call naming a removed parameter does not compile on a current pin, and a systemless pipeline sees that only when somebody imports the transport. No fix: the value moves into a different call.',
  example: 'client->message_box_display( text = `Not saved.` type = `error` contentwidth = `30rem` ).',
  remedy: 'client->follow_up_action( val = client->cs_event-control_global t_arg = VALUE #( ( `MESSAGE_BOX` ) ( `error` ) ( `Not saved.` ) ( `\\{"contentWidth":"30rem"\\}` ) ) ).',
});
