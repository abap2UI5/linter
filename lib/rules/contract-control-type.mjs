import { defineRule } from '../rule.mjs';

export default defineRule({
  id: 'contract-control-type',
  severity: 'error',
  category: 'structure',
  scope: 'contract',
  optIn: true,
  message: f => "Use the required UI5 control" + ' (' + f.member + ')',
  check({ controls, report }) {
    for (const { id, type, matches } of controls) {
      if (matches.length && !matches.some(n => n.name === type)) report({ member: id + ' needs ' + type, offset: matches[0].offset });
    }
  },
});
