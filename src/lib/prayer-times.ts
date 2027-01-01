/**
 * Prayer Times & Maldivian Bilingual Calendar Utility
 * Computes exact solar sunset times for Maldives coordinates using standard solar astronomy formulas.
 * Formats Gregorian and Hijri Islamic dates in Dhivehi Thaana and English.
 */

// Maldives Coordinates (Male': Lat 4.1755 N, Lng 73.5093 E, UTC+5)
export const MALDIVES_COORDINATES: Record<string, { lat: number; lng: number; nameEn: string; nameDv: string }> = {
  male: { lat: 4.1755, lng: 73.5093, nameEn: "Male'", nameDv: 'މާލެ' },
  addu: { lat: -0.6306, lng: 73.1586, nameEn: 'Addu', nameDv: 'އައްޑޫ' },
  kulhudhuffushi: { lat: 6.6222, lng: 73.0700, nameEn: 'Kulhudhuffushi', nameDv: 'ކުޅުދުއްފުށި' },
  fuvahmulah: { lat: -0.2988, lng: 73.4241, nameEn: 'Fuvahmulah', nameDv: 'ފުވައްމުލައް' },
};

const THAANA_DAYS = [
  'އާދީއްތަ', // Sunday
  'ހޯމަ',     // Monday
  'އަންގާރަ',  // Tuesday
  'ބުދަ',     // Wednesday
  'ބުރާސްފަތި', // Thursday
  'ހުކުރު',    // Friday
  'ހޮނިހިރު',  // Saturday
];

const THAANA_MONTHS_GREGORIAN = [
  'ޖަނަވަރީ',
  'ފެބްރުވަރީ',
  'މާރިޗު',
  'އޭޕްރީލް',
  'މެއި',
  'ޖޫން',
  'ޖުލައި',
  'އޯގަސްޓް',
  'ސެޕްޓެމްބަރ',
  'އޮކްޓޫބަރ',
  'ނޮވެމްބަރ',
  'ޑިސެމްބަރ',
];

const THAANA_MONTHS_HIJRI = [
  'މުޙައްރަމް',
  'ޞަފަރު',
  'ރަބީޢުލްއައްވަލް',
  'ރަބީޢުލްއާޚިރު',
  'ޖުމާދަލްއޫލާ',
  'ޖުމާދަލްއާޚިރާ',
  'ރަޖަބު',
  'ޝަޢުބާން',
  'ރަމަޟާން',
  'ޝައްވާލް',
  'ޛުލްޤަޢިދާ',
  'ޛުލްޙިއްޖާ',
];

/**
 * Calculates exact astronomical solar sunset time for Maldives coordinates.
 * Returns formatted 24-hour time string "HH:MM" (e.g. "17:53")
 */
export function calculateMaldivesSunset(date: Date = new Date(), locationKey = 'male'): string {
  const loc = MALDIVES_COORDINATES[locationKey.toLowerCase()] || MALDIVES_COORDINATES.male;
  const lat = loc.lat;
  const lng = loc.lng;
  const timezone = 5; // Maldives UTC+5

  const startOfYear = new Date(date.getFullYear(), 0, 0);
  const diff = date.getTime() - startOfYear.getTime();
  const dayOfYear = Math.floor(diff / (1000 * 60 * 60 * 24));

  const degToRad = (d: number) => (d * Math.PI) / 180;
  const radToDeg = (r: number) => (r * 180) / Math.PI;

  // Solar declination
  const declination = 23.45 * Math.sin(degToRad((360 / 365) * (284 + dayOfYear)));

  // Equation of time in minutes
  const B = degToRad((360 / 365) * (dayOfYear - 81));
  const equationOfTime =
    9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);

  // Zenith for sunset in degrees (accounting for atmospheric refraction: -0.833 deg)
  const zenith = 90.833;
  const cosH0 =
    (Math.cos(degToRad(zenith)) -
      Math.sin(degToRad(lat)) * Math.sin(degToRad(declination))) /
    (Math.cos(degToRad(lat)) * Math.cos(degToRad(declination)));

  // Clamp in case of extreme latitudes
  const clampedCosH0 = Math.max(-1, Math.min(1, cosH0));
  const hourAngle = radToDeg(Math.acos(clampedCosH0));

  // Solar noon in hours
  const solarNoon = 12 + (timezone * 15 - lng) / 15 - equationOfTime / 60;

  // Sunset time in decimal hours
  const sunsetHours = solarNoon + hourAngle / 15;

  let hours = Math.floor(sunsetHours);
  let minutes = Math.round((sunsetHours - hours) * 60);

  if (minutes >= 60) {
    hours += 1;
    minutes -= 60;
  }

  const hStr = String(hours).padStart(2, '0');
  const mStr = String(minutes).padStart(2, '0');

  return `${hStr}:${mStr}`;
}

