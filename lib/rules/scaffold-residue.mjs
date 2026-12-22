import { defineRule } from '../rule.mjs';

export default defineRule({
  id: 'scaffold-residue',
  severity: 'warning',
  category: 'structure',
  scope: 'contract',
  optIn: true,
  message: f => "Remove or confirm this demo value" + ' (' + f.member + ')',
  check({ nodes, forbidden, report }) {
    for (const n of nodes) for (const key of ['text', 'title', 'id']) {
      const member = n.attrs.get(key);
      if (forbidden.has(member)) report({ member, offset: n.offset });
    }
  },
});
