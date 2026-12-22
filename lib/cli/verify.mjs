import path from 'node:path';
import { Config, MemoryFile, Registry } from '@abaplint/core';

// Parsing is deliberately local: no DDIC or remote dependency resolution.
// An unknown statement or invalid structure makes the entire batch ineligible.
function parse(file, source) {
  const config = new Config(JSON.stringify({ global: { files: '/**/*.*' }, rules: { parser_error: true } }));
  const reg = new Registry(config).addFile(new MemoryFile(path.basename(file), source)).parse();
  if (!reg.getFirstObject()?.getABAPFiles?.().length) return 'no parseable ABAP class';
  const issue = reg.findIssues()[0];
  return issue && issue.getMessage();
}

function counts(findings) {
  const map = new Map();
  for (const f of findings) {
    const key = JSON.stringify([f.type, f.member, f.control, f.severity, f.value]);
    map.set(key, (map.get(key) ?? 0) + 1);
  }
  return map;
}

export function verifyBatch({ original, current, previous, check, xml, select }) {
  for (const [file, text] of current) {
    const changed = text !== original.get(file);
    const before = counts(previous.get(file));
    const findings = check(file, text).findings;
    for (const [key, count] of counts(findings)) {
      if ((before.get(key) ?? 0) < count) return 'new finding in ' + file + ' ' + key;
    }
    if (!changed) continue;
    if (select(findings).some(f => f.fixes?.length)) return 'unsettled fixes in ' + file;
    if (findings.length >= previous.get(file).length) return 'no reduction in ' + file;
    if (!xml(file, text)) {
      const reason = parse(file, text);
      if (reason) return file + ' ' + reason;
    }
  }
}
