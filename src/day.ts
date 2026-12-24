/** Calendar days, not 24-hour periods: 4pm today to 3pm tomorrow is one day. */
export function localDay(now: Date, plusDays = 0): string {
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + plusDays);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}
