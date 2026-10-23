import { google } from 'googleapis';
import { videoProvider } from './video.js';

// Every Calendar request must time out far below the 10-minute job lease in jobs.js, so a hung call fails instead of lingering.
const REQUEST_TIMEOUT_MS = 60e3;
const REQUEST_OPTIONS = { timeout: REQUEST_TIMEOUT_MS };

let cal;
function client() {
  if (!cal) {
    const auth = new google.auth.GoogleAuth({
      keyFile: process.env.GOOGLE_SERVICE_ACCOUNT_JSON,
      scopes: ['https://www.googleapis.com/auth/calendar'],
    });
    cal = google.calendar({ version: 'v3', auth });
  }
  return cal;
}

export async function freeBusy(calendarId, timeMin, timeMax, deps = {}) {
  if (process.env.DEV_FAKE_CALENDAR) return [];
  const r = await (deps.cal ?? client()).freebusy.query({
    requestBody: { timeMin, timeMax, items: [{ id: calendarId }] },
  }, REQUEST_OPTIONS);
  return (r.data.calendars?.[calendarId]?.busy ?? []).map((b) => ({ start: new Date(b.start), end: new Date(b.end) }));
}

const RATE_LIMIT_REASONS = ['rateLimitExceeded', 'userRateLimitExceeded'];

// gaxios sets status from the HTTP response; code carries system codes (ECONNRESET) or Google's numeric code.
function httpStatus(e) {
  if (e?.status !== undefined) return e.status;
  if (e?.response?.status !== undefined) return e.response.status;
  if (Number.isInteger(e?.code) && e.code >= 100) return e.code;
  return undefined;
}
function apiReason(e) {
  return e?.errors?.[0]?.reason ?? e?.response?.data?.error?.errors?.[0]?.reason;
}
// Transient: no HTTP status (timeouts, resets), 408, 429, 5xx, or a 403 rate limit. These are retried by the sweep.
function isTransient(e) {
  const s = httpStatus(e);
  if (s === undefined || s === 408 || s === 429 || s >= 500) return true;
  return s === 403 && RATE_LIMIT_REASONS.includes(apiReason(e));
}

// Only a 400 that names the conference as the problem justifies a plain event. Anything else (401/403/404, an
// unrelated 400) is a configuration error that a Meet-less event would hide, so it fails the job and alerts.
function isConferenceRejection(e) {
  if (httpStatus(e) !== 400) return false;
  return apiReason(e) === 'invalidConferenceType' || /conference/i.test(String(e?.message ?? ''));
}

// Idempotent per booking: the event id is the booking UUID without dashes (valid base32hex), so retries hit the same event.
// Google may accept a Meet request and attach the link a moment later (createRequest.status 'pending').
const isPendingMeet = (data) => {
  const st = data?.conferenceData?.createRequest?.status;
  return st === 'pending' || st?.statusCode === 'pending';
};
const MEET_POLLS = 3;
const MEET_POLL_MS = 1500;

export async function createEvent({ calendarId, summary, description, start, end, bookingId, videoLink }, deps = {}) {
  const jitsi = videoProvider() === 'jitsi';
  if (process.env.DEV_FAKE_CALENDAR) return { eventId: 'dev-' + bookingId, meetLink: jitsi ? videoLink : 'https://meet.google.com/dev-fake' };
  const cal = deps.cal ?? client();
  const eventId = bookingId.replaceAll('-', '');
  const body = { id: eventId, summary, description, start: { dateTime: start }, end: { dateTime: end } };
  // A 409 means the id was used before. Google keeps deleted events with status 'cancelled'; that is not a live
  // booking, so it fails the job (retry, then admin alert) instead of being recorded as done.
  const existing = async () => {
    const got = await cal.events.get({ calendarId, eventId }, REQUEST_OPTIONS);
    if (got?.data?.status === 'cancelled') throw new Error('Calendar event for this booking exists but is cancelled');
    return got;
  };
  if (jitsi) {
    // Free gmail.com calendars cannot create Meet, so the link is made by us and written into a plain event.
    const plain = { ...body, location: videoLink, description: `${description}\nJoin: ${videoLink}` };
    let jr;
    try {
      jr = await cal.events.insert({ calendarId, requestBody: plain }, REQUEST_OPTIONS);
    } catch (e) {
      if (httpStatus(e) === 409) jr = await existing();
      else throw e;
    }
    return { eventId: jr.data.id, meetLink: videoLink };
  }
  let r;
  try {
    r = await cal.events.insert({
      calendarId, conferenceDataVersion: 1,
      requestBody: { ...body, conferenceData: { createRequest: { requestId: bookingId, conferenceSolutionKey: { type: 'hangoutsMeet' } } } },
    }, REQUEST_OPTIONS);
  } catch (e) {
    if (httpStatus(e) === 409) r = await existing();
    else if (isTransient(e) || !isConferenceRejection(e)) throw e;
    else {
      console.warn('Meet link not created, creating plain event:', e.message);
      try {
        r = await cal.events.insert({ calendarId, requestBody: body }, REQUEST_OPTIONS);
      } catch (e2) {
        if (httpStatus(e2) === 409) r = await existing();
        else throw e2;
      }
    }
  }
  // Bounded follow-up: re-read the event while Google still reports the Meet request as pending.
  const sleep = deps.sleep ?? ((ms) => new Promise((resolve) => setTimeout(resolve, ms)));
  for (let i = 0; i < MEET_POLLS && !r.data.hangoutLink && isPendingMeet(r.data); i += 1) {
    await sleep(MEET_POLL_MS);
    r = await existing();
  }
  return { eventId: r.data.id, meetLink: r.data.hangoutLink ?? null };
}
