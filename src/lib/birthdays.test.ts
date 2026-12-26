import { describe, expect, it } from 'vitest';
import type { Client } from '../db/types';
import { birthdayInYear, birthdaysICS, nextBirthday, upcomingBirthdays } from './birthdays';

const client = (id: number, firstName: string, birthDate: string, phone = ''): Client =>
  ({ id, firstName, lastName: 'Gómez', birthDate, phone }) as Client;

describe('cumpleaños', () => {
  it('calcula el próximo cumpleaños y la edad', () => {
    expect(nextBirthday('1980-12-28', '2026-12-26')).toEqual({ date: '2026-12-28', daysLeft: 2, turns: 46 });
    expect(nextBirthday('1980-12-26', '2026-12-26')?.daysLeft).toBe(0);
    expect(nextBirthday('1980-01-02', '2026-12-26')).toEqual({ date: '2027-01-02', daysLeft: 7, turns: 47 });
    expect(nextBirthday('', '2026-12-26')).toBeNull();
  });

  it('el 29 de febrero cae el 28 en años no bisiestos', () => {
    expect(birthdayInYear('2000-02-29', 2027)).toBe('2027-02-28');
    expect(birthdayInYear('2000-02-29', 2028)).toBe('2028-02-29');
  });

  it('lista los cumpleaños cercanos ordenados', () => {
    const list = upcomingBirthdays(
      [
        client(1, 'Ana', '1990-12-30'),
        client(2, 'Bea', '1990-12-27'),
        client(3, 'Caro', '1990-06-01'),
        client(4, 'Dani', ''),
      ],
      7,
      '2026-12-26',
    );
    expect(list.map((b) => b.client.firstName)).toEqual(['Bea', 'Ana']);
  });

  it('arma el calendario con el cumpleaños y el aviso unos días antes', () => {
    const ics = birthdaysICS([client(5, 'Ana, María', '1985-11-15', '11 5555-1234'), client(6, 'Sin', '')], {
      daysBefore: 3,
      today: '2026-12-26',
      now: new Date(Date.UTC(2026, 11, 26, 12, 0, 0)),
    });
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.trim().endsWith('END:VCALENDAR')).toBe(true);
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(ics).toContain('UID:cumple-5@mi-cabina');
    expect(ics).toContain('DTSTART;VALUE=DATE:20261115');
    expect(ics).toContain('DTSTART:20261112T100000');
    expect(ics).toContain('RRULE:FREQ=YEARLY');
    expect(ics).toContain('Ana\\, María');
    expect(ics).not.toContain('Sin Gómez');
    // Ninguna línea supera los 75 bytes.
    for (const line of ics.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
  });
});
