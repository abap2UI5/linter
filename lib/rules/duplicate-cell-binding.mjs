import { defineRule } from '../rule.mjs';

export default defineRule({
  id: 'duplicate-cell-binding',
  severity: 'hint',
  category: 'structure',
  scope: 'contract',
  optIn: true,
  message: f => "Check repeated table cells" + ' (' + f.member + ')',
  check({ nodes, report }) {
    for (const n of nodes) {
      if (n.name !== 'cells' || n.branched) continue;
      const seen = new Set();
      for (const child of n.children) {
        const path = child.attrs.find(([k]) => k === 'text')?.[1];
        if (child.name !== 'Text' || !/^\{[\w/-]+\}$/.test(path)) continue;
        if (seen.has(path)) report({ member: path, offset: child.offset });
        seen.add(path);
      }
    }
  },
});
