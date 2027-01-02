// Dates that searches like "diwali" or "easter" jump to, one table per edition.
// Movable dates are copied from published calendars, not computed: browser
// calendars put Lunar New Year 2027 on Feb 7, but it is Feb 6.
// Where countries differ by a day, the range covers both.
import { YEAR } from "./calendar.js?v=2027.25";

const MOVABLE = {
  2027: [
    { patterns: ["chinese new year", "lunar new year", "spring festival", "tet"], start: "02-06" }, // gov.hk
    { patterns: ["carnival", "carnaval"], start: "02-06", end: "02-09" },
    { patterns: ["mardi gras", "fat tuesday", "shrove tuesday"], start: "02-09" },
    { patterns: ["ramadan"], start: "02-08", end: "03-09" }, // depends on moon sighting
    { patterns: ["eid al-fitr", "eid al fitr", "eid"], start: "03-09", end: "03-10" }, // Umm al-Qura, Singapore gazette
    { patterns: ["nowruz", "novruz", "persian new year"], start: "03-20", end: "03-21" }, // vernal equinox
    { patterns: ["holi"], start: "03-22" }, // Drik Panchang
    { patterns: ["easter"], start: "03-28", end: "03-29" },
    { patterns: ["passover", "pesach"], start: "04-21", end: "04-29" }, // from sundown; Hebcal
    { patterns: ["orthodox easter", "pascha"], start: "05-02" }, // Julian Easter 2027
    { patterns: ["mother's day", "mothers day"], start: "05-09" },
    { patterns: ["hajj"], start: "05-14", end: "05-19" }, // 8–13 Dhu al-Hijjah 1448H
    { patterns: ["eid al-adha", "eid al adha"], start: "05-16", end: "05-17" }, // Umm al-Qura, Singapore
    { patterns: ["vesak", "buddha day"], start: "05-20" }, // Singapore
    { patterns: ["dragon boat festival", "duanwu"], start: "06-09" }, // Hong Kong
    { patterns: ["ashura", "muharram"], start: "06-15", end: "06-16" }, // 10 Muharram 1449H
    { patterns: ["father's day", "fathers day"], start: "06-20" },
    { patterns: ["mid-autumn", "mid autumn", "moon festival", "mooncake"], start: "09-15" }, // Hong Kong
    { patterns: ["oktoberfest"], start: "09-18", end: "10-03" }, // muenchen.de
    { patterns: ["navaratri", "navratri", "durga puja"], start: "10-01", end: "10-10" }, // Drik Panchang
    { patterns: ["rosh hashanah"], start: "10-01", end: "10-03" }, // from sundown; Hebcal
    { patterns: ["yom kippur"], start: "10-10", end: "10-11" }, // from sundown; Hebcal
    { patterns: ["diwali", "deepavali"], start: "10-28", end: "10-29" }, // Singapore, India
    { patterns: ["thanksgiving"], start: "11-25" },
    { patterns: ["hanukkah", "chanukah"], start: "12-24", end: "12-31" }, // ends Jan 1, 2028; Hebcal
  ],
};

const FIXED = [
  { patterns: ["new year", "new years", "new year's"], start: "01-01" },
  { patterns: ["epiphany", "three kings", "dia de reyes"], start: "01-06" },
  { patterns: ["valentine", "valentines", "valentine's", "valentines day", "valentine's day", "san valentin"], start: "02-14" },
  { patterns: ["st patrick", "saint patrick", "st. patrick", "st patricks", "saint patricks"], start: "03-17" },
  { patterns: ["songkran"], start: "04-13", end: "04-15" },
  { patterns: ["may day", "beltane"], start: "05-01" },
  { patterns: ["independence day", "4th of july", "fourth of july", "july 4th"], start: "07-04" },
  { patterns: ["bastille", "bastille day"], start: "07-14" },
  { patterns: ["halloween"], start: "10-31" },
  { patterns: ["day of the dead", "dia de muertos", "dia de los muertos"], start: "11-01", end: "11-02" },
  { patterns: ["guy fawkes", "bonfire night"], start: "11-05" },
  { patterns: ["christmas", "xmas", "christmas eve", "noel"], start: "12-24", end: "12-25" },
  { patterns: ["boxing day"], start: "12-26" },
  { patterns: ["new year's eve", "new years eve", "nye", "silvester", "hogmanay"], start: "12-31" },
];

export const HOLIDAYS = [...FIXED, ...(MOVABLE[YEAR] || [])].map(({ patterns, start, end = start }) => ({
  patterns,
  start: `${YEAR}-${start}`,
  end: `${YEAR}-${end}`,
}));
export const hasMovableHolidays = YEAR in MOVABLE;
