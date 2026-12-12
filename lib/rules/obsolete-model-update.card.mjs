import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'obsolete-model-update',
  summary: '`view_model_update( )` & friends — removed (empty before that), the model is pushed automatically',
  detail: 'The framework compares the model state before `main( )` with the state after it returned and, when they differ, sends it to every open view slot by itself. `view_model_update( )`, `nest_view_model_update( )`, `nest2_view_model_update( )`, `popup_model_update( )` and `popover_model_update( )` were therefore deliberately **empty** methods, kept in `z2ui5_if_client` only so existing apps kept compiling - until abap2UI5 removed them. A leftover call is not merely dead weight — it reads as "the model is pushed here" at a place where nothing at all happens. Delete it. The one thing that went with them is the ability to force an *unchanged* model back onto the client (a control that wrote a bound property without sending it back): rebuild the view with `view_display( )` for that. **Removed since.** abap2UI5 has removed all five methods - the message names the release, read from the documentation\'s deprecations data. From that release on the class does not activate, so the finding is an **error**; unset, `abap2ui5` means abap2UI5 from main, where it is gone. Where `abap2ui5` in the config names an older release the name still exists, and the finding is a warning: the call does nothing.',
  example: 'client->popup_model_update( ).   " does nothing - or does not activate',
  remedy: '" nothing - the model travels with the roundtrip; delete the call',
  fixNote: 'The call is deleted, together with the line when it has that line to itself; a line shared with other code or a trailing comment keeps everything but the call.',
});
