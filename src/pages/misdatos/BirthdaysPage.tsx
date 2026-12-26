import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BellRing, Cake, CalendarHeart, ChevronLeft, Download, ExternalLink, Share2, Smartphone } from 'lucide-react';
import { useData } from '../../hooks/useData';
import { canShareFiles } from '../../hooks/useExport';
import { saveSetting } from '../../db/actions';
import { formatDateTime } from '../../lib/dates';
import { Card, EmptyState, PageHeader } from '../../components/ui/Card';
import { Button } from '../../components/ui/Button';
import { Segmented } from '../../components/ui/Fields';
import { useToast } from '../../components/ui/Feedback';
import { BirthdayList, useBirthdayCalendar, useBirthdaysSoon } from '../../components/Birthdays';

const GOOGLE_IMPORT = 'https://calendar.google.com/calendar/u/0/r/settings/export';
const GOOGLE_NEW_CALENDAR = 'https://calendar.google.com/calendar/u/0/r/settings/createcalendar';

type Phone = 'android' | 'iphone';

/** Cumpleaños de las clientas y cómo recibir el aviso en el celular. */
export function BirthdaysPage() {
  const { settings } = useData();
  const toast = useToast();
  const soon = useBirthdaysSoon(60);
  const cal = useBirthdayCalendar();
  const [phone, setPhone] = useState<Phone>('android');
  const shareable = canShareFiles();
  const onlyNew = !!cal.exportedAt && cal.missing.length > 0 && cal.missing.length < cal.withBirthday.length;
  const upToDate = !!cal.exportedAt && cal.missing.length === 0;

  const run = async (kind: 'download' | 'share', onlyMissing: boolean) => {
    try {
      const n = kind === 'download' ? await cal.download(onlyMissing) : await cal.share(onlyMissing);
      if (n === null) return;
      toast.success(
        kind === 'download'
          ? `Calendario descargado con ${n === 1 ? '1 clienta' : `${n} clientas`}. Ahora seguí el paso 2.`
          : `Calendario enviado con ${n === 1 ? '1 clienta' : `${n} clientas`}.`,
      );
    } catch (e) {
      console.error(e);
      toast.error('No se pudo armar el calendario.');
    }
  };

  const days = String(settings.birthdayDaysBefore) as '1' | '2' | '3' | '5' | '7';

  return (
    <div>
      <PageHeader
        eyebrow="Mis datos"
        back={
          <Link
            to="/mis-datos"
            className="inline-flex items-center gap-1 font-semibold text-stone-600 hover:text-stone-900"
          >
            <ChevronLeft className="size-5" aria-hidden /> Mis datos
          </Link>
        }
        title="Cumpleaños de clientas"
        subtitle="Te avisa en Inicio, en el Panel y en tu celular unos días antes."
      />

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_26rem]">
        <div className="space-y-6">
          <Card title="¿Cuántos días antes querés el aviso?" icon={<BellRing />} tone="amber">
            <Segmented
              label={<span className="sr-only">Días de anticipación</span>}
              allowClear={false}
              value={days}
              onChange={(v) => {
                void saveSetting('birthdayDaysBefore', Number(v));
                if (cal.exportedAt)
                  toast.info('Para que el celular use los días nuevos, volvé a descargar el calendario.');
              }}
              options={[
                { value: '1', label: '1 día' },
                { value: '2', label: '2 días' },
                { value: '3', label: '3 días' },
                { value: '5', label: '5 días' },
                { value: '7', label: '1 semana' },
              ]}
            />
          </Card>

          <Card
            title="Recibir el aviso en el celular"
            icon={<Smartphone />}
            subtitle="Se hace una sola vez. Después el celular avisa solo, todos los años, aunque la compu esté apagada."
          >
            {cal.withBirthday.length === 0 ? (
              <p className="rounded-xl bg-stone-50 p-4 text-stone-600">
                Todavía no hay clientas con fecha de nacimiento cargada.
              </p>
            ) : (
              <ol className="space-y-6">
                <Step n={1} title="Descargá el calendario de cumpleaños">
                  <p className="text-stone-600">
                    Es un archivo con el cumpleaños de tus{' '}
                    <strong>{cal.withBirthday.length === 1 ? 'clienta' : `${cal.withBirthday.length} clientas`}</strong>{' '}
                    y un aviso{' '}
                    <strong>
                      {settings.birthdayDaysBefore === 1 ? '1 día' : `${settings.birthdayDaysBefore} días`} antes
                    </strong>{' '}
                    a las 10 de la mañana.
                  </p>
                  {cal.exportedAt && (
                    <p
                      className={`mt-2 rounded-xl p-3 text-sm ring-1 ring-inset ${
                        upToDate
                          ? 'bg-salvia-50 text-salvia-900 ring-salvia-200'
                          : 'bg-amber-50 text-amber-950 ring-amber-200'
                      }`}
                    >
                      {upToDate
                        ? `Ya lo descargaste el ${formatDateTime(cal.exportedAt)}. Está al día.`
                        : `Desde la última vez agregaste ${
                            cal.missing.length === 1 ? '1 clienta nueva' : `${cal.missing.length} clientas nuevas`
                          } (o cambiaste una fecha). Descargá solo las nuevas y seguí el paso 2 otra vez.`}
                    </p>
                  )}
                  <div className="mt-3 flex flex-wrap gap-2">
                    {onlyNew && (
                      <Button icon={<Download className="size-4" />} onClick={() => void run('download', true)}>
                        Descargar solo las nuevas ({cal.missing.length})
                      </Button>
                    )}
                    <Button
                      variant={onlyNew ? 'secondary' : 'primary'}
                      icon={<Download className="size-4" />}
                      onClick={() => void run('download', false)}
                    >
                      {cal.exportedAt ? 'Descargar todas de nuevo' : 'Descargar calendario'}
                    </Button>
                    {shareable && (
                      <Button
                        variant="secondary"
                        icon={<Share2 className="size-4" />}
                        onClick={() => void run('share', onlyNew)}
                      >
                        Enviar por WhatsApp o mail
                      </Button>
                    )}
                  </div>
                </Step>

                <Step n={2} title="Pasalo al calendario del celular">
                  <Segmented
                    label="¿Qué celular tenés?"
                    size="sm"
                    allowClear={false}
                    value={phone}
                    onChange={setPhone}
                    options={[
                      { value: 'android', label: 'Android (Samsung, Motorola…)' },
                      { value: 'iphone', label: 'iPhone' },
                    ]}
                  />
                  {phone === 'android' ? (
                    <ol className="mt-3 list-decimal space-y-2 pl-5 text-stone-700 marker:font-bold marker:text-rosa-600">
                      <li>
                        En esta compu, abrí Google Calendar con la misma cuenta de Google que usás en el celular.{' '}
                        <ExtLink href={GOOGLE_IMPORT}>Abrir Google Calendar → Importar</ExtLink>
                      </li>
                      <li>
                        Tocá <strong>«Seleccionar archivo de tu computadora»</strong> y elegí{' '}
                        <strong>cumpleanos-clientas.ics</strong> (está en <em>Descargas</em>).
                      </li>
                      <li>
                        Tocá <strong>«Importar»</strong>. Listo: en unos minutos aparecen en la app Calendario del
                        celular y te avisa con una notificación.
                      </li>
                      <li className="text-stone-500">
                        Consejo (opcional, antes de importar): creá un calendario aparte llamado «Cumpleaños de
                        clientas» y elegilo al importar. Así no se mezcla con lo tuyo.{' '}
                        <ExtLink href={GOOGLE_NEW_CALENDAR}>Crear calendario</ExtLink>
                      </li>
                    </ol>
                  ) : (
                    <ol className="mt-3 list-decimal space-y-2 pl-5 text-stone-700 marker:font-bold marker:text-rosa-600">
                      <li>
                        Mandate el archivo <strong>cumpleanos-clientas.ics</strong> a vos misma por mail o WhatsApp
                        {shareable ? ' (con el botón «Enviar»)' : ''}.
                      </li>
                      <li>En el iPhone, abrí el mensaje y tocá el archivo.</li>
                      <li>
                        Tocá <strong>«Agregar todo»</strong>. Listo: el iPhone te avisa solo.
                      </li>
                    </ol>
                  )}
                </Step>

                <Step n={3} title="¿Y cuando cargue clientas nuevas?">
                  <p className="text-stone-600">
                    La app te avisa en Inicio y acá. Descargás <strong>solo las nuevas</strong> y repetís el paso 2. Las
                    que ya estaban no se tocan.
                  </p>
                </Step>
              </ol>
            )}
          </Card>
        </div>

        <Card title="Próximos cumpleaños" subtitle="Los próximos 2 meses" icon={<Cake />} className="self-start">
          {soon.length === 0 ? (
            <EmptyState icon={<CalendarHeart />} title="No hay cumpleaños en los próximos 2 meses">
              Se toman de la fecha de nacimiento de la ficha de cada clienta.
            </EmptyState>
          ) : (
            <BirthdayList items={soon} max={30} />
          )}
        </Card>
      </div>
    </div>
  );
}

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <li className="flex gap-4">
      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-rosa-600 font-bold text-white">
        {n}
      </span>
      <div className="min-w-0 flex-1">
        <h3 className="mb-1 text-[1.05rem] font-bold text-stone-900">{title}</h3>
        {children}
      </div>
    </li>
  );
}

function ExtLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      className="inline-flex items-center gap-1 font-semibold text-rosa-700 underline underline-offset-2 hover:text-rosa-800"
    >
      {children}
      <ExternalLink className="size-3.5" aria-hidden />
    </a>
  );
}
