// "Your CleverFox": what a visitor saves and has looked at, kept only in this browser (localStorage key "cf_you").
// Nothing is sent anywhere. It can be downloaded, loaded on another device and cleared at any time.
// Used by app.js (main page) and by every listing page (Save button, recently viewed).
const KEY = 'cf_you';
const MAX_RECENT = 20;
const blank = () => ({ v: 1, saved: [], recent: [], last_visit: null, prev_visit: null, picks: null, remind: 'off', view: null });

// ---- checking the data: every entry, before anything is written ----
const TYPES = ['model', 'dataset', 'app', 'host'];
const isStr = (x, max = 500) => typeof x === 'string' && x.length <= max;
const isTime = (x) => x === null || (isStr(x, 40) && !Number.isNaN(Date.parse(x)));
// A listing link is a path on this site (or an http(s) address); never javascript: or other schemes.
const isPath = (x) => isStr(x, 400) && (/^https?:\/\//i.test(x) || !/^[a-z][a-z0-9+.-]*:/i.test(x.trim())) && !/^\s*\/\//.test(x);
// One saved or recently viewed entry: an object with the listing's id, name, type and link.
export function entryProblem(e) {
  if (!e || typeof e !== 'object' || Array.isArray(e)) return 'an entry is empty or not a listing';
  if (!isStr(e.id) || !/^cf:(model|dataset|app|host):\S+$/.test(e.id)) return 'an entry has no valid listing id';
  if (!isStr(e.name) || !e.name.trim()) return `${e.id} has no name`;
  if (!TYPES.includes(e.type)) return `${e.id} has an unknown type`;
  if (!isPath(e.path)) return `${e.id} has an invalid link`;
  if (e.publisher != null && !isStr(e.publisher)) return `${e.id} has an invalid publisher`;
  if (e.at != null && !isTime(e.at)) return `${e.id} has an invalid date`;
  return null;
}
// Every problem in a whole data object (empty list = valid).
export function problems(d) {
  if (!d || typeof d !== 'object' || Array.isArray(d) || d.v !== 1) return ['This is not a CleverFox data file.'];
  const out = [];
  for (const k of ['saved', 'recent']) {
    if (d[k] === undefined && k === 'recent') continue;
    if (!Array.isArray(d[k])) { out.push(`"${k}" is not a list`); continue; }
    d[k].forEach((e, i) => { const p = entryProblem(e); if (p) out.push(`${k} #${i + 1}: ${p}`); });
  }
  for (const k of ['last_visit', 'prev_visit']) if (d[k] !== undefined && !isTime(d[k])) out.push(`"${k}" is not a date`);
  if (d.remind !== undefined && !['off', 'weekly', 'monthly'].includes(d.remind)) out.push('"remind" is not off, weekly or monthly');
  if (d.picks != null && (typeof d.picks !== 'object' || Array.isArray(d.picks) || (d.picks.task != null && !isStr(d.picks.task, 40)) || (d.picks.device != null && !isStr(d.picks.device, 40)))) out.push('"picks" is not valid');
  if (d.view != null && (typeof d.view !== 'object' || Array.isArray(d.view))) out.push('"view" is not valid');
  return out;
}
// Only the known parts of a valid data object (anything else in a file is left out).
const clean = (d) => ({ v: 1, saved: d.saved, recent: (d.recent || []).slice(0, MAX_RECENT), last_visit: d.last_visit ?? null, prev_visit: d.prev_visit ?? null, picks: d.picks ?? null, remind: d.remind ?? 'off', view: d.view ?? null });

export function load() {
  try {
    const d = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (!d || d.v !== 1) return blank();
    // Stored data written before entries were checked: keep the good entries, drop broken ones (such as null).
    const out = { ...blank(), ...d };
    for (const k of ['saved', 'recent']) out[k] = Array.isArray(out[k]) ? out[k].filter((e) => !entryProblem(e)) : [];
    return out;
  } catch { return blank(); }
}
// Writes the data and reads it back: true only when the browser really kept it (storage full, turned off or private
// browsing can refuse a write, sometimes without an error).
export function write(d) {
  const text = JSON.stringify(d);
  try { localStorage.setItem(KEY, text); return localStorage.getItem(KEY) === text; } catch { return false; }
}
// A save the browser refused: callers show an error and leave the choice as it was, so the visitor can try again.
export class StorageError extends Error { constructor() { super('Your browser did not let CleverFox store this (its storage may be full, turned off or in private mode). Nothing was changed; please try again.'); this.name = 'StorageError'; } }
// Background updates (view, picks, visits): a refused write only loses the convenience, so it is not an error.
export function update(fn) { const d = load(); fn(d); write(d); return d; }

const brief = (r, path) => ({ id: r.id, name: r.name, type: r.type, publisher: r.publisher_name || r.publisher || '', path, at: new Date().toISOString() });
export const isSaved = (id) => load().saved.some((s) => s.id === id);
// Saves or unsaves a listing; returns true when it is now saved. Throws StorageError when the browser refused the
// change (nothing changed then: the listing keeps its old state, so the visitor can try again).
export function toggleSave(r, path) {
  const d = load(); let on = false;
  const i = d.saved.findIndex((s) => s.id === r.id); if (i >= 0) d.saved.splice(i, 1); else { d.saved.unshift(brief(r, path)); on = true; }
  if (!write(d)) throw new StorageError();
  return on;
}
export function addRecent(r, path) {
  update((d) => { d.recent = [brief(r, path), ...d.recent.filter((s) => s.id !== r.id)].slice(0, MAX_RECENT); });
}
// Visits: "since your last visit" compares with the visit before this one (a visit = a day with the page open).
export function markVisit(now = new Date()) {
  const d = load(); const today = now.toISOString().slice(0, 10);
  if (d.last_visit?.slice(0, 10) !== today) { d.prev_visit = d.last_visit; d.last_visit = now.toISOString(); write(d); }
  return d.prev_visit;
}

// The visitor's data as a file, and back.
export function exportFile() {
  const blob = new Blob([JSON.stringify(load(), null, 1)], { type: 'application/json' });
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(blob), download: 'cleverfox-my-data.json' });
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
// Loading a file replaces this browser's data only if every part of it is valid; otherwise nothing changes and the
// error says what is wrong.
export function importText(text) {
  let d;
  try { d = JSON.parse(text); } catch { throw new Error('This is not a CleverFox data file (it could not be read). Your current data is unchanged.'); }
  const bad = problems(d);
  if (bad.length) throw new Error(`${bad[0] === 'This is not a CleverFox data file.' ? bad[0] : `This file has problems, so nothing was loaded: ${bad.slice(0, 3).join('; ')}${bad.length > 3 ? ` (and ${bad.length - 3} more)` : ''}.`} Your current data is unchanged.`);
  const out = clean(d);
  if (!write(out)) throw new StorageError();
  return out;
}
export function clearAll() { try { localStorage.removeItem(KEY); } catch {} }

