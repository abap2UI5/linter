import { defineCard } from '../rule.mjs';

export default defineCard({
  id: "contract-missing-control",
  summary: "Add the required local ID",
  detail: "The contract names an ID absent from the reconstructed controls. Check dynamic IDs in the browser.",
  example: "id = `demo`",
  remedy: "id = `customer`",
});
