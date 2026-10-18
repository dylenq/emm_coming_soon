// Missing-data report for booking-api/catalog.json: what online booking and the in-person link still need, per practitioner.
// Prints field names and status only, never a calendar ID, email address or link. Usage: node booking-api/check-catalog.js [--markdown]
import { realpathSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { loadCatalog } from './server.js';
import { catalogReport, ONLINE_FIELDS } from './practitioners.js';

// One sentence per catalog field, in plain words for the person who fills the catalog in.
export const FIELD_HELP = Object.freeze({
  name: 'The name shown on the site and in emails.',
  calendarId: "The practitioner's own Google Calendar ID, shared with the booking service account (sharing is checked in the launch checklist).",
  hours: 'One opening and one closing time for each working weekday, as HH:MM in Sri Lanka time (weekday 0 is Sunday, 6 is Saturday). Split shifts are not supported.',
  bufferMin: 'Minutes kept free before and after each session.',
  minNoticeHours: 'Shortest notice, in hours, before a session can be booked.',
  sessions: 'Each session type: an id, the label clients see and its length in minutes.',
  prices: 'The LKR price of each session type (above 0).',
  docUrl: "Optional. The practitioner's https page on doc.lk; when valid, clients get the In person option.",
  placeholder: 'Names of fields that still hold placeholder values. Delete a name once the real value is in.',
});

const HEADER = 'Practitioner data check (field names and status only; values stay in booking-api/catalog.json)';
const NO_PRACTITIONERS = 'No practitioners found in booking-api/catalog.json.';
const LINK_RULE = 'it must be an https link on doc.lk';
const count = (report, key) => report.filter((r) => r[key]).length;

// The In person status for the text report. A missing link is "not set", only a link that fails the vetting is "rejected".
function inPersonText(r) {
  if (r.inPerson) return 'available';
  return r.docUrlStatus === 'rejected' ? `not available (doc.lk link rejected: ${LINK_RULE})` : 'not available (doc.lk link not set)';
}

// The quick terminal report. Rows follow catalog order and each missing list follows the fixed field order.
export function renderText(report) {
  const out = [HEADER, ''];
  if (report.length === 0) out.push(NO_PRACTITIONERS, '');
  for (const r of report) {
    out.push(`${r.id} - ${r.name}`);
    out.push(r.online ? '  online:    bookable' : `  online:    not bookable (missing: ${r.missing.join(', ')})`);
    out.push(`  in person: ${inPersonText(r)}`);
    if (r.sharesCalendarWith.length > 0) out.push(`  warning:   shares its calendar ID with ${r.sharesCalendarWith.join(', ')}`);
    out.push('');
  }
  out.push(`${count(report, 'online')} of ${report.length} practitioners bookable online, ${count(report, 'inPerson')} of ${report.length} with an in-person link.`);
  return out.join('\n') + '\n';
}

// Practitioners that share one usable calendar ID, one list per calendar, in catalog order.
function sharedGroups(report) {
  const seen = new Set();
  const groups = [];
  for (const r of report) {
    if (r.sharesCalendarWith.length === 0 || seen.has(r.id)) continue;
    const group = report.filter((x) => x.id === r.id || r.sharesCalendarWith.includes(x.id)).map((x) => x.id);
    group.forEach((id) => seen.add(id));
    groups.push(group);
  }
  return groups;
}

// The checkbox lines of one practitioner: the seven online fields in the fixed order, then docUrl.
function checklist(r) {
  const lines = ONLINE_FIELDS.map((f) => {
    if (!r.missing.includes(f)) return `- [x] ${f}`;
    return r.flagged.includes(f) ? `- [ ] ${f} - placeholder (flagged)` : `- [ ] ${f} - missing or invalid`;
  });
  if (r.missing.includes('placeholder')) lines.push('- [ ] placeholder - the list must contain only the field names from the table above');
  if (r.inPerson) lines.push('- [x] docUrl (optional) - set; the In person option is on');
  else if (r.docUrlStatus === 'rejected') lines.push(`- [ ] docUrl (optional) - rejected: ${LINK_RULE}`);
  else lines.push('- [ ] docUrl (optional) - not set; the In person option stays hidden');
  return lines;
}

// The fill-in checklist as markdown. Deterministic (no dates), so the committed file can be compared with a fresh run.
export function renderMarkdown(report) {
  const needs = [
    '| Field | What to provide | Needed for |',
    '| --- | --- | --- |',
    ...ONLINE_FIELDS.map((f) => `| ${f} | ${FIELD_HELP[f]} | Online |`),
    `| docUrl | ${FIELD_HELP.docUrl} | In person (optional) |`,
    `| placeholder | ${FIELD_HELP.placeholder} | Bookkeeping |`,
  ];
  const status = report.length === 0 ? [NO_PRACTITIONERS] : [
    '| Practitioner | Online | In person | Still missing for online |',
    '| --- | --- | --- | --- |',
    ...report.map((r) => `| ${r.id} | ${r.online ? 'yes' : 'no'} | ${r.inPerson ? 'yes' : 'no'} | ${r.missing.length > 0 ? r.missing.join(', ') : '-'} |`),
  ];
  const blocks = [
    ['# Practitioner data checklist'],
    ['Generated by `node booking-api/check-catalog.js --markdown`. After every edit of `booking-api/catalog.json`, refresh this file from the repository root with `node booking-api/check-catalog.js --markdown > .planning/phases/02-practitioners-booking-choice/CHECKLIST.md`. The same command without the flag prints a quick text report.'],
    ['Only field names and status appear here. Calendar IDs, email addresses and doc.lk links belong in `booking-api/catalog.json`, never in this file, because planning files can be reachable over HTTP.'],
    ['## What each practitioner needs'], needs,
    ['## Status'], status,
    ['## Per-practitioner checklist'],
    ...report.flatMap((r) => [[`### ${r.id} - ${r.name}`], checklist(r)]),
  ];
  const groups = sharedGroups(report);
  if (groups.length > 0) blocks.push(['## Warnings'], groups.map((g) => `- ${g.join(', ')} share one calendar ID`));
  return blocks.map((b) => b.join('\n')).join('\n\n') + '\n';
}

// Entry point (node booking-api/check-catalog.js): import.meta.main needs Node 22.18 or 24.2; the fallback covers older node:24 images.
const isEntry = import.meta.main ?? (process.argv[1] ? realpathSync(process.argv[1]) === fileURLToPath(import.meta.url) : false);
if (isEntry) {
  const report = catalogReport(loadCatalog());
  process.stdout.write(process.argv.includes('--markdown') ? renderMarkdown(report) : renderText(report));
}
