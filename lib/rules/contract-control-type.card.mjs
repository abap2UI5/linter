import { defineCard } from '../rule.mjs';

export default defineCard({
  id: "contract-control-type",
  summary: "Use the required UI5 control",
  detail: "Different control types can render the same inner HTML input. Check the UI5 type.",
  example: "page->tag( `DatePicker` ).",
  remedy: "page->tag( `Input` ).",
});
