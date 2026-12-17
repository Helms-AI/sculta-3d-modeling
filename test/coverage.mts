import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const metrics = ['lines', 'statements', 'functions', 'branches'] as const;
type Counts = { [key in typeof metrics[number]]: { covered: number; total: number } };
interface Gate { baseline: Counts; diffTarget: number; maturityCeiling: number }
interface Summary { total: Counts }

const gate: Gate = JSON.parse(readFileSync('.coverage-thresholds.json', 'utf8'));
const summary: Summary = JSON.parse(readFileSync('coverage/coverage-summary.json', 'utf8'));

// The initial baseline is complete. Requiring full project coverage also covers every diff.
for (const key of metrics) {
  const was = gate.baseline[key];
  const now = summary.total[key];
  assert.ok(now.total > 0 && was.total > 0, key + ' must be measured');
  assert.equal(was.covered, was.total, key + ' baseline must stay complete');
  assert.ok(now.covered * was.total >= was.covered * now.total, key + ' regressed');
  assert.ok(now.covered * 100 >= now.total * gate.diffTarget, key + ' below diff target');
}
