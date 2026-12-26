// Preserve wall time and clamp each occurrence to the original day of month.
export function advance(value: string, unit: string, n: number) {
  if (!value) return "";
  const date = new Date(value.slice(0, 10) + "T00:00:00Z");
  if (!Number.isFinite(+date)) return "";
  if (unit === "Monthly") {
    const original = date.getUTCDate();
    date.setUTCDate(1);
    date.setUTCMonth(date.getUTCMonth() + n + 1, 0);
    date.setUTCDate(Math.min(original, date.getUTCDate()));
  } else date.setUTCDate(date.getUTCDate() + n * (unit === "Weekly" ? 7 : 1));
  return date.toISOString().slice(0, 10) + value.slice(10);
}
export function noteItems(body: string) {
  const items = body
    .split("\n")
    .map((line) => line.match(/^\s*(?:-\s*)?\[([ xX])\]\s*(.+)$/))
    .filter(Boolean)
    .map((m) => ({ text: m![2], done: m![1] !== " " }));
  return items.length ? items : undefined;
}
