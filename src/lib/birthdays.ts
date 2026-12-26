/** Cumpleaños de las clientas: próximos cumpleaños y archivo de calendario (.ics) para el celular. */
import type { Client } from '../db/types';
import { addDays, daysBetween, isValidISODate, parseISODate, toISODate, todayISO } from './dates';

const pad = (n: number) => String(n).padStart(2, '0');

export interface UpcomingBirthday {
  client: Client;
  /** Fecha del próximo cumpleaños (aaaa-mm-dd). */
  date: string;
  /** 0 = hoy, 1 = mañana… */
  daysLeft: number;
  /** Años que cumple (null si no se sabe el año). */
  turns: number | null;
}

/** Fecha del cumpleaños en un año dado (el 29/02 cae el 28/02 en años no bisiestos). */
export function birthdayInYear(birthDate: string, year: number): string {
  const b = parseISODate(birthDate);
  const month = b.getMonth();
  const lastDay = new Date(year, month + 1, 0).getDate();
  return toISODate(new Date(year, month, Math.min(b.getDate(), lastDay)));
}

/** Próximo cumpleaños (hoy incluido). Null si la fecha de nacimiento no es válida. */
export function nextBirthday(
  birthDate: string,
  today = todayISO(),
): { date: string; daysLeft: number; turns: number | null } | null {
  if (!isValidISODate(birthDate)) return null;
  const year = parseISODate(today).getFullYear();
  let date = birthdayInYear(birthDate, year);
  if (date < today) date = birthdayInYear(birthDate, year + 1);
  const turns = parseISODate(date).getFullYear() - parseISODate(birthDate).getFullYear();
  return { date, daysLeft: daysBetween(today, date), turns: turns > 0 && turns < 130 ? turns : null };
}

/** Clientas que cumplen años dentro de los próximos `withinDays` días (hoy incluido), ordenadas. */
export function upcomingBirthdays(clients: Client[], withinDays: number, today = todayISO()): UpcomingBirthday[] {
  const list: UpcomingBirthday[] = [];
  for (const client of clients) {
    const next = nextBirthday(client.birthDate, today);
    if (next && next.daysLeft <= withinDays) list.push({ client, ...next });
  }
  return list.sort((a, b) => a.daysLeft - b.daysLeft || a.client.firstName.localeCompare(b.client.firstName));
}

/** "hoy", "mañana", "en 3 días" */
export function birthdayWhen(daysLeft: number): string {
  if (daysLeft === 0) return 'hoy';
  if (daysLeft === 1) return 'mañana';
  return `en ${daysLeft} días`;
}

/* ------------------------------ Calendario (.ics) ------------------------------ */

/** Escapa texto según RFC 5545. */
function icsText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** Corta líneas largas a 75 bytes (RFC 5545), sin partir caracteres. */
function fold(line: string): string {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let current = '';
  let size = 0;
  for (const ch of line) {
    const len = enc.encode(ch).length;
    const limit = parts.length === 0 ? 75 : 74;
    if (size + len > limit) {
      parts.push(current);
      current = '';
      size = 0;
    }
    current += ch;
    size += len;
  }
  parts.push(current);
  return parts.join('\r\n ');
}

const compact = (iso: string) => iso.replace(/-/g, '');

function stamp(now: Date): string {
  return (
    `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T` +
    `${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}Z`
  );
}

function fullName(c: Client): string {
  return `${c.firstName} ${c.lastName}`.trim();
}

export interface BirthdayCalendarOptions {
  /** Cuántos días antes llega el aviso. */
  daysBefore: number;
  /** Hora del aviso (HH:MM). */
  time?: string;
  businessName?: string;
  today?: string;
  now?: Date;
}

/**
 * Arma un archivo de calendario con, para cada clienta con fecha de nacimiento:
 *  - un evento que se repite todos los años el día del cumpleaños, y
 *  - un aviso, también anual, unos días antes (a una hora fija, para que el celular avise
 *    aunque el calendario ignore las alarmas del archivo).
 */
