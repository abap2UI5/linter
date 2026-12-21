import { RULE_DOCS } from '../rule-docs.mjs';
import { defaultSeverityOf } from '../findings.mjs';
import { FIXABLE } from '../fix.mjs';

export const safeRules = new Set([
  'source-line-too-long', 'trailing-whitespace', 'missing-final-newline',
  'invalid-inline-declaration', 'obsolete-model-update', 'obsolete-binder', 'event-arg-unresolved',
]);

export function explainJson(ids) {
  return JSON.stringify(ids.map(id => ({
    id, severity: defaultSeverityOf(id), fixable: FIXABLE.includes(id), ...RULE_DOCS[id],
  })));
}

// Keep counts and exit status independent of the display budget. Repeated
// diagnoses share one example. Never infer causality across two documents.
export function formatAgent(results, summary, options) {
  const groups = new Map();
  for (const result of results) {
    const findings = [...result.findings, ...result.renderErrors.map(e => ({
      type: 'render-error', severity: result.renderSeverity ?? 'error', message: String(e),
    }))];
    const labels = new Set(findings.filter(f => f.type === 'embedded-filename').map(f => f.line));
    const globals = new Map(findings.filter(f => f.type === 'multiple-global-classes').map(f => [f.line, f]));
    for (const f of findings) {
      // A pasted file label immediately before a second global definition
      // identifies one file boundary. Keep both rule ids for the caller.
      if (f.type === 'multiple-global-classes' && labels.has(f.line - 1)) continue;
      const related = f.type === 'embedded-filename'
        ? globals.get(f.line + 1)
        : undefined;
      const rule = f.type;
      const issue = rule === 'source-line-too-long' ? rule : f.message;
      const key = JSON.stringify([result.file, rule, f.severity, f.member, issue, related?.line, Boolean(f.fixes?.length)]);
      const existing = groups.get(key);
      if (existing) {
        existing.count++;
        if (existing.lines.length < 5) existing.lines.push(f.line);
        continue;
      }
      const card = RULE_DOCS[rule];
      groups.set(key, {
        file: result.file, line: f.line, column: f.column, rule, severity: f.severity,
        problem: f.message, count: related ? 2 : 1, lines: f.line ? [f.line] : [],
        related: related && [{ rule: related.type, line: related.line }],
        confidence: f.severity === 'hint' ? 'review' : 'static',
        autoFixable: Boolean(f.fixes?.length),
        safe: Boolean(f.fixes?.length && safeRules.has(rule)),
        example: card && { incorrect: card.example, correct: card.remedy },
      });
    }
  }
  const rank = { error: 0, warning: 1, hint: 2 };
  const ordered = [...groups.values()].sort((a, b) => rank[a.severity] - rank[b.severity]);
  const shown = ordered.slice(0, options.maxFindings);
  // Pay for the example once per rule even if several files share it.
  const examples = {};
  for (const item of shown) {
    if (item.example) examples[item.rule] = item.example;
    delete item.example;
  }
  return JSON.stringify({ summary, emptyViews: options.stats?.emptyViews ?? 0,
    unresolved: options.unresolved, omittedGroups: groups.size - shown.length, findings: shown, examples });
}
