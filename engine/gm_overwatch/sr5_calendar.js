/**
 * Sixth World Nexus – Shadowrun 2075–2080 Kalender (Ren UTC-motor, 0 DOM-beroenden)
 * Hanterar skottår (2076, 2080), månfaser, säsonger, livsstilshyra per månad
 * samt Sixth World-helgdagar / astrala händelser.
 */

const MIN_MS = Date.UTC(2075, 0, 1, 0, 0, 0);
const MAX_MS = Date.UTC(2080, 11, 31, 23, 0, 0);
const DEFAULT_MS = Date.UTC(2075, 2, 10, 8, 0, 0); // Mån 2075-03-10 08:00

const WEEKDAYS = Object.freeze(["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"]);
const MONTHS = Object.freeze([
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December"
]);
const MOON_PHASES = Object.freeze([
  "New Moon", "Waxing Crescent", "First Quarter", "Waxing Gibbous",
  "Full Moon", "Waning Gibbous", "Last Quarter", "Waning Crescent"
]);

export const ANNUAL_SIXTH_WORLD_EVENTS = Object.freeze({
  "01-01": "New Year's Day / Corporate Q1 Fiscal Reset",
  "02-14": "St. Valentine's — High-Society Galas",
  "03-20": "Vernal Equinox (Astral Alignment)",
  "04-30": "Walpurgisnacht (Awakened & Paranormal Activity)",
  "06-21": "Summer Solstice (High Mana Tide)",
  "07-04": "UCAS Independence Day (Heavy KE Patrols)",
  "09-22": "Autumnal Equinox (Astral Alignment)",
  "10-31": "Halloween / Halloweener Riot Night (Redmond)",
  "12-21": "Winter Solstice / Awakening Anniversary (2011)",
  "12-25": "Christmas Day"
});

function clampMs(ms) {
  if (typeof ms !== "number" || !Number.isFinite(ms)) {
    throw new RangeError(`Ogiltig tidsstämpel (ms): ${String(ms)}.`);
  }
  return Math.max(MIN_MS, Math.min(MAX_MS, ms));
}

function pad2(n) {
  return String(n).padStart(2, "0");
}

export function getMoonPhase(ms) {
  const refMs = Date.UTC(2075, 0, 17, 0, 0, 0);
  const synodicDays = 29.530588853;
  const days = (ms - refMs) / 86400000;
  const cycle = ((days % synodicDays) + synodicDays) % synodicDays;
  const idx = Math.floor((cycle / synodicDays) * 8) % 8;
  return MOON_PHASES[idx];
}

export function getSeason(month) {
  if (month === 12 || month <= 2) return "Winter";
  if (month <= 5) return "Spring";
  if (month <= 8) return "Summer";
  return "Autumn";
}

export function formatCalendarState(ms, lastPaidMonthKey = "2075-03") {
  const clamped = clampMs(ms);
  const d = new Date(clamped);
  const year = d.getUTCFullYear();
  const month = d.getUTCMonth() + 1;
  const day = d.getUTCDate();
  const hour = d.getUTCHours();
  const weekday = WEEKDAYS[d.getUTCDay()];
  const monthName = MONTHS[month - 1];
  const isoDate = `${year}-${pad2(month)}-${pad2(day)}`;
  const monthKey = `${year}-${pad2(month)}`;
  const timeStr = `${pad2(hour)}:00`;
  const mmdd = `${pad2(month)}-${pad2(day)}`;
  const eventNote =
    ANNUAL_SIXTH_WORLD_EVENTS[mmdd] ||
    (day === 1 ? "1st of Month — Lifestyle Rent & Subscriptions Due" : "");

  return Object.freeze({
    ms: clamped,
    year,
    month,
    day,
    hour,
    weekday,
    monthName,
    isoDate,
    monthKey,
    timeStr,
    shortDisplay: `${weekday} ${isoDate} ${timeStr}`,
    fullDisplay: `${weekday}, ${day} ${monthName} ${year} (${timeStr})`,
    season: getSeason(month),
    moonPhase: getMoonPhase(clamped),
    sixthWorldEvent: eventNote,
    lastPaidMonthKey,
    isUpkeepDue: monthKey > lastPaidMonthKey
  });
}

