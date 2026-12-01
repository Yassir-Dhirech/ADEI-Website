import type { EventItem } from '@/types/api';

function parseEventDateRange(ev: EventItem): { startCompact: string; endCompact: string } | null {
  if (!ev.date) return null;
  const cleanTime = (ev.time || '10:00')
    .trim()
    .replace(/h/i, ':')
    .replace(/^(\d):/, '0$1:');
  const [rawH, rawM] = cleanTime.split(':');
  const startHour = Number.isFinite(Number(rawH)) ? Number(rawH) : 10;
  const startMin = Number.isFinite(Number(rawM)) ? Number(rawM) : 0;

  const d = new Date(`${ev.date}T00:00:00`);
  if (isNaN(d.getTime())) return null;

  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');

  const pad2 = (n: number) => String(n).padStart(2, '0');
  const startCompact = `${year}${month}${day}T${pad2(startHour)}${pad2(startMin)}00`;
  const endHour = Math.min(23, startHour + 2);
  const endCompact = `${year}${month}${day}T${pad2(endHour)}${pad2(startMin)}00`;

  return { startCompact, endCompact };
}

export function buildGoogleCalendarUrl(ev: EventItem): string {
  const range = parseEventDateRange(ev);
  if (!range) return '#';

  const title = encodeURIComponent(`[ADEI ENSA Fès] ${ev.title}`);
  const details = encodeURIComponent(`${ev.description}\n\nOrganisateur: ${ev.organizer || 'ADEI ENSA Fès'}`);
  const location = encodeURIComponent(ev.location || 'ENSA Fès');

  return `https://calendar.google.com/calendar/render?action=TEMPLATE&text=${title}&dates=${range.startCompact}/${range.endCompact}&ctz=Africa/Casablanca&details=${details}&location=${location}`;
}

function escapeIcsText(val: string): string {
  return val
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

export function downloadEventIcs(ev: EventItem): void {
  const range = parseEventDateRange(ev);
  if (!range) return;

  const nowStamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const uid = `event-${ev.id}@adei-ensaf.ma`;
  const summary = escapeIcsText(`[ADEI ENSA Fès] ${ev.title}`);
  const description = escapeIcsText(
    `${ev.description || ''}\nOrganisateur: ${ev.organizer || 'ADEI ENSA Fès'}`
  );
  const location = escapeIcsText(ev.location || 'ENSA Fès');

  const icsLines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//ADEI ENSA Fes//Campus Portal//FR',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${uid}`,
    `DTSTAMP:${nowStamp}`,
    `DTSTART;TZID=Africa/Casablanca:${range.startCompact}`,
    `DTEND;TZID=Africa/Casablanca:${range.endCompact}`,
    `SUMMARY:${summary}`,
    `DESCRIPTION:${description}`,
    `LOCATION:${location}`,
    'END:VEVENT',
    'END:VCALENDAR'
  ].join('\r\n');

  const blob = new Blob([icsLines], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `adei-event-${ev.id}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
