import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'embedded-filename',
  summary: "Remove the pasted .clas.abap filename and separate the class sources",
  detail: "File labels belong in the output map. A filename on its own line is parsed as ABAP statements.",
  example: "zcl_a.clas.abap\nCLASS zcl_a DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\nENDCLASS.",
  remedy: "CLASS zcl_a DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\nENDCLASS.",
});