/**
 * Calculates Hijri (Islamic) date for a given Date object with optional manual day adjustment.
 */
export function getHijriDate(date: Date = new Date(), adjustment = 0): { day: number; monthIndex: number; year: number } {
  const adjustedDate = new Date(date.getTime() + adjustment * 24 * 60 * 60 * 1000);

  // Use Intl with Islamic Umm al-Qura calendar
  try {
    const formatter = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
      day: 'numeric',
      month: 'numeric',
      year: 'numeric',
    });
    const parts = formatter.formatToParts(adjustedDate);
    const day = parseInt(parts.find((p) => p.type === 'day')?.value || '1', 10);
    const month = parseInt(parts.find((p) => p.type === 'month')?.value || '1', 10);
    const year = parseInt(parts.find((p) => p.type === 'year')?.value || '1448', 10);
    return { day, monthIndex: Math.max(0, month - 1), year };
  } catch {
    // Robust algorithmic approximation if Intl is unavailable
    const jd = Math.floor((adjustedDate.getTime() / 86400000) + 2440587.5);
    const l = jd - 1948440 + 10632;
    const n = Math.floor((l - 1) / 10631);
    const l2 = l - 10631 * n + 354;
    const j =
      Math.floor((10985 - l2) / 5316) * Math.floor((50 * l2) / 17719) +
      Math.floor(l2 / 5670) * Math.floor((43 * l2) / 15238);
    const l3 =
      l2 -
      Math.floor((30 - j) / 15) * Math.floor((17719 * j) / 50) -
      Math.floor(j / 16) * Math.floor((15238 * j) / 43) +
      29;
    const monthIndex = Math.max(0, Math.min(11, Math.floor((24 * l3) / 709) - 1));
    const day = l3 - Math.floor((709 * (monthIndex + 1)) / 24);
    const year = 30 * n + j - 30;
    return { day: Math.max(1, day), monthIndex, year };
  }
}

export interface HeaderDateDisplayOptions {
  dateMode?: 'both' | 'gregorian' | 'hijri';
  showSunset?: boolean;
  locationKey?: string;
  locationNameEn?: string;
  locationNameDv?: string;
  hijriAdjustment?: number;
  now?: Date;
}

function getMaldivesDateParts(date: Date) {
  // Always compute date & time in Maldives Standard Time (Indian/Maldives, UTC+5)
  try {
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Indian/Maldives',
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      weekday: 'short',
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(date);

    const get = (type: string) => parts.find((p) => p.type === type)?.value || '';
    const weekdayMap: Record<string, number> = {
      Sun: 0,
      Mon: 1,
      Tue: 2,
      Wed: 3,
      Thu: 4,
      Fri: 5,
      Sat: 6,
    };
    const rawHour = get('hour');
    const hour = rawHour === '24' ? '00' : rawHour.padStart(2, '0');
    const minute = get('minute').padStart(2, '0');

    return {
      year: parseInt(get('year'), 10),
      monthIdx: parseInt(get('month'), 10) - 1,
      day: parseInt(get('day'), 10),
      dayOfWeek: weekdayMap[get('weekday')] ?? date.getUTCDay(),
      timeStr: `${hour}:${minute}`,
    };
  } catch {
    // Fallback: explicit UTC+5 offset
    const mvt = new Date(date.getTime() + 5 * 60 * 60 * 1000);
    return {
      year: mvt.getUTCFullYear(),
      monthIdx: mvt.getUTCMonth(),
      day: mvt.getUTCDate(),
      dayOfWeek: mvt.getUTCDay(),
      timeStr: `${String(mvt.getUTCHours()).padStart(2, '0')}:${String(mvt.getUTCMinutes()).padStart(2, '0')}`,
    };
  }
}

