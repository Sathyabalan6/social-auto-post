import { DateField } from "./DateField";
import { advance } from "./schedule";
import { taskTime, overdue } from "./taskDisplay";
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
  reschedule,
  blocked,
  profile,
  add,
  creative,
}: {
  events: Item[];
  rows: Row[];
  files: Item[];
  timeline: boolean;
  clients: Item[];
  view: (id: string) => void;
  move: (id: string, day: string) => void;
  reschedule: (
    items: { id: string; version: number }[],
    day: string,
  ) => Promise<boolean>;
  blocked: boolean;
  profile?: () => void;
  add: (day: string) => void;
  creative: (day: string) => void;
}) {
  const [menu, openDay] = useState(""),
    [compact, compactMode] = useState(false),
    [person, setPerson] = useState(""),
    [category, chooseCategory] = useState(""),
    [selection, select] = useState<{ id: string; version: number }[] | null>(
      null,
    ),
    [target, targetDay] = useState("");
  const [quick, show] = useState("All");
  const [history, showHistory] = useState(false),
    [expanded, expand] = useState<string[]>([]);
  const events = project(
    quick === "Completed" ? raw.filter((e) => e.kind !== "Publication") : raw,
    rows,
    files,
    timeline && history,
    timeline,
  ).filter((e) => timeline || !e.detail || e.kind !== "Content");
  const [day, date] = useState(today().slice(0, 10)),
    [mode, set] = useState(() =>
      matchMedia("(max-width:760px)").matches ? "List" : "Month",
    ),
    [filters, toggleFilters] = useState(false),
    [type, kind] = useState(""),
    [from, start] = useState(""),
    [to, end] = useState("");
  const month = day.slice(0, 7) + "-01";
  const count =
    mode === "Month" || mode === "List"
      ? new Date(Date.UTC(+day.slice(0, 4), +day.slice(5, 7), 0)).getUTCDate()
      : mode === "Week"
        ? 7
        : 1;
  const first = mode === "Month" || mode === "List" ? month : day;
  const filtered = events.filter(
    (e) =>
      (!person ||
        rows.some(
          (r) =>
            r.id === e.source &&
            ["assignee", "designer", "writer", "editor", "reviewer"].some(
              (k) => r.data[k] === person,
            ),
        )) &&
      (quick === "All" ||
        (quick === "Overdue"
          ? overdue(e, today())
          : quick === "Pending"
            ? ["Task", "Content"].includes(e.kind) && e.editable && !e.done
            : quick.startsWith("stage:")
              ? e.status === quick.slice(6)
              : quick === e.label)) &&
      (!category ||
        (category === "Content"
          ? ["Publication", "Content"].includes(e.kind)
          : category === e.kind)) &&
      (!type || e.type === type) &&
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
        aria-pressed={
          selection ? selection.some((s) => s.id === e.source) : undefined
        }
        disabled={!!selection && (!e.editable || blocked)}
        onClick={() => {
          if (!selection) return view(e.source);
          const row = rows.find((r) => r.id === e.source);
          if (row)
            select(
              selection.some((s) => s.id === row.id)
                ? selection.filter((s) => s.id !== row.id)
                : [...selection, { id: row.id, version: row.version }],
            );
        }}
        draggable={!selection && !!e.editable}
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
        <span className="eventState" data-state={e.label}>
          {e.label === "Completed" && <span aria-hidden="true">✓ </span>}
          {e.label}
        </span>{" "}
        · {e.title} {e.detail}
        {e.publications?.some((p: Row) => !p.data.url) && (
          <small>Link missing</small>
        )}{" "}
        {e.progress && <small className="taskProgress">{e.progress}</small>}
        {e.platforms && (
          <span className="platforms">
            {e.platforms.map((p: string) => (
              <span key={p}>{p}</span>
            ))}
          </span>
        )}
        {!timeline && overdue(e, today()) && <strong> · Overdue</strong>}
      </button>
    );
  };
  return (
    <>
      <section className="calendarToolbar">
        {timeline ? (
          <>
            <DateField title="From" value={from} change={start} />
            <DateField title="Through" value={to} change={end} />
          </>
        ) : (
          <>
            <select
              value={mode}
              aria-label="Calendar view"
              onChange={(e) => set(e.target.value)}
            >
              {["Day", "Week", "Month", "List"].map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
            <button
              className="calArrow"
              onClick={() =>
                date(
                  mode === "Month" || mode === "List"
                    ? advance(day, "Monthly", -1)
                    : shift(first, -count),
                )
              }
            >
              <span className="sr">Previous</span>
              <span aria-hidden="true">‹</span>
            </button>
            <div className="jumpDate">
              <strong>
                {new Date(day).toLocaleDateString("en-IN", {
                  month: "long",
                  year: "numeric",
                  timeZone: "UTC",
                })}
              </strong>
              <DateField title="Start date" compact value={day} change={date} />
            </div>
            <button
              className="calArrow"
              onClick={() =>
                date(
                  mode === "Month" || mode === "List"
                    ? advance(day, "Monthly", 1)
                    : shift(first, count),
                )
              }
            >
              <span className="sr">Next</span>
              <span aria-hidden="true">›</span>
            </button>
            <button onClick={() => date(today().slice(0, 10))}>Today</button>
          </>
        )}
        <button
          className="filterToggle"
          aria-expanded={filters}
          onClick={() => toggleFilters(!filters)}
        >
          Filters
          {[person, category, type, quick === "All" ? "" : quick].filter(
            Boolean,
          ).length
            ? " · " +
              [person, category, type, quick === "All" ? "" : quick].filter(
                Boolean,
              ).length
            : ""}
        </button>
      </section>
      <section className="calendarFilters" hidden={!filters}>
        {!timeline && (
          <>
            {" "}
            <button
              onClick={() => {
                set("Month");
                date(advance(today().slice(0, 7) + "-01", "Monthly", -1));
              }}
            >
              Last month
            </button>
            <button
              onClick={() => {
                set("Month");
                date(today().slice(0, 7) + "-01");
              }}
            >
              This month
            </button>
            <button
              aria-pressed={compact}
              onClick={() => compactMode(!compact)}
            >
              {compact ? "Show previews" : "Compact"}
            </button>
          </>
        )}
        <select
          aria-label="Work filter"
          value={quick}
          onChange={(e) => show(e.target.value)}
        >
          {[
            "All",
            "Completed",
            "Pending",
            "Overdue",
            "Published",
            "Cancelled",
          ].map((x) => (
            <option key={x}>{x}</option>
          ))}
          <optgroup label="Workflow and outcomes">
            {Array.from(new Set(events.map((e) => e.status)))
              .filter(
                (s) =>
                  s && !["Completed", "Published", "Cancelled"].includes(s),
              )
              .map((s) => (
                <option key={s} value={"stage:" + s}>
                  {s}
                </option>
              ))}
          </optgroup>
        </select>
        {rows.some((r) => r.kind === "Member") && (
          <select
            aria-label="Team member"
            value={person}
            onChange={(e) => setPerson(e.target.value)}
          >
            <option value="">All members</option>
            {rows
              .filter((r) => r.kind === "Member")
              .map((r) => (
                <option key={r.id} value={r.id}>
                  {r.data.name}
                  {r.data.archived ? " (archived)" : ""}
                </option>
              ))}
          </select>
        )}
        <select
          aria-label="Category"
          value={category}
          onChange={(e) => chooseCategory(e.target.value)}
        >
          <option value="">All categories</option>
          {Object.entries({
            Content: "Creatives",
            Task: "Tasks",
            Billing: "Payments due",
            Payment: "Receipts",
            Reminder: "Reminders",
            Campaign: "Campaigns",
            Festival: "Festivals",
            Contract: "Contracts",
            Target: "Targets",
            Note: "Notes",
          }).map(([k, v]) => (
            <option key={k} value={k}>
              {v}
            </option>
          ))}
        </select>
        <select
          aria-label="type"
          value={type}
          onChange={(e) => kind(e.target.value)}
        >
          <option value="">All types</option>
          {Array.from(new Set(events.map((e) => e.type))).map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        {profile && <button onClick={profile}>Client colour</button>}
        {!timeline && (
          <button
            disabled={blocked && !selection}
            onClick={() => {
              select(selection ? null : []);
              targetDay("");
              openDay("");
            }}
          >
            {selection ? "Cancel selection" : "Reschedule several"}
          </button>
        )}
        <button
          onClick={() => {
            kind("");
            chooseCategory("");
            setPerson("");
            show("All");
          }}
        >
          Reset filters
        </button>
      </section>
      {selection && (
        <section className="batchBar">
          <span>{selection.length} selected · Times stay the same</span>
          <DateField title="Move to" value={target} change={targetDay} />
          <button
            className="primary"
            disabled={blocked || !selection.length || !target}
            onClick={async () => {
              if (
                confirm(
                  "Move " + selection.length + " items to " + target + "?",
                ) &&
                (await reschedule(selection, target))
              )
                select(null);
            }}
          >
            Move selected
          </button>
          <small>
            {selection
              .map((s) => rows.find((r) => r.id === s.id)?.data.name)
              .join(" · ")}
          </small>
        </section>
      )}
      {timeline && (
        <details>
          <summary>Advanced</summary>
          <label>
            <input
              type="checkbox"
              checked={history}
              onChange={(e) => showHistory(e.target.checked)}
            />{" "}
            Show technical history (creation and uploads)
          </label>
        </details>
      )}
      <small className="calHint">
        India time{!timeline && " · Select a date to add work"}
      </small>
      {!timeline && mode !== "Day" && mode !== "List" && (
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
        <div className={"days " + mode + (compact ? " compactDays" : "")}>
          {Array.from({ length: count }, (_, i) => shift(first, i))
            .filter(
              (d) =>
                mode !== "List" ||
                d === day ||
                d === today().slice(0, 10) ||
                filtered.some((e) => e.time.startsWith(d)),
            )
            .map((date, i) => (
              <div
                key={date}
                data-today={date === today().slice(0, 10)}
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
                <button
                  title={"Add work on " + date}
                  aria-expanded={menu === date}
                  disabled={!!selection}
                  onClick={() => openDay(menu === date ? "" : date)}
                >
                  {new Date(date).toLocaleDateString("en-IN", {
                    weekday: "short",
                    day: "numeric",
                    timeZone: "UTC",
                  })}{" "}
                  <span aria-hidden="true" className="dayPlus">
                    +
                  </span>
                </button>
                {menu === date && (
                  <div className="dayChoices">
                    <button
                      onClick={() => {
                        openDay("");
                        add(date);
                      }}
                    >
                      Add task
                    </button>
                    <button
                      aria-label={"Add creative on " + date}
                      onClick={() => {
                        openDay("");
                        creative(date);
                      }}
                    >
                      Add creative
                    </button>
                  </div>
                )}{" "}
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
            ))}
        </div>
      )}
    </>
  );
}
