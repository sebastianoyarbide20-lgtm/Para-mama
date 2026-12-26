import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Cake, ChevronRight, Smartphone } from 'lucide-react';
import type { Client } from '../db/types';
import { clientName, useData } from '../hooks/useData';
import {
  birthdayCalendarKey,
  birthdaysICS,
  birthdayWhen,
  clientsWithBirthday,
  nextBirthday,
  upcomingBirthdays,
  type UpcomingBirthday,
} from '../lib/birthdays';
import { formatDate, todayISO } from '../lib/dates';
import { downloadFile } from '../lib/csv';
import { saveSetting } from '../db/actions';
import { Avatar } from './ClientPicker';

export const BIRTHDAY_FILE = 'cumpleanos-clientas.ics';

/** Clientas que cumplen dentro de `withinDays` días (por defecto, los días de aviso elegidos). */
export function useBirthdaysSoon(withinDays?: number): UpcomingBirthday[] {
  const { clients, settings } = useData();
  const today = todayISO();
  const days = withinDays ?? settings.birthdayDaysBefore;
  return useMemo(() => upcomingBirthdays(clients, days, today), [clients, days, today]);
}

/** Estado del calendario del celular: cuántas clientas todavía no están incluidas. */
export function useBirthdayCalendarStatus() {
  const { clients, settings } = useData();
  return useMemo(() => {
    const withBirthday = clientsWithBirthday(clients);
    const included = new Set(settings.birthdayCalendarKey.split(',').filter(Boolean));
    const missing = withBirthday.filter((c) => !included.has(birthdayCalendarKey(c)));
    return { withBirthday, missing, exportedAt: settings.birthdayCalendarAt };
  }, [clients, settings.birthdayCalendarKey, settings.birthdayCalendarAt]);
}

/** Arma el archivo de calendario y recuerda qué clientas quedaron incluidas. */
export function useBirthdayCalendar() {
  const { settings } = useData();
  const status = useBirthdayCalendarStatus();

  const build = (onlyMissing: boolean) => {
    const list = onlyMissing ? status.missing : status.withBirthday;
    const ics = birthdaysICS(list, { daysBefore: settings.birthdayDaysBefore, businessName: settings.businessName });
    return { list, ics, file: new File([ics], BIRTHDAY_FILE, { type: 'text/calendar' }) };
  };

  const markDone = async () => {
    const all = new Set(settings.birthdayCalendarKey.split(',').filter(Boolean));
    for (const c of status.withBirthday) all.add(birthdayCalendarKey(c));
    await saveSetting('birthdayCalendarKey', [...all].join(','));
    await saveSetting('birthdayCalendarAt', new Date().toISOString());
  };

  const download = async (onlyMissing: boolean) => {
    const { ics, list } = build(onlyMissing);
    downloadFile(BIRTHDAY_FILE, ics, 'text/calendar;charset=utf-8');
    await markDone();
    return list.length;
  };

  /** Comparte el archivo (WhatsApp, mail…). Devuelve false si se canceló. */
  const share = async (onlyMissing: boolean) => {
    const { file, list } = build(onlyMissing);
    try {
      await navigator.share({ files: [file], title: 'Cumpleaños de clientas' });
    } catch (e) {
      if (e instanceof DOMException && e.name === 'AbortError') return null;
      throw e;
    }
    await markDone();
    return list.length;
  };

  return { ...status, download, share };
}

/** Texto: "Hoy cumple 45 años", "Cumple mañana", "Cumple en 3 días (15/11)". */
export function birthdayText(b: { daysLeft: number; turns: number | null; date: string }): string {
  const years = b.turns ? ` ${b.turns} años` : ' años';
  if (b.daysLeft === 0) return `¡Hoy cumple${years}!`;
  return `Cumple${years} ${birthdayWhen(b.daysLeft)} (${formatDate(b.date).slice(0, 5)})`;
}

/** Texto para listas: "hoy cumple 45 años", "cumple 45 años mañana (15/11)". */
export function birthdayShort(b: { daysLeft: number; turns: number | null; date: string }): string {
  const years = b.turns ? ` ${b.turns} años` : ' años';
  if (b.daysLeft === 0) return `¡hoy cumple${years}!`;
  return `cumple${years} ${birthdayWhen(b.daysLeft)} (${formatDate(b.date).slice(0, 5)})`;
}