export function buildMonthGrid(year, month, currentIsoDate = "") {
  const yInt = Math.trunc(Number(year) || 2075);
  const mInt = Math.trunc(Number(month) || 1);
  const y = Math.max(2075, Math.min(2080, yInt));
  const m = Math.max(1, Math.min(12, mInt));
  const firstUtc = Date.UTC(y, m - 1, 1, 12, 0, 0);
  const firstDow = new Date(firstUtc).getUTCDay(); // 0=Sun..6=Sat
  const leadingBlanks = (firstDow + 6) % 7; // Mon=0..Sun=6
  const daysInMonth = new Date(Date.UTC(y, m, 0)).getUTCDate();

  const days = [];
  // Kontrollera föregående månads sista dag så månadsskiften inte ger dubbla full-/nymånar
  let prevPhase = getMoonPhase(Date.UTC(y, m - 1, 0, 12, 0, 0));
  for (let d = 1; d <= daysInMonth; d += 1) {
    const ms = Date.UTC(y, m - 1, d, 12, 0, 0);
    const isoDate = `${y}-${pad2(m)}-${pad2(d)}`;
    const mmdd = `${pad2(m)}-${pad2(d)}`;
    const moonPhase = getMoonPhase(ms);
    const isFullMoon = moonPhase === "Full Moon" && prevPhase !== "Full Moon";
    const isNewMoon = moonPhase === "New Moon" && prevPhase !== "New Moon";
    prevPhase = moonPhase;

    days.push({
      day: d,
      isoDate,
      isToday: isoDate === currentIsoDate,
      isRentDay: d === 1,
      moonPhase,
      isFullMoon,
      isNewMoon,
      sixthWorldEvent: ANNUAL_SIXTH_WORLD_EVENTS[mmdd] || ""
    });
  }

  return {
    year: y,
    month: m,
    monthName: MONTHS[m - 1],
    leadingBlanks,
    days
  };
}

export function createCalendar({ initialMs = DEFAULT_MS, lastPaidMonthKey } = {}) {
  let curMs = clampMs(initialMs);
  let paidKey = lastPaidMonthKey ?? formatCalendarState(curMs).monthKey;

  return {
    getState() {
      return formatCalendarState(curMs, paidKey);
    },
    advanceHours(deltaHours) {
      const h = Number(deltaHours || 0);
      if (h) curMs = clampMs(curMs + h * 3600000);
      return this.getState();
    },
    advanceDays(deltaDays) {
      return this.advanceHours(Number(deltaDays || 0) * 24);
    },
    advanceMonths(deltaMonths) {
      const dm = parseInt(deltaMonths, 10) || 0;
      if (dm) {
        const d = new Date(curMs);
        const totalMonths = d.getUTCFullYear() * 12 + d.getUTCMonth() + dm;
        const targetYear = Math.floor(totalMonths / 12);
        const targetMonth = ((totalMonths % 12) + 12) % 12;
        const maxDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
        const targetDay = Math.min(d.getUTCDate(), maxDay);
        curMs = clampMs(
          Date.UTC(targetYear, targetMonth, targetDay, d.getUTCHours(), 0, 0)
        );
      }
      return this.getState();
    },
    markUpkeepPaid() {
      paidKey = this.getState().monthKey;
      return this.getState();
    },
    setIsoDate(isoDate, hour = 8) {
      const [y, m, d] = String(isoDate).split("-").map((x) => parseInt(x, 10));
      if (Number.isFinite(y) && Number.isFinite(m) && Number.isFinite(d)) {
        curMs = clampMs(Date.UTC(y, m - 1, d, Number(hour) || 0, 0, 0));
      }
      return this.getState();
    }
  };
}
