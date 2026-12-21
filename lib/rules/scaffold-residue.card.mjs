import { defineCard } from '../rule.mjs';

export default defineCard({
  id: "scaffold-residue",
  summary: "Remove or confirm this demo value",
  detail: "Only literals explicitly excluded by the contract are flagged.",
  example: "text = `Demo`",
  remedy: "text = `Order`",
});