/** Aviso destacado en la ficha de una clienta si su cumpleaños está cerca. */
export function BirthdayBadge({ client }: { client: Client }) {
  const { settings } = useData();
  const next = nextBirthday(client.birthDate);
  if (!next || next.daysLeft > settings.birthdayDaysBefore) return null;
  return (
    <p className="mb-2 flex items-center gap-2.5 rounded-xl bg-rosa-50 p-2.5 font-semibold text-rosa-900 ring-1 ring-rosa-200 ring-inset">
      <Cake className="size-5 shrink-0 text-rosa-600" aria-hidden />
      {birthdayText(next)}
    </p>
  );
}

/** Aviso en Inicio: cumpleaños de los próximos días. */
export function BirthdayBanner() {
  const soon = useBirthdaysSoon();
  const { missing, exportedAt, withBirthday } = useBirthdayCalendarStatus();
  if (soon.length === 0 && !(exportedAt && missing.length > 0)) return null;

  return (
    <section
      aria-label="Cumpleaños"
      className="card flex flex-wrap items-center gap-4 bg-linear-to-r from-rosa-50 to-white p-4 pl-5 ring-rosa-200/80"
    >
      <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-white text-rosa-600 shadow-sm ring-1 ring-rosa-100">
        <Cake className="size-5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1">
        {soon.length > 0 ? (
          <>
            <p className="font-bold text-stone-900">
              {soon.length === 1 ? 'Se viene un cumpleaños' : 'Se vienen cumpleaños'}
            </p>
            <ul className="mt-1 flex flex-wrap gap-x-5 gap-y-1">
              {soon.map((b) => (
                <li key={b.client.id}>
                  <Link to={`/clientas/${b.client.id}`} className="text-stone-700 hover:text-rosa-700 hover:underline">
                    <strong className="text-stone-900">{clientName(b.client)}</strong> · {birthdayShort(b)}
                  </Link>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="text-stone-700">
            <strong className="text-stone-900">
              {missing.length === 1 ? 'Hay 1 clienta nueva' : `Hay ${missing.length} clientas nuevas`}
            </strong>{' '}
            que todavía no están en el calendario de cumpleaños de tu celular.
          </p>
        )}
        {soon.length > 0 && exportedAt && missing.length > 0 && (
          <p className="mt-1 text-sm text-stone-500">
            {plural(missing.length, 'clienta nueva todavía no está', 'clientas nuevas todavía no están')} en el
            calendario del celular.
          </p>
        )}
      </div>
      <Link
        to="/mis-datos/cumpleanos"
        className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-sm font-semibold text-rosa-700 ring-1 ring-rosa-200 ring-inset hover:bg-rosa-50"
      >
        <Smartphone className="size-4" aria-hidden />
        {exportedAt && missing.length > 0
          ? 'Actualizar celular'
          : exportedAt || withBirthday.length === 0
            ? 'Ver cumpleaños'
            : 'Aviso en el celular'}
        <ChevronRight className="size-4" aria-hidden />
      </Link>
    </section>
  );
}

function plural(n: number, one: string, many: string) {
  return n === 1 ? `1 ${one}` : `${n} ${many}`;
}

/** Lista compacta de próximos cumpleaños (para el panel). */
export function BirthdayList({ items, max = 4 }: { items: UpcomingBirthday[]; max?: number }) {
  return (
    <ul className="-mx-2 space-y-0.5">
      {items.slice(0, max).map((b) => (
        <li key={b.client.id}>
          <Link
            to={`/clientas/${b.client.id}`}
            className="flex items-center gap-3 rounded-xl px-2 py-2 transition-colors hover:bg-stone-50"
          >
            <Avatar name={clientName(b.client)} size="sm" />
            <span className="min-w-0 flex-1">
              <span className="block truncate text-sm font-semibold text-stone-900">{clientName(b.client)}</span>
              <span className="block text-xs text-stone-500">
                {formatDate(b.date).slice(0, 5)}
                {b.turns ? ` · cumple ${b.turns}` : ''}
              </span>
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-rosa-50 px-2.5 py-0.5 text-xs font-semibold whitespace-nowrap text-rosa-700 ring-1 ring-rosa-200/70 ring-inset">
              <Cake className="size-3.5" aria-hidden /> {birthdayWhen(b.daysLeft)}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
