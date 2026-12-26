import { advance } from "./schedule";
import { taskTime } from "./taskDisplay";
import React, { useState } from "react";
import { project } from "./projection";
import type { Row } from "./main";
export const today = () =>
  new Date(Date.now() + 19800000).toISOString().slice(0, 16);
const shift = (day: string, n: number) =>
  new Date(Date.parse(day) + 86400000 * n).toISOString().slice(0, 10);
type Item = Record<string, any>;
export function Agenda({
  events: raw,
  rows,
  files,
  timeline,
  clients,
  view,
  move,
  add,
}: {
  events: Item[];
  rows: Row[];
  files: Item[];
  timeline: boolean;
  clients: Item[];
  view: (id: string) => void;
  move: (id: string, day: string) => void;
  add: (day: string) => void;
}) {
  const [history, showHistory] = useState(false),
    [expanded, expand] = useState<string[]>([]);
  const events = project(
    raw,
    rows,
    files,
    timeline && history,
    timeline,
  ).filter((e) => timeline || !e.detail || e.kind !== "Content");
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
        {e.file && e.mime !== "application/pdf" && (
          <img
            className="eventThumb"
            width="70"
            alt=""
            src={"/api/files/" + e.file + "?preview=1"}
          />
        )}
        <small>
          {[
            c?.data.name || (!e.client && e.kind === "Task" ? "Personal" : ""),
            e.kind === "Task"
              ? taskTime(e.time, !timeline)
              : timeline
                ? e.time.replace("T", " ")
                : e.time.slice(11) || (e.label === "Festival" ? "All day" : ""),
            e.multiple && "Multiple times",
            e.platforms && e.type,
          ]
            .filter(Boolean)
            .join(" · ")}
        </small>
        <br />
        {e.label} · {e.title} {e.detail}
        {e.progress && <small className="taskProgress">{e.progress}</small>}
        {e.platforms && (
          <span className="platforms">
            {e.platforms.map((p: string) => (
              <span key={p}>{p}</span>
            ))}
          </span>
        )}
        {!timeline &&
          e.editable &&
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
              onClick={() =>
                date(
                  mode === "Month"
                    ? advance(day, "Monthly", -1)
                    : shift(first, -count),
                )
              }
            >
              Previous
            </button>
            <input
              type="date"
              aria-label="Start date"
              value={day}
              onChange={(e) => e.target.value && date(e.target.value)}
            />
            <button
              onClick={() =>
                date(
                  mode === "Month"
                    ? advance(day, "Monthly", 1)
                    : shift(first, count),
                )
              }
            >
              Next
            </button>
            <button onClick={() => date(today().slice(0, 10))}>Today</button>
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
      {timeline && (
        <label>
          <input
            type="checkbox"
            checked={history}
            onChange={(e) => showHistory(e.target.checked)}
          />{" "}
          Show technical history (creation and uploads)
        </label>
      )}
      <p>India time · Select a card for details</p>
      {!timeline && mode !== "Day" && (
        <div className="weekday">
          {Array.from({ length: 7 }, (_, i) => (
            <small key={i}>
              {new Date(
                shift(
                  mode === "Month"
                    ? shift(first, -new Date(first).getUTCDay())
                    : first,
                  i,
                ),
              ).toLocaleDateString("en-IN", {
                weekday: "short",
                timeZone: "UTC",
              })}
            </small>
          ))}
        </div>
      )}
      {timeline && !filtered.length && <p>No matching activity.</p>}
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
                {(() => {
                  const cards = filtered.filter((e) => e.time.startsWith(date));
                  const compact = mode === "Month" && cards.length > 3,
                    full = expanded.includes(date);
                  return (
                    <>
                      {(compact && !full ? cards.slice(0, 3) : cards).map(
                        event,
                      )}
                      {compact && (
                        <button
                          onClick={() =>
                            expand(
                              full
                                ? expanded.filter((x) => x !== date)
                                : [...expanded, date],
                            )
                          }
                        >
                          {full
                            ? "Show less"
                            : "+" + (cards.length - 3) + " more"}
                        </button>
                      )}
                    </>
                  );
                })()}
              </div>
            ),
          )}
        </div>
      )}
    </>
  );
}
