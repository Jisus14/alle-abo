export const CALENDAR_WEEKDAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'] as const;

export const CALENDAR_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
] as const;

export function formatCalendarCellYMD(year: number, monthIndex: number, day: number): string {
  const paddedMonth = String(monthIndex + 1).padStart(2, '0');
  const paddedDay = String(day).padStart(2, '0');
  return `${year}-${paddedMonth}-${paddedDay}`;
}

export function buildMonthCalendarWeeks(year: number, monthIndex: number): (number | null)[][] {
  const firstDayOfMonth = new Date(year, monthIndex, 1);
  const mondayStartOffset = (firstDayOfMonth.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();

  const cells: (number | null)[] = [
    ...Array<null>(mondayStartOffset).fill(null),
    ...Array.from({ length: daysInMonth }, (_, index) => index + 1),
  ];

  while (cells.length < 42) {
    cells.push(null);
  }

  const weeks: (number | null)[][] = [];
  for (let start = 0; start < 42; start += 7) {
    weeks.push(cells.slice(start, start + 7));
  }
  return weeks;
}
