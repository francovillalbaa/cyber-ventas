export const ARGENTINA_TZ = 'America/Argentina/Buenos_Aires';

export interface BusinessHourSlot {
  open: string; // "HH:mm"
  close: string; // "HH:mm"
}

export type DayKey = 'sun' | 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat';

export interface BusinessHoursConfig {
  timezone: string;
  sun: BusinessHourSlot[];
  mon: BusinessHourSlot[];
  tue: BusinessHourSlot[];
  wed: BusinessHourSlot[];
  thu: BusinessHourSlot[];
  fri: BusinessHourSlot[];
  sat: BusinessHourSlot[];
}

export const DEFAULT_CYBERLINK_HOURS: BusinessHoursConfig = {
  timezone: ARGENTINA_TZ,
  mon: [{ open: '08:00', close: '18:00' }],
  tue: [{ open: '08:00', close: '18:00' }],
  wed: [{ open: '08:00', close: '18:00' }],
  thu: [{ open: '08:00', close: '18:00' }],
  fri: [{ open: '08:00', close: '18:00' }],
  sat: [{ open: '08:00', close: '12:30' }],
  sun: []
};

const DAY_KEYS: DayKey[] = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

function parseHHMM(hhmm: string): number {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

/**
 * Obtiene componentes locales en UTC-3 (Argentina no aplica DST desde 2009).
 */
function getArgentinaParts(date: Date): {
  year: number;
  month: number;
  day: number;
  dayOfWeek: number;
  minutesOfDay: number;
} {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: ARGENTINA_TZ,
    hour12: false,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit'
  });
  const parts = fmt.formatToParts(date);
  const map: Record<string, string> = {};
  for (const p of parts) map[p.type] = p.value;

  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6
  };
  const hour = Number(map.hour) === 24 ? 0 : Number(map.hour);
  return {
    year: Number(map.year),
    month: Number(map.month),
    day: Number(map.day),
    dayOfWeek: weekdayMap[map.weekday] ?? 0,
    minutesOfDay: hour * 60 + Number(map.minute)
  };
}

function argentinaLocalToUtc(year: number, month: number, day: number, minutesOfDay: number): Date {
  const hh = Math.floor(minutesOfDay / 60);
  const mm = minutesOfDay % 60;
  // Argentina UTC-3 fijo: local + 3h = UTC
  return new Date(Date.UTC(year, month - 1, day, hh + 3, mm, 0, 0));
}

/**
 * Suma `hours` reloj (por defecto 24h) a la fecha de emisión.
 * Si cae fuera del horario comercial de Cyberlink, adelanta automáticamente
 * al próximo minuto hábil disponible.
 */
export function calculateNextFollowupAt(
  issuedAt: Date,
  hoursAhead = 24,
  config: BusinessHoursConfig = DEFAULT_CYBERLINK_HOURS
): Date {
  let candidate = new Date(issuedAt.getTime() + hoursAhead * 60 * 60 * 1000);

  for (let i = 0; i < 14; i++) {
    const parts = getArgentinaParts(candidate);
    const dayKey = DAY_KEYS[parts.dayOfWeek];
    const slots = [...(config[dayKey] || [])].sort((a, b) => parseHHMM(a.open) - parseHHMM(b.open));

    for (const slot of slots) {
      const openMin = parseHHMM(slot.open);
      const closeMin = parseHHMM(slot.close);
      if (parts.minutesOfDay < openMin) {
        return argentinaLocalToUtc(parts.year, parts.month, parts.day, openMin);
      }
      if (parts.minutesOfDay >= openMin && parts.minutesOfDay < closeMin) {
        return candidate;
      }
    }

    // No quedan franjas hábiles ese día: pasar a las 00:00 del día siguiente local
    candidate = argentinaLocalToUtc(parts.year, parts.month, parts.day + 1, 0);
  }

  return candidate;
}

export function formatArgentinaDateTime(isoOrDate: string | Date): string {
  const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  return new Intl.DateTimeFormat('es-AR', {
    timeZone: ARGENTINA_TZ,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false
  }).format(date);
}

export function formatArgentinaDate(isoOrDate: string | Date): string {
  const date = typeof isoOrDate === 'string' ? new Date(isoOrDate) : isoOrDate;
  return new Intl.DateTimeFormat('es-AR', {
    timeZone: ARGENTINA_TZ,
    day: '2-digit',
    month: '2-digit',
    year: 'numeric'
  }).format(date);
}
