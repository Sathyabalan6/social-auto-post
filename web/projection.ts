import { coverFile } from "./media";
import type { Row, Data } from "./main";
// The raw lifecycle events also feed reminders. Group only the display projection.
export function project(
  events: Data[],
  rows: Row[],
  files: Data[],
  history = false,
  timeline = false,
) {
  const records = new Map(rows.map((r) => [r.id, r]));
  const result: Data[] = [],
    groups = new Map<string, Data>();
  const cover = (id: string) => coverFile(files, records.get(id)!);
  for (const e of events) {
    const source = records.get(e.source);
    if (!source || source.data.archived) continue;
    if (["Created", "Uploaded"].includes(e.label) && !history) continue;
    if ((e.historyOnly && !timeline) || (e.calendarOnly && timeline)) continue;
    if (e.historyOnly) {
      result.push(e);
      continue;
    }
    if (e.kind === "Content" && e.id === e.source + ":plan") {
      const f = cover(source.id);
      result.push({
        ...e,
        label: e.done && e.label === "Planned" ? "Original plan" : e.label,
        file: f?.id,
        mime: f?.mime,
      });
      continue;
    }
    if (e.kind === "Task") {
      const { planned, checklist, completed } = source.data;
      if (
        !timeline &&
        e.label === "Completed" &&
        planned?.slice(0, 10) === e.time.slice(0, 10)
      )
        continue;
      result.push({
        ...e,
        label:
          !timeline && completed && e.label === "Planned"
            ? "Original plan"
            : e.label,
        status: !timeline && completed ? "Completed" : "Open",
        done: !timeline && !!completed,
        progress:
          checklist && !timeline
            ? checklist.filter((item: { done: boolean }) => item.done).length +
              "/" +
              checklist.length +
              " completed"
            : undefined,
      });
      continue;
    }
    if (e.kind === "Publication" && e.label === source.data.outcome) {
      const work = records.get(source.data.content);
      if (!work || work.client !== source.client || work.data.archived)
        continue;
      const date = e.time.slice(0, 10);
      const key = [work.id, date, e.label].join(":");
      let card = groups.get(key);
      if (!card) {
        const f = cover(work.id);
        card = {
          ...e,
          id: key,
          source: work.id,
          title: work.data.name,
          type: work.data.type,
          status: e.label,
          file: f?.id,
          mime: f?.mime,
          platforms: [],
          publications: [],
        };
        groups.set(key, card);
        result.push(card);
      }
      card.publications.push(source);
      if (!card.platforms.includes(source.data.platform))
        card.platforms.push(source.data.platform);
      if (card.time !== e.time) {
        card.time = date;
        card.multiple = true;
      }
      continue;
    }
    if (e.label === "Note" && source.data.content) {
      const work = records.get(source.data.content);
      if (work && work.client === e.client && work.data.type === "Banner") {
        result.push({
          ...e,
          label: "Design recorded",
          type: "Banner",
          source: work.id,
          title: work.data.name,
          file: cover(work.id)?.id,
        });
        continue;
      }
    }
    if (e.label === "Note" && source.data.type === "Campaign") {
      result.push({ ...e, label: "Campaign milestone" });
      continue;
    }
    result.push(e);
  }
  return result
    .filter(
      (e) =>
        history ||
        e.id !== e.source + ":plan" ||
        !groups.has([e.source, e.time.slice(0, 10), "Published"].join(":")),
    )
    .sort((a, b) => a.time.localeCompare(b.time));
}
