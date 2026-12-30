// Coverage at default parking and rack settings. A rendered segment can have
// gaps or be seasonal. Unknown is reserved for records absent from the audit.
import coverage from './cycle-coverage.json' with { type: 'json' };

const visible = new Set(coverage.ids);
const absent = new Set(coverage.absent);

export function cyclePresence(row) {
  if (visible.has(row.id)) return 'In game';
  return absent.has(row.id) ? 'Absent' : 'Unknown';
}