/**
 * Returns formatted bilingual date & live Maldives time (UTC+5) according to administrator preferences.
 */
export function formatTopBarDateTime(
  lang: 'dv' | 'en',
  options: HeaderDateDisplayOptions = {}
): string {
  const now = options.now || new Date();
  const isDv = lang === 'dv';
  const mode = options.dateMode || 'both';
  const showTime = options.showSunset !== false;

  const { year: yearGregorian, monthIdx, day: dayOfMonth, dayOfWeek, timeStr } = getMaldivesDateParts(now);

  // Hijri components (shifted to Maldives local day)
  const hijri = getHijriDate(new Date(Date.UTC(yearGregorian, monthIdx, dayOfMonth, 12, 0, 0)), options.hijriAdjustment || 0);

  if (isDv) {
    const gregStr = `${yearGregorian} ${THAANA_MONTHS_GREGORIAN[monthIdx]} ${dayOfMonth} - ${THAANA_DAYS[dayOfWeek]}`;
    const hijriStr = `${hijri.day} ${THAANA_MONTHS_HIJRI[hijri.monthIndex]} ${hijri.year}`;
    const timeLabel = showTime ? `ރާއްޖެ ގަޑިން ${timeStr}` : '';

    if (mode === 'hijri') {
      return timeLabel ? `${hijriStr} | ${timeLabel}` : hijriStr;
    }
    return timeLabel ? `${gregStr} | ${timeLabel}` : gregStr;
  }

  // English
  const dayNamesEn = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const monthNamesEn = [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December'
  ];
  const gregStrEn = `${dayNamesEn[dayOfWeek]}, ${dayOfMonth} ${monthNamesEn[monthIdx]} ${yearGregorian}`;
  const hijriStrEn = `${hijri.day} ${THAANA_MONTHS_HIJRI[hijri.monthIndex]} ${hijri.year} AH`;
  const timeLabelEn = showTime ? `${timeStr} (Maldives)` : '';

  if (mode === 'hijri') {
    return timeLabelEn ? `${hijriStrEn} | ${timeLabelEn}` : hijriStrEn;
  }
  return timeLabelEn ? `${gregStrEn} | ${timeLabelEn}` : gregStrEn;
}

/**
 * Formats an article publish/update timestamp in Maldives Standard Time (UTC+5)
 * with Dhivehi or English month names and 24-hour time (e.g. "1 ޖަނަވަރީ 2027 | 08:34").
 */
export function formatArticleDateTime(
  dateInput?: string | Date | null,
  lang: 'dv' | 'en' = 'dv'
): { dateStr: string; timeStr: string; full: string } {
  if (!dateInput) return { dateStr: '', timeStr: '', full: '' };
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (isNaN(d.getTime())) return { dateStr: '', timeStr: '', full: '' };

  const { year, monthIdx, day, timeStr } = getMaldivesDateParts(d);
  const monthShortEn = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

  const dateStr =
    lang === 'dv'
      ? `${day} ${THAANA_MONTHS_GREGORIAN[monthIdx] || ''} ${year}`
      : `${day} ${monthShortEn[monthIdx] || ''} ${year}`;

  return {
    dateStr,
    timeStr,
    full: `${dateStr} | ${timeStr}`,
  };
}