// A calendar reminder (.ics) the visitor adds to their own calendar: weekly or monthly, removable there at any time.
export function reminderFile(freq, url, now = new Date()) {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const day = new Date(now.getTime() + 7 * 86400000).toISOString().slice(0, 10).replace(/-/g, '');
  const rule = freq === 'monthly' ? 'FREQ=MONTHLY' : 'FREQ=WEEKLY';
  const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//CleverFox//Reminder//EN', 'BEGIN:VEVENT', `UID:cleverfox-${stamp}@cleverfox`, `DTSTAMP:${stamp}`,
    `DTSTART;VALUE=DATE:${day}`, `RRULE:${rule}`, 'SUMMARY:CleverFox: new AI you can use', `DESCRIPTION:See what's new for your device and country: ${url}`, `URL:${url}`, 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
  const a = Object.assign(document.createElement('a'), { href: URL.createObjectURL(new Blob([ics], { type: 'text/calendar' })), download: `cleverfox-${freq}-reminder.ics` });
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

// Listing pages: a Save button and the visit recorded in "recently viewed".
export function wireListingPage(r, path, root = document) {
  addRecent(r, path);
  const b = root.querySelector('[data-act="save"]'); if (!b) return;
  const label = () => { const on = isSaved(r.id); b.textContent = on ? '★ Saved' : '☆ Save'; b.setAttribute('aria-pressed', String(on)); };
  b.hidden = false; label();
  b.addEventListener('click', () => {
    try { toggleSave(r, path); } catch (e) { alert(e.message); } // refused: the button keeps its old label, ready to try again
    label();
  });
}