export function birthdaysICS(clients: Client[], opts: BirthdayCalendarOptions): string {
  const today = opts.today ?? todayISO();
  const year = parseISODate(today).getFullYear();
  const time = /^\d{2}:\d{2}$/.test(opts.time ?? '') ? opts.time! : '10:00';
  const [hh, mm] = time.split(':').map(Number);
  const endMinutes = hh * 60 + mm + 30;
  const endTime = `${pad(Math.min(23, Math.floor(endMinutes / 60)))}${pad(endMinutes >= 24 * 60 ? 59 : endMinutes % 60)}00`;
  const startTime = `${pad(hh)}${pad(mm)}00`;
  const dtstamp = stamp(opts.now ?? new Date());
  const n = Math.max(1, Math.round(opts.daysBefore));
  const calName = `Cumpleaños de clientas${opts.businessName ? ` · ${opts.businessName}` : ''}`;

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Mi Cabina//Cumpleaños//ES',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${icsText(calName)}`,
  ];

  for (const c of clients) {
    if (c.id === undefined || !isValidISODate(c.birthDate)) continue;
    const name = fullName(c);
    const b = parseISODate(c.birthDate);
    const isLeapDay = b.getMonth() === 1 && b.getDate() === 29;
    const dayLabel = `${pad(b.getDate())}/${pad(b.getMonth() + 1)}`;
    const details = [`Cumple el ${dayLabel}.`, c.phone ? `Teléfono: ${c.phone}` : ''].filter(Boolean).join('\n');

    // Evento del día del cumpleaños (todo el día, todos los años).
    const bday = birthdayInYear(c.birthDate, year);
    lines.push(
      'BEGIN:VEVENT',
      `UID:cumple-${c.id}@mi-cabina`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART;VALUE=DATE:${compact(bday)}`,
      `DTEND;VALUE=DATE:${compact(addDays(bday, 1))}`,
      isLeapDay ? 'RRULE:FREQ=YEARLY;BYMONTH=2;BYMONTHDAY=-1' : 'RRULE:FREQ=YEARLY',
      `SUMMARY:${icsText(`🎂 Hoy cumple ${name}`)}`,
      `DESCRIPTION:${icsText(details)}`,
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${icsText(`Hoy cumple ${name}`)}`,
      `TRIGGER:PT${hh}H${mm}M`,
      'END:VALARM',
      'END:VEVENT',
    );

    // Aviso unos días antes (con hora, todos los años).
    const remind = addDays(birthdayInYear(c.birthDate, year), -n);
    const when = n === 1 ? 'mañana' : `en ${n} días`;
    lines.push(
      'BEGIN:VEVENT',
      `UID:aviso-cumple-${c.id}@mi-cabina`,
      `DTSTAMP:${dtstamp}`,
      `DTSTART:${compact(remind)}T${startTime}`,
      `DTEND:${compact(remind)}T${endTime}`,
      'RRULE:FREQ=YEARLY',
      `SUMMARY:${icsText(`🎂 ${when.charAt(0).toUpperCase()}${when.slice(1)} cumple ${name} (${dayLabel})`)}`,
      `DESCRIPTION:${icsText(details)}`,
      'TRANSP:TRANSPARENT',
      'BEGIN:VALARM',
      'ACTION:DISPLAY',
      `DESCRIPTION:${icsText(`${when} cumple ${name}`)}`,
      'TRIGGER:PT0M',
      'END:VALARM',
      'END:VEVENT',
    );
  }

  lines.push('END:VCALENDAR');
  return lines.map(fold).join('\r\n') + '\r\n';
}

/** Cantidad de clientas con fecha de nacimiento cargada. */
export function clientsWithBirthday(clients: Client[]): Client[] {
  return clients.filter((c) => c.id !== undefined && isValidISODate(c.birthDate));
}

/** Identifica a una clienta y su fecha en el calendario descargado (cambia si se corrige la fecha). */
export function birthdayCalendarKey(c: Client): string {
  return `${c.id}:${c.birthDate.slice(0, 10)}`;
}
