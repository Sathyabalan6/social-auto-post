import React, { useState } from "react";
export const today = () =>
  new Date(Date.now() + 19800000).toISOString().slice(0, 16);
const shift = (day: string, n: number) =>
  new Date(Date.parse(day) + 86400000 * n).toISOString().slice(0, 10);
type Item = Record<string, any>;
export function Agenda({
  events,
  timeline,
  clients,
  view,
  move,
  add,
}: {
  events: Item[];
  timeline: boolean;
  clients: Item[];
  view: (id: string) => void;
  move: (id: string, day: string) => void;
  add: (day: string) => void;
}) {
  const [day, date] = useState(today().slice(0, 10)),
    [mode, set] = useState("Month"),
    [type, kind] = useState(""),
    [status, filter] = useState(""),
    [from, start] = useState(""),
    [to, end] = useState("");
  const month = day.slice(0, 7) + "-01";
  const count =
    mode === "Month"
      ? new Date(Date.UTC(+day.slice(0, 4), +day.slice(5, 7), 0)).getUTCDate()
      : mode === "Week"
        ? 7
        : 1;
  const first = mode === "Month" ? month : day;
  const filtered = events.filter(
    (e) =>
      (!type || e.type === type) &&
      (!status || status === e.status) &&
      (!timeline ||
        ((!from || e.time >= from) && (!to || e.time.slice(0, 10) <= to))),
  );
  const event = (e: Item) => {
    const c = clients.find((c) => c.id === e.client);
    return (
      <button
        key={e.id}
        className="event"
        style={{ borderLeftColor: c?.data.color || "#6675ea" }}
        onClick={() => view(e.source)}
        draggable={!!e.editable}
        onDragStart={(ev) =>
          ev.dataTransfer.setData("application/x-record", e.source)
        }
      >
        {timeline && e.file && e.mime !== "application/pdf" && (
          <img width="70" alt="" src={"/api/files/" + e.file + "?preview=1"} />
        )}
        <small>
          {c?.data.name} ·{" "}
          {timeline ? e.time.replace("T", " ") : e.time.slice(11) || "All day"}
        </small>
        <br />
        {e.label} · {e.title} {e.detail}
        {e.editable &&
          (e.done ? (
            " · Done"
          ) : e.time < today() ? (
            <strong> · Overdue</strong>
          ) : (
            ""
          ))}
      </button>
    );
  };
  return (
    <>
      <section>
        {timeline ? (
          <>
            <label>
              From
              <input
                type="date"
                value={from}
                onChange={(e) => start(e.target.value)}
              />
            </label>
            <label>
              Through
              <input
                type="date"
                value={to}
                onChange={(e) => end(e.target.value)}
              />
            </label>
          </>
        ) : (
          <>
            <select
              value={mode}
              aria-label="Calendar view"
              onChange={(e) => set(e.target.value)}
            >
              {["Day", "Week", "Month"].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
            <button
              onClick={() => date(shift(first, mode === "Month" ? -1 : -count))}
            >
              Previous
            </button>
            <input
              type="date"
              aria-label="Start date"
              value={day}
              onChange={(e) => e.target.value && date(e.target.value)}
            />
            <button onClick={() => date(shift(first, count))}>Next</button>
          </>
        )}
        {["type", "status"].map((k) => (
          <select
            key={k}
            aria-label={k}
            value={k === "type" ? type : status}
            onChange={(e) => (k === "type" ? kind : filter)(e.target.value)}
          >
            <option value="">All {k}</option>
            {Array.from(new Set(events.map((e) => e[k]))).map((x) => (
              <option key={x}>{x}</option>
            ))}
          </select>
        ))}
      </section>
      <p>India time · Select an event to open its record.</p>
      {timeline ? (
        filtered.reverse().map(event)
      ) : (
        <div className={"days " + mode}>
          {Array.from({ length: count }, (_, i) => shift(first, i)).map(
            (date, i) => (
              <div
                key={date}
                style={
                  mode === "Month" && !i
                    ? { gridColumnStart: new Date(date).getUTCDay() + 1 }
                    : undefined
                }
                onDragOver={(e) => e.preventDefault()}
                onDrop={(e) => {
                  e.preventDefault();
                  move(e.dataTransfer.getData("application/x-record"), date);
                }}
              >
                <button onClick={() => add(date)}>
                  {new Date(date).toLocaleDateString("en-IN", {
                    weekday: "short",
                    day: "numeric",
                    timeZone: "UTC",
                  })}{" "}
                  +
                </button>
                {filtered.filter((e) => e.time.startsWith(date)).map(event)}
              </div>
            ),
          )}
        </div>
      )}
    </>
  );
}
