// The real-data rule: which booking options a catalog entry really supports. Pure (no I/O, no logging) and never throws on junk input.
const HHMM = /^([01]\d|2[0-3]):[0-5]\d$/;
// The only host an in-person link may point at (BOOK-03); widen here if another host is ever needed.
const IN_PERSON_HOST = 'doc.lk';
const WEEKDAYS = new Set(['0', '1', '2', '3', '4', '5', '6']);
const CALENDAR_RE = /^[^@\s]+@[^@\s]+$/;
// REPLACE@..., Replace-Me@... and replace1@... are placeholders; replacements@... is a real address.
const PLACEHOLDER_LOCAL_RE = /^replace(?![a-z])/;

// The online-booking fields, in the one order every report uses. These are also the only names a placeholder list may hold.
export const ONLINE_FIELDS = Object.freeze(['name', 'calendarId', 'hours', 'bufferMin', 'minNoticeHours', 'sessions', 'prices']);

const isPlain = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);
const nonBlank = (v) => typeof v === 'string' && v.trim() !== '';
const nonNegative = (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
const minutesOfDay = (hhmm) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3));

function usableCalendar(v) {
  return typeof v === 'string' && CALENDAR_RE.test(v) && !PLACEHOLDER_LOCAL_RE.test(v.split('@')[0].toLowerCase());
}

const validWindow = (w) =>
  Array.isArray(w) && w.length === 2 && w.every((x) => typeof x === 'string' && HHMM.test(x)) && minutesOfDay(w[0]) < minutesOfDay(w[1]);

function validHours(h) {
  if (!isPlain(h)) return false;
  const days = Object.keys(h);
  return days.length > 0 && days.every((d) => WEEKDAYS.has(d) && validWindow(h[d]));
}

function validSessions(s) {
  if (!isPlain(s)) return false;
  const list = Object.values(s);
  return list.length > 0 && list.every((x) => isPlain(x) && nonBlank(x.label) && Number.isInteger(x.minutes) && x.minutes > 0);
}

function validPrices(s) {
  if (!isPlain(s)) return false;
  const list = Object.values(s);
  return list.length > 0 && list.every((x) => isPlain(x) && typeof x.priceLKR === 'number' && Number.isFinite(x.priceLKR) && x.priceLKR > 0);
}

const CHECKS = {
  name: (p) => nonBlank(p.name),
  calendarId: (p) => usableCalendar(p.calendarId),
  hours: (p) => validHours(p.hours),
  bufferMin: (p) => nonNegative(p.bufferMin),
  minNoticeHours: (p) => nonNegative(p.minNoticeHours),
  sessions: (p) => validSessions(p.sessions),
  prices: (p) => validPrices(p.sessions),
};

// The optional per-practitioner "placeholder" list. `names` are its valid field names (deduplicated, list order);
// `valid` is false when the property is present but is not a list of ONLINE_FIELDS names, which fails closed.
function placeholderList(pro) {
  if (!Object.hasOwn(pro, 'placeholder')) return { names: [], valid: true };
  const list = pro.placeholder;
  if (!Array.isArray(list)) return { names: [], valid: false };
  return { names: [...new Set(list.filter((n) => ONLINE_FIELDS.includes(n)))], valid: list.every((n) => ONLINE_FIELDS.includes(n)) };
}

// Names of the online-booking fields that are missing, invalid or flagged as placeholder, in ONLINE_FIELDS order
// without duplicates, then "placeholder" when the flag list itself is malformed. [] means bookable online.
export function missingOnline(pro) {
  if (!isPlain(pro)) return [...ONLINE_FIELDS];
  const flags = placeholderList(pro);
  const missing = ONLINE_FIELDS.filter((f) => flags.names.includes(f) || !CHECKS[f](pro));
  if (!flags.valid) missing.push('placeholder');
  return missing;
}

export const isOnlineBookable = (pro) => missingOnline(pro).length === 0;

// The normalized href of pro.docUrl when it is an https link on doc.lk (or a subdomain), otherwise null.
export function inPersonUrl(pro) {
  const raw = isPlain(pro) ? pro.docUrl : undefined;
  if (typeof raw !== 'string') return null;
  let url;
  try { url = new URL(raw.trim()); } catch { return null; }
  if (url.protocol !== 'https:' || url.username || url.password || url.port) return null;
  if (url.hostname !== IN_PERSON_HOST && !url.hostname.endsWith('.' + IN_PERSON_HOST)) return null;
  return url.href;
}

const proName = (id, pro) => (isPlain(pro) && typeof pro.name === 'string' ? pro.name : id);

// The one place the GET /api/catalog entry shape is built, as an explicit whitelist. Sessions (and their prices)
// are published only when online booking is really available.
export function publicEntry(id, pro) {
  const online = isOnlineBookable(pro);
  const docUrl = inPersonUrl(pro);
  return {
    id,
    name: proName(id, pro),
    online,
    inPerson: docUrl !== null,
    docUrl,
    sessions: online ? Object.entries(pro.sessions).map(([sid, s]) => ({ id: sid, label: s.label, minutes: s.minutes, priceLKR: s.priceLKR })) : [],
  };
}

// One item per practitioner in catalog order. Carries field names and statuses only, never a calendar ID or a URL.
export function catalogReport(catalog) {
  if (!isPlain(catalog)) return [];
  const rows = Object.keys(catalog).map((id) => {
    const pro = catalog[id];
    const missing = missingOnline(pro);
    const flagged = isPlain(pro) ? placeholderList(pro).names : [];
    const hasDocUrl = isPlain(pro) && pro.docUrl !== undefined && pro.docUrl !== null;
    const inPerson = inPersonUrl(pro) !== null;
    // Two usable calendars are the same after trim and lower-casing; a placeholder or flagged calendar is not usable.
    const calendar = isPlain(pro) && usableCalendar(pro.calendarId) && !flagged.includes('calendarId') ? pro.calendarId.trim().toLowerCase() : null;
    return { id, name: proName(id, pro), online: missing.length === 0, missing, flagged, inPerson, docUrlStatus: !hasDocUrl ? 'absent' : inPerson ? 'ok' : 'rejected', calendar };
  });
  return rows.map(({ calendar, ...row }) => ({
    ...row,
    sharesCalendarWith: calendar === null ? [] : rows.filter((r) => r.id !== row.id && r.calendar === calendar).map((r) => r.id),
  }));
}

// Boot-time log lines (practitioner ids and field names only): one per practitioner with online booking off, one per
// rejected docUrl, then one per group of practitioners that share a calendar.
export function catalogWarnings(catalog) {
  const report = catalogReport(catalog);
  const lines = [];
  for (const row of report) {
    if (!row.online) lines.push(`practitioner ${row.id}: online booking is off (missing: ${row.missing.join(', ')})`);
    if (row.docUrlStatus === 'rejected') lines.push(`practitioner ${row.id}: docUrl ignored (it must be an https link on ${IN_PERSON_HOST})`);
  }
  const grouped = new Set();
  for (const row of report) {
    if (row.sharesCalendarWith.length === 0 || grouped.has(row.id)) continue;
    const group = report.filter((r) => r.id === row.id || row.sharesCalendarWith.includes(r.id)).map((r) => r.id);
    group.forEach((id) => grouped.add(id));
    lines.push(`practitioners ${group.join(', ')} share one calendarId`);
  }
  return lines;
}
