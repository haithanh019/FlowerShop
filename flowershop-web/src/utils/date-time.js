import { DISPLAY } from "../constants/display";

const ISO_DATE_TIME = /^(\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2})(?:\.(\d{1,7}))?(Z|[+-]\d{2}:\d{2})$/;
const formatter = new Intl.DateTimeFormat(DISPLAY.locale, {
  timeZone: DISPLAY.timeZone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});
const dateFormatter = new Intl.DateTimeFormat(DISPLAY.locale, {
  timeZone: DISPLAY.timeZone,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function parseApiDateTime(value) {
  const match = typeof value === "string" && value === value.trim() && ISO_DATE_TIME.exec(value);
  if (!match || match[1].startsWith("0000-")) {
    throw new TypeError("Expected an ISO date-time with explicit UTC or offset");
  }
  const [, dateTime, fraction = "", offset] = match;
  // .NET may serialize seven fractional digits; JS Date has millisecond precision.
  const local = `${dateTime}.${fraction.padEnd(3, "0").slice(0, 3)}`;
  const calendar = new Date(`${local}Z`);
  if (!Number.isFinite(calendar.getTime()) || calendar.toISOString() !== `${local}Z`) {
    throw new TypeError("Invalid calendar date-time");
  }
  if (offset !== "Z") {
    const hours = Number(offset.slice(1, 3));
    const minutes = Number(offset.slice(4));
    if (hours > 14 || minutes > 59 || (hours === 14 && minutes !== 0)) {
      throw new TypeError("Invalid date-time offset");
    }
  }
  const date = new Date(`${local}${offset}`);
  if (
    !Number.isFinite(date.getTime()) ||
    date.getUTCFullYear() < 1 ||
    date.getUTCFullYear() > 9999
  ) {
    throw new TypeError("Date-time is outside the supported range");
  }
  return date;
}

// For <input type="datetime-local">, always in Vietnam time (UTC+7, no daylight saving).
const VIETNAM_OFFSET_MS = 7 * 60 * 60 * 1000;

export function toLocalInput(value) {
  const local = new Date(parseApiDateTime(value).getTime() + VIETNAM_OFFSET_MS);
  return local.toISOString().slice(0, 16);
}

export function fromLocalInput(text) {
  return parseApiDateTime(`${text.slice(0, 16)}:00+07:00`).toISOString();
}

export function formatDate(value) {
  return dateFormatter.format(parseApiDateTime(value));
}

export function formatDateTime(value) {
  if (value === null || value === undefined) return DISPLAY.missingValue;
  return formatter.format(parseApiDateTime(value));
}
