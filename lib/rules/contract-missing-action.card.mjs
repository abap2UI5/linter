import { defineCard } from '../rule.mjs';

export default defineCard({
  id: 'contract-missing-action',
  summary: "Implement the required event branch",
  detail: "Handle the named action on the server. Dynamic dispatch needs manual verification.",
  example: "WHEN `OLD`.",
  remedy: "WHEN `SAVE`.",
});
