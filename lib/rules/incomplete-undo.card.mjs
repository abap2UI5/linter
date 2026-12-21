import { defineCard } from '../rule.mjs';

export default defineCard({
  id: "incomplete-undo",
  summary: "Check the restore operation and original position",
  detail: "Undo should restore the saved row once at its previous position. Helper methods and other restore strategies need review.",
  example: "APPEND old TO rows.",
  remedy: "INSERT old INTO rows INDEX saved_index.",
});
