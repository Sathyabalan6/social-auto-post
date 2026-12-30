import type { Row } from "./main";

// Task timestamps already represent India local time. Avoid browser timezone shifts.
export function taskTime(value: string, timeOnly = false) {
  const parts = /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/.exec(value);
  if (!parts) return value;
  const [, year, month, day, hours, minutes] = parts;
  const clock =
    (Number(hours) % 12 || 12) +
    ":" +
    minutes +
    (Number(hours) < 12 ? " AM" : " PM");
  const months = "Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec".split(" ");
  return timeOnly
    ? clock
    : Number(day) + " " + months[Number(month) - 1] + " " + year + ", " + clock;
}

export function compareTasks(a: Row, b: Row) {
  const left = a.data,
    right = b.data;
  const group = Number(!!left.completed) - Number(!!right.completed);
  if (group) return group;
  const byDate = left.completed
    ? right.completed.localeCompare(left.completed)
    : Number(!left.planned) - Number(!right.planned) ||
      (left.planned || "").localeCompare(right.planned || "");
  return (
    byDate || left.name.localeCompare(right.name) || a.id.localeCompare(b.id)
  );
}

export function creativeState(rows: Row[]) {
  const stages = new Map(
    rows
      .filter((r) => r.kind === "Workflow")
      .map((r) => [r.id, r.data.category]),
  );
  const published = new Set(
    rows
      .filter(
        (r) =>
          r.kind === "Publication" &&
          !r.data.archived &&
          r.data.outcome === "Published",
      )
      .map((r) => r.data.content),
  );
  const complete = new Set<string>(),
    cancelled = new Set<string>();
  for (const r of rows)
    if (r.kind === "Content") {
      const stage = stages.get(r.data.workflow);
      if (stage === "Complete") complete.add(r.id);
      if (stage === "Cancelled") cancelled.add(r.id);
    }
  const closed = (r: Row) =>
    !!r.data.completed ||
    complete.has(r.id) ||
    cancelled.has(r.id) ||
    published.has(r.id);
  return { complete, cancelled, published, closed };
}
export function overdue(e: Record<string, any>, now: string) {
  return (
    e.notify &&
    !e.done &&
    ["Content", "Task", "Billing", "Target", "Contract"].includes(e.kind) &&
    e.time < now.slice(0, e.time.length === 10 ? 10 : 16)
  );
}
