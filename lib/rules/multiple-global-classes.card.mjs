import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'multiple-global-classes',
  summary: "Move the second public class to its own .clas.abap file",
  detail: "The agent profile expects one global class per abapGit object. Local class definitions and forward declarations can share the file.",
  example: "CLASS zcl_a DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\nENDCLASS.\nCLASS zcl_b DEFINITION PUBLIC. ENDCLASS.",
  remedy: "CLASS zcl_a DEFINITION PUBLIC.\n  PUBLIC SECTION.\n    INTERFACES z2ui5_if_app.\nENDCLASS.",
});
